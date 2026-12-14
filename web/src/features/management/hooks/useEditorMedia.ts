import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { managementApi } from "../api/managementApi"
import { contentTypes, base } from "../config/managementConfig"
import type { Row } from "../types"

export function useEditorMedia(
  section: string,
  record: Row,
  form: Record<string, unknown>
) {
  const supported = contentTypes.includes(section) || section === "businesses"
  const reference =
    section === "products"
      ? ["pois", form.manufacturerPoiId]
      : section === "certifications" && form.productId
        ? ["products", form.productId]
        : ["pois", form.poiId]
  const knownOwner =
    section === "businesses"
      ? record.id
      : String(record.businessId || form.businessId || "")
  const owner = useQuery({
    queryKey: ["management", "media-owner", reference[0], reference[1]],
    queryFn: () => managementApi<Row>(base + reference[0] + "/" + reference[1]),
    enabled: supported && !knownOwner && !!reference[1],
  })
  const businessId = knownOwner || String(owner.data?.businessId || "")
  // The related place/product exists but belongs to no business (e.g. a tourism place from the
  // dataset): its photos are Admin-owned and uploaded without a business.
  const adminOwned = !knownOwner && owner.isSuccess && !owner.data?.businessId
  // Nothing chosen yet that tells whose library the files go to: name the field to fill first.
  const missingField =
    businessId || adminOwned || section === "businesses"
      ? null
      : section === "pois" || section === "tours"
        ? "Cơ sở sở hữu"
        : section === "products"
          ? "Địa điểm sản xuất"
          : section === "certifications"
            ? "Sản phẩm hoặc Địa điểm"
            : "Địa điểm"
  const attached = useQuery({
    queryKey: ["management", "attached", section, record.id],
    queryFn: () =>
      managementApi<Row[]>(base + section + "/" + record.id + "/media"),
    enabled: supported && !!record.id,
  })
  const [selection, setSelection] = useState<{
    owner: string
    ids: string[]
  } | null>(null)
  const [uploaded, setUploaded] = useState<Row[]>([])
  // Story files say what they are for (introduction, founder, process, experience).
  const usesRoles = section === "stories"
  const [roleEdits, setRoleEdits] = useState<{
    owner: string
    roles: Record<string, string>
  } | null>(null)
  const rolesDirty = usesRoles && !!roleEdits && roleEdits.owner === businessId
  const selectionDirty = !!selection && selection.owner === businessId
  const dirty = selectionDirty || rolesDirty
  const ids = selectionDirty
    ? selection.ids
    : (attached.data || []).map((a) => a.id)
  /** The role chosen for a file here; "" means not set (a video then counts as process). */
  function roleOf(id: string) {
    const edited = rolesDirty ? roleEdits.roles[id] : undefined
    if (edited !== undefined) return edited
    return String(
      (attached.data || []).find((a) => a.id === id)?.role || ""
    )
  }
  function setRole(id: string, role: string) {
    setRoleEdits((previous) => ({
      owner: businessId,
      roles: {
        ...(previous?.owner === businessId ? previous.roles : {}),
        [id]: role,
      },
    }))
  }
  function change(ids: string[]) {
    setSelection({ owner: businessId, ids })
  }
  function add(asset: Row) {
    setUploaded((previous) => [...previous, asset])
    setSelection((previous) => ({
      owner: businessId,
      ids: [
        ...new Set([
          ...(previous?.owner === businessId
            ? previous.ids
            : (attached.data || []).map((a) => a.id)),
          asset.id,
        ]),
      ],
    }))
  }
  return {
    supported,
    businessId,
    adminOwned,
    missingField,
    ids,
    dirty,
    usesRoles,
    roleOf,
    setRole,
    /** One role per selected file, sent with the files when roles are used. */
    roles: usesRoles ? ids.map(roleOf) : undefined,
    // Admin-owned uploads have no businessId; they match an empty businessId.
    uploaded: uploaded.filter((a) => String(a.businessId || "") === businessId),
    attached,
    owner,
    change,
    add,
    loading: supported && !!record.id && attached.isPending,
    error: supported && !!record.id ? attached.error : null,
  }
}
