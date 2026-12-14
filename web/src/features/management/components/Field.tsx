import IconUpload from "./IconUpload"
import { normalizeCatalogCode } from "@/utils/catalogCode"
import { toLocalInput } from "@/utils/localDateTime"
import { ConfigProvider, Switch } from "antd"
import { antdTheme } from "@/lib/antdTheme"
import SearchableSelect from "@/components/common/SearchableSelect"
import "@/assets/styles/management.css"
import type { Choice } from "@/features/management/types"

import { words } from "@/features/management/config/managementConfig"

function flatten(options: Choice[]): Choice[] {
  return options.flatMap((o) => [o, ...flatten(o.children || [])])
}
/** Highlight labels a product can carry in the "Sản phẩm nổi bật" block of its place story. */
const PRODUCT_LABELS = ["Sản phẩm chủ đạo", "Sản phẩm bán chạy", "Sản phẩm mới"]

export default function Field({
  name,
  section,
  value,
  choices,
  change,
  required = false,
  label,
  parentOptions,
  onUploadBusyChange,
}: {
  /** Management section, for fields whose wording depends on it (e.g. "featured"). */
  section?: string
  onUploadBusyChange?: (busy: boolean) => void
  label?: string
  required?: boolean
  parentOptions?: Choice[]
  name: string
  value: unknown
  choices: Record<string, Choice[]>
  change: (v: unknown) => void
}) {
  const fieldLabel = label || words[name] || name
  const refs: Record<string, string> = {
    businessId: "businesses",
    areaId: "areas",
    manufacturerPoiId: "pois",
    poiId: "pois",
    productId: "products",
    productTypeId: "productTypes",
    parentId: "productTypes",
    categoryIds: "categories",
    activityIds: "activities",
    amenityIds: "amenities",
  }
  const options = flatten(
    (name === "parentId" ? parentOptions : undefined) ||
      choices[refs[name]] ||
      []
  )
  if (name === "iconUrl")
    return (
      <IconUpload
        value={String(value || "")}
        onChange={change}
        required={required}
        onBusyChange={onUploadBusyChange}
      />
    )
  if (name === "openingHours")
    return (
      <fieldset>
        <legend>Giờ mở cửa</legend>
        {[
          "monday",
          "tuesday",
          "wednesday",
          "thursday",
          "friday",
          "saturday",
          "sunday",
        ].map((day, i) => {
          const hours = (
            value as Record<string, { open: string; close: string }[]>
          )[day]?.[0]
          return (
            <div className="mg-hours" key={day}>
              <label>
                <input
                  type="checkbox"
                  checked={!!hours}
                  onChange={(e) =>
                    change({
                      ...(value as object),
                      [day]: e.target.checked
                        ? [{ open: "08:00", close: "17:00" }]
                        : [],
                    })
                  }
                />
                {
                  [
                    "Thứ hai",
                    "Thứ ba",
                    "Thứ tư",
                    "Thứ năm",
                    "Thứ sáu",
                    "Thứ bảy",
                    "Chủ nhật",
                  ][i]
                }
              </label>
              {hours && (
                <>
                  <input
                    aria-label={"Mở cửa " + day}
                    type="time"
                    value={hours.open}
                    onChange={(e) =>
                      change({
                        ...(value as object),
                        [day]: [{ ...hours, open: e.target.value }],
                      })
                    }
                  />
                  <input
                    aria-label={"Đóng cửa " + day}
                    type="time"
                    value={hours.close}
                    onChange={(e) =>
                      change({
                        ...(value as object),
                        [day]: [{ ...hours, close: e.target.value }],
                      })
                    }
                  />
                </>
              )}
            </div>
          )
        })}
      </fieldset>
    )
  if (name === "sections") {
    const sections = value as {
      heading: string
      body: string
      mediaIds: string[]
    }[]
    return (
      <fieldset className="mg-story-sections">
        <legend>Quy trình sản xuất</legend>
        <p className="mg-story-empty">
          {sections.length === 0
            ? "Chưa có bước nào. Thêm từng bước theo thứ tự, ví dụ “Chọn giống tốt và kiểm soát chất lượng”."
            : "Các bước hiện theo thứ tự 01, 02, 03… ở mục Quy trình sản xuất của tab Câu chuyện. Video quy trình chọn ở phần Ảnh / video bên dưới."}
        </p>
        {sections.map((s, i) => (
          <div className="mg-story-section" key={i}>
            <span className="mg-story-number" aria-hidden="true">
              {i + 1}
            </span>
            <div className="mg-story-inputs">
              <label>
                <span className="mg-field-label">
                  Tên bước {i + 1} (ví dụ: Thu hoạch)
                  <b aria-label="bắt buộc"> *</b>
                </span>
                <input
                  value={s.heading}
                  onChange={(e) =>
                    change(
                      sections.map((x, j) =>
                        j === i ? { ...x, heading: e.target.value } : x
                      )
                    )
                  }
                />
              </label>
              <label>
                <span className="mg-field-label">
                  Việc làm ở bước này — hiện trên trang (để trống thì hiện tên bước)
                </span>
                <textarea
                  rows={2}
                  value={s.body}
                  onChange={(e) =>
                    change(
                      sections.map((x, j) =>
                        j === i ? { ...x, body: e.target.value } : x
                      )
                    )
                  }
                />
              </label>
            </div>
            <button
              type="button"
              className="mg-story-remove"
              onClick={() => change(sections.filter((_, j) => j !== i))}
            >
              Bỏ bước này
            </button>
          </div>
        ))}
        <button
          type="button"
          className="mg-story-add"
          onClick={() =>
            change([...sections, { heading: "", body: "", mediaIds: [] }])
          }
        >
          + Thêm bước
        </button>
      </fieldset>
    )
  }
  if (name === "ticketPrices") {
    const lines = (value as { label: string; priceVnd: number | null }[]) || []
    const set = (next: typeof lines) => change(next)
    return (
      <fieldset className="mg-story-sections mg-ticket-prices">
        <legend>Giá vé</legend>
        <p className="mg-story-empty">
          Hiện trên thẻ điểm dừng của lịch trình. Để trống giá nếu cần liên hệ,
          nhập 0 nếu miễn phí.
        </p>
        {lines.map((t, i) => (
          <div className="mg-ticket-row" key={i}>
            <label>
              <span className="mg-field-label">
                Loại vé
                <b aria-label="bắt buộc"> *</b>
              </span>
              <input
                value={t.label}
                placeholder="Người lớn"
                onChange={(e) =>
                  set(
                    lines.map((x, j) =>
                      j === i ? { ...x, label: e.target.value } : x
                    )
                  )
                }
              />
            </label>
            <label>
              <span className="mg-field-label">Giá (đồng)</span>
              <input
                type="number"
                min={0}
                step={1000}
                value={t.priceVnd ?? ""}
                placeholder="Liên hệ"
                onChange={(e) =>
                  set(
                    lines.map((x, j) =>
                      j === i
                        ? {
                            ...x,
                            priceVnd:
                              e.target.value === ""
                                ? null
                                : Math.max(0, Math.round(Number(e.target.value))),
                          }
                        : x
                    )
                  )
                }
              />
            </label>
            <button
              type="button"
              className="mg-story-remove"
              onClick={() => set(lines.filter((_, j) => j !== i))}
            >
              Bỏ loại vé
            </button>
          </div>
        ))}
        {lines.length < 20 && (
          <button
            type="button"
            className="mg-story-add"
            onClick={() => set([...lines, { label: "", priceVnd: null }])}
          >
            + Thêm loại vé
          </button>
        )}
      </fieldset>
    )
  }
  if (name === "socialLinks")
    return (
      <label>
        Facebook / mạng xã hội
        <input
          type="url"
          value={String((value as Record<string, string>).facebook || "")}
          onChange={(e) =>
            change(e.target.value ? { facebook: e.target.value } : {})
          }
        />
      </label>
    )
  return (
    <label>
      <span className="mg-field-label">
        {fieldLabel}
        {required && <b aria-label="bắt buộc"> *</b>}
      </span>
      {typeof value === "boolean" ? (
        <span className="mg-switch-line">
          <ConfigProvider theme={antdTheme}>
            <Switch
              aria-label={words[name] || name}
              checked={value}
              onChange={change}
            />
          </ConfigProvider>
          <span>
            {name === "featured" && section === "products"
              ? value
                ? "Hiện ở mục Sản phẩm nổi bật của câu chuyện"
                : "Không hiện ở mục Sản phẩm nổi bật"
              : name === "featured"
              ? value
                ? "Hiện ở mục Trending Tour"
                : "Không hiện ở mục Trending Tour"
              : value
                ? "Đang hoạt động"
                : "Tạm ngừng"}
          </span>
        </span>
      ) : refs[name] ? (
        Array.isArray(value) ? (
          <SearchableSelect
            multiple
            label={words[name] || name}
            value={value.map(String)}
            onChange={change}
            options={options.map((option) => ({
              value: option.id,
              label: option.name,
            }))}
          />
        ) : (
          <SearchableSelect
            label={words[name] || name}
            value={String(value || "")}
            placeholder={"Chọn " + (words[name]?.toLowerCase() || "thông tin")}
            onChange={change}
            options={options.map((option) => ({
              value: option.id,
              label: option.name,
            }))}
          />
        )
      ) : name === "label" && section === "products" ? (
        <SearchableSelect
          label="Nhãn nổi bật"
          value={String(value || "")}
          placeholder="Không gắn nhãn"
          onChange={(v) => change(v || "")}
          options={[
            ...new Set([
              ...PRODUCT_LABELS,
              ...(value ? [String(value)] : []),
            ]),
          ].map((l) => ({ value: l, label: l }))}
        />
      ) : name === "priceMaxVnd" ? (
        <input
          type="number"
          min={0}
          step={1000}
          value={value == null ? "" : String(value)}
          placeholder="Để trống nếu chỉ có một giá"
          onChange={(e) =>
            change(
              e.target.value === ""
                ? null
                : Math.max(0, Math.round(Number(e.target.value)))
            )
          }
        />
      ) : name === "type" ? (
        <SearchableSelect
          label="Loại chứng nhận"
          value={String(value)}
          allowClear={false}
          onChange={change}
          options={[
            { value: "OCOP", label: "Chứng nhận OCOP" },
            { value: "OTHER", label: "Chứng nhận khác" },
          ]}
        />
      ) : [
          "description",
          "introduction",
          "history",
          "productionProcess",
          "story",
          "founderStory",
          "experience",
        ].includes(name) ? (
        <textarea
          rows={5}
          value={String(value || "")}
          onChange={(e) => change(e.target.value)}
        />
      ) : (
        <input
          type={
            typeof value === "number"
              ? "number"
              : name.endsWith("On")
                ? "date"
                : name.endsWith("At")
                  ? "datetime-local"
                  : "text"
          }
          value={
            name.endsWith("At") ? toLocalInput(value) : String(value ?? "")
          }
          onBlur={() => {
            if (name === "code")
              change(normalizeCatalogCode(String(value ?? "")))
          }}
          onChange={(e) =>
            change(
              typeof value === "number"
                ? Number(e.target.value)
                : name.endsWith("At")
                  ? e.target.value
                    ? new Date(e.target.value).toISOString()
                    : ""
                  : e.target.value
            )
          }
        />
      )}
    </label>
  )
}
