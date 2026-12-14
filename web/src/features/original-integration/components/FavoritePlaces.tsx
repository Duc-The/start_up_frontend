import { useEffect, useRef, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  Heart,
  X,
  MapPin,
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
} from "lucide-react"
import { accountApi } from "@/features/account/api/accountApi"
import { poiApi } from "@/features/pois/api/poiApi"
import { getAccessToken, savedSession } from "@/stores/authStore"
import { refreshSession } from "@/services/httpClient"
import "./favorite-places.css"

async function authenticated<T>(request: () => Promise<T>) {
  if (!getAccessToken()) await refreshSession()
  return request()
}

function login(poiId?: string) {
  const from = "/map/" + (poiId ? "?poi=" + encodeURIComponent(poiId) : "")
  const target = window.top || window
  target.location.assign("/login?returnTo=" + encodeURIComponent(from))
}

export function FavoritePlaceButton({ poiId }: { poiId: string }) {
  const userId = savedSession()?.user.id
  const cache = useQueryClient()
  const [message, setMessage] = useState("")
  const detail = useQuery({
    queryKey: ["original-favorite-place", userId, poiId],
    queryFn: ({ signal }) => authenticated(() => poiApi.detail(poiId, signal)),
    enabled: !!userId,
    retry: false,
  })
  const saved = detail.data?.poi.favorite || false
  const mutation = useMutation({
    mutationFn: () => authenticated(() => accountApi.favorite(poiId, saved)),
  })
  // The query result is updated only after the backend confirms the write.
  const toggle = async () => {
    if (!userId) {
      login(poiId)
      return
    }
    if (!detail.data) {
      await detail.refetch()
      return
    }
    setMessage("")
    try {
      await mutation.mutateAsync()
      cache.setQueryData(["original-favorite-place", userId, poiId], {
        ...detail.data,
        poi: { ...detail.data.poi, favorite: !saved },
      })
      await Promise.all([
        cache.invalidateQueries({ queryKey: ["original-favorites"] }),
        cache.invalidateQueries({ queryKey: ["original-design"] }),
        cache.invalidateQueries({ queryKey: ["favorites"] }),
      ])
      setMessage(
        saved
          ? "Đã bỏ khỏi địa điểm yêu thích"
          : "Đã thêm vào địa điểm yêu thích"
      )
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Không thể lưu địa điểm. Vui lòng thử lại."
      )
    }
  }
  return (
    <span className="favorite-place-action">
      <button
        type="button"
        className={"favorite-place-button" + (saved ? " is-saved" : "")}
        onClick={toggle}
        disabled={mutation.isPending || (!!userId && detail.isPending)}
        aria-pressed={saved}
        aria-label={
          saved ? "Bỏ yêu thích địa điểm" : "Thêm vào địa điểm yêu thích"
        }
        title={saved ? "Bỏ yêu thích" : "Thêm vào địa điểm yêu thích"}
      >
        {mutation.isPending ? (
          <LoaderCircle size={17} className="favorite-spin" />
        ) : (
          <Heart size={17} fill={saved ? "currentColor" : "none"} />
        )}
      </button>
      {(message || detail.error) && (
        <span
          className="favorite-place-feedback"
          role={detail.error || mutation.error ? "alert" : "status"}
        >
          {message || "Không thể tải trạng thái yêu thích. Bấm tim để thử lại."}
        </span>
      )}
    </span>
  )
}

export function FavoritePlacesMenu({
  onSelect,
}: {
  onSelect: (id: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [page, setPage] = useState(0)
  const dialog = useRef<HTMLDialogElement>(null)
  const userId = savedSession()?.user.id
  const list = useQuery({
    queryKey: ["original-favorites", userId, page],
    queryFn: ({ signal }) =>
      authenticated(() => accountApi.favorites(page, signal)),
    enabled: open && !!userId,
    retry: false,
  })
  const total = list.data?.total || 0
  useEffect(() => {
    if (open) {
      dialog.current?.showModal()
      // Focus the dialog itself, so no button starts with a focus ring.
      dialog.current?.focus()
    } else dialog.current?.close()
  }, [open])
  const close = () => setOpen(false)
  return (
    <>
      <button
        className="favorite-places-trigger"
        type="button"
        aria-label="Địa điểm yêu thích"
        onClick={() => {
          setPage(0)
          setOpen(true)
        }}
      >
        <Heart size={17} /> <span>Địa điểm yêu thích</span>
      </button>
      <dialog
        ref={dialog}
        tabIndex={-1}
        className="favorite-places-dialog"
        aria-labelledby="favorite-places-title"
        onCancel={close}
        onClose={close}
      >
        <header>
          <div>
            <span className="favorite-places-icon" aria-hidden="true">
              <Heart size={18} fill="currentColor" />
            </span>
            <div className="favorite-places-heading">
              <h2 id="favorite-places-title">Địa điểm yêu thích</h2>
              {userId && !!total && <small>{total} địa điểm đã lưu</small>}
            </div>
          </div>
          <button type="button" onClick={close} aria-label="Đóng">
            <X size={18} />
          </button>
        </header>
        <div className="favorite-places-body">
          {!userId ? (
            <div className="favorite-places-empty">
              <Heart size={36} />
              <h3>Lưu những nơi bạn muốn ghé</h3>
              <p>Đăng nhập để lưu và xem lại địa điểm yêu thích của bạn.</p>
              <button type="button" onClick={() => login()}>
                Đăng nhập
              </button>
            </div>
          ) : list.isPending ? (
            <p className="favorite-places-status" role="status">
              <LoaderCircle size={18} className="favorite-spin" /> Đang tải địa
              điểm yêu thích…
            </p>
          ) : list.error ? (
            <div className="favorite-places-empty" role="alert">
              <p>{list.error.message}</p>
              <button type="button" onClick={() => list.refetch()}>
                Thử lại
              </button>
            </div>
          ) : !list.data?.items.length ? (
            <div className="favorite-places-empty">
              <Heart size={36} />
              <h3>Chưa có địa điểm yêu thích</h3>
              <p>
                Bấm biểu tượng tim ở trang chi tiết để lưu địa điểm bạn muốn
                ghé.
              </p>
            </div>
          ) : (
            <ul className="favorite-places-list">
              {list.data.items.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelect(p.id)
                      close()
                    }}
                  >
                    {p.imageUrl ? (
                      <img src={p.imageUrl} alt="" />
                    ) : (
                      <span className="favorite-place-placeholder">
                        <MapPin size={22} />
                      </span>
                    )}
                    <span>
                      <strong>{p.name}</strong>
                      <small>{p.address}</small>
                    </span>
                    <ChevronRight size={17} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        {userId && total > 10 && (
          <footer>
            <button
              type="button"
              aria-label="Trang trước"
              disabled={!page}
              onClick={() => setPage(page - 1)}
            >
              <ChevronLeft size={18} />
            </button>
            <span>
              Trang {page + 1} / {Math.ceil(total / 10)}
            </span>
            <button
              type="button"
              aria-label="Trang sau"
              disabled={(page + 1) * 10 >= total}
              onClick={() => setPage(page + 1)}
            >
              <ChevronRight size={18} />
            </button>
          </footer>
        )}
      </dialog>
    </>
  )
}
