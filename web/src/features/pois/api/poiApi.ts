import { api } from "@/services/httpClient"
import type { Detail, MyReview, Product, Review, ReviewInput } from "../types"
import type { PageData } from "@/types/api"
export const poiApi = {
  detail: (id: string, signal?: AbortSignal) =>
    api<Detail>("/pois/" + id, { signal }),
  products: (id: string, page: number, signal?: AbortSignal) =>
    api<PageData<Product>>(
      "/pois/" + id + "/products?page=" + page + "&size=8",
      { signal }
    ),
  reviews: (id: string, page: number, signal?: AbortSignal) =>
    api<PageData<Review>>("/pois/" + id + "/reviews?page=" + page + "&size=8", {
      signal,
    }),
  /** The signed-in user's review of this place, or null. */
  myReview: async (id: string, signal?: AbortSignal) =>
    (await api<MyReview | null>("/pois/" + id + "/reviews/me", { signal })) ??
    null,
  saveReview: (id: string, input: ReviewInput) =>
    api<MyReview>("/pois/" + id + "/reviews/me", {
      method: "PUT",
      body: JSON.stringify(input),
    }),
  deleteReview: (id: string) =>
    api<void>("/pois/" + id + "/reviews/me", { method: "DELETE" }),
}
