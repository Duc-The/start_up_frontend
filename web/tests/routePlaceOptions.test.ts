import { describe, expect, it } from "vitest"
import { routePlaceOptions } from "@/features/directions/utils/routePlaceOptions"

describe("Route origin suggestions", () => {
  it("does not offer GPS for an unmatched place, even when GPS was previously selected", () => {
    expect(
      routePlaceOptions("Kem dừa Thái Lan", true, [], {
        id: "current-location",
        name: "Vị trí hiện tại",
      })
    ).toEqual([])
  })
  it("only offers the matching database places while typing a place name", () => {
    expect(
      routePlaceOptions("An Phú", true, [
        { id: "farm", name: "An Phú Farm", type: "POI" },
        { id: "fruit", name: "Ổi", type: "PRODUCT" },
      ])
    ).toEqual([{ value: "farm", label: "An Phú Farm" }])
  })
  it("offers GPS only in the origin field when empty or explicitly searched", () => {
    expect(routePlaceOptions("", true, [])[0].value).toBe("current-location")
    expect(routePlaceOptions("vi tri hien tai", true, [])[0].value).toBe(
      "current-location"
    )
    expect(routePlaceOptions("", false, [])).toEqual([])
  })
})
