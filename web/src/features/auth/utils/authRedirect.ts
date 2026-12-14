/** Where each role lands after signing in when no page inside its own space was requested. */
export function roleHome(roles: string[]) {
  if (roles.includes("ADMIN")) return "/admin"
  if (roles.includes("PARTNER")) return "/partner"
  return "/map/"
}

/** Label of the workspace link shown in account menus, or null for customers. */
export function workspaceLink(roles: string[]) {
  if (roles.includes("ADMIN"))
    return { href: "/admin", label: "Trang quản trị" }
  if (roles.includes("PARTNER"))
    return { href: "/partner", label: "Cổng đối tác" }
  return null
}

const MANAGEMENT = /^\/(admin|partner|management)(?:[/?#]|$)/
const ADMIN_ONLY = /^\/admin(?:[/?#]|$)/

/**
 * Page to open after signing in. Admins and partners go to their management
 * space; a requested page is kept only when it belongs to that space.
 * Customers go back to the page they came from, or to the map.
 */
export function authDestination(roles: string[], requested?: unknown) {
  const home = roleHome(roles)
  if (
    typeof requested !== "string" ||
    !requested.startsWith("/") ||
    requested.startsWith("//") ||
    requested.includes("\\") ||
    /^\/(login|register)(?:[/?#]|$)/.test(requested)
  )
    return home
  const manager = roles.includes("ADMIN") || roles.includes("PARTNER")
  if (manager) {
    if (!MANAGEMENT.test(requested)) return home
    if (ADMIN_ONLY.test(requested) && !roles.includes("ADMIN")) return home
    return requested
  }
  return MANAGEMENT.test(requested) ? home : requested
}
