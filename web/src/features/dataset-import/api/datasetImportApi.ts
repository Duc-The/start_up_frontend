import { api, params } from "@/services/httpClient"
import type { PageData } from "@/types/api"
import type {
  DatasetImport,
  DatasetImportSummary,
  DatasetMediaFile,
  MediaFileDeclaration,
  RowEdit,
  UploadStart,
  UploadTicket,
} from "../types"

const root = "/management/dataset-imports"

export const datasetImportApi = {
  history: (page: number, size: number, signal?: AbortSignal) =>
    api<PageData<DatasetImportSummary>>(root + "?" + params({ page, size }), {
      signal,
    }),
  get: (id: string, signal?: AbortSignal) =>
    api<DatasetImport>(`${root}/${id}`, { signal }),
  upload: (file: File, signal?: AbortSignal) => {
    const body = new FormData()
    body.append("file", file)
    return api<DatasetImport>(root, { method: "POST", body, signal })
  },
  editRows: (id: string, version: number, rows: RowEdit[]) =>
    api<DatasetImport>(`${root}/${id}/rows`, {
      method: "PATCH",
      body: JSON.stringify({ version, rows }),
    }),
  declareMedia: (id: string, version: number, files: MediaFileDeclaration[]) =>
    api<DatasetImport>(`${root}/${id}/media`, {
      method: "PUT",
      body: JSON.stringify({ version, files }),
    }),
  startUpload: (id: string, sha256: string, signal?: AbortSignal) =>
    api<UploadStart>(`${root}/${id}/media/upload`, {
      method: "POST",
      body: JSON.stringify({ sha256 }),
      signal,
    }),
  completeUpload: (id: string, sha256: string, signal?: AbortSignal) =>
    api<DatasetMediaFile>(`${root}/${id}/media/complete`, {
      method: "POST",
      body: JSON.stringify({ sha256 }),
      signal,
    }),
  commit: (id: string, version: number, publish: boolean) =>
    api<DatasetImport>(`${root}/${id}/commit`, {
      method: "POST",
      body: JSON.stringify({ version, publish }),
    }),
}

/**
 * Sends one file straight to Cloudinary with the signed ticket. XHR rather than fetch so the
 * page can show progress on large videos. Our bearer token never goes to Cloudinary.
 */
export function uploadToCloudinary(
  file: File,
  ticket: UploadTicket,
  onProgress: (fraction: number) => void,
  signal?: AbortSignal
): Promise<void> {
  return new Promise((resolve, reject) => {
    const form = new FormData()
    form.append("file", file)
    form.append("api_key", ticket.apiKey)
    form.append("public_id", ticket.publicId)
    form.append("timestamp", String(ticket.timestamp))
    form.append("signature", ticket.signature)
    form.append("overwrite", "false")
    const xhr = new XMLHttpRequest()
    xhr.open("POST", ticket.uploadUrl)
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(e.loaded / e.total)
    }
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(
            new Error(
              xhr.status === 413 || xhr.status === 400
                ? "Cloudinary từ chối file (có thể vượt giới hạn dung lượng của gói). Hãy nén file rồi thử lại."
                : "Cloudinary không nhận file. Hãy thử lại."
            )
          )
    xhr.onerror = () =>
      reject(new Error("Mất kết nối tới Cloudinary. Kiểm tra mạng rồi thử lại."))
    xhr.onabort = () => reject(new DOMException("Đã dừng", "AbortError"))
    signal?.addEventListener("abort", () => xhr.abort(), { once: true })
    xhr.send(form)
  })
}
