import { useMemo, useState } from "react"
import { Progress, Segmented, Table } from "antd"
import type { ColumnsType } from "antd/es/table"
import { toast } from "sonner"
import { FolderOpen, LoaderCircle, RotateCcw, Square, UploadCloud } from "lucide-react"
import { MediaBadge } from "./ActionBadge"
import { formatBytes, formatNumber, roleLabel } from "../utils/format"
import type { useMediaUpload } from "../hooks/useMediaUpload"
import type { DatasetMediaFile, MediaFileDeclaration } from "../types"

type Props = {
  media: DatasetMediaFile[]
  editable: boolean
  uploader: ReturnType<typeof useMediaUpload>
  declaring: boolean
  onDeclare: (files: MediaFileDeclaration[]) => Promise<unknown>
}

type Filter = "attention" | "waiting" | "done" | "all"

export default function MediaStep({ media, editable, uploader, declaring, onDeclare }: Props) {
  const { local, running, hashing } = uploader
  const [filter, setFilter] = useState<Filter>("attention")

  const failed = media.filter((m) => local[m.sha256]?.state === "error")
  const skipped = media.filter((m) => m.status === "SKIPPED")
  const waiting = media.filter((m) => m.status === "WAITING" || m.status === "UPLOADING")
  const done = media.filter((m) => m.status === "READY" || m.status === "LINKED")
  const missingLocally = waiting.filter((m) => !uploader.has(m.sha256))
  const uploadable = media.length - skipped.length
  const inFlight = media.filter((m) => local[m.sha256]?.state === "uploading")

  const rows = useMemo(() => {
    switch (filter) {
      case "attention":
        return media.filter((m) => m.status === "SKIPPED" || local[m.sha256]?.state === "error")
      case "waiting":
        return media.filter((m) => m.status === "WAITING" || m.status === "UPLOADING")
      case "done":
        return media.filter((m) => m.status === "READY" || m.status === "LINKED")
      default:
        return media
    }
  }, [media, filter, local])

  async function choose(list: FileList | null) {
    if (!list?.length) return
    try {
      const declared = await uploader.read(Array.from(list))
      await onDeclare(declared)
      setFilter("attention")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Không đọc được thư mục")
    }
  }

  const columns: ColumnsType<DatasetMediaFile> = [
    {
      title: "File",
      dataIndex: "path",
      render: (path: string, m) => (
        <span className="di-path" title={path}>
          {path}
          {m.url && (
            <a href={m.url} target="_blank" rel="noreferrer" className="di-open">
              Xem
            </a>
          )}
        </span>
      ),
    },
    { title: "Mã", dataIndex: "code", width: 150, render: (c: string) => <span className="di-code">{c}</span> },
    { title: "Vai trò", dataIndex: "role", width: 130, render: (r: string) => (r ? roleLabel(r) : "") },
    { title: "Dung lượng", dataIndex: "bytes", width: 105, render: formatBytes },
    {
      title: "Trạng thái",
      key: "status",
      width: 170,
      render: (_, m) => {
        const l = local[m.sha256]
        if (l?.state === "uploading")
          return <Progress percent={Math.round(l.progress * 100)} size="small" aria-label="Tiến độ tải lên" />
        if (l?.state === "queued") return <span className="di-badge di-m-QUEUED">Đang xếp hàng</span>
        if (l?.state === "error") return <span className="di-badge di-ERROR">Tải lỗi</span>
        return <MediaBadge status={m.status} />
      },
    },
    {
      title: "Ghi chú",
      key: "note",
      render: (_, m) => {
        const l = local[m.sha256]
        if (l?.state === "error") return <span className="di-note-error">{l.message}</span>
        if (m.problem) return <span className="di-muted">{m.problem}</span>
        if (m.status === "WAITING" && !uploader.has(m.sha256))
          return <span className="di-muted">Chọn lại thư mục MEDIA để tải file này</span>
        return null
      },
    },
  ]

  const picker = (
    <label className={"di-folder" + (!editable || running || declaring || hashing ? " di-disabled" : "")}>
      <input
        type="file"
        multiple
        ref={(el) => el?.setAttribute("webkitdirectory", "")}
        disabled={!editable || running || declaring || !!hashing}
        onChange={(e) => {
          void choose(e.target.files)
          e.target.value = ""
        }}
      />
      <FolderOpen size={17} />
      {media.length ? "Chọn lại thư mục MEDIA" : "Chọn thư mục MEDIA"}
    </label>
  )

  return (
    <div className="di-media">
      {!media.length && !hashing && (
        <div className="di-media-guide">
          <p>
            Ảnh và video được gắn theo vị trí trong thư mục: <code>MEDIA/&lt;Mã&gt;/&lt;vai trò&gt;/&lt;tên file&gt;</code>.
            Mã là mã POI, sản phẩm, loại sản phẩm hoặc sự kiện trong file Excel (với sheet DATA, dùng cột Mã của
            bản xem trước).
          </p>
          <dl>
            <dt>POI</dt>
            <dd>cover, gallery, video; câu chuyện: logo, founder, tour, process, business, step-1 đến step-5; cert</dd>
            <dt>Sản phẩm</dt>
            <dd>cover, gallery, cert (chỉ ảnh)</dd>
            <dt>Loại sản phẩm</dt>
            <dd>thumbnail, banner, gallery, process, stage-1 đến stage-5</dd>
            <dt>Sự kiện</dt>
            <dd>banner, cover, gallery</dd>
          </dl>
          <p className="di-muted">
            Bước này không bắt buộc: có thể nhập dữ liệu trước và tải ảnh sau ở một đợt nhập mới. Ảnh tối đa 10 MB,
            video tối đa 200 MB.
          </p>
        </div>
      )}

      <div className="di-media-bar">
        {picker}
        {hashing && (
          <span className="di-hashing" role="status">
            <LoaderCircle className="di-spin" size={16} />
            Đang đọc {formatNumber(hashing.done)}/{formatNumber(hashing.total)} file
          </span>
        )}
        {declaring && (
          <span className="di-hashing" role="status">
            <LoaderCircle className="di-spin" size={16} />
            Đang đối chiếu với dữ liệu
          </span>
        )}
        {media.length > 0 && editable && (
          <>
            {running ? (
              <button type="button" className="di-secondary" onClick={uploader.stop}>
                <Square size={15} />
                Dừng tải lên
              </button>
            ) : (
              <button
                type="button"
                className="mg-primary"
                disabled={!waiting.length || waiting.length === missingLocally.length}
                onClick={() => void uploader.upload(media)}
              >
                {failed.length ? <RotateCcw size={16} /> : <UploadCloud size={16} />}
                {failed.length
                  ? `Thử lại ${formatNumber(failed.length)} file lỗi`
                  : `Tải lên ${formatNumber(waiting.length - missingLocally.length)} file`}
              </button>
            )}
          </>
        )}
      </div>

      {media.length > 0 && (
        <>
          <div className="di-media-progress">
            <Progress
              percent={uploadable ? Math.floor((done.length / uploadable) * 100) : 0}
              format={() => `${formatNumber(done.length)}/${formatNumber(uploadable)} file đã lên Cloudinary`}
              aria-label="Tiến độ tải ảnh và video"
            />
            <p className="di-muted">
              {skipped.length > 0 && `${formatNumber(skipped.length)} file không dùng được (xem lý do bên dưới). `}
              {running && `Đang tải ${formatNumber(inFlight.length)} file cùng lúc. `}
              {!running &&
                missingLocally.length > 0 &&
                `${formatNumber(missingLocally.length)} file chưa tải lên: hãy chọn lại thư mục MEDIA trên máy này. `}
            </p>
          </div>
          <div className="di-sheet-tools">
            <Segmented<Filter>
              value={filter}
              onChange={setFilter}
              options={[
                { value: "attention", label: `Cần xem (${skipped.length + failed.length})` },
                { value: "waiting", label: `Chờ tải (${waiting.length})` },
                { value: "done", label: `Đã tải (${done.length})` },
                { value: "all", label: `Tất cả (${media.length})` },
              ]}
            />
          </div>
          <Table<DatasetMediaFile>
            rowKey="path"
            size="small"
            columns={columns}
            dataSource={rows}
            pagination={{ pageSize: 50, hideOnSinglePage: true, showSizeChanger: false }}
            scroll={{ x: 900 }}
            locale={{
              emptyText: filter === "attention" ? "Không có file nào cần xem." : "Không có file nào trong bộ lọc này.",
            }}
          />
        </>
      )}
    </div>
  )
}
