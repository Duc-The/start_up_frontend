/** Hex SHA-256 of a file's content, used to match uploads with stored assets. */
export async function sha256(file: Blob): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer())
  return Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, "0")
  ).join("")
}

/** Path inside the chosen folder, with forward slashes. */
export function relativePath(file: File): string {
  return (file.webkitRelativePath || file.name).replace(/\\/g, "/")
}
