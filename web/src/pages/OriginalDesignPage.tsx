import { useLocation } from "react-router-dom"

/** Separate documents preserve the original designs without leaking their global CSS. */
export default function OriginalDesignPage({ map = false }: { map?: boolean }) {
  const location = useLocation()
  return (
    <iframe
      title={
        map
          ? "Bản đồ OCOP GO — Tìm địa điểm và sản phẩm"
          : "OCOP GO — Trang chủ"
      }
      src={
        (map ? "/digital-map.html" : "/original-home.html") +
        location.search +
        location.hash
      }
      style={{
        position: "fixed",
        top: 0,
        bottom: 0,
        right: 0,
        // The map page sits beside the Discovery / Tour rail (RailLayout).
        left: "var(--rail-w, 0px)",
        width: "calc(100% - var(--rail-w, 0px))",
        height: "100dvh",
        border: 0,
        background: "white",
      }}
      allow="geolocation; clipboard-write; fullscreen"
    />
  )
}
