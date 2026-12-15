/**
 * Design tokens live in one place: the :root block at the top of site.css.
 * TypeScript never repeats a value. It names a token (`tok("brand-mint")`
 * gives "var(--brand-mint)") or, where a canvas needs real numbers, reads
 * the resolved value from the page (`rgbOf`).
 */

/** CSS reference to a token, e.g. tok("tint-sage") → "var(--tint-sage)" */
export const tok = (name: string) => `var(--${name})`

/** a colour value (token reference or any CSS colour) resolved to [r, g, b, a] */
export function rgbaOf(value: string, el: Element = document.documentElement): [number, number, number, number] {
  const probe = document.createElement("span")
  probe.style.color = value
  probe.style.display = "none"
  el.appendChild(probe)
  const c = getComputedStyle(probe).color
  probe.remove()
  const m = c.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0]
  return [m[0] ?? 0, m[1] ?? 0, m[2] ?? 0, m[3] ?? 1]
}

/** [r, g, b] of a colour token */
export const rgbOf = (value: string, el?: Element) => rgbaOf(value, el).slice(0, 3) as [number, number, number]

/** "#rrggbb" of a colour token (for URLs, Figma, the docs page) */
export function hexOf(value: string, el?: Element) {
  return "#" + rgbOf(value, el).map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")
}

/** raw value of a custom property, e.g. raw("text-box-m") → "3.6cqw" */
export const raw = (name: string, el: Element = document.documentElement) => getComputedStyle(el).getPropertyValue(`--${name}`).trim()
