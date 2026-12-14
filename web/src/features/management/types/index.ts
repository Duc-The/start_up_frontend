export type Row = {
  id: string
  name?: string
  displayName?: string
  code?: string
  email?: string
  version?: number
  publicationStatus?: string
  status?: string
  details?: Record<string, unknown>
  [key: string]: unknown
}
export type Choice = { id: string; name: string; children?: Choice[] }
/** ManagementMapper.Stop: one stop of a tour, in visiting order. */
export type TourStop = {
  id: string
  poiId: string
  name: string
  stopOrder: number
  visitDurationMinutes: number
  /** The place is published and active, so visitors see this stop. */
  visible: boolean
}
