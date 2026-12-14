import { describe, expect, it } from "vitest"
import { hoursOn, priceLabel } from "@/features/trips/utils/stopInfo"

describe("trip stop info", () => {
  it("reads the opening hours of the plan date's weekday", () => {
    const hours = {
      monday: [{ open: "07:00", close: "17:00" }],
      sunday: [],
    }
    expect(hoursOn(hours, "2026-12-07")).toBe("07:00 – 17:00") // Monday
    expect(hoursOn(hours, "2026-12-06")).toBe("Đóng cửa") // Sunday
    expect(hoursOn(hours, "2026-12-08")).toBeNull() // Tuesday: no data
    expect(hoursOn({}, "2026-12-07")).toBeNull()
  })
  it("labels ticket prices", () => {
    expect(priceLabel([])).toBeNull()
    expect(priceLabel([{ label: "Vé", priceVnd: 0 }])).toBe("Miễn phí")
    expect(priceLabel([{ label: "Người lớn", priceVnd: 50000 }, { label: "Trẻ em", priceVnd: 20000 }])).toBe(
      (20000).toLocaleString("vi-VN") + " ₫ – " + (50000).toLocaleString("vi-VN") + " ₫"
    )
    expect(priceLabel([{ label: "Liên hệ", priceVnd: null }])).toBe("Liên hệ")
  })
})
