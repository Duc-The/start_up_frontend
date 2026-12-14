import { useQuery } from "@tanstack/react-query"
import {
  Award,
  CalendarDays,
  Clock,
  ExternalLink,
  Phone,
  Globe,
  Play,
  Factory,
} from "lucide-react"
import { Link } from "react-router-dom"
import { discoveryApi } from "../api/discoveryApi"
import type { Media } from "@/features/pois/types"
const safe = (value: string) => /^https?:\/\//i.test(value)
function MediaGallery({ items }: { items: Media[] }) {
  return (
    <div className="editorial-media">
      {items.map((m) =>
        m.type === "VIDEO" ? (
          <video key={m.id} controls preload="none" src={m.url} />
        ) : (
          <img
            key={m.id}
            src={m.url}
            alt="Hình ảnh câu chuyện và quy trình"
            loading="lazy"
          />
        )
      )}
    </div>
  )
}
export default function PlaceEditorial({
  id,
  section,
}: {
  id: string
  section: "overview" | "story" | "events"
}) {
  const query = useQuery({
    queryKey: ["discovery", "content", id],
    queryFn: ({ signal }) => discoveryApi.content(id, signal),
    staleTime: 30000,
  })
  if (query.isPending)
    return <p className="explore-loading">Đang tải nội dung…</p>
  if (query.error)
    return (
      <div className="explore-empty" role="alert">
        <p>{query.error.message}</p>
        <button onClick={() => void query.refetch()}>Thử lại</button>
      </div>
    )
  const d = query.data!
  if (section === "events")
    return (
      <div className="place-editorial">
        <h2>
          <CalendarDays size={18} />
          Sự kiện đang và sắp diễn ra
        </h2>
        {d.events.map((e) => (
          <article className="event-story" key={e.id}>
            <MediaGallery items={e.media} />
            <h3>{e.name}</h3>
            <p>
              <Clock size={14} />
              {e.startsAt && e.endsAt
                ? `${new Date(e.startsAt).toLocaleString("vi-VN")} – ${new Date(e.endsAt).toLocaleString("vi-VN")}`
                : e.scheduleText || e.recurrence}
            </p>
            <p>{e.description}</p>
            <small>Đơn vị tổ chức: {e.organizer}</small>
            {safe(e.registrationUrl) && (
              <a
                href={e.registrationUrl}
                target="_blank"
                rel="noreferrer"
                className="editorial-cta"
              >
                Đăng ký sự kiện
                <ExternalLink size={14} />
              </a>
            )}
          </article>
        ))}
        {!d.events.length && (
          <p className="explore-empty">
            Chưa có sự kiện được công bố tại địa điểm này.
          </p>
        )}
      </div>
    )
  if (section === "story")
    return (
      <div className="place-editorial">
        {d.stories.map((s) => (
          <article className="brand-story" key={s.id}>
            <span className="catalog-overline">CÂU CHUYỆN ĐỊA PHƯƠNG</span>
            <h2>{s.name}</h2>
            <p>{s.introduction}</p>
            {(s.founder || s.foundedYear) && (
              <div className="founder-card">
                <Factory size={25} />
                <div>
                  {s.founder && (
                    <>
                      <small>Nhà sáng lập</small>
                      <strong>{s.founder}</strong>
                    </>
                  )}
                  {s.foundedYear && <span>Thành lập năm {s.foundedYear}</span>}
                </div>
              </div>
            )}
            <MediaGallery
              items={s.media.filter(
                (m) =>
                  !s.sections.some((sec) =>
                    sec.media.some((i) => i.id === m.id)
                  )
              )}
            />
            {s.sections.map((sec, i) => (
              <section className="story-section" key={i}>
                <span>{String(i + 1).padStart(2, "0")}</span>
                <h3>{sec.heading}</h3>
                <MediaGallery items={sec.media} />
                <p>{sec.body}</p>
              </section>
            ))}
          </article>
        ))}
        {!d.stories.length && (
          <p className="explore-empty">
            Câu chuyện của cơ sở đang được cập nhật.
          </p>
        )}
      </div>
    )
  return (
    <div className="place-editorial overview-editorial">
      {d.contact.introduction && (
        <section>
          <h2>Giới thiệu cơ sở</h2>
          <p>{d.contact.introduction}</p>
        </section>
      )}
      {d.contact.phone && (
        <a
          className="contact-row"
          href={"tel:" + d.contact.phone.replace(/[^+0-9]/g, "")}
        >
          <Phone size={17} />
          {d.contact.phone}
        </a>
      )}
      {safe(d.contact.website) && (
        <a
          className="contact-row"
          href={d.contact.website}
          target="_blank"
          rel="noreferrer"
        >
          <Globe size={17} />
          <span>{new URL(d.contact.website).hostname}</span>
          <ExternalLink size={14} />
        </a>
      )}
      {!!d.certifications.length && (
        <section>
          <h2>
            <Award size={17} />
            Chứng nhận
          </h2>
          {d.certifications.map((c, i) => (
            <p className="certificate-item" key={i}>
              <Award size={17} />
              {c.name}
            </p>
          ))}
        </section>
      )}
      {!!d.reels.length && (
        <section>
          <h2>
            <Play size={17} />
            Reels
          </h2>
          <div className="reels-list">
            {d.reels.map((m) => (
              <video key={m.id} src={m.url} controls preload="none" />
            ))}
          </div>
        </section>
      )}
      <Link className="editorial-cta" to={"/?view=products&poi=" + id}>
        Khám phá sản phẩm của cơ sở
        <ExternalLink size={14} />
      </Link>
    </div>
  )
}
