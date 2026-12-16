import { useEffect, useId, useRef, useState, type CSSProperties, type RefObject } from "react"
import type { FigureRow, SpecimenRow, Swatch, Tile } from "../content"
import { CAPTURE } from "../env"
import { hexOf, raw, rgbOf } from "../tokens"

/*
 * Live boxes — small looping animations in place of the reference site's
 * videos. Each one only runs while it is on screen.
 */

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const easeOut3 = (t: number) => 1 - Math.pow(1 - t, 3)
const easeIn2 = (t: number) => t * t

/** cubic-bezier(x1, y1, x2, y2) as a function of x (bisection). */
function bezier(x1: number, y1: number, x2: number, y2: number) {
  const b = (a: number, c: number, t: number) => 3 * (1 - t) * (1 - t) * t * a + 3 * (1 - t) * t * t * c + t * t * t
  return (x: number) => {
    let lo = 0
    let hi = 1
    for (let i = 0; i < 24; i++) {
      const m = (lo + hi) / 2
      if (b(x1, x2, m) < x) lo = m
      else hi = m
    }
    return b(y1, y2, (lo + hi) / 2)
  }
}
/** the reference site's move curve */
const swing = bezier(0.55, 0, 0.1, 1)

/** true while the element is on screen (not one-shot). */
function useOnScreen<T extends Element>(ref: RefObject<T | null>, margin = "0px") {
  const [on, setOn] = useState(CAPTURE)
  useEffect(() => {
    const el = ref.current
    if (!el || CAPTURE) return
    const io = new IntersectionObserver(([e]) => setOn(e.isIntersecting), { rootMargin: margin })
    io.observe(el)
    return () => io.disconnect()
  }, [ref, margin])
  return on
}

/** requestAnimationFrame loop with elapsed seconds, only while `run`. */
function useLoop(run: boolean, frame: (t: number) => void) {
  const fn = useRef(frame)
  fn.current = frame
  useEffect(() => {
    if (!run) return
    let raf = 0
    let last = performance.now()
    let t = 0
    const tick = (now: number) => {
      t += Math.min(now - last, 100) / 1000
      last = now
      fn.current(t)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [run])
}

/* ======================================================================
 * LEVIT Project — RunX-style pair
 * ==================================================================== */

const COUNT_S = 2.4
const HOLD_S = 3.4

function fmt(v: number, decimals = 0) {
  return v.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
}

/** Left: a type poster whose figures all count up together, then hold. */
function FigurePoster({ poster }: { poster: FigureRow["poster"] }) {
  const box = useRef<HTMLDivElement>(null)
  const on = useOnScreen(box)
  const nums = useRef<(HTMLSpanElement | null)[]>([])

  const paint = (k: number) =>
    poster.rows.forEach((r, i) => {
      const el = nums.current[i]
      if (el) el.textContent = fmt(r.value * k, r.decimals)
    })

  useEffect(() => {
    if (CAPTURE) paint(1)
    else if (!on) paint(0) // start from zero each time it comes back
  }, [on]) // eslint-disable-line react-hooks/exhaustive-deps

  useLoop(on && !CAPTURE, (t) => {
    const local = t % (COUNT_S + HOLD_S)
    paint(local < COUNT_S ? easeOut3(local / COUNT_S) : 1)
  })

  return (
    <div className="fx-poster" ref={box} role="img" aria-label={poster.rows.map((r) => `${r.label} ${fmt(r.value, r.decimals)}${r.suffix ?? ""}`).join(", ")}>
      <p className="fx-poster-title">
        {poster.title.split("\n").map((l, i) => (
          <span key={i}>{l}</span>
        ))}
      </p>
      <div className="fx-poster-meta mono">
        <span>{poster.meta[0]}</span>
        <span>{poster.meta[1]}</span>
      </div>
      <div className="fx-poster-body" aria-hidden="true">
        <ul className="fx-poster-labels">
          {poster.rows.map((r) => (
            <li key={r.label}>{r.label}</li>
          ))}
        </ul>
        <ul className="fx-poster-nums">
          {poster.rows.map((r, i) => (
            <li key={r.label}>
              <span ref={(n) => void (nums.current[i] = n)}>0</span>
              {r.suffix && <em>{r.suffix}</em>}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

/* SDG reel timings (s) */
const REEL_SPIN = 4.4 // fast → slow → stop
const REEL_BEAT = 0.7 // the picked row rests in the middle, box flooded with its colour
const REEL_LIFT = 0.9 // it moves to the top while its title rises
const REEL_READ = 4 // title stays readable
const REEL_BACK = 0.7 // everything returns before the next spin
const REEL_CYCLE = REEL_SPIN + REEL_BEAT + REEL_LIFT + REEL_READ + REEL_BACK
const REEL_LAPS = 2 // full turns of the reel per spin
const REEL_STEP = 1.08 // row height, in em
const REEL_TOP = 4.6 // gap above the picked row once it is at the top, in % of the box width

/** distance covered (0–1) at time x (0–1): a short run-up, then a long slow-down */
const REEL_UP = 0.08
const REEL_POW = 2.6
const reelRun = (x: number) => {
  const down = (1 - REEL_UP) / REEL_POW
  const d = x < REEL_UP ? (x * x) / (2 * REEL_UP) : REEL_UP / 2 + down * (1 - Math.pow((1 - x) / (1 - REEL_UP), REEL_POW))
  return d / (REEL_UP / 2 + down)
}

/**
 * Right: the SDGs run upwards like a slot machine, slow down and stop on one;
 * the box takes its colour, the row moves to the top and its title appears.
 */
function SdgReel({ sdg, ratio }: { sdg: FigureRow["sdg"]; ratio: number }) {
  const box = useRef<HTMLDivElement>(null)
  const rows = useRef<(HTMLSpanElement | null)[]>([])
  const blur = useRef<SVGFEGaussianBlurElement>(null)
  const blurId = useId()
  const seen = useOnScreen(box)
  const inside = useOnScreen(box, "-20% 0px")
  const [run, setRun] = useState(false)
  const [still] = useState(() => CAPTURE || window.matchMedia("(prefers-reduced-motion: reduce)").matches)
  // starts once the box is well inside the view; rewinds only when it has left completely
  useEffect(() => {
    if (!seen) setRun(false)
    else if (inside) setRun(true)
  }, [seen, inside])
  const N = sdg.total
  const pick = sdg.pick - 1

  /** pos: row in the middle (fractional), speed: rows per second, lift: 0 = middle, 1 = at the top */
  const paint = (pos: number, speed: number, lift: number, picked: boolean, titled: boolean) => {
    const el = box.current
    if (!el) return
    const font = parseFloat(getComputedStyle(el).fontSize)
    const top = (ratio * el.clientWidth) / 2 - (REEL_TOP / 100) * el.clientWidth - font / 2
    rows.current.forEach((r, i) => {
      if (!r) return
      const d = ((((i - pos + N / 2) % N) + N) % N) - N / 2
      const mine = i === pick
      r.style.transform = `translate3d(0, calc(-50% + ${d * REEL_STEP * font - (mine ? top * lift : 0)}px), 0)`
      r.style.opacity = String((0.28 + 0.72 * clamp01(1 - Math.abs(d))) * (mine ? 1 : clamp01(1 - lift * 2.5)))
    })
    // vertical smear, like a real reel
    blur.current?.setStdDeviation(0, speed > 1.5 ? speed * font * 0.006 : 0)
    el.classList.toggle("is-picked", picked)
    el.classList.toggle("is-titled", titled)
  }

  useEffect(() => {
    if (still) paint(pick, 0, 1, true, true)
    else if (!run) paint(0, 0, 0, false, false)
  }, [run, still]) // eslint-disable-line react-hooks/exhaustive-deps

  useLoop(run && !still, (time) => {
    const t = time % REEL_CYCLE
    if (t < REEL_SPIN) {
      const from = time < REEL_CYCLE ? 0 : pick // later spins carry on from the picked row
      const dist = REEL_LAPS * N + pick - from
      const x = t / REEL_SPIN
      const speed = ((reelRun(Math.min(1, x + 0.005)) - reelRun(x)) * dist) / (0.005 * REEL_SPIN)
      return paint(from + dist * reelRun(x), speed, 0, false, false)
    }
    const a = t - REEL_SPIN - REEL_BEAT
    const back = a - REEL_LIFT - REEL_READ
    if (back > 0) return paint(pick, 0, 1 - swing(clamp01(back / REEL_BACK)), false, false)
    paint(pick, 0, swing(clamp01(a / REEL_LIFT)), true, a > REEL_LIFT * 0.35)
  })

  return (
    <div className="fx-sdg" style={{ "--pick": sdg.color } as CSSProperties} role="img" aria-label={`SDG ${sdg.pick}, ${sdg.title.replace("\n", " ")}`}>
      <svg className="fx-sdg-defs" aria-hidden="true">
        <filter id={blurId}>
          <feGaussianBlur ref={blur} stdDeviation="0 0" />
        </filter>
      </svg>
      <div className="fx-sdg-box" ref={box} aria-hidden="true">
        <div className="fx-sdg-reel" style={{ filter: `url("#${blurId}")` }}>
          {Array.from({ length: N }, (_, i) => (
            <span key={i} className="fx-sdg-row" ref={(n) => void (rows.current[i] = n)}>
              SDG {i + 1}
            </span>
          ))}
        </div>
        <p className="fx-sdg-title">
          {sdg.title.split("\n").map((l, i) => (
            <span key={l}>
              <span style={{ "--i": i } as CSSProperties}>{l}</span>
            </span>
          ))}
        </p>
      </div>
    </div>
  )
}

export function FigurePair({ row }: { row: FigureRow }) {
  return (
    <div className="pm-row fx-pair" style={{ "--ratio": 1 / row.ratio } as CSSProperties}>
      <FigurePoster poster={row.poster} />
      <SdgReel sdg={row.sdg} ratio={row.ratio} />
    </div>
  )
}

/* ======================================================================
 * Keywords / Inclusive — Travala-style pair
 * ==================================================================== */

/* palette fan: same geometry and timing as the reference ("palette-fan") */
const FAN = { w: 602, h: 820, length: 1640, step: 30, move: 1.5, hold: 0.4 }
const DEG = Math.PI / 180

function fanAngle(t: number, n: number) {
  const per = FAN.move + FAN.hold
  const s = t % (per * n)
  const i = Math.floor(s / per)
  const l = Math.min((s - i * per) / FAN.move, 1)
  return FAN.step * (i + swing(l))
}

function PaletteFan({ colors }: { colors: Swatch[] }) {
  const box = useRef<HTMLDivElement>(null)
  const cv = useRef<HTMLCanvasElement>(null)
  const on = useOnScreen(box)
  const size = useRef({ w: 0, h: 0, dpr: 1 })
  const angle = useRef(0)
  // canvas needs real colours: resolve the tokens once the box is on the page
  const ink = useRef({ fills: [] as string[], text: "", fontPx: 22 })

  const draw = (O: number) => {
    const c = cv.current?.getContext("2d")
    const { w, h, dpr } = size.current
    if (!c || !w) return
    const n = colors.length
    const s = Math.max(w / FAN.w, h / FAN.h)
    c.setTransform(dpr * s, 0, 0, dpr * s, (dpr * (w - FAN.w * s)) / 2, (dpr * (h - FAN.h * s)) / 2)
    c.clearRect(0, 0, FAN.w, FAN.h)
    const font = getComputedStyle(box.current!).fontFamily
    const { fills, text, fontPx } = ink.current
    for (let z = Math.floor((O - 130) / FAN.step); z <= Math.ceil((O + 100) / FAN.step); z++) {
      const sw = colors[((z % n) + n) % n]
      c.save()
      c.translate(FAN.w, 0)
      c.rotate((O - FAN.step * z) * DEG)
      c.translate(-FAN.w, 0)
      c.fillStyle = fills[((z % n) + n) % n] ?? sw.color
      c.fillRect(0, 0, FAN.w, FAN.length)
      c.fillStyle = text
      c.textBaseline = "middle"
      c.font = `${raw("weight-bold")} ${fontPx}px ${font}`
      c.fillText(sw.name, 31, 47)
      c.restore()
    }
  }

  useEffect(() => {
    const el = box.current!
    const rgb = (v: string) => `rgb(${rgbOf(v, el).join(", ")})`
    // --text-box-m is a % of the box width; the fan is drawn in a FAN.w-wide space
    ink.current = { fills: colors.map((c) => rgb(c.color)), text: rgb("var(--color-title)"), fontPx: (parseFloat(raw("text-box-m")) * FAN.w) / 100 }
    const fit = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      size.current = { w: el.clientWidth, h: el.clientHeight, dpr }
      cv.current!.width = Math.max(1, Math.round(el.clientWidth * dpr))
      cv.current!.height = Math.max(1, Math.round(el.clientHeight * dpr))
      draw(angle.current)
    }
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    fit()
    document.fonts?.ready.then(() => draw(angle.current))
    return () => ro.disconnect()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useLoop(on && !CAPTURE, (t) => {
    const a = fanAngle(t, colors.length)
    if (a !== angle.current) draw((angle.current = a))
  })

  return (
    <div className="fx-fan" ref={box} style={{ background: colors[0].color }} role="img" aria-label={`LEVIT colours: ${colors.map((c) => c.name).join(", ")}`}>
      <canvas ref={cv} />
    </div>
  )
}

/*
 * Type specimen: the reference loop (2.6 s) — hold, the lines drop out of
 * their masks, rise back in a tighter arrangement one after another,
 * then slide sideways back to the opening layout.
 */
const SPEC_S = 3.0
// x offsets in % of the box width: [spread, tight]
const SPEC_X = {
  first: [3.2, 31],
  a: [29.7, 29.7],
  b: [69, -1], // -1: right after the first part
  lines: [
    [6, 20.5],
    [21.5, 29],
    [21.5, 19.6],
    [3.2, 38.8],
  ],
}

function TypeSpecimen({ row }: { row: SpecimenRow }) {
  const box = useRef<HTMLDivElement>(null)
  const on = useOnScreen(box)
  const els = useRef<(HTMLSpanElement | null)[]>([])
  const aWidth = useRef(0)

  // order: first, a, b, ...lines
  const xs = [SPEC_X.first, SPEC_X.a, SPEC_X.b, ...SPEC_X.lines]
  const delay = [0, 0, 0, 1, 2, 3, 4] // rise-in order

  const paint = (p: number) => {
    const W = box.current?.clientWidth ?? 1
    if (!aWidth.current && els.current[1]) aWidth.current = (els.current[1].offsetWidth / W) * 100
    // x: tight from the moment the lines rise until .53, then slide to spread by .75
    const slide = swing(clamp01((p - 0.53) / 0.22))
    const tight = p >= 0.26 && p < 0.75 ? 1 - slide : 0
    xs.forEach((pair, i) => {
      const el = els.current[i]
      if (!el) return
      let tx = pair[1] === -1 ? SPEC_X.a[1] + aWidth.current + 0.6 : pair[1]
      tx = pair[0] + (tx - pair[0]) * tight
      // y inside its mask: drop out 0.22–0.27, rise in staggered from 0.27
      let y = 0
      if (p >= 0.22 && p < 0.27) y = 110 * easeIn2((p - 0.22) / 0.05)
      else if (p >= 0.27) {
        const s = 0.27 + delay[i] * 0.03
        y = p < s ? 110 : 110 * (1 - easeOut3(clamp01((p - s) / 0.09)))
      }
      el.style.transform = `translate3d(${tx}cqw, ${y}%, 0)`
    })
  }

  useEffect(() => paint(0)) // first layout (and in capture mode)
  useLoop(on && !CAPTURE, (t) => paint((t % SPEC_S) / SPEC_S))

  const set = (i: number) => (n: HTMLSpanElement | null) => void (els.current[i] = n)
  return (
    <div className="fx-spec" ref={box} style={{ background: row.typeBg }} role="img" aria-label={`${row.word[0]} — ${row.lines.join(" ")}`}>
      <div className="fx-spec-group" style={{ top: "13%" }} aria-hidden="true">
        <span className="fx-spec-line">
          <span ref={set(0)}>{row.word[1]}</span>
        </span>
        <span className="fx-spec-line">
          <span ref={set(1)}>{row.word[2].split(" ")[0]}</span>
          <span ref={set(2)}>{row.word[2].split(" ")[1]}</span>
        </span>
      </div>
      <div className="fx-spec-group" style={{ top: "52%" }} aria-hidden="true">
        {row.lines.map((l, i) => (
          <span className="fx-spec-line" key={l}>
            <span ref={set(3 + i)}>{l}</span>
          </span>
        ))}
      </div>
    </div>
  )
}

export function SpecimenPair({ row }: { row: SpecimenRow }) {
  return (
    <div className="pm-row fx-pair" style={{ "--ratio": 1 / row.ratio } as CSSProperties}>
      <PaletteFan colors={row.colors} />
      <TypeSpecimen row={row} />
    </div>
  )
}

/* ======================================================================
 * Keywords / Effortless — JUST, LIFT: the letters lie flat until the row
 * reaches the middle of the view, then slam upright one after another
 * (a heavy snap with a rebound, no fade). Scrolling back above resets them.
 * ==================================================================== */
export function StandWords({
  tiles,
  words,
  below,
  scroller,
  onOpen,
}: {
  tiles: [Tile, Tile]
  words: [string, string]
  below?: Tile
  scroller: RefObject<HTMLDivElement | null>
  onOpen: (k: number, el: HTMLElement) => void
}) {
  const row = useRef<HTMLDivElement>(null)
  const group = useRef<HTMLDivElement>(null)
  const [up, setUp] = useState(CAPTURE)
  // the three boxes rise in together once the group's top is well inside the view
  const [shown, setShown] = useState(CAPTURE)
  useEffect(() => {
    const el = group.current
    if (!el || CAPTURE) return
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (setShown(true), io.disconnect()), { rootMargin: "0px 0px -28% 0px" })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    const sc = scroller.current
    if (!sc || CAPTURE) return
    let raf = 0
    const run = () => {
      raf = 0
      const r = row.current!.getBoundingClientRect()
      const v = sc.getBoundingClientRect()
      const mid = r.top + r.height / 2 - v.top
      // stand when the row's centre passes the middle of the view; lie down again once it is well below
      setUp((u) => (u ? mid < v.height * 0.9 : mid <= v.height * 0.52))
    }
    const on = () => void (raf ||= requestAnimationFrame(run))
    sc.addEventListener("scroll", on, { passive: true })
    window.addEventListener("resize", on)
    run()
    return () => {
      cancelAnimationFrame(raf)
      sc.removeEventListener("scroll", on)
      window.removeEventListener("resize", on)
    }
  }, [scroller])

  const tileIn = shown ? " is-in" : ""
  return (
    <div className="fx-words-group" ref={group}>
    <div className={`pm-row fx-words${up ? " is-up" : ""}`} ref={row}>
      {tiles.map((t, w) => (
        <button key={w} className={`pm-tile fx-word-tile${tileIn}`} style={{ aspectRatio: t.ratio }} onClick={(e) => onOpen(w, e.currentTarget)} aria-label={`Open ${t.alt}`}>
          <span className="pm-tile-media">
            <img src={t.src} alt={t.alt} loading="lazy" />
          </span>
          <span className="fx-word" aria-hidden="true">
            {[...words[w]].map((ch, i) => (
              <span key={i} style={{ "--d": `${w * 0.32 + i * 0.075}s` } as CSSProperties}>
                {ch}
              </span>
            ))}
          </span>
        </button>
      ))}
    </div>
      {below && (
        <div className="pm-row pm-row--full">
          <button className={`pm-tile${tileIn}`} style={{ aspectRatio: below.ratio }} onClick={(e) => onOpen(2, e.currentTarget)} aria-label={`Open ${below.alt}`}>
            <span className="pm-tile-media">
              <img src={below.src} alt={below.alt} loading="lazy" />
            </span>
          </button>
        </div>
      )}
    </div>
  )
}

/* ======================================================================
 * Keywords / Inclusive — one shot in every colourway, cross-fading slowly
 * so the colour seems to flow from one to the next.
 * ==================================================================== */
const FADE_EVERY = 1.5

export function FadeStack({ frames }: { frames: Tile[] }) {
  const box = useRef<HTMLDivElement>(null)
  const on = useOnScreen(box)
  const [k, setK] = useState(0)
  useEffect(() => {
    if (!on || CAPTURE) return
    const id = window.setInterval(() => setK((v) => v + 1), FADE_EVERY * 1000)
    return () => window.clearInterval(id)
  }, [on])
  const N = frames.length
  const now = k % N
  const prev = (k - 1 + N) % N
  return (
    <div className="pm-tile is-in fx-fade" ref={box} style={{ aspectRatio: frames[0].ratio }} role="img" aria-label={frames[now].alt}>
      <span className="pm-tile-media">
        {frames.map((f, i) => (
          <img key={i} src={f.src} alt="" className={i === now ? "is-now" : i === prev && k > 0 ? "is-prev" : ""} />
        ))}
      </span>
    </div>
  )
}

/* ======================================================================
 * Components — the assembly animation (public/anim/assembly). The slot
 * pins in the middle of the view and the page scroll drives its timeline
 * (it does not play by itself). Its background colour is reported back so
 * the whole right panel can take the same colour.
 * ==================================================================== */
const EMBED_SCROLL = 7 // scroll distance through the animation, in view heights (higher = slower)

export function EmbedBox({
  src,
  title,
  ratio,
  bg,
  scroller,
  onBg,
}: {
  src: string
  title: string
  ratio: number
  bg: string
  scroller: RefObject<HTMLDivElement | null>
  onBg?: (hex: string) => void
}) {
  const track = useRef<HTMLDivElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLIFrameElement>(null)
  const near = useOnScreen(track, "800px 0px")
  const [load, setLoad] = useState(CAPTURE)
  useEffect(() => void (near && setLoad(true)), [near])
  const bgRef = useRef(onBg)
  bgRef.current = onBg

  // colour coming back from the animation
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow || e.data?.type !== "levit-bg") return
      bgRef.current?.(e.data.hex)
    }
    window.addEventListener("message", on)
    return () => window.removeEventListener("message", on)
  }, [])

  // scroll position → timeline 0–1
  useEffect(() => {
    const sc = scroller.current
    const tr = track.current
    const bx = box.current
    if (!sc || !tr || !bx || CAPTURE) return
    let raf = 0
    let last = -1
    const layout = () => {
      const vh = sc.clientHeight
      const h = bx.offsetWidth / ratio
      tr.style.height = `${h + vh * EMBED_SCROLL}px`
      bx.style.top = `${Math.max(0, (vh - h) / 2)}px`
    }
    const run = () => {
      raf = 0
      const v = sc.getBoundingClientRect()
      const r = tr.getBoundingClientRect()
      const top = parseFloat(bx.style.top) || 0
      const p = clamp01((v.top + top - r.top) / (sc.clientHeight * EMBED_SCROLL))
      if (Math.abs(p - last) < 0.0005) return
      last = p
      frame.current?.contentWindow?.postMessage({ type: "levit-t", t: p }, "*")
    }
    const on = () => void (raf ||= requestAnimationFrame(run))
    const ro = new ResizeObserver(() => {
      layout()
      last = -1
      on()
    })
    ro.observe(sc)
    ro.observe(tr)
    sc.addEventListener("scroll", on, { passive: true })
    layout()
    run()
    // the frame may load after the last scroll event: resend once it is ready
    const f = frame.current
    const onLoad = () => {
      last = -1
      run()
    }
    f?.addEventListener("load", onLoad)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      sc.removeEventListener("scroll", on)
      f?.removeEventListener("load", onLoad)
    }
  }, [scroller, ratio, load])

  return (
    <div className="fx-embed-track" ref={track}>
      <div className="pm-tile is-in fx-embed" ref={box} style={{ aspectRatio: ratio, "--tile-bg": bg } as CSSProperties}>
        <span className="pm-tile-media">{load && <iframe ref={frame} src={`${src}&bg=${hexOf(bg, box.current ?? undefined).slice(1)}`} title={title} tabIndex={-1} />}</span>
      </div>
    </div>
  )
}

/* ======================================================================
 * Scenario — the slot pins in the middle of the view; as the page scrolls
 * each next image rises from the bottom over the one before, which drifts
 * up a little behind it.
 * ==================================================================== */
const RISE_SCROLL = 0.8 // scroll distance per image, in view heights
const RISE_HOLD = 0.25 // pinned pause before the first image rises, in view heights
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

export function RiseStack({
  frames,
  scroller,
  onOpen,
}: {
  frames: Tile[]
  scroller: RefObject<HTMLDivElement | null>
  onOpen: (frame: number, el: HTMLElement) => void
}) {
  const track = useRef<HTMLDivElement>(null)
  const box = useRef<HTMLButtonElement>(null)
  const imgs = useRef<(HTMLImageElement | null)[]>([])
  const [shown, setShown] = useState(0)
  const N = frames.length

  useEffect(() => {
    const sc = scroller.current
    const tr = track.current
    const bx = box.current
    if (!sc || !tr || !bx) return
    const paint = (p: number) => {
      // p: 0 → N-1, how many images have risen
      imgs.current.forEach((el, i) => {
        if (!el) return
        const own = i === 0 ? 1 : easeInOut(clamp01(p - (i - 1)))
        const over = i === N - 1 ? 0 : easeInOut(clamp01(p - i)) // the next one rising over it
        el.style.transform = `translate3d(0, ${(1 - own) * 100 - over * 18}%, 0)`
        el.style.filter = over > 0 ? `brightness(${1 - over * 0.35})` : ""
      })
      setShown(Math.min(N - 1, Math.round(p)))
    }
    if (CAPTURE) return paint(0)
    let raf = 0
    const layout = () => {
      const vh = sc.clientHeight
      const h = bx.offsetWidth / frames[0].ratio
      tr.style.height = `${h + vh * (RISE_HOLD + RISE_SCROLL * (N - 1))}px`
      bx.style.top = `${Math.max(0, (vh - h) / 2)}px`
    }
    const run = () => {
      raf = 0
      const v = sc.getBoundingClientRect()
      const r = tr.getBoundingClientRect()
      const top = parseFloat(bx.style.top) || 0
      paint(clamp01((v.top + top - r.top - sc.clientHeight * RISE_HOLD) / (sc.clientHeight * RISE_SCROLL * (N - 1))) * (N - 1))
    }
    const on = () => void (raf ||= requestAnimationFrame(run))
    const ro = new ResizeObserver(() => {
      layout()
      on()
    })
    ro.observe(sc)
    ro.observe(tr)
    sc.addEventListener("scroll", on, { passive: true })
    layout()
    run()
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      sc.removeEventListener("scroll", on)
    }
  }, [scroller, N, frames])

  return (
    <div className="fx-rise-track" ref={track}>
      <button
        ref={box}
        className="pm-tile is-in fx-rise"
        style={{ aspectRatio: frames[0].ratio }}
        onClick={() => onOpen(shown, box.current!)}
        aria-label={`Open ${frames[shown].alt}`}
      >
        <span className="pm-tile-media">
          {frames.map((f, i) => (
            <img key={i} ref={(n) => void (imgs.current[i] = n)} src={f.src} alt={i === shown ? f.alt : ""} style={{ zIndex: i }} />
          ))}
        </span>
      </button>
    </div>
  )
}
