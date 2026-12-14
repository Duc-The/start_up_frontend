import { useForm, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { tripInputSchema } from "../types/tripSchema"
import {
  CalendarDays,
  MapPin,
  Sparkles,
  UserRound,
  Users,
  Heart,
  Utensils,
  Hotel,
  ShoppingBag,
  Compass,
  ArrowLeft,
} from "lucide-react"
import type { TripInput } from "../types"
export function localDate(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}
export function initialInput(days = 1): TripInput {
  const start = new Date(),
    end = new Date()
  end.setDate(end.getDate() + days - 1)
  return {
    destination: "Đà Nẵng",
    startDate: localDate(start),
    endDate: localDate(end),
    travelGroup: "FRIENDS",
    budget: 2000000,
    interests: ["EXPERIENCE", "SHOPPING"],
    notes: "",
  }
}
export default function TripForm({
  defaults,
  busy,
  error,
  onSubmit,
  onBack,
}: {
  defaults: TripInput
  busy: boolean
  error?: string
  onSubmit: (v: TripInput) => void
  onBack: () => void
}) {
  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors },
  } = useForm<TripInput>({
    resolver: zodResolver(tripInputSchema),
    defaultValues: defaults,
  })
  const group = useWatch({ control, name: "travelGroup" }),
    interests = useWatch({ control, name: "interests" }),
    budget = useWatch({ control, name: "budget" })
  return (
    <div className="trip-form-panel">
      <button className="trip-back" onClick={onBack}>
        <ArrowLeft size={16} />
        Quay lại khám phá
      </button>
      <header className="trip-form-title">
        <span>THIẾT KẾ CHUYẾN ĐI CỦA BẠN</span>
        <h1>
          Kể mình nghe
          <br />
          hành trình bạn mơ.
        </h1>
        <p>Một vài lựa chọn nhỏ, một hành trình mang dấu ấn riêng.</p>
      </header>
      <form className="trip-form" onSubmit={handleSubmit(onSubmit)}>
        <label>
          Điểm đến
          <div className="trip-field">
            <MapPin size={17} />
            <input {...register("destination")} placeholder="Đà Nẵng" />
          </div>
        </label>
        {errors.destination && (
          <p role="alert" className="trip-error">
            {errors.destination.message}
          </p>
        )}
        <fieldset>
          <legend>
            <CalendarDays size={15} />
            Ngày đi và ngày về
          </legend>
          <div className="trip-date-fields">
            <label>
              Ngày đi
              <input type="date" {...register("startDate")} />
            </label>
            <label>
              Ngày về
              <input type="date" {...register("endDate")} />
            </label>
          </div>
          {errors.startDate && (
            <p role="alert" className="trip-error">
              {errors.startDate.message}
            </p>
          )}
          {errors.endDate && (
            <p role="alert" className="trip-error">
              {errors.endDate.message}
            </p>
          )}
          <small>Tối đa 7 ngày cho mỗi lịch trình</small>
        </fieldset>
        <fieldset>
          <legend>Đi cùng ai?</legend>
          <div className="trip-choice-grid">
            {(
              [
                { id: "SOLO", name: "Một mình", icon: UserRound },
                { id: "COUPLE", name: "Cặp đôi", icon: Heart },
                { id: "FRIENDS", name: "Bạn bè", icon: Users },
                { id: "FAMILY", name: "Gia đình", icon: Users },
              ] as const
            ).map((x) => (
              <button
                type="button"
                aria-pressed={group === x.id}
                className={group === x.id ? "selected" : ""}
                key={x.id}
                onClick={() => setValue("travelGroup", x.id)}
              >
                <x.icon size={16} />
                {x.name}
              </button>
            ))}
          </div>
        </fieldset>
        <label>
          Ngân sách dự kiến{" "}
          <strong className="trip-budget">
            {new Intl.NumberFormat("vi-VN").format(budget)} ₫
          </strong>
          <input
            type="range"
            min="0"
            max="100000000"
            step="100000"
            aria-label="Điều chỉnh ngân sách"
            {...register("budget", { valueAsNumber: true })}
          />
          <div className="trip-budget-range">
            <span>0 ₫</span>
            <span>100 triệu ₫</span>
          </div>
        </label>
        {errors.budget && (
          <p className="trip-error" role="alert">
            Nhập ngân sách từ 0 đến 100 triệu đồng
          </p>
        )}
        <fieldset>
          <legend>Bạn muốn trải nghiệm gì?</legend>
          <div className="trip-choice-grid trip-interests">
            {[
              { id: "MEAL", name: "Ăn uống", icon: Utensils },
              { id: "HOTEL", name: "Lưu trú", icon: Hotel },
              { id: "SHOPPING", name: "Mua OCOP", icon: ShoppingBag },
              { id: "EXPERIENCE", name: "Trải nghiệm", icon: Compass },
            ].map((x) => (
              <button
                type="button"
                key={x.id}
                aria-pressed={interests.includes(x.id)}
                className={interests.includes(x.id) ? "selected" : ""}
                onClick={() =>
                  setValue(
                    "interests",
                    interests.includes(x.id)
                      ? interests.filter((i) => i !== x.id)
                      : [...interests, x.id]
                  )
                }
              >
                <x.icon size={16} />
                {x.name}
              </button>
            ))}
          </div>
        </fieldset>
        <label className="trip-notes-field">
          Điều bạn muốn nhắn thêm
          <textarea
            {...register("notes")}
            placeholder="Sở thích, nơi muốn ghé, lưu ý cho chuyến đi…"
            rows={3}
          />
        </label>
        {errors.notes && (
          <p className="trip-error" role="alert">
            {errors.notes.message}
          </p>
        )}
        {error && (
          <p role="alert" className="trip-error">
            {error}
          </p>
        )}
        <button className="trip-create" disabled={busy} type="submit">
          <Sparkles size={17} />
          {busy ? "Đang sắp xếp hành trình…" : "Tạo lịch trình của tôi"}
        </button>
        <p className="trip-form-note">
          Gợi ý từ địa điểm thật · Bạn có thể chỉnh sửa sau khi tạo.
        </p>
      </form>
    </div>
  )
}
