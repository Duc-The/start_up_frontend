/** Open the existing directions workspace outside the original map document. */
export function openPlaceDirections(
  poiId: string,
  point?: { lat: number; lng: number; name: string; dia_chi?: string | null }
) {
  const id = poiId.replace(/^database-poi-/, "")
  const external =
    id.startsWith("map4d:") &&
    point &&
    Number.isFinite(point.lat) &&
    Number.isFinite(point.lng)
  if (!external && !/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(id))
    return false
  const query = new URLSearchParams({
    mode: "directions",
    returnTo: external ? "/map/" : "/map/?poi=" + encodeURIComponent(id),
  })
  if (external) {
    query.set("lat", String(point.lat))
    query.set("lng", String(point.lng))
    query.set("name", point.name)
    query.set("address", point.dia_chi || "")
  }
  ;(window.top || window).location.assign(
    `/places/${encodeURIComponent(id)}?${query}`
  )
  return true
}
