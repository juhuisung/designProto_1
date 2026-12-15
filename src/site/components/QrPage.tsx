import { useEffect, useMemo, useRef, useState } from "react"
import { site } from "../content"
import { CAPTURE } from "../env"
import { qrMatrix } from "../qr"
import { rgbOf } from "../tokens"

/* motion timings (ms) */
const SCATTER_IN = 380 // scattered dots fade in
const HOLD = 260 // they rest scattered for a moment
const GATHER = 1050 // then rush to their place in the code
const SPREAD = 320 // random head start per dot, so they don't move as one sheet
const QUIET = 3 // light margin around the code, in modules (keeps it scannable)
const SUB = 3 // each module is made of SUB × SUB fine particles
const DOT = 1.4 // particle size while flying (px)
const BACKDROP_MS = 600 // light square behind the code fades in once it has formed
const FLOAT_PX = 5 // the finished code floats up and down this far — straight, never tilted
const FLOAT_MS = 4200 // one float cycle

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const easeInOut = (t: number) => (t < 0.5 ? 16 * t ** 5 : 1 - Math.pow(-2 * t + 2, 5) / 2)

/**
 * #/qr — the site's address as a QR code. Its dots start scattered over the page
 * and rush together into the code; beside it (below on phones) the viewing notes.
 */
export function QrPage() {
  const area = useRef<HTMLDivElement>(null)
  const slot = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const matrix = useMemo(() => qrMatrix(site.url), [])
  const [done, setDone] = useState(CAPTURE)

  useEffect(() => {
    const el = area.current!
    const cv = canvas.current!
    const n = matrix.length
    const ink = rgbOf("var(--color-title)", el).join(", ")
    const paper = rgbOf("var(--color-bg)", el).join(", ")
    // every dark module becomes SUB × SUB fine particles, each with its own scattered start
    const dots: { x: number; y: number; sx: number; sy: number; d: number }[] = []
    matrix.forEach((row, y) =>
      row.forEach((dark, x) => {
        if (!dark) return
        for (let j = 0; j < SUB; j++)
          for (let i = 0; i < SUB; i++) dots.push({ x: x + i / SUB, y: y + j / SUB, sx: Math.random(), sy: Math.random(), d: Math.random() * SPREAD })
      }),
    )
    const formedAt = SCATTER_IN + HOLD + SPREAD + GATHER
    const t0 = performance.now()
    let raf = 0
    let finished = false

    const frame = (now: number) => {
      const W = el.clientWidth
      const H = el.clientHeight
      const dpr = window.devicePixelRatio || 1
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
        cv.width = Math.round(W * dpr)
        cv.height = Math.round(H * dpr)
      }
      const g = cv.getContext("2d")!
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      g.clearRect(0, 0, W, H)

      const a = el.getBoundingClientRect()
      const s = slot.current!.getBoundingClientRect()
      const cell = s.width / (n + 2 * QUIET)
      const t = CAPTURE ? 1e9 : now - t0
      const after = t - formedAt // ms since the code formed
      // floating: straight up and down only, easing in from rest
      const lift = after > 0 ? FLOAT_PX * Math.sin((after / FLOAT_MS) * Math.PI * 2) * clamp01(after / FLOAT_MS) : 0
      const ox = s.left - a.left + QUIET * cell
      const oy = s.top - a.top + QUIET * cell + lift
      const fade = clamp01(t / SCATTER_IN)
      let all = true
      if (after > 0) {
        // formed: light square behind, then the modules as solid squares
        g.fillStyle = `rgba(${paper}, ${clamp01(after / BACKDROP_MS)})`
        g.fillRect(s.left - a.left, s.top - a.top + lift, s.width, s.width)
        g.fillStyle = `rgb(${ink})`
        matrix.forEach((row, y) => row.forEach((dark, x) => dark && g.fillRect(ox + x * cell, oy + y * cell, cell + 0.4, cell + 0.4)))
      } else {
        const sub = cell / SUB
        for (const p of dots) {
          const k = easeInOut(clamp01((t - SCATTER_IN - HOLD - p.d) / GATHER))
          if (k < 1) all = false
          const tx = ox + p.x * cell
          const ty = oy + p.y * cell
          const x = p.sx * (W - sub) + (tx - p.sx * (W - sub)) * k
          const y = p.sy * (H - sub) + (ty - p.sy * (H - sub)) * k
          const size = DOT + (sub + 0.4 - DOT) * k * k // fine grains in flight, filling their place on arrival
          const off = (sub - size) / 2
          g.fillStyle = `rgba(${ink}, ${fade * (0.6 + 0.4 * k)})`
          if (k < 1) {
            g.beginPath()
            g.arc(x + sub / 2, y + sub / 2, size / 2, 0, Math.PI * 2)
            g.fill()
          } else g.fillRect(x + off, y + off, size, size)
        }
      }
      if (all && !finished) {
        finished = true
        setDone(true)
      }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [matrix])

  return (
    <div className={`qr${done ? " is-done" : ""}`} ref={area} data-name="qr">
      <div className="qr-glow" aria-hidden="true" />
      <canvas ref={canvas} aria-hidden="true" />
      <div className="qr-slot" ref={slot} role="img" aria-label={`QR code: ${site.url}`} />
      <div className="qr-copy">
        <p className="qr-main">{site.notice.pc}</p>
        <p className="qr-sub">{site.notice.mobile}</p>
      </div>
    </div>
  )
}
