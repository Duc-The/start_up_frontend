import type { Detail } from "@/features/pois/types"

export function externalDestination(
  id: string,
  search: string
): Detail | undefined {
  if (!id.startsWith("map4d:")) return
  const query = new URLSearchParams(search)
  if (!query.has("lat") || !query.has("lng")) return
  const lat = Number(query.get("lat")),
    lng = Number(query.get("lng"))
  const name = query.get("name")?.trim().slice(0, 200)
  if (
    !name ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    Math.abs(lat) > 90 ||
    Math.abs(lng) > 180
  )
    return
  return {
    lat,
    lng,
    openingHours: {},
    media: [],
    activities: [],
    amenities: [],
    // A Map4D place has none of the details the Admin enters, so they stay empty.
    info: {
      description: "",
      industry: "",
      priceMinVnd: null,
      priceMaxVnd: null,
      openingHoursNote: "",
      phone: "",
      email: "",
      website: "",
      socialLinks: {},
      yearBuilt: null,
      managingUnit: "",
      ticketPrices: [],
      dataSource: "",
      externalRating: null,
      externalRatingCount: null,
      externalRatingSource: "",
    },
    poi: {
      id,
      poiId: id,
      name,
      address: (query.get("address") || "").slice(0, 500),
      area: { id: "", name: "", children: [] },
      categories: [],
      ratingAverage: 0,
      ratingCount: 0,
      favorite: false,
    },
  }
}
