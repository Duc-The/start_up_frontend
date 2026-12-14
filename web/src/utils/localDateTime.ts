/** ISO instant -> value for <input type="datetime-local"> in the viewer's time zone. */
export function toLocalInput(iso: unknown): string {
  if (!iso) return ""
  const d = new Date(String(iso))
  if (Number.isNaN(d.getTime())) return ""
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16)
}
