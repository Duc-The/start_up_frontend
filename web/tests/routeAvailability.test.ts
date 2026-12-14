import { describe, expect, it } from "vitest"
import { hasNoRoute } from "@/features/directions/utils/routeAvailability"
import { ApiError } from "@/services/httpClient"

describe("Vehicle availability for a route", () => {
  it("keeps modes visible while their route is unknown", () => {
    expect(hasNoRoute({ error: null })).toBe(false)
  })
  it("hides a vehicle only when a route is explicitly absent", () => {
    expect(hasNoRoute({ data: { routes: [] }, error: null })).toBe(true)
    expect(hasNoRoute({ error: new ApiError(404, "Không có đường đi") })).toBe(
      true
    )
  })
  it("does not mistake a network or provider failure for a forbidden vehicle", () => {
    expect(
      hasNoRoute({ error: new ApiError(503, "Map4D tạm gián đoạn") })
    ).toBe(false)
    expect(hasNoRoute({ error: new ApiError(0, "Mất mạng") })).toBe(false)
  })
  it("keeps an available motorcycle route visible", () => {
    expect(
      hasNoRoute({
        data: { routes: [{ travelMode: "motorcycle" }] },
        error: null,
      })
    ).toBe(false)
  })
})
