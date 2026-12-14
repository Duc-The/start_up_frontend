import { api } from "@/services/httpClient"
import { z } from "zod"
import { stopSchema, tripPlanSchema } from "../types/tripSchema"
import type { TripInput, TripPlan, TripStop } from "../types"

/** Runs every plan from the API through the same schema as saved plans, so missing fields get defaults. */
async function plan(request: Promise<unknown>): Promise<TripPlan> {
  const result = tripPlanSchema.safeParse(await request)
  if (!result.success)
    throw new Error(
      "Máy chủ trả về lịch trình chưa đúng định dạng. Tải lại trang rồi thử lại."
    )
  return result.data
}

export const tripApi = {
  /** Current details of saved stops; places hidden since then are not returned. */
  stops: async (ids: string[], signal?: AbortSignal): Promise<TripStop[]> => {
    const result = z
      .array(stopSchema)
      .safeParse(
        await api<unknown>(
          "/trips/stops?ids=" + ids.map(encodeURIComponent).join(","),
          { signal }
        )
      )
    if (!result.success)
      throw new Error("Máy chủ trả về thông tin địa điểm chưa đúng định dạng.")
    return result.data
  },
  /** A published tour from the database as an editable one-day plan. */
  tour: (id: string, signal?: AbortSignal) =>
    plan(api<unknown>("/trips/tours/" + encodeURIComponent(id), { signal })),
  generate: (input: TripInput) =>
    plan(
      api<unknown>("/trips/generate", {
        method: "POST",
        body: JSON.stringify(input),
      })
    ),
}
