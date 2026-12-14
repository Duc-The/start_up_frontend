import { useEffect, useRef, useState } from "react"
import { ClipboardList, Package, X, ChevronLeft, ChevronRight } from "lucide-react"
import { accountApi } from "@/features/account/api/accountApi"
import type { Order, Registration } from "@/features/account/types"
import type { PageData } from "@/types/api"
import { authenticated } from "../utils/session"
import "./favorite-places.css"

const ORDER_STATUS: Record<Order["status"], string> = {
  PENDING_PAYMENT: "Chờ xác nhận",
  PAID: "Đã thanh toán",
  SHIPPED: "Đang giao",
  COMPLETED: "Đã giao",
  CANCELLED: "Đã hủy",
}
const REGISTRATION_STATUS: Record<Registration["status"], string> = {
  NEW: "Chờ cơ sở xác nhận",
  CONFIRMED: "Đã xác nhận",
  CANCELLED: "Đã hủy",
}
const AUDIENCE: Record<Registration["audience"], string> = {
  INDIVIDUAL: "Cá nhân",
  FAMILY: "Gia đình",
  COMPANY: "Công ty",
  TOUR_GROUP: "Đoàn khách du lịch",
  SCHOOL: "Trường học",
}
const vnd = (n: number) => n.toLocaleString("vi-VN") + " ₫"
const day = (d: string) => new Date(d.length === 10 ? d + "T00:00:00" : d).toLocaleDateString("vi-VN")

/**
 * The signed-in visitor's own orders and experience registrations, opened from the account menu.
 * Same dialog look as "Yêu thích". Loads with plain state because the home page has no query
 * client.
 */
export function MyActivityDialog({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [kind, setKind] = useState<"orders" | "registrations">("orders")
  const [page, setPage] = useState(0)
  const [attempt, setAttempt] = useState(0)
  // The result is kept with the request it answers, so a tab or page change shows "Đang tải…".
  const key = kind + ":" + page + ":" + attempt
  const [result, setResult] = useState<{
    key: string
    data?: PageData<Order> | PageData<Registration>
    error?: string
  } | null>(null)
  const data = result?.key === key ? result.data || null : null
  const error = result?.key === key ? result.error || "" : ""

  useEffect(() => {
    dialog.current?.showModal()
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    const request: Promise<PageData<Order> | PageData<Registration>> =
      kind === "orders"
        ? authenticated(() => accountApi.orders(page, controller.signal))
        : authenticated(() => accountApi.myRegistrations(page, controller.signal))
    request
      .then((loaded) => {
        if (!controller.signal.aborted) setResult({ key, data: loaded })
      })
      .catch((e) => {
        if (!controller.signal.aborted)
          setResult({
            key,
            error: e instanceof Error ? e.message : "Không tải được dữ liệu. Vui lòng thử lại.",
          })
      })
    return () => controller.abort()
  }, [kind, page, key])

  const total = data?.total || 0
  return (
    <dialog ref={dialog} className="favorite-places-dialog" onCancel={onClose} onClose={onClose}>
      <header>
        <div>
          <ClipboardList size={22} />
          <h2>Đơn hàng & đăng ký</h2>
        </div>
        <button type="button" onClick={onClose} aria-label="Đóng">
          <X size={20} />
        </button>
      </header>
      <div className="favorite-places-tabs" role="tablist" aria-label="Loại">
        {(
          [
            ["orders", "Đơn hàng"],
            ["registrations", "Đăng ký trải nghiệm"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={kind === value}
            className={kind === value ? "is-active" : ""}
            onClick={() => {
              setKind(value)
              setPage(0)
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="favorite-places-body">
        {error ? (
          <div role="alert">
            <p>{error}</p>
            <button type="button" onClick={() => setAttempt((n) => n + 1)}>
              Thử lại
            </button>
          </div>
        ) : !data ? (
          <p role="status">Đang tải…</p>
        ) : !data.items.length ? (
          <div className="favorite-places-empty">
            {kind === "orders" ? <Package size={36} /> : <ClipboardList size={36} />}
            <h3>{kind === "orders" ? "Chưa có đơn hàng" : "Chưa có đăng ký trải nghiệm"}</h3>
            <p>
              {kind === "orders"
                ? "Thêm sản phẩm vào giỏ ở trang bản đồ rồi bấm Đặt hàng ngay."
                : "Mở một địa điểm trên bản đồ và bấm Đăng ký trải nghiệm."}
            </p>
          </div>
        ) : kind === "orders" ? (
          <ul className="my-activity-list">
            {(data as PageData<Order>).items.map((o) => (
              <li key={o.id}>
                <div className="my-activity-row">
                  <strong>{o.code}</strong>
                  <span className={"my-activity-status is-" + o.status.toLowerCase()}>
                    {ORDER_STATUS[o.status]}
                  </span>
                </div>
                <small>
                  {day(o.createdAt)}. Giao tới {o.deliveryAddress}
                </small>
                <ul>
                  {o.items.map((i) => (
                    <li key={i.listingId}>
                      {i.quantity} × {i.productName}
                      <span>{vnd(i.lineTotalVnd)}</span>
                    </li>
                  ))}
                </ul>
                <div className="my-activity-row">
                  <small>{o.cashOnDelivery ? "Thanh toán khi nhận hàng" : "Đã thanh toán online"}</small>
                  <b>{vnd(o.totalVnd)}</b>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <ul className="my-activity-list">
            {(data as PageData<Registration>).items.map((r) => (
              <li key={r.id}>
                <div className="my-activity-row">
                  <strong>{r.placeName}</strong>
                  <span className={"my-activity-status is-" + r.status.toLowerCase()}>
                    {REGISTRATION_STATUS[r.status]}
                  </span>
                </div>
                <small>
                  {day(r.visitDate)} lúc {r.timeSlot}, {r.participants} người ({AUDIENCE[r.audience]})
                </small>
                {r.note && <small>Ghi chú: {r.note}</small>}
              </li>
            ))}
          </ul>
        )}
      </div>
      {!!total && (
        <footer>
          <span>
            {total} {kind === "orders" ? "đơn hàng" : "lượt đăng ký"}
          </span>
          <div>
            <button type="button" aria-label="Trang trước" disabled={!page} onClick={() => setPage(page - 1)}>
              <ChevronLeft size={18} />
            </button>
            <span>{page + 1}</span>
            <button
              type="button"
              aria-label="Trang sau"
              disabled={(page + 1) * 10 >= total}
              onClick={() => setPage(page + 1)}
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </footer>
      )}
    </dialog>
  )
}
