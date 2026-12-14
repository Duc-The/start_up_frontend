export interface Option {
  id: string
  name: string
  iconUrl?: string
  colorHex?: string
  parentId?: string
  children: Option[]
}

export interface Poi {
  id: string
  poiId: string
  name: string
  address: string
  area: Option
  imageUrl?: string
  categories: Option[]
  ratingAverage: number
  ratingCount: number
  distanceMeters?: number
  favorite: boolean
}

export interface Marker {
  order?: number
  id: string
  name: string
  lat: number
  lng: number
  categories: Option[]
}

export interface Media {
  id: string
  type: "IMAGE" | "VIDEO"
  url: string
  sortOrder: number
}

export interface Detail {
  poi: Poi
  lat?: number
  lng?: number
  openingHours: Record<string, { open: string; close: string }[]>
  media: Media[]
  activities: Option[]
  amenities: Option[]
  info: PoiInfo
}

/** One "Giá vé" line; priceVnd is null when the line has no amount. */
export interface TicketPrice {
  label: string
  priceVnd: number | null
}

/** Mirrors HomeResponse.PoiInfo. Empty strings mean "not given". */
export interface PoiInfo {
  description: string
  industry: string
  priceMinVnd: number | null
  priceMaxVnd: number | null
  openingHoursNote: string
  phone: string
  email: string
  website: string
  socialLinks: Record<string, string>
  yearBuilt: number | null
  managingUnit: string
  ticketPrices: TicketPrice[]
  dataSource: string
  /** Rating published elsewhere (see externalRatingSource), not reviews in this app. */
  externalRating: number | null
  externalRatingCount: number | null
  externalRatingSource: string
}

export type StockStatus = "IN_STOCK" | "LIMITED" | "OUT_OF_STOCK"
export type CertificateType = "OCOP" | "ISO" | "AWARD" | "OTHER"

/** Mirrors HomeResponse.Certificate. */
export interface Certificate {
  name: string
  type: CertificateType
  ocopStars?: number
  expiresOn: string
  issuingAuthority: string
  issuedOn: string
  /** Scanned certificate attached in the admin portal; null when none. */
  imageUrl: string | null
}

/** Mirrors `HomeResponse.ProductCard`: listingId and priceVnd are null for a product made at the place but not priced there. */
export interface Product {
  id: string
  listingId: string | null
  name: string
  imageUrl?: string
  priceVnd: number | null
  priceMaxVnd: number | null
  stockQuantity: number | null
  stockStatus: StockStatus | null
  certifications: Certificate[]
}

/** Mirrors `HomeResponse.MyReview`: the signed-in user's own review of a place. */
export interface MyReview {
  id: string
  rating: number
  comment: string
  /** HIDDEN when an admin hid it: it no longer counts toward the place's stars. */
  status: "PUBLISHED" | "HIDDEN"
  updatedAt: string
}

/** Mirrors `ReviewForm`. */
export interface ReviewInput {
  rating: number
  comment: string
}

export interface Review {
  id: string
  displayName: string
  avatarUrl?: string
  rating: number
  comment: string
  createdAt: string
  media: Media[]
}
