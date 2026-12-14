import { useCallback, useRef, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { ApiError } from "@/services/httpClient"
import { datasetImportApi, uploadToCloudinary } from "../api/datasetImportApi"
import { relativePath, sha256 } from "../utils/sha256"
import type { DatasetMediaFile, MediaFileDeclaration } from "../types"
import { datasetKeys } from "./useDatasetImport"

const PARALLEL = 3
export const MAX_MEDIA_FILES = 3000

export type LocalState =
  | { state: "queued" }
  | { state: "uploading"; progress: number }
  | { state: "done" }
  | { state: "error"; message: string }

/**
 * Reads the chosen MEDIA folder in the browser (content hash per file), then uploads the
 * declared files straight to Cloudinary, three at a time. The File objects stay in memory only:
 * after a reload the Admin chooses the folder again, and files already uploaded are recognised
 * by their hash and not sent twice.
 */
export function useMediaUpload(importId: string | null) {
  const client = useQueryClient()
  const files = useRef(new Map<string, File>())
  const [hashing, setHashing] = useState<{ done: number; total: number } | null>(null)
  const [local, setLocal] = useState<Record<string, LocalState>>({})
  const [running, setRunning] = useState(false)
  const abort = useRef<AbortController | null>(null)

  const set = (sha: string, value: LocalState) =>
    setLocal((previous) => ({ ...previous, [sha]: value }))

  /** Hashes the folder; returns the list to declare to the backend. */
  const read = useCallback(async (list: File[]): Promise<MediaFileDeclaration[]> => {
    const usable = list.filter((f) => f.size > 0)
    if (usable.length > MAX_MEDIA_FILES)
      throw new Error(
        `Thư mục có ${usable.length} file, tối đa ${MAX_MEDIA_FILES}. Hãy chia thư mục MEDIA thành nhiều lần tải.`
      )
    files.current = new Map()
    setLocal({})
    const result: MediaFileDeclaration[] = []
    setHashing({ done: 0, total: usable.length })
    try {
      for (let i = 0; i < usable.length; i++) {
        const file = usable[i]
        const hash = await sha256(file)
        files.current.set(hash, file)
        result.push({ path: relativePath(file), bytes: file.size, sha256: hash })
        setHashing({ done: i + 1, total: usable.length })
      }
    } finally {
      setHashing(null)
    }
    return result
  }, [])

  const uploadOne = async (sha: string, signal: AbortSignal) => {
    const file = files.current.get(sha)
    if (!file || !importId) return
    set(sha, { state: "uploading", progress: 0 })
    try {
      const start = await datasetImportApi.startUpload(importId, sha, signal)
      if (start.status === "UPLOADING" && start.ticket) {
        await uploadToCloudinary(
          file,
          start.ticket,
          (progress) => set(sha, { state: "uploading", progress }),
          signal
        )
        await datasetImportApi.completeUpload(importId, sha, signal)
      }
      set(sha, { state: "done" })
    } catch (error) {
      if (signal.aborted) set(sha, { state: "queued" })
      else
        set(sha, {
          state: "error",
          message:
            error instanceof ApiError && error.status === 503
              ? "Máy chủ chưa kết nối được Cloudinary (thiếu cấu hình CLOUDINARY_*). Cấu hình xong rồi bấm Thử lại."
              : error instanceof Error
                ? error.message
                : "Không tải được file",
        })
    }
  }

  /** Uploads every listed file that this browser holds and that is not on Cloudinary yet. */
  const upload = async (entries: DatasetMediaFile[]) => {
    const queue = entries
      .filter((e) => (e.status === "WAITING" || e.status === "UPLOADING") && files.current.has(e.sha256))
      .map((e) => e.sha256)
    if (!queue.length || !importId) return
    const controller = new AbortController()
    abort.current = controller
    setRunning(true)
    setLocal((previous) => {
      const next = { ...previous }
      queue.forEach((sha) => (next[sha] = { state: "queued" }))
      return next
    })
    const worker = async () => {
      for (let sha = queue.shift(); sha && !controller.signal.aborted; sha = queue.shift())
        await uploadOne(sha, controller.signal)
    }
    try {
      await Promise.all(Array.from({ length: PARALLEL }, worker))
    } finally {
      setRunning(false)
      abort.current = null
      await client.invalidateQueries({ queryKey: datasetKeys.detail(importId) })
    }
  }

  return {
    read,
    upload,
    stop: () => abort.current?.abort(),
    hashing,
    running,
    local,
    has: (sha: string) => files.current.has(sha),
    held: () => files.current.size,
  }
}
