import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const { request, externalSearch } = vi.hoisted(() => ({
  request: vi.fn(),
  externalSearch: vi.fn(),
}))
vi.mock("@/features/directions/api/placeSearchApi", () => ({
  placeSearchApi: externalSearch,
}))
vi.mock("@/services/httpClient", () => ({
  api: request,
  params: (value: Record<string, unknown>) =>
    new URLSearchParams(
      Object.entries(value).map(([k, v]) => [k, String(v)])
    ).toString(),
  ApiError: class extends Error {
    constructor(
      public status: number,
      message: string
    ) {
      super(message)
    }
  },
}))
vi.mock("@/lib/queryClient", () => ({
  queryClient: {
    fetchQuery: ({ queryFn }: { queryFn: (arg: unknown) => unknown }) =>
      queryFn({}),
  },
}))
import { compatibilityFetch } from "@/features/original-integration/api/compatibilityFetch"

const page = (items: unknown[]) => ({
  items,
  total: items.length,
  page: 0,
  size: 100,
})

describe("Original design integration with the current backend", () => {
  beforeEach(() => {
    request.mockReset()
    externalSearch.mockReset().mockResolvedValue({ source: "MAP4D", items: [] })
    vi.stubGlobal("window", { location: { origin: "http://localhost:5173" } })
  })
  afterEach(() => vi.unstubAllGlobals())

  it("joins place cards with coordinates and style metadata in two batch requests", async () => {
    request.mockImplementation((path: string) =>
      path.startsWith("/pois/map")
        ? page([
            {
              id: "p1",
              name: "An Phú Farm",
              lat: 16,
              lng: 108,
              categories: [
                { name: "Điểm bán", iconUrl: "https://images.test/icon.svg" },
              ],
            },
          ])
        : page([
            {
              id: "p1",
              name: "An Phú Farm",
              address: "Đà Nẵng",
              imageUrl: "https://images.test/farm.jpg",
            },
          ])
    )
    const result = await (
      await compatibilityFetch("/api/places/search?query=An%20Phú")
    ).json()
    expect(result.data.items).toEqual([
      expect.objectContaining({
        id: "p1",
        dia_chi: "Đà Nẵng",
        lat: 16,
        lng: 108,
        iconUrl: "/markers/ocop-full-color.png",
      }),
    ])
    expect(request).toHaveBeenCalledTimes(2)
    expect(request.mock.calls[0][0]).toContain("minLat=-90")
  })

  it("searches the visible bounds when GPS is outside the viewport", async () => {
    request.mockResolvedValue(page([]))
    await compatibilityFetch(
      "/api/places/search?query=cafe&bounds=17,109,15,107&userLat=21&userLng=105"
    )
    const url = new URL(request.mock.calls[0][0], "http://test")
    expect(url.searchParams.get("minLat")).toBe("15")
    expect(url.searchParams.get("maxLng")).toBe("109")
    expect(url.searchParams.has("radiusMeters")).toBe(false)
  })

  it("expands an empty nearby search from 2 km to 10 km", async () => {
    request.mockResolvedValue(page([]))
    await compatibilityFetch(
      "/api/places/search?query=bánh&bounds=17,109,15,107&userLat=16&userLng=108"
    )
    expect(
      request.mock.calls.map((c) =>
        new URL(c[0], "http://test").searchParams.get("radiusMeters")
      )
    ).toEqual(["2000", "2000", "10000", "10000"])
  })

  it("searches actual product types and scopes manufacturers to the selected type", async () => {
    request.mockImplementation((path: string) => {
      if (path.startsWith("/discovery/groups?"))
        return [
          {
            id: "g1",
            name: "Bánh khô mè",
            introduction: "Đặc sản",
            imageUrl: "photo",
          },
        ]
      if (path.startsWith("/discovery/groups/")) return { group: { id: "g1" } }
      return page([
        {
          manufacturer: { id: "p1", name: "Cơ sở sản xuất", lat: 16, lng: 108 },
        },
        {
          manufacturer: { id: "p1", name: "Cơ sở sản xuất", lat: 16, lng: 108 },
        },
      ])
    })
    const search = await (
      await compatibilityFetch("/api/products/search?query=Bánh")
    ).json()
    expect(search.data.items[0]).toMatchObject({
      id: "g1",
      name: "Bánh khô mè",
    })
    const producers = await (
      await compatibilityFetch("/api/products/g1/manufacturers")
    ).json()
    expect(producers.manufacturers).toHaveLength(1)
    expect(
      request.mock.calls.some((c) =>
        c[0].includes("/discovery/products?typeId=g1")
      )
    ).toBe(true)
  })

  it("falls back to Map4D when the database has no place results", async () => {
    request.mockResolvedValue(page([]))
    externalSearch.mockResolvedValue({
      source: "MAP4D",
      items: [
        {
          id: "map4d:kem",
          name: "Kem dừa Thái Lan",
          address: "181 Tố Hữu",
          lat: 16.0337,
          lng: 108.213758,
          source: "MAP4D",
        },
      ],
    })
    const result = await (
      await compatibilityFetch(
        "/api/places/search?query=Kem%20dừa%20Thái%20Lan"
      )
    ).json()
    expect(result.data.source).toBe("map4d")
    expect(result.data.items[0]).toMatchObject({
      id: "map4d:kem",
      dia_chi: "181 Tố Hữu",
      lat: 16.0337,
    })
    expect(externalSearch).toHaveBeenCalledTimes(1)
  })

  it("forwards actual routing measurements without inventing a supported bicycle mode", async () => {
    request.mockResolvedValue({
      routes: [
        {
          overviewPolyline: "abc",
          duration: { value: 240, text: "4 phút" },
          distance: { value: 3000, text: "3 km" },
        },
      ],
    })
    const response = await compatibilityFetch(
      "/api/map4d/route?origin=16,108&destination=16.01,108.01&mode=car"
    )
    expect((await response.json()).result.routes[0].duration.value).toBe(240)
    expect(request.mock.calls[0][0]).toBe("/pois/directions")
    const unsupported = await compatibilityFetch(
      "/api/map4d/route?origin=16,108&destination=16.01,108.01&mode=bike"
    )
    expect(unsupported.status).toBe(400)
    expect(request).toHaveBeenCalledTimes(1)
  })
})
