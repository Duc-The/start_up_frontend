import { api, params } from "@/services/httpClient"
import type { Position } from "@/lib/map4d"
export interface SearchPlace extends Position {
  id: string
  name: string
  address: string
  source: "DATABASE" | "MAP4D"
}
export interface PlaceSearchResult {
  source: "DATABASE" | "MAP4D"
  items: SearchPlace[]
}
export const placeSearchApi = (
  keyword: string,
  position?: Position,
  signal?: AbortSignal
) =>
  api<PlaceSearchResult>(
    "/search/places?" +
      params({ keyword, lat: position?.lat, lng: position?.lng, limit: 8 }),
    { signal }
  )
