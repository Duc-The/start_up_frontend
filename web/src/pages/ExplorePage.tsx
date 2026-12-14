import { lazy, Suspense, useMemo, useState } from "react"
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import {
  Bookmark,
  ChevronRight,
  Compass,
  Leaf,
  ListFilter,
  LocateFixed,
  MapPin,
  Package,
  Route as RouteIcon,
  Search,
  SlidersHorizontal,
  Star,
  UserRound,
  X,
} from "lucide-react"
import { Toaster, toast } from "sonner"
import { useAuth } from "@/features/auth/hooks/useAuth"
import { workspaceLink } from "@/features/auth/utils/authRedirect"
import { LOGO_URL } from "@/lib/brand"
import { accountApi } from "@/features/account/api/accountApi"
import { useHome } from "@/features/home/hooks/useHome"
import { useDebounce } from "@/hooks/useDebounce"
import { discoveryApi } from "@/features/discovery/api/discoveryApi"
import {
  GroupList,
  ProductList,
  Photo,
  Paging,
} from "@/features/discovery/components/CatalogParts"
import { searchScope, decodePolyline } from "@/features/home/utils/searchScope"
import { readFilters } from "@/features/home/utils/searchFilters"
import type { Bounds, SearchFilters } from "@/features/home/types"
import type { Marker } from "@/features/pois/types"
import type { Position } from "@/lib/map4d"
import type { Route } from "@/features/directions/api/directionsApi"
import "@/assets/styles/discovery.css"
import "@/assets/styles/place-map.css"
import "@/assets/styles/explore.css"
const MapView = lazy(() => import("@/features/home/components/MapView"))
const ProductPanel = lazy(
  () => import("@/features/discovery/components/ProductPanel")
)
const GroupPanel = lazy(
  () => import("@/features/discovery/components/GroupPanel")
)
const ToursPanel = lazy(
  () => import("@/features/discovery/components/ToursPanel")
)
const FilterSidebar = lazy(
  () => import("@/features/home/components/FilterSidebar")
)
const PersonalPanel = lazy(
  () => import("@/features/account/components/PersonalPanel")
)
export default function HomePage() {
  const [url] = useSearchParams()
  const oldPoi = url.get("poi")
  if (oldPoi && url.get("view") !== "products")
    return <Navigate replace to={"/places/" + encodeURIComponent(oldPoi)} />
  return <ExploreHome />
}
function ExploreHome() {
  const user = useAuth(),
    navigate = useNavigate(),
    client = useQueryClient()
  const [url, setUrl] = useSearchParams()
  const view =
    url.get("view") === "products"
      ? "products"
      : url.get("view") === "tours"
        ? "tours"
        : "places"
  const group = url.get("group"),
    product = url.get("product"),
    poi = url.get("poi")
  const page = Math.max(0, Number(url.get("page")) || 0)
  const [input, setInput] = useState(url.get("keyword") || "")
  const keyword = useDebounce(input)
  const [filters, setFilters] = useState<SearchFilters>(readFilters),
    [draft, setDraft] = useState<SearchFilters>(readFilters)
  const [viewport, setViewport] = useState<Bounds>(),
    [bounds, setBounds] = useState<Bounds>(),
    [position, setPosition] = useState<Position>()
  const [hovered, setHovered] = useState<string>(),
    [filterOpen, setFilterOpen] = useState(false),
    [favorites, setFavorites] = useState(false),
    [mobileList, setMobileList] = useState(true)
  const [tourRoute, setTourRoute] = useState<Route>()
  const { places, markers, options, searchRadius } = useHome(
    {
      ...filters,
      keyword: view === "places" ? keyword : undefined,
      page: String(page),
    },
    bounds,
    user?.id,
    position
  )
  const groups = useQuery({
    queryKey: ["discovery", "groups", keyword],
    queryFn: ({ signal }) => discoveryApi.groups(keyword, signal),
    enabled: view === "products" && !group,
    staleTime: 30000,
  })
  const products = useQuery({
    queryKey: ["discovery", "products", keyword, poi, page],
    queryFn: ({ signal }) =>
      discoveryApi.products({ keyword, poiId: poi, page, size: 12 }, signal),
    enabled: view === "products" && !group,
    staleTime: 30000,
  })
  const groupResults = useQuery({
    queryKey: ["discovery", "group", group, page],
    queryFn: ({ signal }) => discoveryApi.group(group!, page, signal),
    enabled: view === "products" && !!group,
    staleTime: 30000,
  })
  const featured = useQuery({
    queryKey: ["discovery", "featured"],
    queryFn: ({ signal }) => discoveryApi.products({ size: 7 }, signal),
    staleTime: 60000,
  })
  const selectedProduct = useQuery({
    queryKey: ["discovery", "product", product],
    queryFn: ({ signal }) => discoveryApi.product(product!, signal),
    enabled: !!product,
    staleTime: 30000,
  })
  const mapMarkers = useMemo(() => {
    if (view !== "products") return markers.data?.items || []
    const source = group
      ? groupResults.data?.products.items
      : products.data?.items
    const items = selectedProduct.data
      ? [selectedProduct.data.product, ...(source || [])]
      : source || []
    const points: Marker[] = []
    for (const item of items) {
      const p = item.manufacturer
      if (p.lat != null && p.lng != null && !points.some((m) => m.id === p.id))
        points.push({
          id: p.id,
          name: p.name,
          lat: p.lat,
          lng: p.lng,
          categories: [],
        })
    }
    for (const offer of selectedProduct.data?.offers || []) {
      const p = offer.place
      if (p.lat != null && p.lng != null && !points.some((m) => m.id === p.id))
        points.push({
          id: p.id,
          name: p.name,
          lat: p.lat,
          lng: p.lng,
          categories: [],
        })
    }
    return points
  }, [
    view,
    markers.data,
    products.data,
    selectedProduct.data,
    group,
    groupResults.data,
  ])
  const path = useMemo(() => {
    try {
      return tourRoute ? decodePolyline(tourRoute.overviewPolyline) : undefined
    } catch {
      return undefined
    }
  }, [tourRoute])
  const favorite = useMutation({
    mutationFn: ({ id, saved }: { id: string; saved: boolean }) =>
      accountApi.favorite(id, saved),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["pois"] })
      void client.invalidateQueries({ queryKey: ["favorites"] })
    },
    onError: (e) => toast.error(e.message),
  })
  function write(values: Record<string, string | undefined>, replace = false) {
    setUrl(
      (current) => {
        const next = new URLSearchParams(current)
        for (const [k, v] of Object.entries(values))
          if (v) next.set(k, v)
          else next.delete(k)
        return next
      },
      { replace }
    )
  }
  function changeView(next: string) {
    write({
      view: next === "places" ? undefined : next,
      group: undefined,
      product: undefined,
      poi: undefined,
      page: undefined,
    })
    setTourRoute(undefined)
    setMobileList(true)
  }
  function selectGroup(id: string) {
    write({ view: "products", group: id, product: undefined, page: undefined })
  }
  function selectProduct(id: string) {
    write({ view: "products", product: id })
  }
  function locate() {
    if (!navigator.geolocation) {
      toast.error("Trình duyệt chưa hỗ trợ định vị")
      return
    }
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const next = { lat: p.coords.latitude, lng: p.coords.longitude }
        setPosition(next)
        const scope = searchScope(filters, viewport, next)
        setFilters(scope.filters)
        setBounds(scope.bounds)
        toast.success("Đã xác định vị trí của bạn")
      },
      () =>
        toast.error(
          "Chưa thể lấy vị trí. Bạn vẫn có thể tìm trong vùng bản đồ."
        ),
      { timeout: 12000, maximumAge: 60000 }
    )
  }
  function findArea() {
    const scope = searchScope(filters, viewport, position)
    setFilters(scope.filters)
    setBounds(scope.bounds)
    write({ page: undefined })
  }
  function save(id: string, saved: boolean) {
    if (!user) {
      navigate("/login", {
        state: { from: location.pathname + location.search },
      })
      return
    }
    if (!favorite.isPending) favorite.mutate({ id, saved })
  }
  const total = view === "places" ? places.data?.total : products.data?.total
  return (
    <>
      <Toaster richColors position="top-right" />
      <main
        className={
          "explore-app" +
          (product ? " has-product-detail" : "") +
          (!mobileList ? " mobile-map-only" : "")
        }
      >
        <aside className="explore-sidebar" aria-label="Khám phá địa phương">
          <header className="explore-sidebar-header">
            <Link className="explore-brand" to="/">
              <img src={LOGO_URL} alt="" className="explore-brand-logo" />
              OCOP <b>GO</b>
              <small>ĐÀ NẴNG</small>
            </Link>
            <Link
              className="explore-avatar"
              to={
                user ? (workspaceLink(user.roles)?.href ?? "/map/") : "/login"
              }
              aria-label={user ? "Tài khoản" : "Đăng nhập"}
            >
              <UserRound size={18} />
            </Link>
          </header>
          <form
            className="explore-search"
            onSubmit={(e) => {
              e.preventDefault()
              findArea()
              write({ keyword: input || undefined, page: undefined })
            }}
          >
            <Search size={19} />
            <input
              value={input}
              onChange={(e) => {
                setInput(e.target.value)
                write(
                  { keyword: e.target.value || undefined, page: undefined },
                  true
                )
              }}
              placeholder="Tìm địa điểm, sản phẩm…"
              aria-label="Tìm kiếm địa điểm hoặc sản phẩm"
            />
            {input && (
              <button
                type="button"
                aria-label="Xóa tìm kiếm"
                onClick={() => {
                  setInput("")
                  write({ keyword: undefined, page: undefined })
                }}
              >
                <X size={17} />
              </button>
            )}
            <button type="submit" aria-label="Tìm kiếm">
              <ChevronRight size={18} />
            </button>
          </form>
          <div className="explore-search-tabs">
            <button
              className={view === "places" ? "active" : ""}
              onClick={() => changeView("places")}
            >
              <MapPin size={16} />
              Địa điểm
            </button>
            <button
              className={view === "products" ? "active" : ""}
              onClick={() => changeView("products")}
            >
              <Package size={16} />
              Sản phẩm
            </button>
            <button
              className={view === "tours" ? "active" : ""}
              onClick={() => changeView("tours")}
            >
              <RouteIcon size={16} />
              Tour
            </button>
          </div>
          <div className="explore-sidebar-scroll">
            <Suspense
              fallback={<p className="explore-loading">Đang tải nội dung…</p>}
            >
              {view === "tours" ? (
                <ToursPanel onRoute={setTourRoute} />
              ) : view === "products" ? (
                group ? (
                  <GroupPanel
                    key={group}
                    id={group}
                    page={page}
                    onPage={(n) => write({ page: String(n) })}
                    onBack={() => write({ group: undefined, page: undefined })}
                    onGroup={selectGroup}
                    onProduct={selectProduct}
                  />
                ) : (
                  <>
                    <div className="explore-section-title">
                      <div>
                        <span className="catalog-overline">
                          KHÁM PHÁ ĐẶC SẢN
                        </span>
                        <h1>
                          {keyword
                            ? `Kết quả cho “${keyword}”`
                            : "Mỗi đặc sản, một câu chuyện."}
                        </h1>
                        <p>{total || 0} sản phẩm từ các cơ sở địa phương</p>
                      </div>
                    </div>
                    {groups.isPending ? (
                      <p className="explore-loading">Đang tải nhóm đặc sản…</p>
                    ) : groups.error ? (
                      <p role="alert" className="explore-empty">
                        {groups.error.message}
                      </p>
                    ) : (
                      !!groups.data?.length && (
                        <section className="explore-groups">
                          <h2>Nhóm đặc sản</h2>
                          <GroupList
                            items={groups.data.filter(
                              (g) => keyword || !g.parentId
                            )}
                            onSelect={selectGroup}
                          />
                        </section>
                      )
                    )}
                    <section className="explore-products">
                      <h2>
                        {poi ? "Sản phẩm của cơ sở" : "Sản phẩm địa phương"}
                      </h2>
                      {products.isPending ? (
                        <p className="explore-loading">Đang tìm sản phẩm…</p>
                      ) : products.error ? (
                        <p className="explore-empty" role="alert">
                          {products.error.message}
                        </p>
                      ) : products.data?.items.length ? (
                        <>
                          <ProductList
                            items={products.data.items}
                            onSelect={selectProduct}
                          />
                          <Paging
                            page={page}
                            total={products.data.total}
                            size={12}
                            onPage={(n) => write({ page: String(n) })}
                          />
                        </>
                      ) : (
                        <div className="explore-empty">
                          <Package size={32} />
                          <h3>Chưa có sản phẩm phù hợp</h3>
                          <p>
                            Thử tên đặc sản khác hoặc chọn một nhóm sản phẩm.
                          </p>
                        </div>
                      )}
                    </section>
                  </>
                )
              ) : (
                <>
                  <div className="explore-section-title">
                    <div>
                      <span className="catalog-overline">
                        CHẠM OCOP · KHÁM PHÁ ĐÀ NẴNG
                      </span>
                      <h1>
                        {keyword
                          ? `Địa điểm cho “${keyword}”`
                          : "Bắt đầu từ một điểm chạm."}
                      </h1>
                      <p>
                        {places.isPending
                          ? "Đang tìm địa điểm…"
                          : `${total || 0} địa điểm trong dữ liệu OCOP GO`}
                      </p>
                    </div>
                    <button
                      title="Bộ lọc địa điểm"
                      onClick={() => {
                        setDraft(filters)
                        setFilterOpen(true)
                      }}
                    >
                      <SlidersHorizontal size={19} />
                    </button>
                  </div>
                  <div className="explore-local-filters">
                    <button onClick={locate}>
                      <LocateFixed size={14} />
                      Gần tôi
                    </button>
                    <span>
                      {searchRadius
                        ? `Trong ${searchRadius / 1000} km quanh bạn`
                        : "Khám phá trên bản đồ"}
                    </span>
                  </div>
                  {places.isPending ? (
                    <p className="explore-loading">Đang tải địa điểm…</p>
                  ) : places.error ? (
                    <div className="explore-empty">
                      <p role="alert">{places.error.message}</p>
                      <button onClick={() => void places.refetch()}>
                        Thử lại
                      </button>
                    </div>
                  ) : places.data?.items.length ? (
                    <>
                      {places.data.items.map((p) => (
                        <article
                          className={
                            "explore-place-row" +
                            (hovered === p.id ? " highlighted" : "")
                          }
                          key={p.id}
                          onMouseEnter={() => setHovered(p.id)}
                          onMouseLeave={() => setHovered(undefined)}
                          onTouchStart={() => setHovered(p.id)}
                        >
                          <Link
                            to={"/places/" + p.id}
                            state={{
                              returnTo: location.pathname + location.search,
                            }}
                          >
                            <Photo src={p.imageUrl} name={p.name} />
                            <div>
                              <span className="catalog-overline">
                                {p.categories[0]?.name || "Địa điểm địa phương"}
                              </span>
                              <h2>{p.name}</h2>
                              <div className="explore-rating">
                                <Star size={12} fill="currentColor" />
                                {p.ratingCount
                                  ? Number(p.ratingAverage).toFixed(1)
                                  : "Chưa có đánh giá"}
                                {p.distanceMeters != null && (
                                  <span>
                                    {" "}
                                    · {(p.distanceMeters / 1000).toFixed(1)} km
                                  </span>
                                )}
                              </div>
                              <p>{p.address}</p>
                            </div>
                          </Link>
                          <button
                            className="explore-save"
                            aria-label={
                              p.favorite ? "Bỏ lưu " + p.name : "Lưu " + p.name
                            }
                            onClick={() => save(p.id, p.favorite)}
                          >
                            <Bookmark
                              size={16}
                              fill={p.favorite ? "currentColor" : "none"}
                            />
                          </button>
                        </article>
                      ))}
                      <Paging
                        page={page}
                        total={places.data.total}
                        size={20}
                        onPage={(n) => write({ page: String(n) })}
                      />
                    </>
                  ) : (
                    <div className="explore-empty">
                      <MapPin size={32} />
                      <h3>Chưa tìm thấy địa điểm</h3>
                      <p>Thử thay đổi từ khóa hoặc vùng tìm kiếm.</p>
                      <button
                        onClick={() => {
                          setFilters({})
                          setInput("")
                          setBounds(undefined)
                          write({ keyword: undefined, page: undefined })
                        }}
                      >
                        Đặt lại tìm kiếm
                      </button>
                    </div>
                  )}
                </>
              )}
            </Suspense>
          </div>
          <footer className="explore-sidebar-footer">
            <Leaf size={12} />
            <span>Giá trị địa phương, hành trình của bạn.</span>
          </footer>
        </aside>
        <section className="explore-map" aria-label="Bản đồ khám phá OCOP">
          <Suspense
            fallback={<p className="explore-loading">Đang mở bản đồ…</p>}
          >
            <MapView
              fullPage
              markers={mapMarkers}
              hovered={hovered}
              selected={selectedProduct.data?.product.manufacturer.id}
              selectedPoint={
                selectedProduct.data?.product.manufacturer.lat != null
                  ? {
                      lat: selectedProduct.data.product.manufacturer.lat,
                      lng: selectedProduct.data.product.manufacturer.lng!,
                    }
                  : undefined
              }
              routePath={path}
              routeOriginName={tourRoute?.origin?.name}
              routeDestinationName={tourRoute?.destination?.name}
              location={position}
              onSelect={(id) =>
                navigate("/places/" + id, {
                  state: { returnTo: location.pathname + location.search },
                })
              }
              onBounds={setViewport}
              onLocate={locate}
            />
          </Suspense>
          <nav className="explore-map-nav" aria-label="Phân loại khám phá">
            <button
              onClick={() => {
                changeView("places")
                setFilters({})
              }}
            >
              <Compass size={16} />
              Tất cả
            </button>
            {options.data?.categories.slice(0, 4).map((c) => (
              <button
                className={filters.categoryIds?.includes(c.id) ? "active" : ""}
                key={c.id}
                onClick={() => {
                  changeView("places")
                  setFilters({ categoryIds: [c.id] })
                  setBounds(viewport)
                }}
              >
                <MapPin size={15} />
                {c.name}
              </button>
            ))}
            <button
              onClick={() => {
                if (user) setFavorites(true)
                else
                  navigate("/login", {
                    state: { from: location.pathname + location.search },
                  })
              }}
            >
              <Bookmark size={15} />
              Đã lưu
            </button>
          </nav>
          <button className="explore-area-search" onClick={findArea}>
            <Search size={14} />
            Tìm trong khu vực này
          </button>
          <button
            className="explore-mobile-toggle"
            onClick={() => setMobileList(!mobileList)}
          >
            {mobileList ? <MapPin size={16} /> : <ListFilter size={16} />}
            <span>{mobileList ? "Xem bản đồ" : "Xem danh sách"}</span>
          </button>
          {!!featured.data?.items.length && (
            <div className="explore-featured">
              <div className="explore-featured-title">
                <span>OCOP</span>
                <strong>
                  Sản phẩm
                  <br />
                  nổi bật
                </strong>
              </div>
              {featured.data.items.map((p) => (
                <button key={p.id} onClick={() => selectProduct(p.id)}>
                  <Photo src={p.imageUrl} name={p.name} />
                  <div>
                    <strong>{p.name}</strong>
                    <span>
                      {p.ocopStars ? `${p.ocopStars} sao OCOP` : p.groupName}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
          {tourRoute && (
            <div className="tour-route-overview">
              <RouteIcon size={18} />
              <strong>{tourRoute.duration?.text}</strong>
              <span>
                {tourRoute.distance?.text} · {tourRoute.waypoints?.length || 0}{" "}
                điểm dừng
              </span>
              <button
                onClick={() => setTourRoute(undefined)}
                aria-label="Đóng tuyến hành trình"
              >
                <X size={16} />
              </button>
            </div>
          )}
        </section>
        <Suspense fallback={null}>
          {product && (
            <ProductPanel
              key={product}
              id={product}
              onClose={() => write({ product: undefined })}
            />
          )}
        </Suspense>
      </main>
      <Suspense fallback={null}>
        {filterOpen && (
          <div className="explore-filter-overlay">
            <FilterSidebar
              options={options.data}
              draft={draft}
              onDraft={setDraft}
              onApply={() => {
                setFilters({ ...draft, page: "0" })
                setFilterOpen(false)
                write({ page: undefined })
              }}
              onReset={() => {
                setFilters({})
                setDraft({})
                setFilterOpen(false)
              }}
              open
              onClose={() => setFilterOpen(false)}
              busy={options.isPending}
            />
          </div>
        )}
        {favorites && user && (
          <PersonalPanel
            kind="favorites"
            userId={user.id}
            onClose={() => setFavorites(false)}
            onSelect={(id) => navigate("/places/" + id)}
          />
        )}
      </Suspense>
    </>
  )
}
