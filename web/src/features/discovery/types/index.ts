import type {
  Media,
  Product as Listing,
  Option,
  StockStatus,
} from "@/features/pois/types"
import type { PageData } from "@/types/api"
export interface Group {
  id: string
  name: string
  imageUrl?: string
  parentId?: string
  introduction: string
  productCount: number
  producerCount: number
  summary: string
  benefits: string[]
}
export interface HistoryStage {
  period: string
  description: string
  media: Media[]
}
export interface Place {
  id: string
  name: string
  address: string
  lat?: number
  lng?: number
}
export interface CatalogProduct {
  id: string
  name: string
  description: string
  groupId: string
  groupName: string
  imageUrl?: string
  manufacturer: Place
  priceFrom?: number
  ocopStars?: number
  category: string
  ocop: boolean
  label: string
  featured: boolean
  onSale: boolean
}
export interface GroupDetail {
  group: Group
  history: string
  productionProcess: string
  children: Group[]
  products: PageData<CatalogProduct>
  historyStages: HistoryStage[]
}
export interface ProductDetail {
  product: CatalogProduct
  images: string[]
  certifications: Listing["certifications"]
  offers: {
    listingId: string
    place: Place
    priceVnd: number
    priceMaxVnd: number | null
    stockQuantity: number | null
    stockStatus: StockStatus | null
  }[]
  story: string
}
export interface StorySection {
  heading: string
  body: string
  media: Media[]
}
export interface Story {
  id: string
  name: string
  introduction: string
  founder: string
  foundedYear?: number
  founderTitle: string
  founderStory: string
  experience: string
  /** "Tên trải nghiệm"; empty when not set. */
  experienceName: string
  sections: StorySection[]
  media: StoryMedia[]
}
/**
 * Mirrors `DiscoveryResponse.StoryMedia`. role: business (introduction), founder, process,
 * tour (experience), logo, step-N, or "" when not set.
 */
export interface StoryMedia {
  id: string
  type: "IMAGE" | "VIDEO"
  url: string
  sortOrder: number
  role: string
}
/** Mirrors `DiscoveryResponse.FeaturedProduct`: shown under "Sản phẩm nổi bật". */
export interface FeaturedProduct {
  id: string
  name: string
  imageUrl: string
  /** e.g. "Sản phẩm chủ đạo", "Sản phẩm bán chạy"; empty when not set. */
  label: string
  story: string
  description: string
}
export interface Event {
  id: string
  name: string
  description: string
  /** Null together with endsAt for recurring events described by scheduleText. */
  startsAt: string | null
  endsAt: string | null
  organizer: string
  registrationUrl: string
  media: Media[]
  scheduleText: string
  location: string
  /** 0 means free, null means not stated. */
  ticketPriceVnd: number | null
  website: string
  recurring: boolean
  recurrence: string
}
export interface PlaceContent {
  contact: {
    introduction: string
    phone: string
    website: string
    email: string
    zalo: string
    socialLinks: Record<string, string>
  }
  stories: Story[]
  events: Event[]
  certifications: Listing["certifications"]
  reels: Media[]
  featuredProducts: FeaturedProduct[]
}
/** Mirrors `DiscoveryResponse.TourView`. */
export interface Tour {
  id: string
  name: string
  description: string
  /** Picked by an admin for "Trending Tour". */
  featured: boolean
  stops: { order: number; visitMinutes: number; place: Place }[]
  media: Media[]
}
export type { Option }
