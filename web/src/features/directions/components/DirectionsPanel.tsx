import { hasNoRoute } from "../utils/routeAvailability"
import { routePlaceOptions } from "../utils/routePlaceOptions"
import { CarFrontIcon, WalkingIcon } from "./DirectionIcons"
import { useEffect, useMemo, useState } from "react"
import { useQuery, useQueries } from "@tanstack/react-query"
import { Select, ConfigProvider } from "antd"
import {
  ArrowDownUp,
  Motorbike,
  CirclePlus,
  ChevronDown,
  X,
  LocateFixed,
  Navigation,
  MapPin,
  Circle,
  RefreshCw,
} from "lucide-react"
import { placeSearchApi } from "../api/placeSearchApi"
import { poiApi } from "@/features/pois/api/poiApi"
import { useDebounce } from "@/hooks/useDebounce"
import type { Position } from "@/lib/map4d"
import type { Detail } from "@/features/pois/types"
import type { RecentPlace } from "@/features/home/utils/searchScope"
import {
  directionsApi,
  travelModeLabels,
  type TravelMode,
  type Route,
} from "../api/directionsApi"
import { antdTheme } from "@/lib/antdTheme"
import { toast } from "sonner"
export interface RoutePoint extends Position {
  id: string
  name: string
}
const gpsId = "current-location"
const EMPTY_ROUTES: Route[] = []
const modes = [
  { id: "car", name: "Ô tô", Icon: CarFrontIcon },
  { id: "motorcycle", name: "Xe máy", Icon: Motorbike },
  { id: "foot", name: "Đi bộ", Icon: WalkingIcon },
] as const
const minutes = (r: Route) =>
  Math.max(
    1,
    Math.ceil(
      (r.duration?.value ??
        r.legs.reduce((sum, l) => sum + l.duration.value, 0)) / 60
    )
  ) + " phút"
const distance = (r: Route) =>
  (
    (r.distance?.value ??
      r.legs.reduce((sum, l) => sum + l.distance.value, 0)) / 1000
  ).toLocaleString("vi-VN", { maximumFractionDigits: 1 }) + " km"
function PlacePicker({
  label,
  value,
  onChange,
  position,
  onLocate,
}: {
  label: string
  value?: RoutePoint
  onChange: (p?: RoutePoint) => void
  position?: Position
  onLocate: () => void
}) {
  const [text, setText] = useState("")
  const keyword = useDebounce(text)
  const [resolving, setResolving] = useState(false)
  const suggestions = useQuery({
    queryKey: ["route-suggestions", keyword, position?.lat, position?.lng],
    queryFn: ({ signal }) => placeSearchApi(keyword, position, signal),
    enabled: keyword.trim().length >= 2,
    staleTime: 30000,
  })
  const isOrigin = label === "Điểm đi"
  const currentSearch = text.trim() === keyword.trim()
  const searching = !currentSearch || suggestions.isFetching
  const options = routePlaceOptions(
    text,
    isOrigin,
    currentSearch
      ? (suggestions.data?.items || []).map((p) => ({ ...p, type: "POI" }))
      : [],
    value
  )
  async function choose(id?: string) {
    setText("")
    if (!id) {
      onChange(undefined)
      return
    }
    if (id === gpsId) {
      if (position)
        onChange({ ...position, id: gpsId, name: "Vị trí hiện tại" })
      else onLocate()
      return
    }
    setResolving(true)
    try {
      const place = suggestions.data?.items.find((p) => p.id === id)
      if (place) {
        onChange({
          id: place.id,
          name: place.name,
          lat: place.lat,
          lng: place.lng,
        })
      } else if (value?.id === id) {
        onChange(value)
      } else {
        throw new Error(
          "Kết quả tìm kiếm đã thay đổi. Vui lòng tìm và chọn lại địa chỉ."
        )
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Chưa tải được địa điểm")
    } finally {
      setResolving(false)
    }
  }
  return (
    <div
      className={
        "route-field " +
        (isOrigin
          ? "is-origin"
          : label === "Điểm đến"
            ? "is-target"
            : "is-stop")
      }
    >
      <label>{label}</label>
      <span className="route-field-symbol">
        {isOrigin ? <Circle size={11} /> : <MapPin size={13} />}
      </span>
      <div>
        <Select
          aria-label={label}
          value={value?.id}
          options={options}
          optionRender={(option) => {
            const place = suggestions.data?.items.find(
              (p) => p.id === option.value
            )
            return place ? (
              <span className="route-place-suggestion">
                <strong>{place.name}</strong>
                <small>{place.address}</small>
                <small>
                  {place.source === "MAP4D" ? "Map4D" : "Địa điểm OCOP GO"}
                </small>
              </span>
            ) : (
              option.label
            )
          }}
          defaultActiveFirstOption={false}
          labelRender={() => value?.name || ""}
          allowClear
          loading={searching || resolving}
          placeholder={
            isOrigin
              ? "Vị trí của bạn hoặc chọn điểm đi"
              : "Tìm địa điểm hoặc địa chỉ…"
          }
          showSearch={{ filterOption: false, onSearch: setText }}
          onBlur={() => setText("")}
          onChange={(id) => void choose(id)}
          notFoundContent={
            searching
              ? "Đang tìm địa điểm…"
              : suggestions.error
                ? "Chưa tải được gợi ý"
                : text.length < 2
                  ? "Nhập ít nhất 2 ký tự"
                  : "Không tìm thấy địa chỉ trong hệ thống hoặc Map4D. Hãy thử tên hoặc địa chỉ cụ thể hơn."
          }
        />
        {isOrigin && (
          <button
            className="route-locate"
            title="Dùng vị trí hiện tại"
            aria-label="Dùng vị trí hiện tại làm điểm đi"
            onClick={onLocate}
          >
            <LocateFixed size={14} />
          </button>
        )}
      </div>
    </div>
  )
}
export default function DirectionsPanel({
  destination,
  position,
  onLocate,
  onClose,
  recent,
  onClearRecent,
  onRoute,
  initialRoute,
  onStart,
  onAlternatives,
}: {
  destination?: Detail
  position?: Position
  onLocate: () => void
  onClose: () => void
  recent: RecentPlace[]
  onClearRecent: (id?: string) => void
  initialRoute?: Route
  onStart?: (r: Route) => void
  onAlternatives?: (routes: Route[]) => void
  onRoute: (r?: Route) => void
}) {
  const [origin, setOrigin] = useState<RoutePoint | undefined>(
    initialRoute?.origin ||
      (position
        ? { ...position, id: gpsId, name: "Vị trí hiện tại" }
        : undefined)
  )
  const [useGps, setUseGps] = useState(
    !initialRoute?.origin || initialRoute.origin.id === gpsId
  )
  const currentOrigin = useMemo(
    () =>
      useGps && position
        ? { ...position, id: gpsId, name: "Vị trí hiện tại" }
        : origin,
    [useGps, position, origin]
  )
  const [target, setTarget] = useState<RoutePoint | undefined>(
    initialRoute?.destination ||
      (destination?.lat != null && destination.lng != null
        ? {
            id: destination.poi.id,
            name: destination.poi.name,
            lat: destination.lat,
            lng: destination.lng,
          }
        : undefined)
  )
  const [stops, setStops] = useState<(RoutePoint | undefined)[]>(
    initialRoute?.waypoints || []
  )
  const [mode, setMode] = useState<TravelMode>(
      initialRoute?.travelMode || "car"
    ),
    [active, setActive] = useState(0),
    [detailsOpen, setDetailsOpen] = useState(false)
  const request = useMemo(
    () =>
      currentOrigin && target && stops.every((p): p is RoutePoint => !!p)
        ? { points: [currentOrigin, ...stops, target], mode }
        : undefined,
    [currentOrigin, target, stops, mode]
  )
  // Check each API-supported mode for these exact points, reusing the route cache.
  // A provider/network failure is unknown, not evidence that a vehicle is forbidden.
  const modeResults = useQueries({
    queries: modes.map(({ id }) => ({
      queryKey: ["directions", { points: request?.points || [], mode: id }],
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        directionsApi(request!.points, id, signal),
      enabled: !!request,
      staleTime: 60000,
      retry: false,
    })),
  })
  const unavailable = (index: number) => hasNoRoute(modeResults[index])
  const preferredIndex = modes.findIndex((m) => m.id === mode)
  const firstValid = modeResults.findIndex((r) => !!r.data?.routes.length)
  const selectedIndex =
    unavailable(preferredIndex) && firstValid >= 0 ? firstValid : preferredIndex
  const effectiveMode = modes[selectedIndex].id
  const result = modeResults[selectedIndex]
  const activeIndex = Math.min(
    active,
    Math.max(0, (result.data?.routes.length || 1) - 1)
  )
  const picked = result.data?.routes[activeIndex]
  const selectedRoute = useMemo(
    () =>
      picked && request
        ? {
            ...picked,
            travelMode: effectiveMode,
            origin: request.points[0],
            destination: request.points.at(-1),
            waypoints: request.points.slice(1, -1),
          }
        : undefined,
    [picked, request, effectiveMode]
  )
  useEffect(() => onRoute(selectedRoute), [selectedRoute, onRoute])
  useEffect(
    () => onAlternatives?.(result.data?.routes || EMPTY_ROUTES),
    [result.data, onAlternatives]
  )
  function changed() {
    setActive(0)
    setDetailsOpen(false)
    onRoute(undefined)
  }
  function locateOrigin() {
    setUseGps(true)
    setOrigin(undefined)
    changed()
    onLocate()
  }
  async function chooseRecent(id: string) {
    try {
      if (id.startsWith("map4d:")) {
        const saved = recent.find((p) => p.id === id)
        if (
          !saved ||
          saved.lat == null ||
          saved.lng == null ||
          !Number.isFinite(saved.lat) ||
          !Number.isFinite(saved.lng)
        ) {
          throw new Error("Vui lòng tìm lại địa chỉ này để cập nhật tọa độ.")
        }
        setTarget({ id, name: saved.name, lat: saved.lat, lng: saved.lng })
        changed()
        return
      }
      const d = await poiApi.detail(id)
      if (d.lat == null || d.lng == null)
        throw new Error("Địa điểm chưa có tọa độ để chỉ đường.")
      setTarget({ id, name: d.poi.name, lat: d.lat, lng: d.lng })
      changed()
    } catch (e) {
      toast.error((e as Error).message)
    }
  }
  return (
    <ConfigProvider theme={antdTheme}>
      <aside className="directions-panel" aria-label="Chỉ đường">
        <div className="directions-editor">
          <header className="directions-transport-header">
            <div className="travel-modes" aria-label="Phương tiện di chuyển">
              {modes.map(
                ({ id, name, Icon }, index) =>
                  !unavailable(index) && (
                    <button
                      key={id}
                      className={effectiveMode === id ? "active" : ""}
                      title={name}
                      aria-label={name}
                      aria-pressed={effectiveMode === id}
                      onClick={() => {
                        setMode(id)
                        changed()
                      }}
                    >
                      <span>
                        <Icon size={20} />
                      </span>
                      <small>
                        {modeResults[index].data?.routes[0]
                          ? minutes(modeResults[index].data.routes[0])
                          : modeResults[index].isFetching
                            ? "…"
                            : "—"}
                      </small>
                    </button>
                  )
              )}
            </div>
            <button
              className="directions-close"
              onClick={onClose}
              aria-label="Đóng chỉ đường"
            >
              <X size={21} />
            </button>
          </header>
          <div className="route-point-list">
            <PlacePicker
              label="Điểm đi"
              value={currentOrigin}
              position={position}
              onLocate={locateOrigin}
              onChange={(p) => {
                setUseGps(p?.id === gpsId)
                setOrigin(p)
                changed()
              }}
            />
            {stops.map((p, i) => (
              <div className="route-stop" key={i}>
                <PlacePicker
                  label={"Điểm dừng " + (i + 1)}
                  value={p}
                  position={position}
                  onLocate={onLocate}
                  onChange={(next) => {
                    setStops(stops.map((v, n) => (n === i ? next : v)))
                    changed()
                  }}
                />
                <button
                  className="route-remove-stop"
                  aria-label={"Xóa điểm dừng " + (i + 1)}
                  onClick={() => {
                    setStops(stops.filter((_, n) => n !== i))
                    changed()
                  }}
                >
                  <X size={13} />
                </button>
              </div>
            ))}
            <PlacePicker
              label="Điểm đến"
              value={target}
              position={position}
              onLocate={onLocate}
              onChange={(p) => {
                setTarget(p)
                changed()
              }}
            />
            <button
              className="route-swap"
              aria-label="Đổi điểm đi và điểm đến"
              title="Đổi điểm đi và điểm đến"
              onClick={() => {
                setOrigin(target)
                setUseGps(target?.id === gpsId)
                setTarget(currentOrigin)
                setStops([...stops].reverse())
                changed()
              }}
            >
              <ArrowDownUp size={16} />
            </button>
          </div>
          <button
            className="route-add-stop"
            disabled={stops.length >= 5}
            onClick={() => {
              setStops([...stops, undefined])
              changed()
            }}
          >
            <CirclePlus size={20} strokeWidth={2} />
            <span>Thêm điểm dừng</span>
          </button>
          <div className="route-preferences">
            <span>
              Khởi hành ngay bây giờ
              <ChevronDown size={12} fill="currentColor" strokeWidth={0} />
            </span>
            <details>
              <summary>Tùy chọn</summary>
              <div className="route-preference-menu">
                <button
                  onClick={() => void result.refetch()}
                  disabled={!request || result.isFetching}
                >
                  <RefreshCw size={13} />
                  Tính lại tuyến đường
                </button>
                <label>
                  <input
                    type="checkbox"
                    checked={detailsOpen}
                    onChange={(e) => setDetailsOpen(e.target.checked)}
                  />
                  Hiển thị hướng dẫn chi tiết
                </label>
              </div>
            </details>
          </div>
        </div>
        {result.isFetching && (
          <p className="route-loading" role="status">
            Đang tìm tuyến đường…
          </p>
        )}
        {result.error && (
          <div className="route-error" role="alert">
            <p>{result.error.message}</p>
            <button onClick={() => void result.refetch()}>Thử lại</button>
          </div>
        )}
        {result.data && request && (
          <div className="route-results" aria-label="Các tuyến đường">
            {result.data.routes.map((r, i) => (
              <article
                className={
                  "route-option" + (activeIndex === i ? " active" : "")
                }
                key={i}
              >
                <button
                  className="route-option-select"
                  onClick={() => setActive(i)}
                  aria-pressed={activeIndex === i}
                >
                  <span className="route-option-icon">
                    {effectiveMode === "foot" ? (
                      <WalkingIcon size={17} />
                    ) : effectiveMode === "motorcycle" ? (
                      <Motorbike size={17} />
                    ) : (
                      <CarFrontIcon size={17} />
                    )}
                  </span>
                  <span className="route-option-description">
                    <strong>
                      {r.summary
                        ? "Qua " + r.summary
                        : "Tuyến đường " + (i + 1)}
                    </strong>
                    {activeIndex === i && (
                      <small>
                        {travelModeLabels[effectiveMode]} · Thời gian di chuyển
                        dự kiến
                      </small>
                    )}
                  </span>
                  <span className="route-option-measures">
                    <strong>{minutes(r)}</strong>
                    <small>{distance(r)}</small>
                  </span>
                </button>
                {activeIndex === i && (
                  <button
                    className="route-details-link"
                    onClick={() => setDetailsOpen(!detailsOpen)}
                    aria-expanded={detailsOpen}
                  >
                    {detailsOpen ? "Thu gọn" : "Chi tiết"}
                  </button>
                )}
              </article>
            ))}
            {detailsOpen && picked && (
              <div className="route-detail-body">
                {onStart && selectedRoute && (
                  <button
                    className="navigation-start-panel"
                    onClick={() => onStart(selectedRoute)}
                  >
                    <Navigation size={15} />
                    Bắt đầu dẫn đường
                  </button>
                )}
                <ol className="route-steps">
                  {picked.legs
                    .flatMap((l) => l.steps || [])
                    .map((step, i) => (
                      <li key={i}>
                        <span>
                          {(
                            step.htmlInstructions ||
                            step.streetName ||
                            "Tiếp tục di chuyển"
                          ).replace(/<[^>]*>/g, " ")}
                        </span>
                        <small>{step.distance?.text}</small>
                      </li>
                    ))}
                </ol>
              </div>
            )}
          </div>
        )}
        {!request && (
          <div className="route-recent">
            <header>
              <h3>Địa điểm gần đây</h3>
              {recent.length > 0 && (
                <button onClick={() => onClearRecent()}>Xóa hết</button>
              )}
            </header>
            {recent.length ? (
              recent.map((p) => (
                <div key={p.id}>
                  <button onClick={() => void chooseRecent(p.id)}>
                    <MapPin size={14} />
                    {p.name}
                  </button>
                  <button
                    aria-label={"Xóa lịch sử " + p.name}
                    onClick={() => onClearRecent(p.id)}
                  >
                    <X size={13} />
                  </button>
                </div>
              ))
            ) : (
              <p>Chọn điểm đi để xem đường đến địa điểm.</p>
            )}
          </div>
        )}
      </aside>
    </ConfigProvider>
  )
}
