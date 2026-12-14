import { describe, expect, it } from "vitest"
import { slugify } from "@/utils/slugify"
import { toLocalInput } from "@/utils/localDateTime"

describe("slugify", () => {
  it("turns Vietnamese names into backend slugs", () => {
    expect(slugify("Bánh tráng Đại Lộc")).toBe("banh-trang-dai-loc")
    expect(slugify("  Lễ hội  Cầu Ngư 2026! ")).toBe("le-hoi-cau-ngu-2026")
    expect(slugify("")).toBe("")
  })
})

describe("toLocalInput", () => {
  it("round-trips through the datetime-local value", () => {
    const iso = "2026-12-01T01:00:00.000Z"
    expect(new Date(toLocalInput(iso)).toISOString()).toBe(iso)
    expect(toLocalInput("")).toBe("")
    expect(toLocalInput("not a date")).toBe("")
  })
})
