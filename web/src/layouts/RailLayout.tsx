import { NavLink, Outlet, useLocation } from "react-router-dom"
import { MapPin, Plane } from "lucide-react"
import "@/assets/styles/side-rail.css"

/**
 * Narrow rail on the left edge of the map and tour pages (Canva design):
 * "Discovery" opens the map, "Tour" opens the tour list and trip planner.
 * Pages inside it read --rail-w to leave room for it.
 */
export default function RailLayout() {
  const { pathname } = useLocation()
  const tour = pathname === "/tours" || pathname.startsWith("/trip/")
  const items = [
    { to: "/map/", label: "Discovery", icon: MapPin, active: !tour },
    { to: "/tours", label: "Tour", icon: Plane, active: tour },
  ]
  return (
    <div className="rail-page">
      <nav className="side-rail" aria-label="Discovery và Tour">
        {items.map(({ to, label, icon: Icon, active }) => (
          <NavLink
            key={to}
            to={to}
            className={"side-rail-item" + (active ? " active" : "")}
            aria-current={active ? "page" : undefined}
          >
            <span className="side-rail-icon">
              <Icon size={20} aria-hidden="true" />
            </span>
            <span className="side-rail-label">{label}</span>
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </div>
  )
}
