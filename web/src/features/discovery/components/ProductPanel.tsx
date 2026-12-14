import { useQuery } from "@tanstack/react-query"
import { Award, Factory, MapPin, Share2, Store, X } from "lucide-react"
import { toast } from "sonner"
import { discoveryApi } from "../api/discoveryApi"
import { money, Photo, PlaceLink } from "./CatalogParts"
const stockLabels = {
  IN_STOCK: "Còn hàng",
  LIMITED: "Sắp hết hàng",
  OUT_OF_STOCK: "Tạm hết hàng",
} as const
/** Stock status first; the quantity only when the listing has no status. Unknown stays hidden. */
function stockLabel(offer: {
  stockQuantity: number | null
  stockStatus: keyof typeof stockLabels | null
}) {
  if (offer.stockStatus) return stockLabels[offer.stockStatus]
  if (offer.stockQuantity == null) return ""
  return offer.stockQuantity > 0 ? "Còn hàng" : "Tạm hết hàng"
}

export default function ProductPanel({
  id,
  onClose,
}: {
  id: string
  onClose: () => void
}) {
  const query = useQuery({
    queryKey: ["discovery", "product", id],
    queryFn: ({ signal }) => discoveryApi.product(id, signal),
    staleTime: 30000,
  })
  if (query.isPending)
    return (
      <aside className="explore-product-detail">
        <p className="explore-loading">Đang tải sản phẩm…</p>
      </aside>
    )
  if (query.error)
    return (
      <aside className="explore-product-detail">
        <button onClick={onClose}>
          <X />
          Đóng
        </button>
        <p role="alert">{query.error.message}</p>
        <button onClick={() => void query.refetch()}>Thử lại</button>
      </aside>
    )
  const d = query.data!,
    p = d.product
  return (
    <aside className="explore-product-detail" aria-label={"Sản phẩm " + p.name}>
      <button
        className="product-detail-close"
        onClick={onClose}
        aria-label="Đóng chi tiết sản phẩm"
      >
        <X size={19} />
      </button>
      <Photo src={p.imageUrl} name={p.name} className="product-detail-image" />
      <div className="product-detail-body">
        <span className="catalog-overline">{p.groupName}</span>
        <h1>{p.name}</h1>
        {p.ocopStars && (
          <span className="ocop-badge">
            <Award size={12} />
            {p.ocopStars} sao OCOP
          </span>
        )}
        <strong className="product-detail-price">{money(p.priceFrom)}</strong>
        <p className="product-detail-description">{p.description}</p>
        <button
          className="product-share"
          onClick={() => {
            void navigator.clipboard
              .writeText(
                new URL(
                  "/?view=products&product=" + id,
                  location.origin
                ).toString()
              )
              .then(() => toast.success("Đã sao chép liên kết sản phẩm"))
              .catch(() => toast.error("Chưa thể sao chép liên kết"))
          }}
        >
          <Share2 size={15} />
          Chia sẻ sản phẩm
        </button>
        {!!d.images.length && (
          <div className="product-detail-gallery">
            {d.images.map((src, i) => (
              <a href={src} key={src} target="_blank" rel="noreferrer">
                <img src={src} alt={p.name + " " + (i + 1)} />
              </a>
            ))}
          </div>
        )}
        <section>
          <h2>
            <Factory size={17} />
            Cơ sở sản xuất
          </h2>
          <PlaceLink {...p.manufacturer} />
        </section>
        <section>
          <h2>
            <Store size={17} />
            Điểm bán ({d.offers.length})
          </h2>
          {d.offers.map((offer) => (
            <div className="product-offer" key={offer.listingId}>
              <PlaceLink {...offer.place} />
              <div>
                <strong>{money(offer.priceVnd)}</strong>
                {stockLabel(offer) && <span>{stockLabel(offer)}</span>}
              </div>
              <a
                className="offer-buy"
                href={"/places/" + offer.place.id + "?tab=products"}
              >
                <MapPin size={14} />
                Xem cửa hàng
              </a>
            </div>
          ))}
          {!d.offers.length && (
            <p>
              Chưa có giá bán và tồn kho được xác nhận. Liên hệ cơ sở sản xuất
              để được tư vấn.
            </p>
          )}
        </section>
        {!!d.certifications.length && (
          <section>
            <h2>
              <Award size={17} />
              Danh hiệu và chứng nhận
            </h2>
            {d.certifications.map((c, i) => (
              <p className="certificate-item" key={i}>
                <Award size={16} />
                {c.name}
                {c.ocopStars ? ` · ${c.ocopStars} sao` : ""}
              </p>
            ))}
          </section>
        )}
      </div>
    </aside>
  )
}
