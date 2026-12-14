import { ApiError } from "@/services/httpClient"

/** Only an explicit no-route response hides a mode; transport failures remain unknown. */
export function hasNoRoute(result: {
  data?: { routes: unknown[] }
  error: Error | null
}) {
  return (
    result.data?.routes.length === 0 ||
    (result.error instanceof ApiError && result.error.status === 404)
  )
}
