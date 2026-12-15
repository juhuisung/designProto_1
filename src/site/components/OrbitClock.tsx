import { useEffect, useRef, useState, type CSSProperties } from "react"
import { site } from "../content"
import { CAPTURE } from "../env"
import { READING_GAP, subscribeSensor, type SensorStatus } from "../sensor"
import { rgbOf } from "../tokens"

const DEG = Math.PI / 180
const SLOTS = 46 // a full ring: once this many readings are out, the threads are drawn back in
const INTRO = 30 // recent readings shot out when the dial appears

/* motion timings (ms) */
const OUT_MS = 1100 // a thread shooting out to its place
const IN_MS = 700 // a thread being drawn back to the centre
const IN_STAGGER = 22 // delay between threads when the ring is drawn back
const PAUSE_MS = 350 // empty dial before the next ring starts
const CENTRE_MS = 150 // how often the centre angle may change

/* phones: fewer, slower numbers so they don't overlap — one reading every 2 s, drawn as two threads */
const PHONE_GAP = 2000 // ms between readings
const PHONE_CENTRE_MS = 1000 // ms between centre-angle changes
const PHONE_THREADS = 2 // threads per reading (one carries the number)

/* no board: the dial breathes very slowly on its own so people can watch the light come up and go down */
const DEMO_PERIOD = 32000 // one full rise and fall (ms)
const DEMO_TILT = 60 // tilt shown at the top of the breath (°)

/* glow colours come from the light tokens in site.css (--glow-core, --glow-halo, --glow-deep) */

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const easeOut = (t: number) => 1 - Math.pow(1 - t, 4)
const easeIn = (t: number) => t * t * t

/** One rolling digit: the old glyph slides up and out, the new one slides in. */
function Digit({ ch }: { ch: string }) {
  const [state, setState] = useState({ cur: ch, old: null as string | null, n: 0 })
  useEffect(() => {
    setState((s) => (s.cur === ch ? s : { cur: ch, old: s.cur, n: s.n + 1 }))
  }, [ch])
  return (
    <span className={`orbit-ch${ch === site.angleUnit ? " is-unit" : ""}`}>
      {state.old !== null && (
        <span className="orbit-ch-in is-old" key={`o${state.n}`}>
          {state.old}
        </span>
      )}
      <span className={`orbit-ch-in${state.n ? " is-new" : ""}`} key={`n${state.n}`}>
        {state.cur}
      </span>
    </span>
  )
}

/**
 * Tilt-sensor dial, fed by the real board (see sensor.ts).
 *  - centre: current tilt angle in degrees (digits roll), light state below
 *  - ring: every READING_GAP the current tilt value shoots out from the
 *    centre on a thread that sways like loose string and settles at the
 *    left; the ring turns 6° per reading so older values sweep round
 *  - when the ring is full the threads are drawn back into the centre one
 *    after another, then a new ring starts
 *  - glow: soft mint light that follows the lamp's brightness (level 0–1)
 */
export function OrbitClock({ active = true }: { active?: boolean }) {
  const wrap = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const spans = useRef<(HTMLSpanElement | null)[]>([])
  const [angle, setAngle] = useState<number | null>(CAPTURE ? 18 : null)
  const [light, setLight] = useState({ on: false, pct: 0 })
  const [status, setStatus] = useState<SensorStatus>(CAPTURE ? "connected" : "connecting")

  useEffect(() => {
    if (!active || CAPTURE) return
    let raf = 0
    let ink = rgbOf("var(--color-title)")
    let inkAt = 0
    const MINT_CORE = rgbOf("var(--glow-core)")
    const MINT = rgbOf("var(--glow-halo)")
    const MINT_DEEP = rgbOf("var(--glow-deep)")
    let head = -1 // seq of the newest label
    let headF = -1 // smoothed head, drives the rotation
    let lastLabelAt = 0
    let lastCentreAt = 0
    let ringStart = 0 // first seq of the current ring
    let collapseAt = 0 // 0 = not collapsing
    let level = 0 // target glow, from the lamp
    let glow = 0 // eased glow
    let online = false
    let demoAt = -1 // when the demo breath started (-1 = off)
    const born: number[] = new Array(SLOTS).fill(0)
    const seqOf: number[] = new Array(SLOTS).fill(-1)
    const panel = wrap.current?.closest<HTMLElement>(".panel-left") ?? null
    const phone = window.matchMedia("(max-width: 760px)").matches
    const gap = phone ? PHONE_GAP : READING_GAP
    const centreMs = phone ? PHONE_CENTRE_MS : CENTRE_MS
    const threads = phone ? PHONE_THREADS : 1

    const place = (tilt: number, at: number) => {
      for (let k = 0; k < threads; k++) {
        head++
        const slot = head % SLOTS
        seqOf[slot] = head
        born[slot] = at + k * 140
        const el = spans.current[slot]
        // only the last thread of a reading carries its number
        if (el) el.textContent = k === threads - 1 ? String(Math.round(tilt)) : ""
      }
    }

    const unsub = subscribeSensor(
      (r) => {
        const now = performance.now()
        level = r.on ? r.level : 0
        if (now - lastCentreAt > centreMs) {
          lastCentreAt = now
          setAngle(Math.round(r.tilt))
          setLight({ on: r.on, pct: Math.round(r.level * 100) })
        }
        if (collapseAt || now - lastLabelAt < gap) return
        lastLabelAt = now
        place(r.tilt, now)
      },
      {
        backlog: (rows) => {
          const t0 = performance.now() + 250
          seqOf.fill(-1)
          collapseAt = 0
          ringStart = head + 1
          rows.slice(-Math.round(INTRO / threads)).forEach((r, i) => place(r.tilt, t0 + i * 45 * threads))
          headF = head
          lastLabelAt = t0
        },
        status: (s) => {
          online = s === "connected"
          if (online) demoAt = -1
          else level = 0
          setStatus(s)
        },
      },
    )

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      const el = wrap.current
      const cv = canvas.current
      if (!el || !cv) return
      // no sensor: a very slow breath stands in for the board (real readings always win)
      if (!online) {
        if (demoAt < 0) demoAt = now
        const k = 0.5 - 0.5 * Math.cos(((now - demoAt) / DEMO_PERIOD) * Math.PI * 2)
        const tilt = k * DEMO_TILT
        level = k
        if (now - lastCentreAt > (phone ? centreMs : CENTRE_MS * 4)) {
          lastCentreAt = now
          setAngle(Math.round(tilt))
          setLight({ on: k > 0.02, pct: Math.round(k * 100) })
        }
        if (!collapseAt && now - lastLabelAt >= gap) {
          lastLabelAt = now
          place(tilt, now)
        }
      }
      if (headF < 0) headF = head
      headF += (head - headF) * 0.06
      glow += (level - glow) * 0.05
      const gs = glow.toFixed(3)
      el.style.setProperty("--glow", gs)
      panel?.style.setProperty("--glow", gs)

      // ring full → draw everything back in, then start over
      if (!collapseAt && head - ringStart + 1 >= SLOTS && now - born[head % SLOTS] > OUT_MS) collapseAt = now
      if (collapseAt && now - collapseAt > (head - ringStart) * IN_STAGGER + IN_MS + PAUSE_MS) {
        collapseAt = 0
        seqOf.fill(-1)
        ringStart = head + 1
        lastLabelAt = 0
      }

      const w = el.clientWidth
      const h = el.clientHeight
      const dpr = window.devicePixelRatio || 1
      if (cv.width !== Math.round(w * dpr)) {
        cv.width = Math.round(w * dpr)
        cv.height = Math.round(h * dpr)
      }
      if (now - inkAt > 500) {
        inkAt = now
        ink = rgbOf("var(--color-title)", el) // follows the light/dark switch
      }
      const col = ink.map((v, i) => Math.round(v + (MINT_DEEP[i] - v) * Math.min(1, glow * 1.4))).join(", ")
      const mint = MINT.join(", ")

      const g = cv.getContext("2d")!
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      g.clearRect(0, 0, w, h)
      const cx = w / 2
      const cy = h / 2
      const R = Math.min(w, h) * 0.39

      // soft mint light in the middle, as bright as the lamp
      if (glow > 0.005) {
        const core = MINT_CORE.join(", ")
        const bloom = g.createRadialGradient(cx, cy, 0, cx, cy, R * (0.7 + 0.5 * glow))
        bloom.addColorStop(0, `rgba(${core}, ${0.95 * glow})`)
        bloom.addColorStop(0.3, `rgba(${mint}, ${0.55 * glow})`)
        bloom.addColorStop(0.65, `rgba(${mint}, ${0.16 * glow})`)
        bloom.addColorStop(1, `rgba(${mint}, 0)`)
        g.fillStyle = bloom
        g.fillRect(0, 0, w, h)
      }
      g.lineWidth = 0.5 + 0.3 * glow
      g.shadowColor = `rgba(${mint}, ${glow})`
      g.shadowBlur = 10 * glow

      for (let s = 0; s < SLOTS; s++) {
        const span = spans.current[s]
        const seq = seqOf[s]
        if (!span) continue
        if (seq < 0) {
          span.style.opacity = "0"
          continue
        }
        const out = easeOut(clamp01((now - born[s]) / OUT_MS)) // 0 → 1 shooting out
        const back = collapseAt ? easeIn(clamp01((now - collapseAt - (seq - ringStart) * IN_STAGGER) / IN_MS)) : 0
        const reach = out * (1 - back) // how far along its thread the label is
        if (reach <= 0.001) {
          span.style.opacity = "0"
          continue
        }
        const a = Math.PI + (headF - seq) * 6 * DEG
        const ex = cx + Math.cos(a) * (R - 10)
        const ey = cy + Math.sin(a) * (R - 10)
        // the control point sways — more while the thread is in flight
        const loose = 0.05 + 0.4 * (1 - out) + 0.5 * back
        const bend = 0.16 * Math.sin(seq * 1.7) + loose * Math.sin(now / 520 + seq * 1.9)
        const mx = (cx + ex) / 2
        const my = (cy + ey) / 2
        const qx = mx - (ey - cy) * bend
        const qy = my + (ex - cx) * bend
        const t = reach
        const px = (1 - t) * (1 - t) * cx + 2 * (1 - t) * t * qx + t * t * ex
        const py = (1 - t) * (1 - t) * cy + 2 * (1 - t) * t * qy + t * t * ey
        g.strokeStyle = `rgba(${col}, ${(0.32 + 0.25 * glow) * Math.min(1, reach * 1.4)})`
        g.beginPath()
        g.moveTo(cx, cy)
        g.quadraticCurveTo(cx + (qx - cx) * t, cy + (qy - cy) * t, px, py)
        g.stroke()

        const k = R / (R - 10)
        span.style.opacity = String(clamp01(reach * 1.6 - 0.4))
        span.style.transform = `translate(${cx + (px - cx) * k}px, ${cy + (py - cy) * k}px) translate(-50%, -50%)`
        span.classList.toggle("is-now", seq === head && !collapseAt)
      }
    }
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      unsub()
      panel?.style.setProperty("--glow", "0")
    }
  }, [active])

  const online = status === "connected"
  const text = `${angle !== null ? angle : "--"}${site.angleUnit}`
  const state = online ? (light.on ? `Light on, ${light.pct}%` : "Light off") : "Sensor not detected"
  return (
    <div className={`orbit${online && light.on ? " is-lit" : ""}`} ref={wrap} style={{ "--glow": 0 } as CSSProperties}>
      <canvas ref={canvas} />
      {Array.from({ length: SLOTS }, (_, k) => (
        <span className="orbit-sec" key={k} ref={(n) => void (spans.current[k] = n)} style={{ opacity: 0 }} />
      ))}
      <div className="orbit-center" aria-label={online ? `Tilt ${angle} degrees` : "Sensor not detected"}>
        {CAPTURE ? text : [...text].map((c, i) => <Digit ch={c} key={`${text.length}-${i}`} />)}
      </div>
      <div className="orbit-state mono" aria-live="polite">
        <i />
        {state}
      </div>
    </div>
  )
}
