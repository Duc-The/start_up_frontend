import { useState } from "react"
import { ArrowLeft, CheckCircle2, LoaderCircle, MapPin, Phone, User } from "lucide-react"
import { accountApi } from "@/features/account/api/accountApi"
import type { Order } from "@/features/account/types"
import { savedSession } from "@/stores/authStore"
import { authenticated } from "../utils/session"

/** The parts of a map cart line (useCart's CartItem) that an order needs. */
type CartItem = {
  product: { id: string; name: string; listingId: string | null; priceNumeric: number | null }
  quantity: number
}

const REQUIRED = "*Trường thông tin không được để trống."
const PHONE = /^(\+?84|0)[0-9]{8,10}$/
const vnd = (n: number) => n.toLocaleString("vi-VN") + " VND"

type Field = "name" | "phone" | "address"

/**
 * Step after "Đặt hàng ngay": where to deliver, then the order is sent (cash on delivery). Uses the
 * same look as "Đăng ký trải nghiệm OCOP": orange header, pill inputs with icons, big orange button.
 */
export function CheckoutPanel({
  items,
  total,
  onBack,
  onPlaced,
}: {
  items: CartItem[]
  total: number
  onBack: () => void
  onPlaced: (order: Order) => void
}) {
  const [values, setValues] = useState({
    name: savedSession()?.user.displayName || "",
    phone: "",
    address: "",
  })
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({})
  const [sending, setSending] = useState(false)
  const [serverError, setServerError] = useState("")

  const validate = () => {
    const e: Partial<Record<Field, string>> = {}
    if (!values.name.trim()) e.name = REQUIRED
    if (!values.phone.trim()) e.phone = REQUIRED
    else if (!PHONE.test(values.phone.replace(/\s/g, "")))
      e.phone = "*Số điện thoại chưa đúng, ví dụ 0905123456."
    if (!values.address.trim()) e.address = REQUIRED
    return e
  }

  async function submit() {
    const e = validate()
    setErrors(e)
    setServerError("")
    if (Object.keys(e).length) return
    setSending(true)
    try {
      const order = await authenticated(() =>
        accountApi.placeOrder({
          recipientName: values.name.trim(),
          recipientPhone: values.phone.replace(/\s/g, ""),
          deliveryAddress: values.address.trim(),
          items: items.map((ci) => ({
            listingId: ci.product.listingId!,
            quantity: ci.quantity,
          })),
        })
      )
      onPlaced(order)
    } catch (err) {
      setServerError(
        err instanceof Error ? err.message : "Chưa đặt được hàng. Vui lòng thử lại."
      )
    } finally {
      setSending(false)
    }
  }

  const field = (
    id: Field,
    label: string,
    icon: React.ReactNode,
    input: React.ReactNode
  ) => (
    <div className="exp-form__field">
      <label htmlFor={"checkout-" + id} className="exp-form__label">
        {label}
        <span className="exp-form__required-star" aria-hidden="true">
          {" "}*
        </span>
      </label>
      <div
        className={
          "exp-form__input-wrapper" + (errors[id] ? " exp-form__input-wrapper--error" : "")
        }
      >
        <span
          className={"exp-form__input-icon" + (errors[id] ? " exp-form__input-icon--error" : "")}
          aria-hidden="true"
        >
          {icon}
        </span>
        {input}
      </div>
      {errors[id] && (
        <p id={"checkout-" + id + "-error"} className="exp-form__error-msg" role="alert">
          {errors[id]}
        </p>
      )}
    </div>
  )

  const input = (id: Field, props: React.InputHTMLAttributes<HTMLInputElement>) => (
    <input
      id={"checkout-" + id}
      className="exp-form__input"
      value={values[id]}
      onChange={(e) => setValues((v) => ({ ...v, [id]: e.target.value }))}
      aria-required="true"
      aria-invalid={errors[id] ? "true" : "false"}
      aria-describedby={errors[id] ? "checkout-" + id + "-error" : undefined}
      {...props}
    />
  )

  return (
    <div className="exp-form__root flex flex-col h-full bg-background text-foreground">
      <div
        className="exp-form__header shrink-0 flex items-center gap-2 px-3 py-2"
        style={{ backgroundColor: "#fd9401" }}
      >
        <button
          type="button"
          onClick={onBack}
          disabled={sending}
          className="grid h-8 w-8 place-items-center rounded-full text-white hover:bg-white/20"
          aria-label="Quay lại giỏ hàng"
          title="Quay lại giỏ hàng"
        >
          <ArrowLeft size={17} />
        </button>
        <h2 className="text-base font-bold text-white tracking-normal leading-snug">
          Thông tin giao hàng
        </h2>
      </div>

      <div className="exp-form__body flex-1 overflow-y-auto px-5 py-4 space-y-4">
        {field(
          "name",
          "Họ tên người nhận",
          <User size={16} />,
          input("name", { type: "text", placeholder: "Nhập họ và tên", autoComplete: "name" })
        )}
        {field(
          "phone",
          "Số điện thoại",
          <Phone size={16} />,
          input("phone", {
            type: "tel",
            inputMode: "tel",
            placeholder: "Nhập số điện thoại",
            autoComplete: "tel",
          })
        )}
        {field(
          "address",
          "Địa chỉ giao hàng",
          <MapPin size={16} />,
          input("address", {
            type: "text",
            placeholder: "Số nhà, đường, phường, thành phố",
            autoComplete: "street-address",
          })
        )}

        <div className="rounded-xl border border-border/60 px-4 py-3 text-sm space-y-2">
          <p className="font-semibold">Đơn hàng ({items.reduce((n, ci) => n + ci.quantity, 0)} sản phẩm)</p>
          <ul className="space-y-1">
            {items.map((ci) => (
              <li key={ci.product.id} className="flex justify-between gap-3">
                <span className="min-w-0 truncate">
                  {ci.quantity} × {ci.product.name}
                </span>
                <span className="shrink-0 tabular-nums">
                  {vnd((ci.product.priceNumeric || 0) * ci.quantity)}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-muted-foreground text-xs leading-relaxed">
            Thanh toán khi nhận hàng. Cơ sở sẽ gọi điện xác nhận đơn và báo phí giao hàng
            (nếu có) trước khi giao.
          </p>
        </div>
      </div>

      <div className="exp-form__footer shrink-0 border-t border-border/50 px-5 py-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-sm">Tổng cộng</span>
          <span className="text-base font-bold tabular-nums" style={{ color: "#fd9401" }}>
            {vnd(total)}
          </span>
        </div>
        {serverError && (
          <p className="exp-form__error-msg" role="alert">
            {serverError}
          </p>
        )}
        <button
          type="button"
          onClick={() => void submit()}
          disabled={sending}
          className="flex w-full items-center justify-center gap-2 h-11 rounded-xl text-sm font-semibold text-white disabled:opacity-60"
          style={{ backgroundColor: "#fd9401" }}
        >
          {sending && <LoaderCircle size={16} className="animate-spin" />}
          {sending ? "Đang đặt hàng…" : "Xác nhận đặt hàng"}
        </button>
      </div>
    </div>
  )
}

/** Shown after the order is created: its code and what happens next. */
export function OrderPlaced({ order, onClose }: { order: Order; onClose: () => void }) {
  return (
    <div className="exp-form__root flex flex-col h-full bg-background text-foreground">
      <div
        className="exp-form__header shrink-0 flex items-center px-5 py-2"
        style={{ backgroundColor: "#fd9401" }}
      >
        <h2 className="text-base font-bold text-white tracking-normal leading-snug">
          Tóm tắt đơn hàng
        </h2>
      </div>
      <div
        className="flex-1 overflow-y-auto px-5 py-8 flex flex-col items-center text-center gap-3"
        role="status"
      >
        <CheckCircle2 size={44} style={{ color: "#fd9401" }} aria-hidden="true" />
        <h3 className="text-lg font-bold">Đặt hàng thành công</h3>
        <p className="text-sm text-muted-foreground max-w-[32ch]">
          Mã đơn <b className="text-foreground">{order.code}</b>. Cơ sở sẽ gọi số{" "}
          <b className="text-foreground">{order.recipientPhone}</b> để xác nhận và giao
          hàng tới {order.deliveryAddress}.
        </p>
        <dl className="w-full mt-2 rounded-xl border border-border/60 px-4 py-3 text-sm text-left grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5">
          {order.items.map((i) => (
            <div key={i.listingId} className="contents">
              <dt className="truncate">
                {i.quantity} × {i.productName}
              </dt>
              <dd className="tabular-nums">{vnd(i.lineTotalVnd)}</dd>
            </div>
          ))}
          <dt className="font-semibold pt-1 border-t border-border/60">Tổng cộng</dt>
          <dd className="font-bold tabular-nums pt-1 border-t border-border/60" style={{ color: "#fd9401" }}>
            {vnd(order.totalVnd)}
          </dd>
        </dl>
        <p className="text-xs text-muted-foreground">Thanh toán khi nhận hàng.</p>
      </div>
      <div className="exp-form__footer shrink-0 border-t border-border/50 px-5 py-4">
        <button
          type="button"
          onClick={onClose}
          className="w-full h-11 rounded-xl text-sm font-semibold text-white"
          style={{ backgroundColor: "#fd9401" }}
        >
          Tiếp tục khám phá
        </button>
      </div>
    </div>
  )
}
