import { api, params } from "@/services/httpClient"
import type { PageData } from "@/types/api"
import type {
  CatalogProduct,
  Group,
  GroupDetail,
  ProductDetail,
  PlaceContent,
  Tour,
} from "../types"
export const discoveryApi = {
  groups: (keyword: string, signal?: AbortSignal) =>
    api<Group[]>("/discovery/groups?" + params({ keyword }), { signal }),
  group: (id: string, page: number, signal?: AbortSignal) =>
    api<GroupDetail>(
      "/discovery/groups/" + id + "?" + params({ page, size: 12 }),
      { signal }
    ),
  products: (query: Record<string, unknown>, signal?: AbortSignal) =>
    api<PageData<CatalogProduct>>("/discovery/products?" + params(query), {
      signal,
    }),
  product: (id: string, signal?: AbortSignal) =>
    api<ProductDetail>("/discovery/products/" + id, { signal }),
  content: (id: string, signal?: AbortSignal) =>
    api<PlaceContent>("/discovery/places/" + id + "/content", { signal }),
  tours: (signal?: AbortSignal) => api<Tour[]>("/discovery/tours", { signal }),
}
