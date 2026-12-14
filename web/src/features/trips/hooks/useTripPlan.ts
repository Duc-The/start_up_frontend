import { useState } from "react"
import { tripPlanSchema } from "../types/tripSchema"
import type { TripPlan } from "../types"
const key = "ocop.trip.draft.v1"
function read(): TripPlan | undefined {
  try {
    const result = tripPlanSchema.safeParse(
      JSON.parse(sessionStorage.getItem(key) || "null")
    )
    return result.success ? result.data : undefined
  } catch {
    return undefined
  }
}
function persist(p: TripPlan) {
  try {
    sessionStorage.setItem(key, JSON.stringify(p))
  } catch {
    /* The draft remains usable in memory if storage is full. */
  }
}
export function useTripPlan() {
  const [plan, setPlan] = useState<TripPlan | undefined>(read)
  function save(p: TripPlan) {
    persist(p)
    setPlan(p)
  }
  function change(fn: (previous: TripPlan) => TripPlan) {
    setPlan((previous) => {
      if (!previous) return previous
      const next = fn(previous)
      persist(next)
      return next
    })
  }
  return { plan, save, change }
}
