// Mirrors DatasetImportService records (backend service/management/DatasetImportService.java).

export type RowAction = "CREATE" | "UPDATE" | "SKIP" | "ERROR"

export interface DatasetRow {
  row: number
  /** null when the code cell is empty. */
  code: string | null
  label: string
  action: RowAction
  skip: boolean
  sample: boolean
  errors: string[]
  warnings: string[]
  cells: Record<string, string>
}

/** counts: CREATE, UPDATE, SKIP, ERROR and WARNING. */
export interface DatasetSheet {
  key: string
  title: string
  sheetName: string
  columns: string[]
  counts: Record<string, number>
  rows: DatasetRow[]
}

export type MediaKind = "POI" | "PRODUCT" | "PRODUCT_TYPE" | "EVENT"
export type MediaStatus = "SKIPPED" | "WAITING" | "UPLOADING" | "READY" | "LINKED"

export interface DatasetMediaFile {
  path: string
  code: string
  role: string
  kind: MediaKind | null
  resourceType: string
  bytes: number
  sha256: string
  status: MediaStatus
  problem: string
  assetId: string | null
  url: string | null
}

export type BatchStatus = "PREVIEW" | "COMMITTED" | "EXPIRED"

/** summary.result written at commit; empty before. */
export interface DatasetResult {
  publish?: boolean
  committedAt?: string
  counts?: Record<string, { created?: number; updated?: number }>
  media?: { notUploaded?: number; linked?: number; noStory?: number }
}

export interface DatasetImport {
  id: string
  code: string
  status: BatchStatus
  version: number
  fileName: string
  createdAt: string
  expiresAt: string
  committable: boolean
  notices: string[]
  newAreas: string[]
  newCategories: string[]
  totals: Record<string, number>
  sheets: DatasetSheet[]
  media: DatasetMediaFile[]
  result: DatasetResult
}

export interface DatasetImportSummary {
  id: string
  code: string
  status: BatchStatus
  fileName: string
  createdAt: string
  result: DatasetResult
}

export interface RowEdit {
  sheet: string
  row: number
  cells?: Record<string, string>
  skip?: boolean
}

export interface MediaFileDeclaration {
  path: string
  bytes: number
  sha256: string
}

export interface UploadTicket {
  id: string
  uploadUrl: string
  apiKey: string
  publicId: string
  timestamp: number
  signature: string
  expiresAt: string
}

/** ticket is null when the file is already on Cloudinary. */
export interface UploadStart {
  status: "READY" | "UPLOADING"
  ticket: UploadTicket | null
}
