import { describe, expect, it } from "vitest"
import { externalDestination } from "@/features/directions/utils/externalDestination"

describe("Map4D destinations outside the database", () => {
  it("uses the supplied verified coordinates without requiring a database UUID", () => {
    const point = externalDestination(
      "map4d:kem",
      "?lat=16.0337&lng=108.213758&name=Kem%20dừa&address=181%20Tố%20Hữu"
    )
    expect(point?.poi.name).toBe("Kem dừa")
    expect(point?.lng).toBe(108.213758)
    expect(point?.poi.favorite).toBe(false)
  })
  it("does not override database destinations with URL coordinates", () => {
    expect(
      externalDestination("database-uuid", "?lat=16&lng=108&name=Test")
    ).toBeUndefined()
  })
  it("rejects missing, non-finite and out-of-range coordinates", () => {
    for (const query of [
      "?name=Test",
      "?lat=NaN&lng=108&name=Test",
      "?lat=100&lng=108&name=Test",
      "?lat=16&lng=Infinity&name=Test",
    ]) {
      expect(externalDestination("map4d:test", query)).toBeUndefined()
    }
  })
})
