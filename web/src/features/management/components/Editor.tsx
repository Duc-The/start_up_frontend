import { useQueryClient } from "@tanstack/react-query"
import { useEditorMedia } from "../hooks/useEditorMedia"
import { saveEditorRecord } from "../api/saveEditorRecord"
import { normalizeCatalogCode } from "@/utils/catalogCode"
import { slugify } from "@/utils/slugify"
import { Modal, ConfigProvider } from "antd"
import viVN from "antd/locale/vi_VN"
import { antdTheme } from "@/lib/antdTheme"
import {
  catalogFields as catalogFieldMap,
  requiredFields,
} from "../config/editorConfig"
import { navigation } from "../config/managementConfig"
import { requestManagementReason } from "@/components/common/managementDialogs"
import SearchableSelect from "@/components/common/SearchableSelect"
import { useMemo, useState } from "react"

import { useQuery } from "@tanstack/react-query"

import { Check, LoaderCircle } from "lucide-react"

import { toast } from "sonner"

import { managementApi } from "@/features/management/api/managementApi"

import type { PageData } from "@/types/api"

import "@/assets/styles/management.css"
import type { Row, Choice } from "@/features/management/types"

import {
  words,
  statuses,
  contentTypes,
  base,
} from "@/features/management/config/managementConfig"

import Attachments from "./Attachments"

import OperationalControls from "./OperationalControls"

import Field from "./Field"

import TourStops, { type StopDraft } from "./TourStops"
import { saveTourStops, useTourStops } from "../hooks/useTourStops"

export default function Editor({
  section,
  row,
  admin,
  onClose,
  onDone,
}: {
  section: string
  row: Row
  admin: boolean
  onClose: () => void
  onDone: () => void
}) {
  const client = useQueryClient()
  const [record, setRecord] = useState(row)
  const [form, setForm] = useState<Record<string, unknown>>(
      section.startsWith("catalogs/")
        ? {
            name: row.name || "",
            code: row.code || "",
            slug: row.slug || "",
            iconUrl: row.iconUrl || "",
            colorHex: row.colorHex || "#24823C",
            parentId: row.parentId || null,
            sortOrder: row.sortOrder || 0,
            active: row.active ?? true,
            introduction: row.introduction || "",
            history: row.history || "",
            productionProcess: row.productionProcess || "",
          }
        : { ...row.details }
    ),
    [uploadBusy, setUploadBusy] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("")
  const media = useEditorMedia(section, record, form)
  // Tour stops are edited here and saved together with the tour by "Lưu thay đổi".
  const tourStops = useTourStops(
    section === "tours" && record.id ? record.id : undefined
  )
  const [stopDraft, setStopDraft] = useState<StopDraft[] | null>(null)
  const loadedStops = useMemo<StopDraft[]>(
    () =>
      (tourStops.data || []).map((s) => ({
        poiId: s.poiId,
        name: s.name,
        minutes: s.visitDurationMinutes,
        visible: s.visible,
      })),
    [tourStops.data]
  )
  const stops = stopDraft ?? loadedStops
  const stopsDirty =
    stopDraft !== null &&
    JSON.stringify(stopDraft) !== JSON.stringify(loadedStops)
  const savingDisabled =
    busy ||
    uploadBusy ||
    media.loading ||
    !!media.error ||
    media.ids.length > 50
  const choices = useQuery<Record<string, Choice[]>>({
    queryKey: ["management", "choices", section],
    enabled: section !== "catalogs/areas",
    queryFn: async () => {
      // The API pages at 100, so read every page: a choice past the first
      // page could otherwise never be picked.
      const everything = async (resource: string) => {
        const items: Choice[] = []
        for (let page = 0; ; page++) {
          const data = await managementApi<PageData<Choice>>(
            base + resource + "?size=100&page=" + page
          )
          items.push(...data.items)
          if (!data.items.length || items.length >= data.total) return items
        }
      }
      const [filters, businesses, pois, products] = await Promise.all([
        managementApi<Record<string, Choice[]>>("/home/filters"),
        everything("businesses"),
        everything("pois"),
        everything("products"),
      ])
      return { ...filters, businesses, pois, products }
    },
  })
  const editable =
    (!!row.details || (section.startsWith("catalogs/") && admin)) &&
    (section !== "businesses" || admin || !!row.id)
  // The slug follows the name until someone edits the slug by hand.
  const change = (key: string, value: unknown) =>
    setForm((f) => {
      const next = { ...f, [key]: value }
      if (
        key === "name" &&
        "slug" in f &&
        (!f.slug || f.slug === slugify(String(f.name || "")))
      )
        next.slug = slugify(String(value || ""))
      return next
    })
  async function save() {
    if (savingDisabled) return
    if (section === "tours" && stopsDirty && stopDraft?.length === 0) {
      setError(
        "Tour cần ít nhất 1 điểm dừng. Thêm lại một địa điểm trước khi lưu."
      )
      return
    }
    const missing = (requiredFields[section] || []).filter(
      (key) =>
        form[key] === null ||
        form[key] === undefined ||
        String(form[key]).trim() === ""
    )
    if (missing.length) {
      setError(
        "Vui lòng nhập đầy đủ: " +
          missing
            .map((key) =>
              key === "code" && section === "catalogs/areas"
                ? "Mã khu vực"
                : words[key] || key
            )
            .join(", ")
      )
      return
    }
    setBusy(true)
    setError("")
    try {
      const body: Record<string, unknown> = {
        ...form,
        version: record.version ?? form.version,
      }
      if (section.startsWith("catalogs/") && typeof body.code === "string")
        body.code = normalizeCatalogCode(body.code)
      if (
        [
          "catalogs/areas",
          "catalogs/activities",
          "catalogs/amenities",
        ].includes(section) &&
        !/^[A-Z][A-Z0-9_]*$/.test(String(body.code || ""))
      )
        throw new Error(
          "Mã phải bắt đầu bằng chữ A–Z, chỉ gồm chữ viết hoa, số và dấu gạch dưới (_). Ví dụ: HAI_CHAU."
        )
      if (section === "certifications" && body.type === "OTHER")
        delete (body as Record<string, unknown>).ocopStars
      if (section === "certifications") {
        // A certification belongs to one product or one place; the other stays empty.
        for (const key of ["productId", "poiId"])
          if (!body[key]) body[key] = null
        if (!body.productId && !body.poiId)
          throw new Error(
            "Chọn sản phẩm (chứng nhận OCOP) hoặc địa điểm (chứng nhận khác) cho chứng nhận này."
          )
        if (body.productId && body.poiId)
          throw new Error(
            "Chứng nhận chỉ thuộc một nơi: chọn sản phẩm hoặc địa điểm, bỏ trống ô còn lại."
          )
      }
      const saved = await saveEditorRecord({
        section,
        record,
        fields: body,
        mediaIds: media.dirty ? media.ids : undefined,
        roles: media.dirty ? media.roles : undefined,
        onSaved: setRecord,
      })
      if (section === "tours" && stopsDirty && stopDraft) {
        try {
          // Saving the tour and its media bumped the version: send the latest one.
          const latest = await managementApi<Row>(base + "tours/" + saved.id)
          const withStops = await saveTourStops(
            saved.id,
            latest.version,
            stopDraft.map((x) => ({
              poiId: x.poiId,
              visitDurationMinutes: x.minutes,
            }))
          )
          setRecord(withStops)
          setStopDraft(null)
        } catch (e) {
          throw new Error(
            "Đã lưu thông tin tour nhưng chưa lưu được điểm dừng: " +
              (e instanceof Error ? e.message : "lỗi không xác định.") +
              " Bấm Lưu thay đổi để thử lại.",
            { cause: e }
          )
        }
      }
      await Promise.all(
        [
          "management",
          "discovery",
          "pois",
          "markers",
          "detail",
          "filters",
          "poi-products",
          "suggestions",
        ].map((key) => client.invalidateQueries({ queryKey: [key] }))
      )
      toast.success(
        contentTypes.includes(section)
          ? "Đã lưu thông tin và ảnh thành bản nháp. Gửi duyệt, sau đó duyệt để hiển thị trên website."
          : "Đã lưu thông tin và ảnh",
        { duration: 7000 }
      )
      onDone()
    } catch (e) {
      const message = e instanceof Error ? e.message : "Không lưu được dữ liệu"
      setError(
        "slug" in form && /trùng/i.test(message)
          ? "Đường dẫn ngắn này đã được dùng. Sửa ô Đường dẫn ngắn (ví dụ thêm -2 ở cuối) rồi lưu lại."
          : message
      )
      // A media failure may happen after the metadata was saved; refresh affected lists too.
      void Promise.all(
        ["management", "discovery", "pois", "markers", "detail"].map((key) =>
          client.invalidateQueries({ queryKey: [key] })
        )
      )
    } finally {
      setBusy(false)
    }
  }
  const catalogFields = catalogFieldMap[section]
  const definition = navigation.find((item) => item.key === section)
  const label = definition?.label.toLocaleLowerCase("vi").replace(/ocop/g, "OCOP") ||
    "nội dung"
  const title = editable
    ? (record.id ? "Chỉnh sửa " : "Thêm ") + label
    : "Chi tiết " + label
  const Icon = definition?.icon
  return (
    <ConfigProvider theme={antdTheme} locale={viVN}>
      <Modal
        open
        centered
        destroyOnHidden
        className="mg-crud-modal"
        width={section === "catalogs/areas" ? 600 : 820}
        mask={{ closable: false }}
        keyboard={!busy && !uploadBusy}
        closable={!busy && !uploadBusy}
        onCancel={() => {
          if (!busy && !uploadBusy) onClose()
        }}
        title={
          <div className="mg-modal-heading">
            {Icon && (
              <span className="mg-modal-icon">
                <Icon size={23} />
              </span>
            )}
            <div>
              <h2>{title}</h2>
              <p>
                {row.id
                  ? record.code || "Xem và cập nhật thông tin của bạn"
                  : "Điền thông tin bên dưới để tạo mới " + label + "."}
              </p>
            </div>
          </div>
        }
        styles={{ body: { maxHeight: "min(65vh,680px)", overflowY: "auto" } }}
        footer={
          <div className="mg-modal-footer">
            <span>
              {row.id
                ? contentTypes.includes(section)
                  ? "Lưu bản nháp → Gửi duyệt → Duyệt để hiển thị trên website."
                  : "Thông tin và ảnh sẽ được lưu cùng nhau."
                : "Thông tin được lưu sau khi bạn xác nhận."}
            </span>
            <div>
              <button
                type="button"
                className="mg-modal-cancel"
                disabled={busy || uploadBusy}
                onClick={onClose}
              >
                {editable ? "Hủy" : "Đóng"}
              </button>
              {editable && (
                <button
                  type="button"
                  className="mg-primary"
                  disabled={savingDisabled}
                  onClick={() => void save()}
                >
                  {busy ? (
                    <LoaderCircle className="mg-spin" size={16} />
                  ) : (
                    <Check size={16} />
                  )}{" "}
                  {busy ? "Đang lưu…" : record.id ? "Lưu thay đổi" : "Thêm mới"}
                </button>
              )}
            </div>
          </div>
        }
      >
        <div className="mg-fields mg-modal-fields">
          {editable ? (
            <section className="mg-form-section">
              <div className="mg-form-section-title">
                <h3>Thông tin cơ bản</h3>
                <span>
                  <b>*</b> Thông tin bắt buộc
                </span>
              </div>
              <div className="mg-form-grid">
                {Object.entries(form)
                  .filter(
                    ([key]) =>
                      key !== "version" &&
                      (!catalogFields || catalogFields.includes(key))
                  )
                  .map(([k, v]) => (
                    <Field
                      key={k}
                      name={k}
                      section={section}
                      onUploadBusyChange={setUploadBusy}
                      label={
                        k === "active"
                          ? "Trạng thái"
                          : k === "code" && section === "catalogs/areas"
                            ? "Mã khu vực"
                            : k === "featured" && section === "products"
                              ? "Sản phẩm nổi bật"
                              : undefined
                      }
                      required={(requiredFields[section] || []).includes(k)}
                      parentOptions={
                        section === "catalogs/poi-categories"
                          ? choices.data?.categories
                          : undefined
                      }
                      value={v}
                      choices={choices.data || {}}
                      change={(value) => change(k, value)}
                    />
                  ))}
              </div>
            </section>
          ) : (
            <dl>
              {Object.entries(row)
                // Internal ids mean nothing to a reader.
                .filter(([k]) => k !== "id" && !k.endsWith("Id"))
                .map(([k, v]) => (
                  <div key={k}>
                    <dt>{words[k] || k}</dt>
                    <dd>
                      {typeof v === "object" && v !== null
                        ? JSON.stringify(v)
                        : k === "createdAt" && typeof v === "string"
                          ? new Date(v).toLocaleString("vi-VN")
                          : typeof v === "string" && /^d{4}-d{2}-d{2}$/.test(v)
                            ? new Date(v + "T00:00:00").toLocaleDateString("vi-VN")
                          : statuses[String(v)] || String(v ?? "—")}
                    </dd>
                  </div>
                ))}
            </dl>
          )}
          {section === "tours" && editable && (
            <TourStops
              stops={stops}
              loading={!!record.id && tourStops.isPending}
              error={tourStops.isError}
              onRetry={() => void tourStops.refetch()}
              onChange={setStopDraft}
              disabled={busy || uploadBusy}
            />
          )}
          {section === "users" && admin && (
            <label>
              Vai trò
              <SearchableSelect
                label="Vai trò"
                value={String(((row.roles as string[]) || [])[0] || "CUSTOMER")}
                allowClear={false}
                options={[
                  { value: "CUSTOMER", label: "Khách hàng" },
                  { value: "PARTNER", label: "Đối tác" },
                  { value: "ADMIN", label: "Quản trị viên" },
                ]}
                onChange={async (value) => {
                  await managementApi(base + "users/" + row.id + "/roles", {
                    method: "PUT",
                    body: JSON.stringify({ roles: [value] }),
                  })
                  toast.success("Đã cập nhật quyền")
                  onDone()
                }}
              />
            </label>
          )}
          {section.startsWith("reviews/") && admin && (
            <button
              onClick={async () => {
                const reason = await requestManagementReason(
                  "Kiểm duyệt đánh giá"
                )
                if (!reason) return
                await managementApi(base + section + "/" + row.id, {
                  method: "PATCH",
                  body: JSON.stringify({
                    status: row.status === "HIDDEN" ? "PUBLISHED" : "HIDDEN",
                    reason,
                  }),
                })
                onDone()
              }}
            >
              Ẩn / hiện đánh giá
            </button>
          )}
          {row.id && (
            <OperationalControls
              section={section}
              row={row}
              admin={admin}
              onDone={onDone}
            />
          )}
          {media.supported && (
            <Attachments
              section={section}
              media={media}
              disabled={busy || uploadBusy}
              onBusyChange={setUploadBusy}
            />
          )}
          {error && (
            <p className="mg-error" role="alert">
              {error}
            </p>
          )}
        </div>
      </Modal>
    </ConfigProvider>
  )
}
