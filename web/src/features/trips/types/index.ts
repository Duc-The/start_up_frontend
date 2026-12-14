import type { TicketPrice } from "@/features/pois/types"
export interface TripInput {
  destination: string
  startDate: string
  endDate: string
  travelGroup: "SOLO" | "COUPLE" | "FRIENDS" | "FAMILY"
  budget: number
  interests: string[]
  notes: string
}
/** Mirrors `TripResponse.Stop`: lat/lng are null for a place without coordinates. */
export interface TripStop {
  id: string
  name: string
  address: string
  imageUrl?: string
  lat: number | null
  lng: number | null
  ratingAverage: number
  ratingCount: number
  visitMinutes: number
  openingHours: Record<string, unknown>
  ticketPrices: TicketPrice[]
  /** A published event at the place that is on today. */
  eventName: string | null
}
export interface TripDay {
  number: number
  date: string
  stops: TripStop[]
}
/** Mirrors `TripResponse.Plan`. */
export interface TripPlan {
  id: string
  title: string
  startDate: string
  endDate: string
  travelGroup: string | null
  budget: number
  interests: string[]
  notes: string
  days: TripDay[]
  warnings: string[]
  /** The published tour this plan opened, or null for a plan generated from the form. */
  tourId: string | null
  /** The tour's own cover image; null for generated plans or a tour without one. */
  coverUrl: string | null
}
