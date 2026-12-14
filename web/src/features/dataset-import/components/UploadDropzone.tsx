import { useState, type DragEvent } from "react"
import { FileSpreadsheet, LoaderCircle } from "lucide-react"

type Props = {
  busy: boolean
  onFile: (file: File) => void
  compact?: boolean
}

export default function UploadDropzone({ busy, onFile, compact }: Props) {
  const [over, setOver] = useState(false)
  function drop(event: DragEvent) {
    event.preventDefault()
    setOver(false)
    const file = event.dataTransfer.files[0]
    if (file && !busy) onFile(file)
  }
  return (
    <label
      className={"di-drop" + (over ? " di-drop-over" : "") + (compact ? " di-drop-compact" : "")}
      onDragOver={(e) => {
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={drop}
      aria-busy={busy}
    >
      <input
        type="file"
        accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        disabled={busy}
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ""
          if (file) onFile(file)
        }}
      />
      {busy ? <LoaderCircle className="di-spin" size={28} /> : <FileSpreadsheet size={28} />}
      <span className="di-drop-title">
        {busy ? "Đang đọc file…" : "Chọn hoặc kéo thả file DATASET.xlsx"}
      </span>
      {!compact && (
        <span className="di-drop-hint">
          File .xlsx, tối đa 10 MB. Hệ thống đọc từng sheet và cho bạn xem trước, chưa lưu gì cho
          tới khi bạn bấm Nhập vào hệ thống.
        </span>
      )}
    </label>
  )
}
