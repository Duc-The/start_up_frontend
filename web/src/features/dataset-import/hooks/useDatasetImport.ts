import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { ApiError } from "@/services/httpClient"
import { datasetImportApi } from "../api/datasetImportApi"
import type { DatasetImport, MediaFileDeclaration, RowEdit } from "../types"

export const datasetKeys = {
  all: ["management", "dataset-imports"] as const,
  history: (page: number) => [...datasetKeys.all, "history", page] as const,
  detail: (id: string) => [...datasetKeys.all, "detail", id] as const,
}

export function useDatasetHistory(page: number, size = 10) {
  return useQuery({
    queryKey: datasetKeys.history(page),
    queryFn: ({ signal }) => datasetImportApi.history(page, size, signal),
  })
}

export function useDatasetImport(id: string | null) {
  return useQuery({
    queryKey: datasetKeys.detail(id || ""),
    queryFn: ({ signal }) => datasetImportApi.get(id!, signal),
    enabled: !!id,
  })
}

/**
 * Mutations of one import. Each answer is the whole new state, so it replaces the cache.
 * A 409 means the import changed elsewhere (another tab): reload it and let the Admin retry.
 */
export function useDatasetMutations(id: string | null) {
  const client = useQueryClient()
  const put = (data: DatasetImport) => {
    client.setQueryData(datasetKeys.detail(data.id), data)
    void client.invalidateQueries({ queryKey: [...datasetKeys.all, "history"] })
  }
  const onError = (error: Error) => {
    if (error instanceof ApiError && error.status === 409) {
      toast.error("Đợt nhập vừa được thay đổi ở nơi khác. Đã tải lại, hãy thao tác lại.")
      if (id) void client.invalidateQueries({ queryKey: datasetKeys.detail(id) })
    } else toast.error(error.message)
  }
  const current = () =>
    id ? client.getQueryData<DatasetImport>(datasetKeys.detail(id)) : undefined
  return {
    upload: useMutation({
      mutationFn: (file: File) => datasetImportApi.upload(file),
      onSuccess: put,
      onError,
    }),
    editRows: useMutation({
      mutationFn: (rows: RowEdit[]) =>
        datasetImportApi.editRows(id!, current()!.version, rows),
      onSuccess: put,
      onError,
    }),
    declareMedia: useMutation({
      mutationFn: (files: MediaFileDeclaration[]) =>
        datasetImportApi.declareMedia(id!, current()!.version, files),
      onSuccess: put,
      onError,
    }),
    commit: useMutation({
      mutationFn: (publish: boolean) =>
        datasetImportApi.commit(id!, current()!.version, publish),
      onSuccess: (data) => {
        put(data)
        // Imported content shows up in every management list and on the public pages.
        for (const key of ["management", "discovery", "pois", "markers", "detail", "filters"])
          void client.invalidateQueries({ queryKey: [key] })
      },
      onError,
    }),
    refresh: () =>
      id ? client.invalidateQueries({ queryKey: datasetKeys.detail(id) }) : undefined,
  }
}
