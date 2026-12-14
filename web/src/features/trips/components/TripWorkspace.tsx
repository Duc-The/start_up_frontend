import { lazy, Suspense, useEffect, useMemo, useState } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import { useMutation, useQuery } from "@tanstack/react-query"
import {
  ArrowLeft,
  ArrowDown,
  ArrowUp,
  CalendarDays,
  ChevronRight,
  Clock,
  Compass,
  GripVertical,
  EllipsisVertical,
  Leaf,
  MapPin,
  Plus,
  Search,
  Share,
  Sparkles,
  Star,
  Trash2,
  Wallet,
  Car,
  Bike,
  Footprints,
  Info,
  Ticket,
  MapPinOff,
  Megaphone,
} from "lucide-react"
import { hoursOn, priceLabel } from "../utils/stopInfo"
import { Toaster, toast } from "sonner"
import { tripApi } from "../api/tripApi"
import { useTripPlan } from "../hooks/useTripPlan"
import TripForm, { initialInput } from "./TripForm"
import type { TripInput, TripStop } from "../types"
import { homeApi } from "@/features/home/api/homeApi"
import { discoveryApi } from "@/features/discovery/api/discoveryApi"
import type { Tour } from "@/features/discovery/types"
import { poiApi } from "@/features/pois/api/poiApi"
import {
  directionsApi,
  type TravelMode,
} from "@/features/directions/api/directionsApi"
import { decodePolyline } from "@/features/home/utils/searchScope"
import { useDebounce } from "@/hooks/useDebounce"
import type { Marker } from "@/features/pois/types"
import "@/assets/styles/trips.css"
import TripRouteSearch from "./TripRouteSearch"
const MapView = lazy(() => import("@/features/home/components/MapView"))
const EMPTY_STOPS: TripStop[] = []

/** Visiting time that fits in one day; matches TripService.DAY_MINUTES on the server. */
const DAY_MINUTES = 480

/**
 * The Canva tour page: "Trending Tour" holds the tours an admin marked as featured, then every
 * tour is listed once by length. Empty groups are left out.
 */
function tourSections(tours: Tour[]) {
  const minutes = (t: Tour) => t.stops.reduce((n, s) => n + s.visitMinutes, 0)
  return [
    { title: "Trending Tour", tours: tours.filter((t) => t.featured) },
    {
      title: "One-day Tour",
      tours: tours.filter((t) => minutes(t) <= DAY_MINUTES),
    },
    {
      title: "Multi-day Tour",
      tours: tours.filter((t) => minutes(t) > DAY_MINUTES),
    },
  ].filter((s) => s.tours.length > 0)
}
const money = (n: number) => new Intl.NumberFormat("vi-VN").format(n) + " ₫"
function Photo({ src, name }: { src?: string; name: string }) {
  return (
    <div className="trip-photo">
      {src ? <img src={src} alt={name} loading="lazy" /> : <Leaf size={26} />}
    </div>
  )
}
export default function TripWorkspace() {
  const navigate = useNavigate(),
    location = useLocation()
  const stage =
    location.pathname === "/trip/new"
      ? "form"
      : location.pathname === "/trip/plan"
        ? "plan"
        : "home"
  const { plan, save, change } = useTripPlan()
  const [collapsed, setCollapsed] = useState(false)
  const [hovered, setHovered] = useState<string>()
  const [defaults, setDefaults] = useState<TripInput>(() => initialInput()),
    [day, setDay] = useState(0),
    [mode, setMode] = useState<TravelMode>("car"),
    [routeIndex, setRouteIndex] = useState(0),
    [mobileMap, setMobileMap] = useState(false),
    [selected, setSelected] = useState<string>(),
    [adding, setAdding] = useState(false),
    [addOpen, setAddOpen] = useState(false),
    [search, setSearch] = useState(""),
    [dragged, setDragged] = useState<number>()
  // Published tours from the database (Admin > Tour). Nothing is shown that is not stored there.
  // The plan is a snapshot kept in the browser: refresh each stop's photo, hours, prices, rating
  // and today's event from the server, keeping the order and visit time the user chose.
  const stopIds = useMemo(
    () => [...new Set((plan?.days || []).flatMap((d) => d.stops.map((s) => s.id)))],
    [plan?.days]
  )
  const stopDetails = useQuery({
    queryKey: ["trips", "stop-details", stopIds.join(",")],
    queryFn: ({ signal }) => tripApi.stops(stopIds.slice(0, 50), signal),
    enabled: stage === "plan" && stopIds.length > 0,
    staleTime: 60000,
  })
  useEffect(() => {
    const fresh = new Map((stopDetails.data || []).map((s) => [s.id, s]))
    if (!fresh.size) return
    const merge = (s: TripStop): TripStop => {
      const f = fresh.get(s.id)
      return f ? { ...f, visitMinutes: s.visitMinutes } : s
    }
    change((p) => {
      const days = p.days.map((d) => ({ ...d, stops: d.stops.map(merge) }))
      return JSON.stringify(days) === JSON.stringify(p.days) ? p : { ...p, days }
    })
    // change is recreated each render; the merge only needs new server data.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stopDetails.data])
  const tours = useQuery({
    queryKey: ["discovery", "tours"],
    queryFn: ({ signal }) => discoveryApi.tours(signal),
    staleTime: 60000,
  })
  const openTour = useMutation({
    mutationFn: (id: string) => tripApi.tour(id),
    onSuccess: (p) => {
      save(p)
      setDay(0)
      setRouteIndex(0)
      setSelected(undefined)
      navigate("/trip/plan")
      setMobileMap(false)
    },
    onError: (e) => toast.error(e.message),
  })
  const create = useMutation({
    mutationFn: tripApi.generate,
    onSuccess: (p) => {
      save(p)
      setDay(0)
      setRouteIndex(0)
      setSelected(undefined)
      navigate("/trip/plan")
      setMobileMap(false)
    },
  })
  const current =
      plan?.days[Math.min(day, Math.max(0, (plan?.days.length || 1) - 1))],
    stops = current?.stops || EMPTY_STOPS
  // Stops without coordinates stay in the list but are left off the map and the route.
  const located = useMemo(
    () =>
      stops.filter(
        (s): s is TripStop & { lat: number; lng: number } =>
          s.lat != null && s.lng != null
      ),
    [stops]
  )
  const points = useMemo(
    () => located.map((s) => ({ lat: s.lat, lng: s.lng })),
    [located]
  )
  const routeKey = JSON.stringify(points)
  const routes = useQuery({
    queryKey: ["trips", "directions", routeKey, mode],
    queryFn: ({ signal }) => directionsApi(points, mode, signal),
    enabled: stage === "plan" && points.length >= 2,
    staleTime: 300000,
    retry: 1,
  })
  const route =
    routes.data?.routes[
      Math.min(routeIndex, (routes.data?.routes.length || 1) - 1)
    ]
  const path = useMemo(() => {
    try {
      return route ? decodePolyline(route.overviewPolyline) : undefined
    } catch {
      return undefined
    }
  }, [route])
  const routeBadge = useMemo(
    () =>
      route?.duration && route.distance
        ? {
            duration:
              route.duration.value > 0
                ? Math.ceil(route.duration.value / 60) + " phút"
                : route.duration.text,
            distance:
              route.distance.value > 0
                ? (route.distance.value / 1000).toLocaleString("vi-VN", {
                    maximumFractionDigits: 1,
                  }) + " km"
                : route.distance.text,
          }
        : undefined,
    [route]
  )
  const markers: Marker[] = useMemo(
    () =>
      stage === "plan"
        ? stops.flatMap((s, i) =>
            s.lat != null && s.lng != null
              ? [
                  {
                    order: i + 1,
                    id: s.id,
                    name: s.name,
                    lat: s.lat,
                    lng: s.lng,
                    categories: [],
                  },
                ]
              : []
          )
        : [],
    [stage, stops]
  )
  const keyword = useDebounce(search)
  const suggestions = useQuery({
    queryKey: ["trips", "suggestions", keyword],
    queryFn: ({ signal }) => homeApi.suggestions(keyword, signal),
    enabled: addOpen && keyword.trim().length >= 2,
    staleTime: 30000,
  })
  function begin(days = 1) {
    setDefaults(initialInput(days))
    create.reset()
    navigate("/trip/new")
    setMobileMap(false)
  }
  function edit() {
    if (plan)
      setDefaults({
        destination: "Đà Nẵng",
        startDate: plan.startDate,
        endDate: plan.endDate,
        travelGroup: plan.travelGroup as TripInput["travelGroup"],
        budget: plan.budget,
        interests: plan.interests,
        notes: plan.notes,
      })
    create.reset()
    navigate("/trip/new")
  }
  function updateStops(fn: (s: TripStop[]) => TripStop[], index = day) {
    change((p) => ({
      ...p,
      days: p.days.map((d, i) =>
        i === index ? { ...d, stops: fn(d.stops) } : d
      ),
    }))
    setRouteIndex(0)
    setSelected(undefined)
  }
  function reorder(from: number, to: number) {
    if (from === to || to < 0 || to >= stops.length) return
    updateStops((list) => {
      const next = [...list]
      const [item] = next.splice(from, 1)
      next.splice(to, 0, item)
      return next
    })
  }
  async function add(id: string) {
    if (adding || stops.some((s) => s.id === id) || stops.length >= 7) return
    setAdding(true)
    const index = day
    try {
      const d = await poiApi.detail(id)
      if (d.lat == null || d.lng == null)
        throw new Error("Địa điểm này chưa có tọa độ.")
      const p = d.poi
      const stop: TripStop = {
        id: p.id,
        name: p.name,
        address: p.address,
        imageUrl: p.imageUrl,
        lat: d.lat,
        lng: d.lng,
        ratingAverage: p.ratingAverage,
        ratingCount: p.ratingCount,
        visitMinutes: 60,
        openingHours: d.openingHours,
        ticketPrices: d.info.ticketPrices,
        eventName: null,
      }
      updateStops(
        (list) =>
          list.length >= 7 || list.some((s) => s.id === id)
            ? list
            : [...list, stop],
        index
      )
      setSearch("")
      setAddOpen(false)
      toast.success("Đã thêm địa điểm và cập nhật lộ trình")
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setAdding(false)
    }
  }
  async function share() {
    if (!plan) return
    const text = [
      plan.title,
      `${plan.startDate} → ${plan.endDate}`,
      ...plan.days.flatMap((d) => [
        `Ngày ${d.number}:`,
        ...d.stops.map(
          (s, i) =>
            `${i + 1}. ${s.name} — ${new URL("/places/" + s.id, window.location.origin).toString()}`
        ),
      ]),
    ].join("\n")
    try {
      if (navigator.share) await navigator.share({ title: plan.title, text })
      else {
        await navigator.clipboard.writeText(text)
        toast.success("Đã sao chép lịch trình và liên kết địa điểm")
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError")
        toast.error("Chưa thể chia sẻ lịch trình")
    }
  }
  return (
    <>
      <Toaster richColors position="top-right" />
      <main
        className={
          "trip-app trip-stage-" +
          stage +
          (mobileMap ? " trip-show-map" : "") +
          (collapsed ? " trip-sidebar-collapsed" : "")
        }
      >
        <aside className="trip-sidebar" aria-label="Lên kế hoạch chuyến đi">
          {stage !== "plan" && (
            <button
              className="trip-search-bar"
              aria-label="Tìm kiếm chuyến đi"
              onClick={() => {
                if (stage !== "form") begin()
              }}
            >
              <Search size={17} />
              <span>Tìm kiếm...</span>
              <Sparkles size={16} />
            </button>
          )}
          <div className="trip-sidebar-content" key={stage}>
            {stage === "home" ? (
              <>
                {tours.isPending ? (
                  <p className="trip-empty" role="status">
                    Đang tải danh sách tour…
                  </p>
                ) : tours.error ? (
                  <div className="trip-empty" role="alert">
                    <p>{tours.error.message}</p>
                    <button onClick={() => void tours.refetch()}>
                      Thử lại
                    </button>
                  </div>
                ) : !tours.data?.length ? (
                  <div className="trip-empty">
                    <Compass size={32} />
                    <p>
                      Chưa có tour nào được đăng. Bấm ô Tìm kiếm ở trên để tự
                      tạo lịch trình từ các địa điểm trên bản đồ.
                    </p>
                  </div>
                ) : (
                  tourSections(tours.data).map((section) => (
                  <section className="trip-home-section" key={section.title}>
                    <h2>{section.title}</h2>
                    <div className="trip-tour-grid">
                      {section.tours.map((t) => {
                        const minutes = t.stops.reduce(
                          (n, s) => n + s.visitMinutes,
                          0
                        )
                        return (
                          <button
                            className="trip-tour-card"
                            key={t.id}
                            disabled={openTour.isPending}
                            aria-busy={
                              openTour.isPending && openTour.variables === t.id
                            }
                            onClick={() => openTour.mutate(t.id)}
                          >
                            <Photo
                              src={t.media.find((m) => m.type === "IMAGE")?.url}
                              name={t.name}
                            />
                            <span className="trip-card-days">
                              {t.stops.length} điểm dừng
                            </span>
                            <div>
                              <h3>{t.name}</h3>
                              <span>
                                {openTour.isPending &&
                                openTour.variables === t.id
                                  ? "Đang mở tour…"
                                  : minutes > 0
                                    ? "Khoảng " +
                                      (minutes >= 60
                                        ? Math.round((minutes / 60) * 10) / 10 +
                                          " giờ"
                                        : minutes + " phút") +
                                      " tham quan"
                                    : "Xem lộ trình trên bản đồ"}
                              </span>
                            </div>
                          </button>
                        )
                      })}
                    </div>
                  </section>
                  ))
                )}
              </>
            ) : stage === "form" ? (
              <TripForm
                key={JSON.stringify(defaults)}
                defaults={defaults}
                busy={create.isPending}
                error={create.error?.message}
                onSubmit={(v) => create.mutate(v)}
                onBack={() => navigate(plan ? "/trip/plan" : "/tours")}
              />
            ) : !plan ? (
              <div className="trip-empty">
                <Compass size={36} />
                <h1>Chưa có lịch trình</h1>
                <p>Tạo một chuyến đi để bắt đầu khám phá Đà Nẵng.</p>
                <button className="trip-create" onClick={() => begin()}>
                  Tạo lịch trình
                </button>
              </div>
            ) : (
              <>
                <div className="trip-plan-hero">
                  <Photo
                    src={
                      plan.coverUrl ||
                      plan.days.flatMap((d) => d.stops).find((s) => s.imageUrl)
                        ?.imageUrl
                    }
                    name={plan.title}
                  />
                  <button
                    className="trip-plan-back"
                    aria-label="Về danh sách tour"
                    onClick={() => navigate("/tours")}
                  >
                    <ArrowLeft size={19} />
                  </button>
                  <button
                    className="trip-plan-share"
                    aria-label="Chia sẻ lịch trình"
                    onClick={() => void share()}
                  >
                    <Share size={18} />
                  </button>
                  <div className="trip-plan-title">
                    <span>{plan.tourId ? "TOUR" : "HÀNH TRÌNH CỦA BẠN"}</span>
                    <h1>
                      {plan.tourId ? (
                        plan.title
                      ) : (
                        <>
                          Lịch trình
                          <br />
                          Đà Nẵng
                        </>
                      )}
                    </h1>
                  </div>
                </div>
                <div className="trip-plan-stats">
                  <div>
                    <CalendarDays size={16} />
                    <span>
                      Thời gian
                      <strong>
                        {plan.days.length}N{Math.max(0, plan.days.length - 1)}Đ
                      </strong>
                    </span>
                  </div>
                  <div>
                    <MapPin size={16} />
                    <span>
                      Điểm đến
                      <strong>
                        {plan.days.reduce((n, d) => n + d.stops.length, 0)} điểm
                      </strong>
                    </span>
                  </div>
                  {!plan.tourId && (
                    <div>
                      <Wallet size={16} />
                      <span>
                        Ngân sách đặt<strong>{money(plan.budget)}</strong>
                      </span>
                    </div>
                  )}
                </div>
                <div
                  className="trip-day-tabs"
                  role="tablist"
                  aria-label="Ngày trong lịch trình"
                >
                  {plan.days.map((d, i) => (
                    <button
                      role="tab"
                      aria-selected={day === i}
                      key={d.number}
                      className={day === i ? "selected" : ""}
                      onClick={() => {
                        setDay(i)
                        setRouteIndex(0)
                        setSelected(undefined)
                        setAddOpen(false)
                      }}
                    >
                      <strong>Ngày {d.number}</strong>
                      <span>
                        {new Date(d.date + "T00:00:00").toLocaleDateString(
                          "vi-VN",
                          { day: "2-digit", month: "2-digit" }
                        )}
                      </span>
                    </button>
                  ))}
                </div>
                <ol className="trip-stop-list">
                  {stops.map((s, i) => (
                    <li
                      key={s.id}
                      draggable
                      onDragStart={() => setDragged(i)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault()
                        if (dragged != null) reorder(dragged, i)
                        setDragged(undefined)
                      }}
                      onDragEnd={() => setDragged(undefined)}
                      className={selected === s.id ? "selected" : ""}
                      onMouseEnter={() => setHovered(s.id)}
                      onMouseLeave={() => setHovered(undefined)}
                    >
                      <div className="trip-stop-rail">
                        <GripVertical size={15} />
                        <b>{i + 1}</b>
                      </div>
                      <article>
                        <button
                          className="trip-stop-main"
                          onClick={() => setSelected(s.id)}
                        >
                          <Photo src={s.imageUrl} name={s.name} />
                          <div>
                            <h2>{s.name}</h2>
                            {s.ratingCount > 0 && (
                              <span className="trip-stop-rating">
                                <Star size={11} fill="currentColor" />
                                {Number(s.ratingAverage).toFixed(1)}{" "}
                                <small>({s.ratingCount})</small>
                              </span>
                            )}
                            <p className="trip-stop-address">{s.address}</p>
                            <span className="trip-stop-time">
                              <Clock size={12} />
                              {(current &&
                                hoursOn(s.openingHours, current.date)) ||
                                "Ghé khoảng " + s.visitMinutes + " phút"}
                            </span>
                            {priceLabel(s.ticketPrices) && (
                              <span className="trip-stop-meta">
                                <Ticket size={12} />
                                {priceLabel(s.ticketPrices)}
                              </span>
                            )}
                            {s.lat == null && (
                              <span className="trip-stop-meta">
                                <MapPinOff size={12} />
                                Chưa có vị trí trên bản đồ
                              </span>
                            )}
                            {s.eventName && (
                              <span className="trip-stop-event">
                                <Megaphone size={12} />
                                {s.eventName} đang diễn ra
                              </span>
                            )}
                          </div>
                        </button>
                        <details className="trip-stop-actions">
                          <summary aria-label={"Thao tác với " + s.name}>
                            <EllipsisVertical size={14} />
                          </summary>
                          <div className="trip-stop-menu">
                            <Link
                              to={"/places/" + s.id}
                              state={{ returnTo: "/trip/plan" }}
                            >
                              Xem chi tiết
                              <ChevronRight size={12} />
                            </Link>
                            <button
                              disabled={i === 0}
                              onClick={() => reorder(i, i - 1)}
                              aria-label={"Đưa lên: " + s.name}
                            >
                              <ArrowUp size={13} />
                            </button>
                            <button
                              disabled={i === stops.length - 1}
                              onClick={() => reorder(i, i + 1)}
                              aria-label={"Đưa xuống: " + s.name}
                            >
                              <ArrowDown size={13} />
                            </button>
                            <button
                              onClick={() =>
                                updateStops((list) =>
                                  list.filter((p) => p.id !== s.id)
                                )
                              }
                              aria-label={"Xóa: " + s.name}
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </details>
                        <Link
                          className="trip-stop-detail"
                          to={"/places/" + s.id}
                          state={{ returnTo: "/trip/plan" }}
                          aria-label={"Xem chi tiết " + s.name}
                        >
                          <ChevronRight size={18} />
                        </Link>
                      </article>
                    </li>
                  ))}
                </ol>
                {!stops.length && (
                  <p className="trip-empty">
                    Ngày này chưa có điểm đến. Thêm địa điểm để tạo tuyến đường.
                  </p>
                )}
                {stops.length < 7 && (
                  <div className="trip-add-area">
                    <button
                      className="trip-create trip-add-button"
                      onClick={() => setAddOpen(!addOpen)}
                    >
                      <Plus size={18} />
                      Thêm địa điểm
                    </button>
                    {addOpen && (
                      <div className="trip-add-search">
                        <label>
                          <Search size={16} />
                          <input
                            autoFocus
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Tìm địa điểm trong hệ thống…"
                            aria-label="Tìm điểm dừng mới"
                          />
                        </label>
                        {keyword.trim().length < 2 ? (
                          <p>Nhập ít nhất 2 ký tự.</p>
                        ) : suggestions.isPending ? (
                          <p>Đang tìm địa điểm…</p>
                        ) : suggestions.error ? (
                          <p role="alert">{suggestions.error.message}</p>
                        ) : (
                          <>
                            {suggestions.data
                              ?.filter(
                                (s) =>
                                  s.type === "POI" &&
                                  !stops.some((p) => p.id === s.id)
                              )
                              .map((s) => (
                                <button
                                  disabled={adding}
                                  key={s.id}
                                  onClick={() => void add(s.id)}
                                >
                                  <MapPin size={14} />
                                  {s.name}
                                  <Plus size={14} />
                                </button>
                              ))}
                            {!suggestions.data?.some(
                              (s) =>
                                s.type === "POI" &&
                                !stops.some((p) => p.id === s.id)
                            ) && <p>Chưa có điểm phù hợp. Thử từ khóa khác.</p>}
                          </>
                        )}
                      </div>
                    )}
                  </div>
                )}
                <details className="trip-plan-utilities">
                  <summary>Tùy chỉnh lịch trình</summary>
                  {!plan.tourId && (
                    <button className="trip-edit-needs" onClick={edit}>
                      Sửa nhu cầu chuyến đi
                    </button>
                  )}
                  <div className="trip-mode-tabs" aria-label="Phương tiện">
                    {(
                      [
                        { id: "car", name: "Ô tô", icon: Car },
                        { id: "motorcycle", name: "Xe máy", icon: Bike },
                        { id: "foot", name: "Đi bộ", icon: Footprints },
                      ] as const
                    ).map((x) => (
                      <button
                        key={x.id}
                        aria-pressed={mode === x.id}
                        className={mode === x.id ? "selected" : ""}
                        onClick={() => {
                          setMode(x.id)
                          setRouteIndex(0)
                        }}
                      >
                        <x.icon size={15} />
                        {x.name}
                      </button>
                    ))}
                  </div>
                  <section className="trip-day-route">
                    <h2>
                      <Compass size={17} />
                      Di chuyển ngày {day + 1}
                    </h2>
                    {points.length < 2 ? (
                      <p>Thêm ít nhất 2 địa điểm để tính đường đi.</p>
                    ) : routes.isPending ? (
                      <p role="status">Đang tính đường thực tế bằng Map4D…</p>
                    ) : routes.error ? (
                      <div role="alert">
                        <p>{routes.error.message}</p>
                        <button onClick={() => void routes.refetch()}>
                          Thử tính đường lại
                        </button>
                      </div>
                    ) : (
                      routes.data?.routes.map((r, i) => (
                        <button
                          className={routeIndex === i ? "selected" : ""}
                          key={i}
                          onClick={() => setRouteIndex(i)}
                        >
                          <strong>
                            {r.duration?.text} · {r.distance?.text}
                          </strong>
                          <span>{r.summary || "Tuyến đường " + (i + 1)}</span>
                        </button>
                      ))
                    )}
                    <small>
                      Thời gian di chuyển và tham quan là hai phần riêng. Kiểm
                      tra giờ hoạt động tại từng địa điểm trước khi đi.
                    </small>
                  </section>
                  <details className="trip-plan-notes">
                    <summary>
                      <Info size={15} />
                      Lưu ý cho hành trình
                    </summary>
                    {plan.warnings.map((w, i) => (
                      <p key={i}>{w}</p>
                    ))}
                    {plan.notes && (
                      <p>
                        <b>Ghi chú của bạn:</b> {plan.notes}
                      </p>
                    )}
                  </details>
                </details>
              </>
            )}
          </div>
        </aside>
        <section className="trip-map" aria-label="Bản đồ hành trình">
          <Suspense
            fallback={<p className="trip-map-status">Đang mở bản đồ…</p>}
          >
            <MapView
              fullPage
              markers={markers}
              showRouteMarkers
              hovered={hovered}
              selected={selected}
              selectedPoint={
                selected
                  ? located.find((s) => s.id === selected)
                  : stage === "plan"
                    ? located[0]
                    : undefined
              }
              routePath={stage === "plan" ? path : undefined}
              routeColor="#3424e9"
              routeBadge={stage === "plan" ? routeBadge : undefined}
              routeOriginName={stage === "plan" ? stops[0]?.name : undefined}
              routeEnds={stage !== "plan"}
              routeDestinationName={
                stage === "plan" ? stops.at(-1)?.name : undefined
              }
              onSelect={(id) =>
                navigate("/places/" + id, {
                  state: { returnTo: stage === "plan" ? "/trip/plan" : "/" },
                })
              }
              onBounds={() => {}}
              onLocate={() =>
                toast.info(
                  "Chọn địa điểm trong lịch trình để xem vị trí. Chức năng chỉ đường tại trang chi tiết hỗ trợ GPS."
                )
              }
            />
          </Suspense>
          {stage === "plan" && (
            <TripRouteSearch
              path={path}
              onSelect={(id) =>
                navigate("/places/" + id, { state: { returnTo: "/trip/plan" } })
              }
            />
          )}
          <button
            className="trip-collapse"
            aria-label={
              collapsed ? "Mở danh sách tour" : "Thu gọn danh sách tour"
            }
            onClick={() => setCollapsed(!collapsed)}
          >
            <ChevronRight
              size={17}
              style={{ transform: collapsed ? undefined : "rotate(180deg)" }}
            />
          </button>
          <button
            className="trip-mobile-switch"
            onClick={() => setMobileMap(!mobileMap)}
          >
            {mobileMap ? (
              <>
                <ArrowLeft size={15} />
                Xem lịch trình
              </>
            ) : (
              <>
                <MapPin size={15} />
                Xem bản đồ
              </>
            )}
          </button>
        </section>
      </main>
    </>
  )
}
