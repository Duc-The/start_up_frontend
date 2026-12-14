import { useMemo, useState } from "react"
import { Input, Modal, Segmented, Switch, Table } from "antd"
import type { ColumnsType } from "antd/es/table"
import { CircleAlert, PencilLine, TriangleAlert } from "lucide-react"
import { ActionBadge } from "./ActionBadge"
import { actionLabels, formatNumber } from "../utils/format"
import type { DatasetRow, DatasetSheet, RowAction, RowEdit } from "../types"

type Props = {
  sheets: DatasetSheet[]
  editable: boolean
  saving: boolean
  onEdit: (rows: RowEdit[]) => Promise<unknown>
}

type Filter = "all" | "ERROR" | "WARNING" | "SKIP"

const segments: RowAction[] = ["CREATE", "UPDATE", "SKIP", "ERROR"]

function tally(counts: Record<string, number>) {
  const parts = segments
    .filter((a) => counts[a])
    .map((a) => formatNumber(counts[a]) + " " + actionLabels[a].toLowerCase())
  if (counts.WARNING) parts.push(formatNumber(counts.WARNING) + " cảnh báo")
  return parts.join(", ")
}

export default function SheetReview({ sheets, editable, saving, onEdit }: Props) {
  const firstWithErrors = sheets.find((s) => s.counts.ERROR)?.key
  const [active, setActive] = useState(firstWithErrors || sheets[0]?.key)
  const [filter, setFilter] = useState<Filter>(firstWithErrors ? "ERROR" : "all")
  const [keyword, setKeyword] = useState("")
  const [editing, setEditing] = useState<DatasetRow | null>(null)
  const sheet = sheets.find((s) => s.key === active) || sheets[0]

  const rows = useMemo(() => {
    if (!sheet) return []
    const k = keyword.trim().toLowerCase()
    return sheet.rows.filter((r) => {
      if (filter === "ERROR" && r.action !== "ERROR") return false
      if (filter === "SKIP" && r.action !== "SKIP") return false
      if (filter === "WARNING" && (r.skip || !r.warnings.length)) return false
      return !k || (r.code || "").toLowerCase().includes(k) || r.label.toLowerCase().includes(k)
    })
  }, [sheet, filter, keyword])

  if (!sheet) return null

  const columns: ColumnsType<DatasetRow> = [
    { title: "Dòng", dataIndex: "row", width: 70 },
    {
      title: "Mã",
      dataIndex: "code",
      width: 170,
      render: (code: string | null) =>
        code ? <span className="di-code">{code}</span> : <span className="di-muted">Chưa có</span>,
    },
    {
      title: "Tên",
      dataIndex: "label",
      render: (label: string, r) => (
        <>
          <span className="di-row-label">{label || "Chưa có tên"}</span>
          {r.sample && <span className="di-sample">Dòng mẫu</span>}
        </>
      ),
    },
    {
      title: "Kết quả",
      dataIndex: "action",
      width: 120,
      render: (action: RowAction) => <ActionBadge action={action} />,
    },
    {
      title: "Cần xem",
      key: "notes",
      render: (_, r) =>
        r.errors.length || r.warnings.length ? (
          <ul className="di-notes">
            {r.errors.map((e) => (
              <li key={"e" + e} className="di-note-error">
                <CircleAlert size={14} aria-label="Lỗi" />
                {e}
              </li>
            ))}
            {r.warnings.map((w) => (
              <li key={"w" + w} className="di-note-warning">
                <TriangleAlert size={14} aria-label="Cảnh báo" />
                {w}
              </li>
            ))}
          </ul>
        ) : null,
    },
    ...(editable
      ? [
          {
            title: <span className="di-sr">Thao tác</span>,
            key: "actions",
            width: 190,
            render: (_: unknown, r: DatasetRow) => (
              <div className="di-row-actions">
                <button type="button" onClick={() => setEditing(r)}>
                  <PencilLine size={14} />
                  Sửa
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void onEdit([{ sheet: sheet.key, row: r.row, skip: !r.skip }])}
                >
                  {r.skip ? "Nhập dòng này" : "Bỏ qua"}
                </button>
              </div>
            ),
          },
        ]
      : []),
  ]

  return (
    <div className="di-review">
      <nav className="di-rail" aria-label="Các sheet trong file">
        {sheets.map((s) => {
          const total = s.rows.length || 1
          return (
            <button
              key={s.key}
              type="button"
              className={"di-rail-item" + (s.key === sheet.key ? " di-rail-active" : "")}
              aria-current={s.key === sheet.key ? "true" : undefined}
              onClick={() => {
                setActive(s.key)
                setFilter(s.counts.ERROR ? "ERROR" : "all")
                setKeyword("")
              }}
            >
              <span className="di-rail-title">{s.title}</span>
              <span className="di-rail-sheet">
                Sheet “{s.sheetName}”, {formatNumber(s.rows.length)} dòng
              </span>
              <span className="di-bar" aria-hidden="true">
                {segments.map((a) =>
                  s.counts[a] ? (
                    <span
                      key={a}
                      className={"di-bar-" + a}
                      style={{ width: (s.counts[a] / total) * 100 + "%" }}
                    />
                  ) : null
                )}
              </span>
              <span className={"di-rail-tally" + (s.counts.ERROR ? " di-has-error" : "")}>
                {tally(s.counts)}
              </span>
            </button>
          )
        })}
      </nav>
      <div className="di-sheet">
        <div className="di-sheet-tools">
          <Segmented<Filter>
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: `Tất cả (${sheet.rows.length})` },
              { value: "ERROR", label: `Lỗi (${sheet.counts.ERROR || 0})` },
              { value: "WARNING", label: `Cảnh báo (${sheet.counts.WARNING || 0})` },
              { value: "SKIP", label: `Bỏ qua (${sheet.counts.SKIP || 0})` },
            ]}
          />
          <Input.Search
            allowClear
            placeholder="Tìm theo mã hoặc tên"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            className="di-search"
            aria-label="Tìm dòng theo mã hoặc tên"
          />
        </div>
        <Table<DatasetRow>
          rowKey="row"
          size="middle"
          columns={columns}
          dataSource={rows}
          rowClassName={(r) => (r.action === "ERROR" ? "di-tr-error" : r.skip ? "di-tr-skip" : "")}
          pagination={{ pageSize: 25, hideOnSinglePage: true, showSizeChanger: false }}
          scroll={{ x: 860 }}
          locale={{
            emptyText:
              filter === "ERROR"
                ? "Sheet này không còn dòng lỗi."
                : keyword
                  ? "Không có dòng nào khớp với từ khóa."
                  : "Không có dòng nào trong bộ lọc này.",
          }}
        />
      </div>
      {editing && (
        <RowEditor
          sheet={sheet}
          row={editing}
          saving={saving}
          onClose={() => setEditing(null)}
          onSave={async (edit) => {
            await onEdit([edit])
            setEditing(null)
          }}
        />
      )}
    </div>
  )
}

function RowEditor({
  sheet,
  row,
  saving,
  onClose,
  onSave,
}: {
  sheet: DatasetSheet
  row: DatasetRow
  saving: boolean
  onClose: () => void
  onSave: (edit: RowEdit) => Promise<void>
}) {
  const [cells, setCells] = useState(row.cells)
  const [skip, setSkip] = useState(row.skip)
  const columns = sheet.columns.filter((c) => c in row.cells)
  const flagged = (column: string) => {
    // Messages name their column in quotes: Cột "Địa chỉ" đang trống.
    const quoted = '"' + column.trim() + '"'
    if (row.errors.some((e) => e.includes(quoted))) return "error" as const
    if (row.warnings.some((w) => w.includes(quoted))) return "warning" as const
    return undefined
  }
  function save() {
    const changed = Object.fromEntries(
      Object.entries(cells).filter(([k, v]) => (row.cells[k] ?? "") !== v)
    )
    const edit: RowEdit = { sheet: sheet.key, row: row.row }
    if (Object.keys(changed).length) edit.cells = changed
    if (skip !== row.skip) edit.skip = skip
    if (!edit.cells && edit.skip === undefined) return onClose()
    void onSave(edit).catch(() => undefined)
  }
  return (
    <Modal
      open
      width={720}
      title={`Sửa dòng ${row.row}, sheet “${sheet.sheetName}”`}
      okText="Lưu và kiểm tra lại"
      cancelText="Hủy"
      confirmLoading={saving}
      onOk={save}
      onCancel={onClose}
    >
      <p className="di-editor-hint">
        Sửa ở đây chỉ thay đổi bản xem trước của đợt nhập này, file Excel gốc không đổi. Sau khi lưu,
        hệ thống kiểm tra lại toàn bộ các sheet.
      </p>
      {(row.errors.length > 0 || row.warnings.length > 0) && (
        <ul className="di-notes di-editor-notes">
          {row.errors.map((e) => (
            <li key={e} className="di-note-error">
              <CircleAlert size={14} aria-label="Lỗi" />
              {e}
            </li>
          ))}
          {row.warnings.map((w) => (
            <li key={w} className="di-note-warning">
              <TriangleAlert size={14} aria-label="Cảnh báo" />
              {w}
            </li>
          ))}
        </ul>
      )}
      <label className="di-skip-switch">
        <Switch checked={skip} onChange={setSkip} />
        Bỏ qua dòng này khi nhập
      </label>
      <div className="di-editor-fields">
        {columns.map((column) => {
          const id = `di-cell-${row.row}-${column}`
          return (
            <div key={column} className="di-field">
              <label htmlFor={id}>{column}</label>
              <Input.TextArea
                id={id}
                autoSize={{ minRows: 1, maxRows: 6 }}
                status={flagged(column)}
                value={cells[column] ?? ""}
                onChange={(e) => setCells((c) => ({ ...c, [column]: e.target.value }))}
              />
            </div>
          )
        })}
      </div>
    </Modal>
  )
}
