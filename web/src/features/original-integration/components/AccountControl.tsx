import { useEffect, useId, useRef, useState } from "react"
import {
  ChevronDown,
  ClipboardList,
  LayoutDashboard,
  LoaderCircle,
  LogIn,
  LogOut,
  UserPlus,
} from "lucide-react"
import { savedSession } from "@/stores/authStore"
import { logout } from "@/services/httpClient"
import { workspaceLink } from "@/features/auth/utils/authRedirect"
import type { User } from "@/features/auth/types"
import "./account-control.css"
import { MyActivityDialog } from "./MyActivity"

const ROLE_LABELS: Record<string, string> = {
  ADMIN: "Quản trị viên",
  PARTNER: "Đối tác",
  CUSTOMER: "Khách",
}

/** The page runs inside an iframe: account pages open in the top window. */
function openTop(path: string) {
  ;(window.top || window).location.assign(path)
}

function returnTo() {
  const top = window.top || window
  return encodeURIComponent(top.location.pathname + top.location.search)
}

function roleLabel(roles: string[]) {
  const role = ["ADMIN", "PARTNER", "CUSTOMER"].find((r) => roles.includes(r))
  return role ? ROLE_LABELS[role] : "Thành viên"
}

/**
 * Sign-in state for the home page and the map: "Đăng nhập / Đăng ký" when
 * signed out; the account name with a menu (workspace link, sign out) when
 * signed in.
 */
export default function AccountControl({
  variant,
}: {
  variant: "home" | "map"
}) {
  const [user, setUser] = useState<User | null>(
    () => savedSession()?.user || null
  )
  const [open, setOpen] = useState(false)
  const [activity, setActivity] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const menuId = useId()

  useEffect(() => {
    const update = () => setUser(savedSession()?.user || null)
    window.addEventListener("ocop:auth", update)
    window.addEventListener("focus", update)
    return () => {
      window.removeEventListener("ocop:auth", update)
      window.removeEventListener("focus", update)
    }
  }, [])

  useEffect(() => {
    if (!open) return
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false)
    }
    document.addEventListener("pointerdown", outside)
    document.addEventListener("keydown", escape)
    return () => {
      document.removeEventListener("pointerdown", outside)
      document.removeEventListener("keydown", escape)
    }
  }, [open])

  async function signOut() {
    setLeaving(true)
    try {
      await logout()
    } catch {
      // The local session is cleared either way; the server token expires on its own.
    }
    // Reload the whole app so no page keeps the old session in memory.
    openTop("/")
  }

  if (!user)
    return (
      <div className={"account-control account-control-" + variant}>
        <button
          type="button"
          className="account-control-login"
          onClick={() => openTop("/login?returnTo=" + returnTo())}
        >
          <LogIn size={16} aria-hidden="true" />
          Đăng nhập
        </button>
        <button
          type="button"
          className="account-control-register"
          onClick={() => openTop("/register?returnTo=" + returnTo())}
        >
          <UserPlus size={16} aria-hidden="true" />
          Đăng ký
        </button>
      </div>
    )

  const workspace = workspaceLink(user.roles)
  const initial = (user.displayName || user.email)
    .trim()
    .charAt(0)
    .toUpperCase()
  return (
    <div ref={root} className={"account-control account-control-" + variant}>
      <button
        type="button"
        className="account-control-user"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen(!open)}
      >
        {user.avatarUrl ? (
          <img src={user.avatarUrl} alt="" />
        ) : (
          <span className="account-control-initial" aria-hidden="true">
            {initial}
          </span>
        )}
        <span className="account-control-name">
          {user.displayName || user.email}
        </span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      {open && (
        <div className="account-control-menu" id={menuId} role="menu">
          <div className="account-control-who">
            <strong>{user.displayName || user.email}</strong>
            <span>{user.email}</span>
            <em>{roleLabel(user.roles)}</em>
          </div>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setActivity(true)
              setOpen(false)
            }}
          >
            <ClipboardList size={17} aria-hidden="true" />
            Đơn hàng & đăng ký
          </button>
          {workspace && (
            <button
              type="button"
              role="menuitem"
              onClick={() => openTop(workspace.href)}
            >
              <LayoutDashboard size={17} aria-hidden="true" />
              {workspace.label}
            </button>
          )}
          <button
            type="button"
            role="menuitem"
            className="account-control-logout"
            disabled={leaving}
            onClick={() => void signOut()}
          >
            {leaving ? (
              <LoaderCircle
                size={17}
                className="account-control-spin"
                aria-hidden="true"
              />
            ) : (
              <LogOut size={17} aria-hidden="true" />
            )}
            {leaving ? "Đang đăng xuất…" : "Đăng xuất"}
          </button>
        </div>
      )}
      {activity && <MyActivityDialog onClose={() => setActivity(false)} />}
    </div>
  )
}
