import { placeSearchApi } from "@/features/directions/api/placeSearchApi"
import { api, ApiError, params } from "@/services/httpClient"
import { queryClient } from "@/lib/queryClient"
import type { Detail, Marker, Poi, Product } from "@/features/pois/types"
import type {
  Group,
  GroupDetail,
  PlaceContent,
  ProductDetail,
  StoryMedia,
} from "@/features/discovery/types"
import type { PageData } from "@/types/api"

/** Translate the original UI contract at the boundary; all data stays in the current backend. */
const read = <T>(path: string, signal?: AbortSignal) =>
  signal
    ? api<T>(path, { signal })
    : queryClient.fetchQuery({
        queryKey: ["original-design", path],
        queryFn: ({ signal }) => api<T>(path, { signal }),
        staleTime: 30_000,
        gcTime: 60_000,
      })
const json = (value: unknown, status = 200) => Response.json(value, { status })
const cleanId = (id: string) =>
  decodeURIComponent(id).replace(/^database-poi-/, "")
const category = (p: Marker | Poi) => p.categories?.[0]
const tourism = (p: Marker | Poi) =>
  /du lịch|di tích|tham quan/i.test(category(p)?.name || "")

export function markerRecord(p: Marker) {
  const c = category(p)
  const isTourism = tourism(p)
  const iconUrl = isTourism
    ? c?.iconUrl || null
    : "/markers/ocop-full-color.png"
  return {
    ...p,
    name_en: null,
    poi_type: isTourism ? "TOURISM" : "OCOP_STORE",
    dia_chi: null,
    iconUrl,
    category_icon_url: iconUrl,
    category_name: c?.name || null,
    category_color_hex: isTourism ? c?.colorHex || null : "#32b967",
  }
}

function poiRecord(d: Detail, content: PlaceContent) {
  const p = d.poi
  const c = category(p)
  // The map reads the days as mon…sun; the API names them monday…sunday.
  const hours = Object.fromEntries(
    Object.entries(d.openingHours || {}).map(([day, slots]) => [
      day.toLowerCase().slice(0, 3),
      Array.isArray(slots)
        ? slots.map((s) => `${s.open} – ${s.close}`).join(", ")
        : String(slots),
    ])
  )
  return {
    ...markerRecord({ ...p, lat: d.lat || 0, lng: d.lng || 0 }),
    dia_chi: p.address,
    business_id: null,
    is_business: !tourism(p),
    category_id: c?.id,
    is_active: true,
    is_verified: null,
    gio_mo_cua: hours,
    so_sao: p.ratingAverage,
    luot_danh_gia: p.ratingCount,
    category: { name: c?.name, color_hex: c?.colorHex },
    business: {
      sdt: content.contact.phone,
      gioi_thieu: content.contact.introduction,
    },
    website: content.contact.website ? [content.contact.website] : [],
    media: [
      ...d.media.map((m, i) => ({
        id: m.id,
        poi_id: p.id,
        media_type: m.type,
        url: m.url,
        caption: null,
        is_primary: i === 0,
        created_at: "",
        media_category: i === 0 ? "banner" : "gallery",
      })),
      // The logo shown beside the name: a story file whose "Dùng cho" is Logo in Admin.
      ...(content.stories[0]?.media || [])
        .filter((m) => m.role === "logo" && m.type === "IMAGE")
        .slice(0, 1)
        .map((m) => ({
          id: m.id,
          poi_id: p.id,
          media_type: m.type,
          url: m.url,
          caption: null,
          is_primary: true,
          created_at: "",
          media_category: "logo_story",
        })),
    ],
  }
}

function productRecord(p: Product) {
  const stars = p.certifications.find((c) => c.ocopStars)?.ocopStars
  return {
    id: p.id,
    name: p.name,
    description: null,
    danh_muc: null,
    is_ocop: !!stars,
    ocop_so_sao: stars ?? null,
    hinh_anh_url: p.imageUrl,
    price_min: p.priceVnd,
    // A listing sold in several sizes has a range, e.g. 64.000 ₫ – 198.000 ₫.
    price_max: p.priceMaxVnd ?? p.priceVnd,
    certificate_file_url:
      p.certifications.find((c) => c.imageUrl)?.imageUrl ?? null,
    listing_id: p.listingId,
  }
}

async function placeSearch(url: URL, signal?: AbortSignal) {
  const q: Record<string, unknown> = {
    keyword:
      url.searchParams.get("query") || url.searchParams.get("text") || "",
    size: Math.min(100, Number(url.searchParams.get("limit")) || 20),
    page: Math.floor(
      (Number(url.searchParams.get("offset")) || 0) /
        Math.min(100, Number(url.searchParams.get("limit")) || 20)
    ),
    minLat: -90,
    maxLat: 90,
    minLng: -180,
    maxLng: 180,
  }
  const bounds = url.searchParams.get("bounds")?.split(",").map(Number)
  const lat = Number(url.searchParams.get("userLat"))
  const lng = Number(url.searchParams.get("userLng"))
  if (bounds?.length === 4 && bounds.every(Number.isFinite)) {
    if (
      url.searchParams.has("userLat") &&
      lat >= bounds[2] &&
      lat <= bounds[0] &&
      lng >= bounds[3] &&
      lng <= bounds[1]
    ) {
      Object.assign(q, { lat, lng, radiusMeters: 2000, sort: "distance" })
    } else
      Object.assign(q, {
        minLat: bounds[2],
        maxLat: bounds[0],
        minLng: bounds[3],
        maxLng: bounds[1],
      })
  }
  const load = () =>
    Promise.all([
      read<PageData<Poi>>("/pois?" + params(q), signal),
      read<PageData<Marker>>("/pois/map?" + params(q), signal),
    ])
  let [cards, pins] = await load()
  if (!cards.total && q.radiusMeters) {
    q.radiusMeters = 10000
    ;[cards, pins] = await load()
  }
  if (!cards.total && String(q.keyword).trim().length >= 2) {
    const center = url.searchParams.get("location")?.split(",").map(Number)
    const position =
      center?.length === 2 && center.every(Number.isFinite)
        ? { lat: center[0], lng: center[1] }
        : undefined
    const fallback = await placeSearchApi(String(q.keyword), position, signal)
    return {
      query: q.keyword,
      processingTimeMs: 0,
      estimatedTotalHits: fallback.items.length,
      source: fallback.source === "MAP4D" ? "map4d" : "meilisearch",
      items: fallback.items.map((p) => ({
        id: p.id,
        name: p.name,
        dia_chi: p.address,
        lat: p.lat,
        lng: p.lng,
        logo_url: undefined,
      })),
    }
  }
  const byId = new Map(pins.items.map((p) => [p.id, p]))
  return {
    query: q.keyword,
    processingTimeMs: 0,
    estimatedTotalHits: cards.total,
    source: "meilisearch",
    items: cards.items
      .filter((p) => byId.has(p.id))
      .map((p) => ({
        ...markerRecord(byId.get(p.id)!),
        dia_chi: p.address,
        lat: byId.get(p.id)!.lat,
        lng: byId.get(p.id)!.lng,
        logo_url: p.imageUrl,
      })),
  }
}

async function allPages<T>(path: string, signal?: AbortSignal): Promise<T[]> {
  const first = await read<PageData<T>>(
    `${path}${path.includes("?") ? "&" : "?"}page=0&size=100`,
    signal
  )
  const pages = Math.ceil(first.total / 100)
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, pages - 1) }, (_, i) =>
      read<PageData<T>>(
        `${path}${path.includes("?") ? "&" : "?"}page=${i + 1}&size=100`,
        signal
      )
    )
  )
  return first.items.concat(...rest.map((p) => p.items))
}

async function dispatch(url: URL, signal?: AbortSignal): Promise<unknown> {
  const path = url.pathname
  if (
    /^\/api\/(places\/(search|autocomplete)|map4d\/(autosuggest|search))$/.test(
      path
    )
  ) {
    const result = await placeSearch(url, signal)
    return path.includes("map4d")
      ? {
          code: "ok",
          result: result.items.map((p) => ({
            ...p,
            address: p.dia_chi,
            location: { lat: p.lat, lng: p.lng },
          })),
        }
      : { success: true, data: result }
  }
  if (/^\/api\/products\/(autocomplete|search)$/.test(path)) {
    const keyword = url.searchParams.get("query") || ""
    const groups = await read<Group[]>(
      "/discovery/groups?" + params({ keyword }),
      signal
    )
    return {
      success: true,
      data: {
        query: keyword,
        processingTimeMs: 0,
        estimatedTotalHits: groups.length,
        items: groups.map((g) => ({
          id: g.id,
          name: g.name,
          short_description: g.introduction,
          image: g.imageUrl || null,
        })),
      },
    }
  }
  if (path === "/api/pois") {
    return {
      status: "OK",
      pois: (
        await read<PageData<Marker>>("/pois/map?size=100", signal)
      ).items.map(markerRecord),
    }
  }
  const poi = path.match(/^\/api\/pois\/([^/]+)(\/story)?$/)
  if (poi) {
    const id = cleanId(poi[1])
    const content = await read<PlaceContent>(
      `/discovery/places/${id}/content`,
      signal
    )
    if (poi[2]) {
      const story = content.stories[0]
      const files = story?.media || []
      // A file with no role set (e.g. attached before roles existed): a video belongs to the
      // production process, a photo to the introduction.
      const roleOf = (m: StoryMedia) =>
        m.role || (m.type === "VIDEO" ? "process" : "business")
      const filesFor = (role: string) =>
        files
          .filter((m) => roleOf(m) === role)
          .map((m, i) => ({
            id: m.id,
            media_type: m.type,
            url: m.url,
            caption: null,
            is_primary: i === 0,
          }))
      // A step video counts as the process video when the story has none of its own.
      const stepVideos = (story?.sections || [])
        .flatMap((s) => s.media)
        .filter((m) => m.type === "VIDEO")
        .map((m) => ({ id: m.id, media_type: m.type, url: m.url, caption: null, is_primary: false }))
      // "Sản phẩm nổi bật": only products the place marked featured or labelled
      // ("Sản phẩm chủ đạo", "Sản phẩm bán chạy"). Their price and certificates come
      // from the place's product list, so "Tìm hiểu thêm" opens the usual detail.
      const featured = content.featuredProducts || []
      const listed = featured.length
        ? (await read<PageData<Product>>(`/pois/${id}/products?size=100`, signal)).items
        : []
      const founder =
        story &&
        (story.founder ||
          story.foundedYear ||
          story.founderTitle ||
          story.founderStory ||
          story.experience ||
          story.experienceName)
          ? {
              founder_name: story.founder || null,
              founded_year: story.foundedYear ?? null,
              founder_role: story.founderTitle || null,
              // The founder's own words are shown as the quote under the portrait.
              founder_quote: story.founderStory || null,
              experience_name: story.experienceName || null,
              experience_description: story.experience || null,
            }
          : null
      return {
        status: "OK",
        story: {
          poi_id: id,
          is_business: !!story,
          gioi_thieu: story?.introduction || content.contact.introduction,
          founder,
          process_steps:
            story?.sections.map((s, i) => ({
              step_number: i + 1,
              title: s.heading,
              description: s.body,
            })) || [],
          media: {
            business_story: filesFor("business"),
            founder_story: filesFor("founder"),
            process_story: [...filesFor("process"), ...stepVideos],
            tham_quan_story: filesFor("tour"),
          },
          products: featured.map((f) => {
            const p: Product = listed.find((x) => x.id === f.id) || {
              id: f.id,
              listingId: null,
              name: f.name,
              imageUrl: f.imageUrl || undefined,
              priceVnd: null,
              priceMaxVnd: null,
              stockQuantity: null,
              stockStatus: null,
              certifications: [],
            }
            // "Tìm hiểu thêm" shows these as the "Thông tin" sections of the product detail.
            const sections = [
              { title: "Câu chuyện sản phẩm", item: f.story },
              { title: "Mô tả sản phẩm", item: f.description },
            ].filter((s) => s.item?.trim())
            return {
              ...productRecord(p),
              description: sections.length ? JSON.stringify(sections) : null,
              hinh_anh_url: p.imageUrl || f.imageUrl || null,
              product_label: f.label || null,
              story_content: f.story || f.description || null,
            }
          }),
          // Place certificates with a scanned image, for the story tab's certificate strip.
          certifications: content.certifications
            .filter((c) => c.imageUrl)
            .map((c, i) => ({
              id: i + ":" + c.name,
              cert_name: c.name,
              cert_type: c.type,
              certificate_file_url: c.imageUrl,
            })),
        },
      }
    }
    return {
      status: "OK",
      poi: poiRecord(await read<Detail>(`/pois/${id}`, signal), content),
    }
  }
  // "Thông tin" of the product detail panel: the product's description and story.
  const info = path.match(/^\/api\/products\/([^/]+)\/info$/)
  if (info) {
    const d = await read<ProductDetail>(
      "/discovery/products/" + cleanId(info[1]),
      signal
    )
    return {
      status: "OK",
      sections: [
        { title: "Câu chuyện sản phẩm", item: d.story },
        { title: "Mô tả sản phẩm", item: d.product.description },
      ].filter((s) => s.item?.trim()),
    }
  }
  const byPoi = path.match(/^\/api\/products\/by-poi\/([^/]+)$/)
  if (byPoi)
    return {
      status: "OK",
      products: (
        await allPages<Product>(`/pois/${cleanId(byPoi[1])}/products`, signal)
      ).map(productRecord),
    }
  const events = path.match(/^\/api\/events\/by-poi\/([^/]+)$/)
  if (events) {
    const content = await read<PlaceContent>(
      `/discovery/places/${cleanId(events[1])}/content`,
      signal
    )
    return {
      status: "OK",
      events: content.events.map((e) => ({
        id: e.id,
        name: e.name,
        description: e.description,
        start_date: e.startsAt,
        end_date: e.endsAt,
        organizer: e.organizer,
        ticket_url: e.registrationUrl,
        cover_image_url: e.media.find((m) => m.type === "IMAGE")?.url,
        banner_image: e.media.find((m) => m.type === "IMAGE")?.url,
      })),
    }
  }
  const product = path.match(/^\/api\/products\/([^/]+)(\/manufacturers)?$/)
  if (product) {
    const group = await read<GroupDetail>(
      `/discovery/groups/${cleanId(product[1])}?size=100`,
      signal
    )
    if (product[2]) {
      const products = await allPages<{
        manufacturer: {
          id: string
          name: string
          address: string
          lat?: number
          lng?: number
        }
      }>(`/discovery/products?typeId=${group.group.id}`, signal)
      return {
        status: "OK",
        manufacturers: [
          ...new Map(
            products
              .filter((p) => p.manufacturer)
              .map((p) => [p.manufacturer.id, p.manufacturer])
          ).values(),
        ],
      }
    }
    return {
      status: "OK",
      product: {
        id: group.group.id,
        name: group.group.name,
        overview: group.group.introduction,
        cau_chuyen_lich_su_title: null,
        cau_chuyen_lich_su: group.history || null,
        quy_trinh_sx_title: null,
        quy_trinh_sx: group.productionProcess || null,
        van_hoa: null,
        thumbnail_url: group.group.imageUrl || null,
        banner_image_url: group.group.imageUrl || null,
        gallery_image_urls: [],
        process_image_url: null,
        process_video_url: null,
        van_hoa_image_url: null,
      },
    }
  }
  if (path.startsWith("/api/map4d/route")) {
    const mode = url.searchParams.get("mode") || "car"
    if (!["car", "motorcycle", "foot"].includes(mode))
      throw new ApiError(400, "Phương tiện này chưa được hỗ trợ")
    const parse = (key: string) => {
      const value = url.searchParams.get(key)?.split(",").map(Number)
      if (!value || value.length !== 2 || !value.every(Number.isFinite))
        throw new ApiError(400, "Tọa độ không hợp lệ")
      return { lat: value[0], lng: value[1] }
    }
    const points = [
      parse(path.endsWith("matrix") ? "origins" : "origin"),
      parse(path.endsWith("matrix") ? "destinations" : "destination"),
    ]
    const routes = await queryClient.fetchQuery({
      queryKey: ["original-directions", points, mode],
      staleTime: 60_000,
      queryFn: () =>
        api<{
          routes: {
            overviewPolyline: string
            distance: unknown
            duration: unknown
          }[]
        }>("/pois/directions", {
          method: "POST",
          body: JSON.stringify({ points, mode }),
          signal,
        }),
    })
    return path.endsWith("matrix")
      ? {
          code: "ok",
          result: {
            routeRows: [
              {
                elements: routes.routes.slice(0, 1).map((r) => ({
                  status: "ok",
                  distance: r.distance,
                  duration: r.duration,
                })),
              },
            ],
          },
        }
      : { code: "ok", result: routes }
  }
  if (path === "/api/map4d/geocode") {
    const coordinates = url.searchParams.get("location")?.split(",").map(Number)
    // A raw map coordinate is not falsely identified as a database place.
    return {
      code: "ok",
      result: coordinates
        ? [
            {
              name: "Vị trí đã chọn",
              address: coordinates.map((n) => n.toFixed(6)).join(", "),
            },
          ]
        : [],
    }
  }
  throw new ApiError(404, "Chức năng này chưa có API tương ứng")
}

export async function compatibilityFetch(
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<Response> {
  const url = new URL(
    input instanceof Request ? input.url : String(input),
    window.location.origin
  )
  if (!url.pathname.startsWith("/api/")) return window.fetch(input, init)
  try {
    return json(await dispatch(url, init?.signal || undefined))
  } catch (error) {
    if (init?.signal?.aborted) throw error
    return json(
      {
        status: "ERROR",
        message:
          error instanceof Error ? error.message : "Không thể tải dữ liệu",
      },
      error instanceof ApiError ? error.status || 503 : 503
    )
  }
}
