import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Search, Coffee, Hotel, ShoppingBag, MapPin, X } from "lucide-react"
import type { Position } from "@/lib/map4d"
import { homeApi } from "@/features/home/api/homeApi"
import { useDebounce } from "@/hooks/useDebounce"
import {
  projectProgress,
  routeGeometry,
} from "@/features/navigation/utils/navigationProgress"
import { params } from "@/services/httpClient"
export default function TripRouteSearch({
  path,
  onSelect,
}: {
  path?: Position[]
  onSelect: (id: string) => void
}) {
  const [text, setText] = useState("")
  const keyword = useDebounce(text.trim())
  const [open, setOpen] = useState(false)
  const geometry = useMemo(
    () => (path?.length ? routeGeometry(path) : undefined),
    [path]
  )
  const bounds = useMemo(() => {
    if (!path?.length) return undefined
    let minLat = 90,
      maxLat = -90,
      minLng = 180,
      maxLng = -180
    for (const p of path) {
      minLat = Math.min(minLat, p.lat)
      maxLat = Math.max(maxLat, p.lat)
      minLng = Math.min(minLng, p.lng)
      maxLng = Math.max(maxLng, p.lng)
    }
    return {
      minLat: minLat - 0.012,
      maxLat: maxLat + 0.012,
      minLng: minLng - 0.012,
      maxLng: maxLng + 0.012,
    }
  }, [path])
  const query = useQuery({
    queryKey: ["trip-route-search", keyword, bounds],
    queryFn: ({ signal }) =>
      homeApi.markers(params({ keyword, ...bounds, size: 100 }), signal),
    enabled: open && keyword.length >= 2 && !!geometry,
    staleTime: 30000,
  })
  const items = useMemo(
    () =>
      geometry
        ? (query.data?.items || [])
            .map((p) => ({
              ...p,
              distance: projectProgress(p, geometry).distance,
            }))
            .filter((p) => p.distance <= 1000)
            .sort((a, b) => a.distance - b.distance)
            .slice(0, 6)
        : [],
    [query.data, geometry]
  )
  return (
    <div className="trip-route-search">
      <div className="trip-route-search-row">
        <label>
          <Search size={15} />
          <input
            aria-label="Tìm địa điểm dọc tuyến"
            value={text}
            placeholder="Tìm địa điểm dọc tuyến…"
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              setText(e.target.value)
              setOpen(true)
            }}
          />
          {text && (
            <button
              aria-label="Xóa từ khóa dọc tuyến"
              onClick={() => {
                setText("")
                setOpen(false)
              }}
            >
              <X size={13} />
            </button>
          )}
        </label>
        {[
          { name: "Cà phê", icon: Coffee },
          { name: "Khách sạn", icon: Hotel },
          { name: "OCOP", icon: ShoppingBag },
        ].map((c) => (
          <button
            key={c.name}
            onClick={() => {
              setText(c.name)
              setOpen(true)
            }}
          >
            <c.icon size={14} />
            {c.name}
          </button>
        ))}
      </div>
      {open && text.length >= 2 && (
        <div className="trip-route-search-results">
          <header>
            Địa điểm gần tuyến đường
            <button
              aria-label="Đóng kết quả dọc tuyến"
              onClick={() => setOpen(false)}
            >
              <X size={14} />
            </button>
          </header>
          {!geometry ? (
            <p>Đang chờ tuyến đường để tìm địa điểm.</p>
          ) : query.isPending ? (
            <p>Đang tìm địa điểm…</p>
          ) : query.error ? (
            <p role="alert">{query.error.message}</p>
          ) : items.length ? (
            items.map((p) => (
              <button key={p.id} onClick={() => onSelect(p.id)}>
                <MapPin size={15} />
                <span>
                  {p.name}
                  <small>Cách tuyến khoảng {Math.round(p.distance)} m</small>
                </span>
              </button>
            ))
          ) : (
            <p>Chưa có địa điểm phù hợp gần tuyến trong dữ liệu hiện tại.</p>
          )}
        </div>
      )}
    </div>
  )
}
