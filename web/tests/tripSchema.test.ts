import { describe, it, expect } from "vitest"
import {
  tripInputSchema,
  tripPlanSchema,
} from "../src/features/trips/types/tripSchema"
const input = {
  destination: "Đà Nẵng",
  startDate: "2026-11-26",
  endDate: "2026-12-02",
  travelGroup: "FRIENDS",
  budget: 2000000,
  interests: ["EXPERIENCE"],
  notes: "",
}
describe("trip validation", () => {
  it("accepts a seven-day inclusive date range", () =>
    expect(tripInputSchema.safeParse(input).success).toBe(true))
  it("rejects more than seven days", () =>
    expect(
      tripInputSchema.safeParse({ ...input, endDate: "2026-12-03" }).success
    ).toBe(false))
  it("rejects reversed and missing dates", () => {
    expect(
      tripInputSchema.safeParse({ ...input, endDate: "2026-11-25" }).success
    ).toBe(false)
    expect(tripInputSchema.safeParse({ ...input, startDate: "" }).success).toBe(
      false
    )
  })
  it("rejects invalid budgets", () => {
    for (const budget of [-1, 100000001, Number.NaN, 1.5])
      expect(tripInputSchema.safeParse({ ...input, budget }).success).toBe(
        false
      )
  })
  it("fills fields an older server or saved draft lacks, and keeps stops without coordinates", () => {
    const stop = {
      id: "6f1c1f7e-2c1a-4f2b-9a51-0c1f6f2b8a10",
      name: "Cơ sở",
      address: "Đà Nẵng",
      imageUrl: null,
      lat: null,
      lng: null,
      ratingAverage: 0,
      ratingCount: 0,
      visitMinutes: 60,
      openingHours: {},
    }
    const result = tripPlanSchema.safeParse({
      id: "0b5d3f0e-7a2c-4c8e-9f11-2d3e4f5a6b7c",
      title: "Lịch trình",
      startDate: "2026-12-06",
      endDate: "2026-12-06",
      travelGroup: null,
      budget: 0,
      interests: [],
      notes: "",
      days: [{ number: 1, date: "2026-12-06", stops: [stop] }],
      warnings: [],
      tourId: null,
    })
    expect(result.success).toBe(true)
    const parsed = result.data!.days[0].stops[0]
    expect(parsed.ticketPrices).toEqual([])
    expect(parsed.eventName).toBeNull()
    expect(parsed.lat).toBeNull()
  })
  it("rejects malformed stored drafts before the page renders", () => {
    for (const draft of [
      null,
      {},
      { days: [] },
      { days: [{ stops: [{ lat: 200, lng: 500 }] }] },
    ])
      expect(tripPlanSchema.safeParse(draft).success).toBe(false)
  })
})
