import { actionLabels, mediaLabels } from "../utils/format"
import type { MediaStatus, RowAction } from "../types"

/** Row result: always text and colour together. */
export function ActionBadge({ action }: { action: RowAction }) {
  return <span className={"di-badge di-" + action}>{actionLabels[action]}</span>
}

export function MediaBadge({ status }: { status: MediaStatus }) {
  return <span className={"di-badge di-m-" + status}>{mediaLabels[status]}</span>
}
