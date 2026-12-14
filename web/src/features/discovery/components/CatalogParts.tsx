import {
  ArrowLeft,
  ArrowUpRight,
  ChevronRight,
  Factory,
  Leaf,
  ShoppingBag,
  Star,
} from "lucide-react"
import { Link } from "react-router-dom"
import type { CatalogProduct, Group } from "../types"
export const money = (value?: number | null) =>
  value == null
    ? "Liên hệ cơ sở"
    : new Intl.NumberFormat("vi-VN", {
        style: "currency",
        currency: "VND",
        maximumFractionDigits: 0,
      }).format(value)
export function Photo({
  src,
  name,
  className = "",
}: {
  src?: string
  name: string
  className?: string
}) {
  return (
    <div className={"explore-photo " + className}>
      {src ? <img src={src} alt={name} loading="lazy" /> : <Leaf size={26} />}
    </div>
  )
}
export function ProductList({
  items,
  onSelect,
}: {
  items: CatalogProduct[]
  onSelect: (id: string) => void
}) {
  return (
    <div className="catalog-product-list">
      {items.map((p) => (
        <button
          className="catalog-product-row"
          key={p.id}
          onClick={() => onSelect(p.id)}
        >
          <Photo src={p.imageUrl} name={p.name} />
          <div>
            <span className="catalog-overline">{p.groupName}</span>
            <h3>{p.name}</h3>
            <p>{p.manufacturer.name}</p>
            <strong>{money(p.priceFrom)}</strong>
            {p.ocopStars && (
              <span className="ocop-badge">
                <Star size={10} />
                {p.ocopStars} sao OCOP
              </span>
            )}
          </div>
          <ChevronRight size={16} />
        </button>
      ))}
    </div>
  )
}
export function GroupList({
  items,
  onSelect,
}: {
  items: Group[]
  onSelect: (id: string) => void
}) {
  return (
    <div className="catalog-group-list">
      {items.map((g) => (
        <button key={g.id} onClick={() => onSelect(g.id)}>
          <div className="catalog-group-icon">
            <ShoppingBag size={22} />
          </div>
          <div>
            <h3>{g.name}</h3>
            <p>
              {g.productCount} sản phẩm · {g.producerCount} nhà sản xuất
            </p>
          </div>
          <ChevronRight size={16} />
        </button>
      ))}
    </div>
  )
}
export function BackLink({
  onClick,
  label = "Quay lại kết quả tìm kiếm",
}: {
  onClick: () => void
  label?: string
}) {
  return (
    <button className="explore-back" onClick={onClick}>
      <ArrowLeft size={15} />
      {label}
    </button>
  )
}
export function PlaceLink({
  id,
  name,
  address,
}: {
  id: string
  name: string
  address?: string
}) {
  return (
    <Link className="producer-link" to={"/places/" + id}>
      <Factory size={19} />
      <div>
        <strong>{name}</strong>
        {address && <span>{address}</span>}
      </div>
      <ArrowUpRight size={16} />
    </Link>
  )
}
export function Paging({
  page,
  total,
  size,
  onPage,
}: {
  page: number
  total: number
  size: number
  onPage: (page: number) => void
}) {
  if (total <= size) return null
  return (
    <div className="catalog-paging">
      <button disabled={!page} onClick={() => onPage(page - 1)}>
        Trước
      </button>
      <span>
        {page + 1} / {Math.ceil(total / size)}
      </span>
      <button
        disabled={(page + 1) * size >= total}
        onClick={() => onPage(page + 1)}
      >
        Sau
      </button>
    </div>
  )
}
