/**
 * Token audit: reads the site's own source (CSS + TypeScript) and lists every
 * colour or font that does not go through a token. The design-system page
 * runs it live, so the "0 off-token" figures it shows are measured, not typed in.
 *
 * Rules
 *  - CSS: outside the token blocks (:root, :root.is-invert) and @font-face,
 *    no colour literal (#hex, rgb(), hsl(), named colour) and every
 *    font-family / font-weight / font-size is a var(--…).
 *  - TS/TSX: no colour literal (#hex, rgb(<number>…)) and no font name in code.
 *  - public/anim (the 3D assembly) is a rendered asset, like a photo: not audited.
 */
import css from "./site.css?raw"

const sources = {
  ...import.meta.glob(["./**/*.{ts,tsx}", "!./audit.ts"], { query: "?raw", import: "default", eager: true }),
  ...import.meta.glob("../App.tsx", { query: "?raw", import: "default", eager: true }),
} as Record<string, string>

export type Finding = { file: string; line: number; kind: "colour" | "font"; text: string }
export type TokenGroup = { group: string; tokens: { name: string; value: string; note: string }[] }

const NAMED = /(^|[\s,(])(white|black|red|green|blue|gray|grey|orange|yellow|pink|purple|silver|navy|teal|maroon|olive|lime|aqua|fuchsia)(?=[\s,;)]|$)/i
const COLOUR_FN = /\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(/i
const HEX = /#[0-9a-f]{3,8}\b/i
const COLOUR_PROPS = /^(color|background(-color)?|border(-\w+)*|outline(-color)?|fill|stroke|box-shadow|text-shadow|caret-color|accent-color|text-decoration-color|column-rule(-color)?)$/

/** blank out comments but keep line breaks, so line numbers stay right */
const blank = (src: string, re: RegExp) => src.replace(re, (m) => m.replace(/[^\n]/g, " "))

/** the token blocks of site.css, grouped by their section comments */
export function readTokens(): TokenGroup[] {
  const block = css.slice(css.indexOf(":root {"), css.indexOf("}", css.indexOf(":root {")))
  const groups: TokenGroup[] = []
  for (const line of block.split("\n")) {
    const g = line.match(/\/\*\s*-+\s*(.+?)\s*\*\//)
    if (g) {
      groups.push({ group: g[1], tokens: [] })
      continue
    }
    const t = line.match(/^\s*--([\w-]+):\s*([^;]+);\s*(?:\/\*\s*(.*?)\s*\*\/)?/)
    if (t && groups.length) groups[groups.length - 1].tokens.push({ name: t[1], value: t[2].trim(), note: t[3] ?? "" })
  }
  return groups
}

function auditCss(): Finding[] {
  const out: Finding[] = []
  let src = blank(css, /\/\*[\s\S]*?\*\//g)
  // token definitions and font files are where raw values belong
  src = blank(src, /:root(\.is-invert)?\s*\{[^}]*\}/g)
  src = blank(src, /@font-face\s*\{[^}]*\}/g)
  src.split("\n").forEach((line, i) => {
    for (const m of line.matchAll(/([\w-]+)\s*:\s*([^;{}]+)/g)) {
      const prop = m[1].toLowerCase()
      const value = m[2].trim()
      if (prop.startsWith("--")) continue
      const at = { file: "site.css", line: i + 1 }
      if (HEX.test(value) || COLOUR_FN.test(value) || (COLOUR_PROPS.test(prop) && NAMED.test(value)))
        out.push({ ...at, kind: "colour", text: `${prop}: ${value}` })
      if (/^font-(family|weight|size)$/.test(prop) && !/^(var\(--|inherit$)/.test(value))
        out.push({ ...at, kind: "font", text: `${prop}: ${value}` })
      if (prop === "font" && value !== "inherit") out.push({ ...at, kind: "font", text: `${prop}: ${value}` })
    }
  })
  return out
}

function auditTs(): Finding[] {
  const out: Finding[] = []
  for (const [path, text] of Object.entries(sources)) {
    const file = path.replace(/^\.\.?\//, "")
    const src = blank(blank(text, /\/\*[\s\S]*?\*\//g), /(^|[^:])\/\/[^\n]*/g)
    src.split("\n").forEach((line, i) => {
      const at = { file, line: i + 1 }
      const hex = line.match(/["'`][^"'`]*?(#[0-9a-fA-F]{3,8})\b/)
      if (hex && !/#\//.test(hex[0])) out.push({ ...at, kind: "colour", text: hex[1] })
      const fn = line.match(/\b(rgba?|hsla?)\(\s*\d/)
      if (fn) out.push({ ...at, kind: "colour", text: line.trim().slice(0, 80) })
      const font = line.match(/["'`][^"'`]*\b(Helvetica|Pretendard|JetBrains|Arial|Inter|Roboto|serif|sans-serif|monospace)\b/)
      if (font) out.push({ ...at, kind: "font", text: font[1] })
      if (/fontFamily\s*:(?!\s*[`"']?var\()/.test(line)) out.push({ ...at, kind: "font", text: line.trim().slice(0, 80) })
    })
  }
  return out
}

export function runAudit() {
  const findings = [...auditCss(), ...auditTs()]
  return {
    findings,
    colours: findings.filter((f) => f.kind === "colour").length,
    fonts: findings.filter((f) => f.kind === "font").length,
    files: 1 + Object.keys(sources).length,
  }
}
