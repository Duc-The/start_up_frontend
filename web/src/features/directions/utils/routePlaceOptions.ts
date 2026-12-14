import { normalizeSearchText } from "@/utils/searchText"

interface PlaceOption {
  id: string
  name: string
}
export function routePlaceOptions(
  text: string,
  origin: boolean,
  suggestions: (PlaceOption & { type: string })[],
  selected?: PlaceOption
) {
  const keyword = normalizeSearchText(text)
  const matchesGps =
    !keyword || normalizeSearchText("Vị trí hiện tại").includes(keyword)
  const options = [
    ...(origin && matchesGps
      ? [{ value: "current-location", label: "Vị trí hiện tại" }]
      : []),
    ...suggestions
      .filter((p) => p.type === "POI")
      .map((p) => ({ value: p.id, label: p.name })),
  ]
  if (!keyword && selected && !options.some((p) => p.value === selected.id)) {
    options.unshift({ value: selected.id, label: selected.name })
  }
  return options
}
