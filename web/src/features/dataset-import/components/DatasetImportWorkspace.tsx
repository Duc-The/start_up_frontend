import { useEffect } from "react"
import { ConfigProvider, Skeleton } from "antd"
import viVN from "antd/locale/vi_VN"
import { useSearchParams } from "react-router-dom"
import { CircleAlert, FilePlus2 } from "lucide-react"
import { antdTheme } from "@/lib/antdTheme"
import "@/assets/styles/dataset-import.css"
import UploadDropzone from "./UploadDropzone"
import SheetReview from "./SheetReview"
import MediaStep from "./MediaStep"
import CommitStep, { ImportResult } from "./CommitStep"
import ImportHistory from "./ImportHistory"
import { useDatasetImport, useDatasetMutations } from "../hooks/useDatasetImport"
import { useMediaUpload } from "../hooks/useMediaUpload"
import { batchLabels, formatDateTime, formatNumber } from "../utils/format"
import type { DatasetImport } from "../types"

const PARAM = "dot"

export default function DatasetImportWorkspace() {
  const [search, setSearch] = useSearchParams()
  const id = search.get(PARAM)
  const query = useDatasetImport(id)
  const mutations = useDatasetMutations(id)
  const uploader = useMediaUpload(id)

  const open = (next: string | null) =>
    setSearch(
      (previous) => {
        const params = new URLSearchParams(previous)
        if (next) params.set(PARAM, next)
        else params.delete(PARAM)
        return params
      },
      { replace: false }
    )

  // Leaving the page stops uploads in progress: ask first.
  useEffect(() => {
    if (!uploader.running) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [uploader.running])

  async function upload(file: File) {
    const data = await mutations.upload.mutateAsync(file).catch(() => null)
    if (data) open(data.id)
  }

  return (
    <ConfigProvider theme={antdTheme} locale={viVN}>
      <div className="di-page">
        {!id && (
          <>
            <section className="di-start" aria-labelledby="di-start-title">
              <h2 id="di-start-title">Tải file lên để xem trước</h2>
              <UploadDropzone busy={mutations.upload.isPending} onFile={(f) => void upload(f)} />
            </section>
            <section className="di-section" aria-labelledby="di-history-title">
              <h2 id="di-history-title">Các đợt nhập của bạn</h2>
              <ImportHistory onOpen={open} />
            </section>
          </>
        )}
        {id && query.isPending && <Skeleton active paragraph={{ rows: 8 }} />}
        {id && query.isError && (
          <div className="di-section di-failed" role="alert">
            <CircleAlert size={20} />
            <div>
              <p>{query.error.message}</p>
              <div className="di-inline-actions">
                <button type="button" className="di-secondary" onClick={() => void query.refetch()}>
                  Tải lại
                </button>
                <button type="button" className="di-link" onClick={() => open(null)}>
                  Về danh sách đợt nhập
                </button>
              </div>
            </div>
          </div>
        )}
        {id && query.data && (
          <ImportView
            data={query.data}
            mutations={mutations}
            uploader={uploader}
            onClose={() => open(null)}
          />
        )}
      </div>
    </ConfigProvider>
  )
}

function ImportView({
  data,
  mutations,
  uploader,
  onClose,
}: {
  data: DatasetImport
  mutations: ReturnType<typeof useDatasetMutations>
  uploader: ReturnType<typeof useMediaUpload>
  onClose: () => void
}) {
  const editable = data.status === "PREVIEW"
  const errors = data.totals.ERROR || 0
  const uploadable = data.media.filter((m) => m.status !== "SKIPPED")
  const uploaded = uploadable.filter((m) => m.status === "READY" || m.status === "LINKED").length
  const committed = data.status === "COMMITTED"

  const steps = [
    {
      title: "Kiểm tra dữ liệu",
      state: errors ? "todo" : "done",
      text: errors ? `Còn ${formatNumber(errors)} dòng lỗi` : "Không còn dòng lỗi",
    },
    {
      title: "Ảnh và video",
      state: !uploadable.length ? "optional" : uploaded === uploadable.length ? "done" : "todo",
      text: !data.media.length
        ? "Không bắt buộc, chưa chọn thư mục"
        : `${formatNumber(uploaded)}/${formatNumber(uploadable.length)} file đã tải lên`,
    },
    {
      title: "Nhập vào hệ thống",
      state: committed ? "done" : data.committable ? "ready" : "todo",
      text: committed ? "Đã nhập" : data.committable ? "Sẵn sàng nhập" : "Chưa sẵn sàng",
    },
  ]

  return (
    <>
      <header className="di-batch">
        <div>
          <h2>{data.fileName || "Đợt nhập"}</h2>
          <p>
            Đợt {data.code}, tải lên {formatDateTime(data.createdAt)}.{" "}
            {data.status === "PREVIEW" && `Giữ bản xem trước tới ${formatDateTime(data.expiresAt)}.`}
          </p>
        </div>
        <span className={"di-badge di-b-" + data.status}>{batchLabels[data.status]}</span>
        <button type="button" className="di-secondary" onClick={onClose} disabled={uploader.running}>
          <FilePlus2 size={16} />
          Nhập file khác
        </button>
      </header>

      {!committed && (
        <ol className="di-steps" aria-label="Các bước nhập">
          {steps.map((s, i) => (
            <li key={s.title} className={"di-step di-step-" + s.state}>
              <a href={"#di-step-" + (i + 1)}>
                <span className="di-step-number" aria-hidden="true">
                  {i + 1}
                </span>
                <span className="di-step-title">{s.title}</span>
                <span className="di-step-text">{s.text}</span>
              </a>
            </li>
          ))}
        </ol>
      )}

      {committed && <ImportResult data={data} />}

      {data.notices.length > 0 && (
        <ul className="di-notices">
          {data.notices.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}

      {(data.newAreas.length > 0 || data.newCategories.length > 0) && !committed && (
        <details className="di-new">
          <summary>
            Sẽ tạo thêm {formatNumber(data.newAreas.length)} khu vực và {formatNumber(data.newCategories.length)} loại
            địa điểm
          </summary>
          {data.newAreas.length > 0 && <p>Khu vực: {data.newAreas.join(", ")}</p>}
          {data.newCategories.length > 0 && <p>Loại địa điểm: {data.newCategories.join(", ")}</p>}
        </details>
      )}

      <section className="di-section" id="di-step-1" aria-labelledby="di-step-1-title">
        <h2 id="di-step-1-title">{committed ? "Các dòng đã nhập" : "1. Kiểm tra dữ liệu"}</h2>
        <SheetReview
          sheets={data.sheets}
          editable={editable}
          saving={mutations.editRows.isPending}
          onEdit={(rows) => mutations.editRows.mutateAsync(rows)}
        />
      </section>

      {(editable || data.media.length > 0) && (
        <section className="di-section" id="di-step-2" aria-labelledby="di-step-2-title">
          <h2 id="di-step-2-title">{committed ? "Ảnh và video" : "2. Ảnh và video"}</h2>
          <MediaStep
            media={data.media}
            editable={editable}
            uploader={uploader}
            declaring={mutations.declareMedia.isPending}
            onDeclare={(files) => mutations.declareMedia.mutateAsync(files)}
          />
        </section>
      )}

      {editable && (
        <section className="di-section" id="di-step-3" aria-labelledby="di-step-3-title">
          <h2 id="di-step-3-title">3. Nhập vào hệ thống</h2>
          <CommitStep
            data={data}
            committing={mutations.commit.isPending}
            uploading={uploader.running}
            onCommit={(publish) => mutations.commit.mutateAsync(publish)}
          />
        </section>
      )}
      {data.status === "EXPIRED" && (
        <p className="di-note-error" role="status">
          Đợt nhập đã quá 72 giờ nên không nhập được nữa. Bấm Nhập file khác để tải file lên lại.
        </p>
      )}
    </>
  )
}
