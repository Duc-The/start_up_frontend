import { useEffect, useId, useRef, useState } from "react"
import { ArrowDown, ArrowUp, Search, Trash2, TriangleAlert } from "lucide-react"
import { useStopCandidates } from "../hooks/useTourStops"

/** One stop as edited in the tour form; saved with the tour by Editor. */
export type StopDraft = {
  poiId: string
  name: string
  minutes: number
  /** False when the place is not published: visitors skip this stop. */
  visible: boolean
}

/** Visiting time per tour day; matches TripService.DAY_MINUTES. */
const DAY_MINUTES = 480

function duration(minutes: number) {
  const h = Math.floor(minutes / 60),
    m = minutes % 60
  return h ? h + " giờ" + (m ? " " + m + " phút" : "") : m + " phút"
}

/**
 * Ordered stops of a tour, numbered because the order is the visiting sequence. Places come from
 * published places only. Changes are kept here until the tour form's "Lưu thay đổi".
 */
export default function TourStops({
  stops,
  loading,
  error,
  onRetry,
  onChange,
  disabled,
}: {
  stops: StopDraft[]
  loading: boolean
  error: boolean
  onRetry: () => void
  onChange: (stops: StopDraft[]) => void
  disabled: boolean
}) {
  const [typed, setTyped] = useState("")
  const [keyword, setKeyword] = useState("")
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const listId = useId()
  const candidates = useStopCandidates(keyword)

  useEffect(() => {
    const timer = setTimeout(() => setKeyword(typed.trim()), 250)
    return () => clearTimeout(timer)
  }, [typed])

  const taken = new Set(stops.map((s) => s.poiId))
  const options = (candidates.data?.items || []).filter((p) => !taken.has(p.id))
  const total = stops.reduce((n, s) => n + s.minutes, 0)
  // Same split as TripService.tour: a day ends when the next stop would pass DAY_MINUTES.
  let days = 1,
    used = 0,
    inDay = 0
  for (const s of stops) {
    if (inDay > 0 && used + s.minutes > DAY_MINUTES && days < 7) {
      days++
      used = 0
      inDay = 0
    }
    used += s.minutes
    inDay++
  }
  const hidden = stops.filter((s) => !s.visible).length

  const add = (id: string, name: string) => {
    onChange([...stops, { poiId: id, name, minutes: 60, visible: true }])
    setTyped("")
    setOpen(false)
  }
  const move = (from: number, to: number) => {
    const next = [...stops]
    const [item] = next.splice(from, 1)
    next.splice(to, 0, item)
    onChange(next)
  }

  return (
    <section className="mg-stops" aria-labelledby="mg-stops-title">
      <div className="mg-stops-head">
        <h3 id="mg-stops-title">Điểm dừng</h3>
        <p>
          Khách đi theo thứ tự từ trên xuống. Cần ít nhất 1 điểm để gửi duyệt.
        </p>
      </div>

      <div
        className="mg-stops-search"
        ref={box}
        onBlur={(e) => {
          if (!box.current?.contains(e.relatedTarget as Node)) setOpen(false)
        }}
      >
        <Search size={16} aria-hidden="true" />
        <input
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-label="Tìm địa điểm để thêm vào tour"
          placeholder="Tìm địa điểm đã duyệt để thêm…"
          value={typed}
          disabled={disabled}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setTyped(e.target.value)
            setOpen(true)
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") setOpen(false)
            if (e.key === "Enter" && options[0]) {
              e.preventDefault()
              add(options[0].id, options[0].name || options[0].code || "")
            }
          }}
        />
        {open && (
          <div className="mg-stops-results" id={listId} role="listbox">
            {candidates.isError ? (
              <p>Không tải được danh sách địa điểm. Gõ lại để thử lại.</p>
            ) : candidates.isFetching && !options.length ? (
              <p>Đang tìm…</p>
            ) : !options.length ? (
              <p>
                Không có địa điểm đã duyệt nào khớp. Địa điểm phải ở trạng thái
                Đã xuất bản mới thêm được.
              </p>
            ) : (
              options.map((p) => (
                <button
                  type="button"
                  role="option"
                  aria-selected={false}
                  key={p.id}
                  onClick={() => add(p.id, p.name || p.code || "")}
                >
                  <strong>{p.name}</strong>
                  {p.code && <small>{p.code}</small>}
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {loading ? (
        <p className="mg-stops-note" role="status">
          Đang tải điểm dừng…
        </p>
      ) : error ? (
        <p className="mg-stops-note mg-stops-alert" role="alert">
          Không tải được điểm dừng của tour.{" "}
          <button type="button" onClick={onRetry}>
            Thử lại
          </button>
        </p>
      ) : stops.length === 0 ? (
        <p className="mg-stops-note">
          Tour chưa có điểm dừng. Tìm và chọn địa điểm ở ô bên trên.
        </p>
      ) : (
        <>
          <ol className="mg-stops-list">
            {stops.map((stop, i) => (
              <li key={stop.poiId} className={stop.visible ? "" : "hidden-stop"}>
                <span className="mg-stops-order" aria-hidden="true">
                  {i + 1}
                </span>
                <div className="mg-stops-info">
                  <strong>{stop.name}</strong>
                  {!stop.visible && (
                    <span className="mg-stops-warning">
                      <TriangleAlert size={13} aria-hidden="true" />
                      Địa điểm chưa xuất bản: khách sẽ không thấy điểm này.
                    </span>
                  )}
                </div>
                <label className="mg-stops-minutes">
                  <input
                    type="number"
                    min={0}
                    max={1440}
                    step={15}
                    value={stop.minutes}
                    disabled={disabled}
                    aria-label={"Số phút ở " + stop.name}
                    onChange={(e) =>
                      onChange(
                        stops.map((s, j) =>
                          j === i
                            ? {
                                ...s,
                                minutes: Math.min(
                                  1440,
                                  Math.max(0, Math.round(Number(e.target.value) || 0))
                                ),
                              }
                            : s
                        )
                      )
                    }
                  />
                  <span>phút</span>
                </label>
                <div className="mg-stops-actions">
                  <button
                    type="button"
                    disabled={disabled || i === 0}
                    aria-label={"Đưa lên: " + stop.name}
                    title="Đưa lên"
                    onClick={() => move(i, i - 1)}
                  >
                    <ArrowUp size={15} />
                  </button>
                  <button
                    type="button"
                    disabled={disabled || i === stops.length - 1}
                    aria-label={"Đưa xuống: " + stop.name}
                    title="Đưa xuống"
                    onClick={() => move(i, i + 1)}
                  >
                    <ArrowDown size={15} />
                  </button>
                  <button
                    type="button"
                    className="mg-stops-remove"
                    disabled={disabled}
                    aria-label={"Bỏ điểm dừng: " + stop.name}
                    title="Bỏ điểm dừng"
                    onClick={() => onChange(stops.filter((_, j) => j !== i))}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </li>
            ))}
          </ol>
          <p className="mg-stops-summary">
            Tổng thời gian tham quan: <b>{duration(total)}</b>. Tour sẽ hiện ở
            mục <b>{total > DAY_MINUTES ? "Multi-day Tour" : "One-day Tour"}</b>
            {total > DAY_MINUTES && " và mở ra thành " + days + " ngày"}.
            {hidden > 0 &&
              " " + hidden + " điểm chưa xuất bản sẽ bị bỏ qua khi khách xem."}
          </p>
        </>
      )}
    </section>
  )
}
