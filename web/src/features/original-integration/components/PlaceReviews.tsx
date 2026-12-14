import { useState } from "react"
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"
import { LoaderCircle, Star } from "lucide-react"
import { poiApi } from "@/features/pois/api/poiApi"
import { getAccessToken, savedSession } from "@/stores/authStore"
import { refreshSession } from "@/services/httpClient"
import "./place-reviews.css"

async function authenticated<T>(request: () => Promise<T>) {
  if (!getAccessToken()) await refreshSession()
  return request()
}

function login(poiId: string) {
  const from = "/map/?poi=" + encodeURIComponent(poiId)
  const target = window.top || window
  target.location.assign("/login?returnTo=" + encodeURIComponent(from))
}

const STAR_WORDS = ["Rất tệ", "Chưa tốt", "Bình thường", "Tốt", "Tuyệt vời"]

function Stars({ value, size = 14 }: { value: number; size?: number }) {
  return (
    <span
      className="place-reviews-stars"
      aria-label={value.toLocaleString("vi-VN") + " trên 5 sao"}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          size={size}
          strokeWidth={1.5}
          fill={n <= Math.round(value) ? "currentColor" : "none"}
          aria-hidden="true"
        />
      ))}
    </span>
  )
}

/**
 * Stars and comments for a place: the average from published reviews, the signed-in user's own
 * review (write, change or remove), and the latest reviews by others.
 */
export function PlaceReviews({ poiId }: { poiId: string }) {
  const userId = savedSession()?.user.id
  const cache = useQueryClient()
  const summary = useQuery({
    queryKey: ["place-reviews", "summary", poiId],
    queryFn: ({ signal }) => poiApi.detail(poiId, signal),
  })
  const list = useInfiniteQuery({
    queryKey: ["place-reviews", "list", poiId],
    queryFn: ({ pageParam, signal }) => poiApi.reviews(poiId, pageParam, signal),
    initialPageParam: 0,
    getNextPageParam: (last) =>
      (last.page + 1) * last.size < last.total ? last.page + 1 : undefined,
  })
  const mine = useQuery({
    queryKey: ["place-reviews", "mine", poiId, userId],
    queryFn: ({ signal }) =>
      authenticated(() => poiApi.myReview(poiId, signal)),
    enabled: !!userId,
    retry: false,
  })
  const [editing, setEditing] = useState(false)
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState("")
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")

  const refresh = () =>
    Promise.all([
      cache.invalidateQueries({ queryKey: ["place-reviews"] }),
      cache.invalidateQueries({ queryKey: ["original-design"] }),
    ])
  const save = useMutation({
    mutationFn: () =>
      authenticated(() =>
        poiApi.saveReview(poiId, { rating, comment: comment.trim() })
      ),
    onSuccess: async () => {
      setEditing(false)
      setMessage(mine.data ? "Đã cập nhật đánh giá của bạn." : "Cảm ơn bạn đã đánh giá!")
      await refresh()
    },
    onError: (e) =>
      setError(e instanceof Error ? e.message : "Chưa gửi được đánh giá. Vui lòng thử lại."),
  })
  const remove = useMutation({
    mutationFn: () => authenticated(() => poiApi.deleteReview(poiId)),
    onSuccess: async () => {
      setMessage("Đã xóa đánh giá của bạn.")
      await refresh()
    },
    onError: (e) =>
      setError(e instanceof Error ? e.message : "Chưa xóa được đánh giá. Vui lòng thử lại."),
  })

  const average = Number(summary.data?.poi.ratingAverage || 0)
  const count = summary.data?.poi.ratingCount || 0
  const reviews = list.data?.pages.flatMap((p) => p.items) || []
  const own = mine.data
  const busy = save.isPending || remove.isPending

  const startEdit = () => {
    setRating(own?.rating || 0)
    setComment(own?.comment || "")
    setError("")
    setMessage("")
    setEditing(true)
  }

  return (
    <section className="place-reviews" aria-labelledby={"reviews-" + poiId}>
      <header className="place-reviews-head">
        <h2 id={"reviews-" + poiId}>Đánh giá</h2>
        {count > 0 ? (
          <div className="place-reviews-score">
            <strong>{average.toLocaleString("vi-VN", { maximumFractionDigits: 1 })}</strong>
            <div>
              <Stars value={average} size={15} />
              <span>{count.toLocaleString("vi-VN")} lượt đánh giá</span>
            </div>
          </div>
        ) : (
          !summary.isPending && (
            <p className="place-reviews-muted">
              Chưa có đánh giá nào. Hãy là người đầu tiên chấm sao nơi này.
            </p>
          )
        )}
      </header>

      <div className="place-reviews-mine">
        {!userId ? (
          <button
            type="button"
            className="place-reviews-primary"
            onClick={() => login(poiId)}
          >
            Đăng nhập để đánh giá
          </button>
        ) : mine.isPending ? (
          <p className="place-reviews-muted" role="status">
            Đang tải đánh giá của bạn…
          </p>
        ) : mine.isError ? (
          <p className="place-reviews-error" role="alert">
            Không tải được đánh giá của bạn.{" "}
            <button type="button" onClick={() => void mine.refetch()}>
              Thử lại
            </button>
          </p>
        ) : editing || !own ? (
          editing ? (
            <form
              className="place-reviews-form"
              onSubmit={(e) => {
                e.preventDefault()
                setError("")
                if (!rating) {
                  setError("Chọn số sao trước khi gửi.")
                  return
                }
                save.mutate()
              }}
            >
              <fieldset>
                <legend>Bạn chấm nơi này mấy sao?</legend>
                <div className="place-reviews-picker" role="radiogroup">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      role="radio"
                      aria-checked={rating === n}
                      aria-label={n + " sao: " + STAR_WORDS[n - 1]}
                      className={n <= rating ? "on" : ""}
                      onClick={() => setRating(n)}
                    >
                      <Star size={26} strokeWidth={1.5} fill="currentColor" />
                    </button>
                  ))}
                  {rating > 0 && <span>{STAR_WORDS[rating - 1]}</span>}
                </div>
              </fieldset>
              <label>
                <span>Nhận xét (không bắt buộc)</span>
                <textarea
                  rows={3}
                  maxLength={1000}
                  value={comment}
                  placeholder="Món ăn, cách phục vụ, không gian… nơi này có gì đáng nhớ?"
                  onChange={(e) => setComment(e.target.value)}
                />
              </label>
              <div className="place-reviews-actions">
                <button
                  type="button"
                  className="place-reviews-ghost"
                  disabled={busy}
                  onClick={() => {
                    setEditing(false)
                    setError("")
                  }}
                >
                  Hủy
                </button>
                <button type="submit" className="place-reviews-primary" disabled={busy}>
                  {save.isPending && <LoaderCircle size={15} className="place-reviews-spin" />}
                  {own ? "Lưu đánh giá" : "Gửi đánh giá"}
                </button>
              </div>
            </form>
          ) : (
            <button type="button" className="place-reviews-primary" onClick={startEdit}>
              <Star size={15} fill="currentColor" />
              Viết đánh giá
            </button>
          )
        ) : (
          <div className="place-reviews-own">
            <div>
              <span>Đánh giá của bạn</span>
              <Stars value={own.rating} />
            </div>
            {own.comment && <p>{own.comment}</p>}
            {own.status === "HIDDEN" && (
              <p className="place-reviews-error">
                Quản trị viên đã ẩn đánh giá này, nên nó không được tính vào số
                sao của địa điểm.
              </p>
            )}
            <div className="place-reviews-actions">
              <button type="button" className="place-reviews-ghost" disabled={busy} onClick={startEdit}>
                Sửa
              </button>
              <button
                type="button"
                className="place-reviews-ghost place-reviews-danger"
                disabled={busy}
                onClick={() => {
                  if (window.confirm("Xóa đánh giá của bạn cho địa điểm này?")) {
                    setError("")
                    remove.mutate()
                  }
                }}
              >
                {remove.isPending ? "Đang xóa…" : "Xóa"}
              </button>
            </div>
          </div>
        )}
        {error && (
          <p className="place-reviews-error" role="alert">
            {error}
          </p>
        )}
        {message && !error && (
          <p className="place-reviews-message" role="status">
            {message}
          </p>
        )}
      </div>

      {list.isError ? (
        <p className="place-reviews-error" role="alert">
          Không tải được danh sách đánh giá.{" "}
          <button type="button" onClick={() => void list.refetch()}>
            Thử lại
          </button>
        </p>
      ) : (
        reviews.length > 0 && (
          <ul className="place-reviews-list">
            {reviews.map((r) => (
              <li key={r.id}>
                <span className="place-reviews-avatar" aria-hidden="true">
                  {r.avatarUrl ? (
                    <img src={r.avatarUrl} alt="" />
                  ) : (
                    (r.displayName || "?").trim().charAt(0).toUpperCase()
                  )}
                </span>
                <div>
                  <div className="place-reviews-meta">
                    <strong>{r.displayName || "Khách"}</strong>
                    <time dateTime={r.createdAt}>
                      {new Date(r.createdAt).toLocaleDateString("vi-VN")}
                    </time>
                  </div>
                  <Stars value={r.rating} size={13} />
                  {r.comment && <p>{r.comment}</p>}
                </div>
              </li>
            ))}
          </ul>
        )
      )}
      {list.hasNextPage && (
        <button
          type="button"
          className="place-reviews-more"
          disabled={list.isFetchingNextPage}
          onClick={() => void list.fetchNextPage()}
        >
          {list.isFetchingNextPage ? "Đang tải…" : "Xem thêm đánh giá"}
        </button>
      )}
    </section>
  )
}
