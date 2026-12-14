import { useQuery } from "@tanstack/react-query"
import { useState } from "react"
import { Clock, MapPin, Route as RouteIcon, Plus, X } from "lucide-react"
import { Link } from "react-router-dom"
import { discoveryApi } from "../api/discoveryApi"
import { homeApi } from "@/features/home/api/homeApi"
import { poiApi } from "@/features/pois/api/poiApi"
import {
  directionsApi,
  type RouteLocation,
  type Route,
} from "@/features/directions/api/directionsApi"
import { useDebounce } from "@/hooks/useDebounce"
import { Photo } from "./CatalogParts"
import type { Tour } from "../types"
export default function ToursPanel({
  onRoute,
}: {
  onRoute: (r?: Route) => void
}) {
  const query = useQuery({
    queryKey: ["discovery", "tours"],
    queryFn: ({ signal }) => discoveryApi.tours(signal),
    staleTime: 30000,
  })
  const [selected, setSelected] = useState<Tour>(),
    [points, setPoints] = useState<RouteLocation[]>([]),
    [text, setText] = useState("")
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("")
  const keyword = useDebounce(text)
  const suggestions = useQuery({
    queryKey: ["tour-suggestions", keyword],
    queryFn: ({ signal }) => homeApi.suggestions(keyword, signal),
    enabled: keyword.length >= 2,
  })
  async function add(id: string) {
    setError("")
    try {
      const d = await poiApi.detail(id)
      if (d.lat == null || d.lng == null)
        throw new Error("Địa điểm chưa có tọa độ.")
      setPoints((p) => [
        ...p,
        { id, name: d.poi.name, lat: d.lat!, lng: d.lng! },
      ])
      setText("")
      onRoute(undefined)
    } catch (e) {
      setError((e as Error).message)
    }
  }
  async function route() {
    setBusy(true)
    setError("")
    try {
      const data = await directionsApi(points, "car")
      onRoute({
        ...data.routes[0],
        travelMode: "car",
        origin: points[0],
        destination: points.at(-1),
        waypoints: points.slice(1, -1),
      })
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  function select(t: Tour) {
    setSelected(t)
    onRoute(undefined)
    setPoints(
      t.stops
        .filter((s) => s.place.lat != null && s.place.lng != null)
        .map((s) => ({ ...s.place, lat: s.place.lat!, lng: s.place.lng! }))
    )
    setError("")
  }
  return (
    <div className="tours-panel">
      <span className="catalog-overline">HÀNH TRÌNH ĐÀ NẴNG</span>
      <h1>{selected?.name || "Chạm điểm đến. Kết nối hành trình."}</h1>
      <p>
        {selected?.description ||
          "Chọn tour đã được công bố hoặc tự ghép những địa điểm bạn muốn khám phá."}
      </p>
      <section className="itinerary-builder">
        <h2>
          <RouteIcon size={18} />
          Hành trình của bạn
        </h2>
        {points.map((p, i) => (
          <div className="itinerary-stop" key={p.id + ":" + i}>
            <b>{i + 1}</b>
            <Link to={"/places/" + p.id}>{p.name}</Link>
            <button
              aria-label={"Xóa điểm dừng " + p.name}
              onClick={() => {
                setPoints(points.filter((_, n) => n !== i))
                onRoute(undefined)
              }}
            >
              <X size={15} />
            </button>
          </div>
        ))}
        {points.length < 7 && (
          <>
            <label className="itinerary-search">
              <Plus size={15} />
              <input
                placeholder="Tìm và thêm địa điểm…"
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
            </label>
            {text.length >= 2 && (
              <div className="itinerary-suggestions">
                {suggestions.data
                  ?.filter(
                    (s) =>
                      s.type === "POI" && !points.some((p) => p.id === s.id)
                  )
                  .map((s) => (
                    <button key={s.id} onClick={() => void add(s.id)}>
                      <MapPin size={14} />
                      {s.name}
                    </button>
                  ))}
              </div>
            )}
          </>
        )}
        {error && (
          <p className="itinerary-error" role="alert">
            {error}
          </p>
        )}
        <button
          className="explore-primary"
          disabled={points.length < 2 || busy}
          onClick={() => void route()}
        >
          <RouteIcon size={16} />
          {busy ? "Đang tính lộ trình…" : "Xem tuyến hành trình"}
        </button>
        <small>Giữ thứ tự điểm dừng đã chọn · Tối đa 7 địa điểm</small>
      </section>
      <h2>Tour được đề xuất</h2>
      {query.isPending ? (
        <p>Đang tải tour…</p>
      ) : query.error ? (
        <p role="alert">{query.error.message}</p>
      ) : query.data?.length ? (
        query.data.map((t) => (
          <button className="tour-card" key={t.id} onClick={() => select(t)}>
            <Photo
              src={t.media.find((m) => m.type === "IMAGE")?.url}
              name={t.name}
            />
            <div>
              <h3>{t.name}</h3>
              <span>
                <MapPin size={13} />
                {t.stops.length} điểm đến
              </span>
              <span>
                <Clock size={13} />
                {t.stops.reduce((n, s) => n + s.visitMinutes, 0)} phút tham quan
              </span>
            </div>
          </button>
        ))
      ) : (
        <p className="explore-empty">
          Chưa có tour được công bố. Bạn có thể tạo hành trình từ các địa điểm
          đã có.
        </p>
      )}
    </div>
  )
}
