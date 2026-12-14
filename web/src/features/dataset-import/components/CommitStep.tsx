import { useState } from "react"
import { Radio } from "antd"
import { Database } from "lucide-react"
import { confirmManagementAction } from "@/components/common/managementDialogs"
import { formatDateTime, formatNumber, sheetLabels } from "../utils/format"
import type { DatasetImport } from "../types"

type Props = {
  data: DatasetImport
  committing: boolean
  uploading: boolean
  onCommit: (publish: boolean) => Promise<unknown>
}

export default function CommitStep({ data, committing, uploading, onCommit }: Props) {
  const [publish, setPublish] = useState(true)
  const t = data.totals
  const saved = (t.CREATE || 0) + (t.UPDATE || 0)
  const ready = data.media.filter((m) => m.status === "READY").length
  const waiting = data.media.filter((m) => m.status === "WAITING" || m.status === "UPLOADING").length

  const blocker =
    data.status === "EXPIRED"
      ? "Đợt nhập đã quá 72 giờ. Hãy tải file Excel lên lại."
      : t.ERROR
        ? `Còn ${formatNumber(t.ERROR)} dòng lỗi. Sửa hoặc bấm Bỏ qua ở từng dòng trước khi nhập.`
        : !saved
          ? "Không có dòng nào để nhập."
          : uploading
            ? "Đang tải ảnh và video lên. Chờ xong hoặc dừng tải trước khi nhập."
            : ""

  async function commit() {
    const ok = await confirmManagementAction(
      publish ? "Nhập và đăng ngay?" : "Nhập và lưu nháp?",
      `${formatNumber(saved)} dòng sẽ được lưu (${formatNumber(t.CREATE || 0)} tạo mới, ${formatNumber(t.UPDATE || 0)} cập nhật)` +
        (ready ? `, gắn ${formatNumber(ready)} ảnh/video` : "") +
        (publish
          ? ". Nội dung hiện ngay với khách."
          : ". Nội dung ở trạng thái Bản nháp, cần duyệt trước khi khách thấy.") +
        " Thao tác này không hoàn tác được; nếu nhập lại file sau, các dòng được cập nhật theo mã.",
      publish ? "Nhập và đăng" : "Nhập và lưu nháp"
    )
    if (ok) await onCommit(publish).catch(() => undefined)
  }

  return (
    <div className="di-commit">
      <Radio.Group
        value={publish}
        onChange={(e) => setPublish(e.target.value as boolean)}
        className="di-choice"
        aria-label="Trạng thái nội dung sau khi nhập"
      >
        <Radio value={true}>
          <strong>Đăng ngay</strong>
          <span>Địa điểm, sản phẩm, câu chuyện và sự kiện hiện ngay trên bản đồ và trang khám phá.</span>
        </Radio>
        <Radio value={false}>
          <strong>Lưu nháp</strong>
          <span>Lưu ở trạng thái Bản nháp để rà soát, rồi gửi duyệt từng mục trong cổng quản lý.</span>
        </Radio>
      </Radio.Group>
      <div className="di-commit-side">
        <p>
          Sẽ lưu <strong>{formatNumber(saved)}</strong> dòng: {formatNumber(t.CREATE || 0)} tạo mới,{" "}
          {formatNumber(t.UPDATE || 0)} cập nhật, {formatNumber(t.SKIP || 0)} bỏ qua.
          {data.media.length > 0 && (
            <>
              {" "}
              Gắn {formatNumber(ready)} ảnh/video.
              {waiting > 0 && ` ${formatNumber(waiting)} file chưa tải lên sẽ không được gắn.`}
            </>
          )}
        </p>
        {blocker && (
          <p className="di-note-error" role="status">
            {blocker}
          </p>
        )}
        <button
          type="button"
          className="mg-primary di-commit-button"
          disabled={!!blocker || !data.committable || committing}
          onClick={() => void commit()}
        >
          <Database size={16} />
          {committing ? "Đang nhập…" : "Nhập vào hệ thống"}
        </button>
      </div>
    </div>
  )
}

export function ImportResult({ data }: { data: DatasetImport }) {
  const r = data.result
  const counts = Object.entries(r.counts || {})
  return (
    <div className="di-result" role="status">
      <h2>Đã nhập xong đợt {data.code}</h2>
      <p>
        {r.committedAt && formatDateTime(r.committedAt) + ". "}
        {r.publish
          ? "Nội dung đã được đăng và hiện với khách."
          : "Nội dung được lưu ở trạng thái Bản nháp: vào từng mục để gửi duyệt."}
      </p>
      <table className="di-result-table">
        <thead>
          <tr>
            <th scope="col">Loại dữ liệu</th>
            <th scope="col">Tạo mới</th>
            <th scope="col">Cập nhật</th>
          </tr>
        </thead>
        <tbody>
          {counts.map(([key, c]) => (
            <tr key={key}>
              <th scope="row">{sheetLabels[key] || key}</th>
              <td>{formatNumber(c.created || 0)}</td>
              <td>{formatNumber(c.updated || 0)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {r.media && (
        <p className="di-muted">
          Đã gắn {formatNumber(r.media.linked || 0)} ảnh/video.
          {!!r.media.notUploaded && ` ${formatNumber(r.media.notUploaded)} file chưa tải lên nên chưa gắn.`}
          {!!r.media.noStory &&
            ` ${formatNumber(r.media.noStory)} file thuộc câu chuyện nhưng POI chưa có câu chuyện nên chưa gắn.`}
        </p>
      )}
    </div>
  )
}
