import { useState } from "react"
import { Table } from "antd"
import type { ColumnsType } from "antd/es/table"
import { useDatasetHistory } from "../hooks/useDatasetImport"
import { batchLabels, formatDateTime, formatNumber } from "../utils/format"
import type { DatasetImportSummary } from "../types"

function resultText(s: DatasetImportSummary) {
  const counts = Object.values(s.result.counts || {})
  if (!counts.length) return ""
  const created = counts.reduce((n, c) => n + (c.created || 0), 0)
  const updated = counts.reduce((n, c) => n + (c.updated || 0), 0)
  return `${formatNumber(created)} tạo mới, ${formatNumber(updated)} cập nhật` + (s.result.publish ? ", đã đăng" : ", bản nháp")
}

export default function ImportHistory({ onOpen }: { onOpen: (id: string) => void }) {
  const [page, setPage] = useState(0)
  const history = useDatasetHistory(page)
  const columns: ColumnsType<DatasetImportSummary> = [
    { title: "Đợt", dataIndex: "code", width: 150, render: (c: string) => <span className="di-code">{c}</span> },
    { title: "File", dataIndex: "fileName" },
    { title: "Tải lên lúc", dataIndex: "createdAt", width: 150, render: formatDateTime },
    {
      title: "Trạng thái",
      dataIndex: "status",
      width: 140,
      render: (s: DatasetImportSummary["status"]) => <span className={"di-badge di-b-" + s}>{batchLabels[s]}</span>,
    },
    { title: "Kết quả", key: "result", render: (_, s) => resultText(s) },
    {
      title: <span className="di-sr">Thao tác</span>,
      key: "open",
      width: 110,
      render: (_, s) => (
        <button type="button" className="di-link" onClick={() => onOpen(s.id)}>
          {s.status === "PREVIEW" ? "Tiếp tục" : "Xem"}
        </button>
      ),
    },
  ]
  if (history.isError)
    return (
      <p className="di-note-error" role="alert">
        {history.error.message}{" "}
        <button type="button" className="di-link" onClick={() => void history.refetch()}>
          Tải lại
        </button>
      </p>
    )
  return (
    <Table<DatasetImportSummary>
      rowKey="id"
      size="middle"
      loading={history.isPending}
      columns={columns}
      dataSource={history.data?.items}
      scroll={{ x: 760 }}
      pagination={{
        current: page + 1,
        pageSize: history.data?.size || 10,
        total: history.data?.total || 0,
        hideOnSinglePage: true,
        showSizeChanger: false,
        onChange: (p) => setPage(p - 1),
      }}
      locale={{ emptyText: "Chưa có đợt nhập nào. Tải file DATASET.xlsx ở trên để bắt đầu." }}
    />
  )
}
