import { z } from "zod"
export const tripInputSchema = z
  .object({
    destination: z
      .string()
      .trim()
      .min(1, "Nhập điểm đến")
      .max(100, "Điểm đến tối đa 100 ký tự"),
    startDate: z.string().min(1, "Chọn ngày bắt đầu"),
    endDate: z.string().min(1, "Chọn ngày kết thúc"),
    travelGroup: z.enum(["SOLO", "COUPLE", "FRIENDS", "FAMILY"]),
    budget: z.number().int("Ngân sách phải là số nguyên").min(0).max(100000000),
    interests: z.array(z.string()).max(4),
    notes: z.string().max(2000, "Ghi chú tối đa 2000 ký tự"),
  })
  .refine(
    (v) => {
      const n = (Date.parse(v.endDate) - Date.parse(v.startDate)) / 86400000
      return Number.isFinite(n) && n >= 0 && n < 7
    },
    {
      path: ["endDate"],
      message:
        "Lịch trình từ 1 đến 7 ngày, ngày kết thúc không trước ngày bắt đầu",
    }
  )

export const stopSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  address: z.string(),
  imageUrl: z
    .string()
    .nullish()
    .transform((v) => v ?? undefined),
  lat: z.number().min(-90).max(90).nullable(),
  lng: z.number().min(-180).max(180).nullable(),
  ratingAverage: z.number(),
  ratingCount: z.number().int().nonnegative(),
  visitMinutes: z.number().int().min(0).max(1440),
  openingHours: z.record(z.string(), z.unknown()),
  // Plans saved before these fields existed still load.
  ticketPrices: z
    .array(z.object({ label: z.string(), priceVnd: z.number().nullable() }))
    .default([]),
  eventName: z
    .string()
    .nullish()
    .transform((v) => v ?? null),
})
export const tripPlanSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  startDate: z.iso.date(),
  endDate: z.iso.date(),
  travelGroup: z.string().nullable(),
  budget: z.number().int("Ngân sách phải là số nguyên").min(0).max(100000000),
  interests: z.array(z.string()),
  notes: z.string(),
  days: z
    .array(
      z.object({
        number: z.number().int().min(1).max(7),
        date: z.iso.date(),
        // A published tour may hold more stops than a generated day (7).
        stops: z.array(stopSchema).max(50),
      })
    )
    .min(1)
    .max(7),
  warnings: z.array(z.string()),
  // Plans saved before tours could be opened have no tourId.
  coverUrl: z
    .string()
    .nullish()
    .transform((v) => v ?? null),
  tourId: z
    .string()
    .uuid()
    .nullish()
    .transform((v) => v ?? null),
})
