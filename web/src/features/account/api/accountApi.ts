import { api, params } from "@/services/httpClient"
import type { PageData } from "@/types/api"
import type { Poi } from "@/features/pois/types"
import type {
  ExperienceInput,
  FavoriteProduct,
  Notice,
  Order,
  OrderInput,
  Registration,
} from "../types"
export const accountApi = {
  favorites: (page: number, signal?: AbortSignal) =>
    api<PageData<Poi>>("/me/favorite-pois?" + params({ page, size: 10 }), {
      signal,
    }),
  notifications: (page: number, unread: boolean, signal?: AbortSignal) =>
    api<PageData<Notice>>(
      "/me/notifications?" + params({ page, size: 10, unread }),
      { signal }
    ),
  unread: (signal?: AbortSignal) =>
    api<number>("/me/notifications/unread-count", { signal }),
  favorite: (id: string, saved: boolean) =>
    api<void>("/me/favorite-pois/" + id, { method: saved ? "DELETE" : "PUT" }),
  write: (path: string, method: string) => api<void>(path, { method }),
  favoriteProducts: (page: number, signal?: AbortSignal) =>
    api<PageData<FavoriteProduct>>(
      "/me/favorite-products?" + params({ page, size: 10 }),
      { signal }
    ),
  favoriteProductIds: (signal?: AbortSignal) =>
    api<string[]>("/me/favorite-products/ids", { signal }),
  favoriteProduct: (id: string, saved: boolean) =>
    api<void>("/me/favorite-products/" + id, {
      method: saved ? "DELETE" : "PUT",
    }),
  placeOrder: (input: OrderInput) =>
    api<Order>("/me/orders", { method: "POST", body: JSON.stringify(input) }),
  orders: (page: number, signal?: AbortSignal) =>
    api<PageData<Order>>("/me/orders?" + params({ page, size: 10 }), { signal }),
  myRegistrations: (page: number, signal?: AbortSignal) =>
    api<PageData<Registration>>(
      "/me/experience-registrations?" + params({ page, size: 10 }),
      { signal }
    ),
  /** "Đăng ký trải nghiệm OCOP"; works with or without an account. */
  registerExperience: (poiId: string, input: ExperienceInput) =>
    api<Registration>("/pois/" + poiId + "/experience-registrations", {
      method: "POST",
      body: JSON.stringify(input),
    }),
}
