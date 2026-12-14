export interface Notice {
  id: string
  notificationId: string
  title: string
  content: string
  targetPath: string
  read: boolean
  createdAt: string
}

/** Mirrors `CustomerResponse.FavoriteProduct`. */
export interface FavoriteProduct {
  id: string
  name: string
  imageUrl: string | null
  placeId: string | null
  placeName: string | null
  savedAt: string
}

/** Mirrors `CustomerRequest.OrderForm`. */
export interface OrderInput {
  recipientName: string
  recipientPhone: string
  deliveryAddress: string
  items: { listingId: string; quantity: number }[]
}

/** Mirrors `CustomerResponse.OrderLine`. */
export interface OrderLine {
  listingId: string
  productId: string
  productName: string
  imageUrl: string | null
  placeName: string
  quantity: number
  unitPriceVnd: number
  lineTotalVnd: number
}

/** Mirrors `CustomerResponse.Order`. */
export interface Order {
  id: string
  code: string
  status: "PENDING_PAYMENT" | "PAID" | "SHIPPED" | "COMPLETED" | "CANCELLED"
  cashOnDelivery: boolean
  recipientName: string
  recipientPhone: string
  deliveryAddress: string
  subtotalVnd: number
  shippingFeeVnd: number
  totalVnd: number
  createdAt: string
  items: OrderLine[]
}

export type Audience = "INDIVIDUAL" | "FAMILY" | "COMPANY" | "TOUR_GROUP" | "SCHOOL"

/** Mirrors `CustomerRequest.ExperienceForm`. */
export interface ExperienceInput {
  fullName: string
  phone: string
  visitDate: string
  timeSlot: string
  participants: number
  audience: Audience
  note: string
}

/** Mirrors `CustomerResponse.Registration`. */
export interface Registration {
  id: string
  placeId: string
  placeName: string
  fullName: string
  phone: string
  visitDate: string
  timeSlot: string
  participants: number
  audience: Audience
  note: string
  status: "NEW" | "CONFIRMED" | "CANCELLED"
  createdAt: string
}
