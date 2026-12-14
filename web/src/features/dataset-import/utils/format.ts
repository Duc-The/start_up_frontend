import type { RowAction, MediaStatus, BatchStatus } from "../types"

export const actionLabels: Record<RowAction, string> = {
  CREATE: "Tạo mới",
  UPDATE: "Cập nhật",
  ERROR: "Lỗi",
  SKIP: "Bỏ qua",
}

export const mediaLabels: Record<MediaStatus, string> = {
  WAITING: "Chờ tải lên",
  UPLOADING: "Đang tải lên",
  READY: "Đã tải lên",
  LINKED: "Đã gắn",
  SKIPPED: "Không dùng",
}

export const batchLabels: Record<BatchStatus, string> = {
  PREVIEW: "Đang xem trước",
  COMMITTED: "Đã nhập",
  EXPIRED: "Đã hết hạn",
}

export const sheetLabels: Record<string, string> = {
  businesses: "Doanh nghiệp",
  pois: "Địa điểm",
  productTypes: "Loại sản phẩm",
  products: "Sản phẩm",
  listings: "Điểm bán",
  certifications: "Chứng nhận",
  stories: "Câu chuyện",
  events: "Sự kiện",
}

export const roleLabels: Record<string, string> = {
  cover: "Ảnh bìa",
  gallery: "Thư viện ảnh",
  video: "Video",
  logo: "Logo",
  founder: "Người sáng lập",
  tour: "Tham quan",
  process: "Quy trình",
  business: "Cơ sở",
  cert: "Chứng nhận",
  thumbnail: "Ảnh đại diện",
  banner: "Banner",
}

export function roleLabel(role: string) {
  const step = /^(step|stage)-(\d)$/.exec(role)
  if (step) return (step[1] === "step" ? "Bước " : "Giai đoạn ") + step[2]
  return roleLabels[role] || role
}

const dateTime = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "short",
  timeStyle: "short",
})
export const formatDateTime = (value: string) => dateTime.format(new Date(value))

export function formatBytes(bytes: number) {
  if (bytes < 1024 * 1024) return Math.max(1, Math.round(bytes / 1024)) + " KB"
  return (bytes / 1024 / 1024).toFixed(1).replace(".", ",") + " MB"
}

const number = new Intl.NumberFormat("vi-VN")
export const formatNumber = (value: number) => number.format(value)
