import type { SVGProps } from "react"

type Props = SVGProps<SVGSVGElement> & { size?: number }
function Glyph({ size = 20, children, ...props }: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  )
}

/** Filled front-facing silhouettes used by the reference directions toolbar. */
export function CarFrontIcon(props: Props) {
  return (
    <Glyph {...props}>
      <path d="M18.92 6.01C18.72 5.42 18.16 5 17.5 5h-11c-.66 0-1.22.42-1.42 1.01L3 12v8c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h12v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-8l-2.08-5.99ZM6.5 7h11l1.08 3.11H5.42L6.5 7ZM6 16a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Zm12 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Z" />
    </Glyph>
  )
}
export function BusFrontIcon(props: Props) {
  return (
    <Glyph {...props}>
      <path d="M4 16c0 .88.39 1.67 1 2.22V20c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h8v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1.78A2.98 2.98 0 0 0 20 16V6c0-3.5-3.58-4-8-4s-8 .5-8 4v10ZM7.5 17a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Zm9 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3ZM6 6h5v5H6V6Zm7 0h5v5h-5V6ZM8 4h8v1H8V4Z" />
    </Glyph>
  )
}
export function WalkingIcon(props: Props) {
  return (
    <Glyph {...props}>
      <circle cx="13.5" cy="3.5" r="2" />
      <path d="m9.8 8.9-2.8 14h2.1l1.8-8 2.1 2v6h2v-7.5l-2.1-2 .6-3c1.3 1.5 3.3 2.5 5.5 2.5v-2c-1.9 0-3.5-1-4.3-2.4l-1-1.6c-.4-.6-1-.9-1.7-.9-.3 0-.5.1-.8.1L4 8.3V13h2V9.6l3.8-1.5Z" />
    </Glyph>
  )
}
