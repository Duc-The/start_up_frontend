import { getAccessToken } from "@/stores/authStore"
import { refreshSession } from "@/services/httpClient"

/** Runs a signed-in request from inside the map iframe, refreshing the token first if needed. */
export async function authenticated<T>(request: () => Promise<T>) {
  if (!getAccessToken()) await refreshSession()
  return request()
}

/** Sends the visitor to the login page in the top window and back to this place afterwards. */
export function goToLogin(poiId?: string) {
  const from = "/map/" + (poiId ? "?poi=" + encodeURIComponent(poiId) : "")
  const target = window.top || window
  target.location.assign("/login?returnTo=" + encodeURIComponent(from))
}
