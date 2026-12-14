import { useQuery } from "@tanstack/react-query"
import { managementApi } from "../api/managementApi"
import { base } from "../config/managementConfig"
import type { PageData } from "@/types/api"
import type { Row, TourStop } from "../types"

/** Stops of a tour, in visiting order. */
export function useTourStops(tourId: string | undefined) {
  return useQuery({
    queryKey: ["management", "tour-stops", tourId],
    enabled: !!tourId,
    queryFn: ({ signal }) =>
      managementApi<TourStop[]>(base + "tours/" + tourId + "/stops", { signal }),
  })
}

/** Published places that can become stops, searched by name or code. */
export function useStopCandidates(keyword: string) {
  return useQuery({
    queryKey: ["management", "stop-candidates", keyword],
    queryFn: ({ signal }) =>
      managementApi<PageData<Row>>(
        base +
          "pois?status=PUBLISHED&size=30" +
          (keyword ? "&keyword=" + encodeURIComponent(keyword) : ""),
        { signal }
      ),
    staleTime: 30_000,
  })
}

/** PUT /management/tours/{id}/stops: replaces every stop; returns the tour with its new version. */
export function saveTourStops(
  tourId: string,
  version: number | undefined,
  stops: { poiId: string; visitDurationMinutes: number }[]
) {
  return managementApi<Row>(base + "tours/" + tourId + "/stops", {
    method: "PUT",
    body: JSON.stringify({ version, stops }),
  })
}
