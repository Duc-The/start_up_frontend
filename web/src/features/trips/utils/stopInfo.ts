import type { TicketPrice } from "@/features/pois/types"

const DAYS = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
]

/**
 * Opening hours on the given plan date, e.g. "07:00 – 17:00". "Đóng cửa" when that weekday is
 * listed with no interval; null when the place has no hours for that weekday.
 */
export function hoursOn(
  openingHours: Record<string, unknown>,
  date: string
): string | null {
  const day = DAYS[new Date(date + "T00:00:00").getDay()]
  const intervals = openingHours?.[day]
  if (!Array.isArray(intervals)) return null
  const text = intervals
    .filter(
      (i): i is { open: string; close: string } =>
        !!i && typeof i.open === "string" && typeof i.close === "string"
    )
    .map((i) => i.open.slice(0, 5) + " – " + i.close.slice(0, 5))
  return text.length ? text.join(", ") : "Đóng cửa"
}

const vnd = (n: number) => n.toLocaleString("vi-VN") + " ₫"

/** "Miễn phí", "20.000 ₫" or "20.000 – 50.000 ₫" from the place's ticket lines; null if none. */
export function priceLabel(prices: TicketPrice[]): string | null {
  const amounts = prices
    .map((p) => p.priceVnd)
    .filter((n): n is number => typeof n === "number" && n >= 0)
  if (!amounts.length) return prices[0]?.label || null
  const min = Math.min(...amounts),
    max = Math.max(...amounts)
  if (max === 0) return "Miễn phí"
  return min === max ? vnd(min) : vnd(min) + " – " + vnd(max)
}
