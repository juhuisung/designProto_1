import { useEffect, useRef, useState } from "react"
import type { Project } from "../content"
import { sounds } from "../sound"

type Props = {
  projects: Project[]
  initialIndex: number
  /** play the stacked-cards intro before settling */
  intro: boolean
  /** start already opened (coming back from a project page) and dim back in */
  fromProject: boolean
  /** freeze in the "browsing" layout (card + thumbnail column) — used for the Figma capture */
  holdBrowse?: boolean
  onIndexChange: (i: number) => void
  onOpen: (i: number) => void
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const mod = (a: number, n: number) => ((a % n) + n) % n
/** signed distance from `pos` to item `k` on a loop of `n` */
const wrapDist = (k: number, pos: number, n: number) => mod(k - pos + n / 2, n) - n / 2

const pad = (n: number) => String(n).padStart(2, "0")
/** wheel distance that moves the column by one project */
const PX_PER_ITEM = 300
/** how long the wheel must rest before the column snaps to the nearest project */
const SNAP_MS = 140
const smooth = (t: number) => t * t * (3 - 2 * t)

function Slot({ text, className }: { text: string; className: string }) {
  const [s, setS] = useState({ cur: text, old: null as string | null, n: 0 })
  useEffect(() => setS((p) => (p.cur === text ? p : { cur: text, old: p.cur, n: p.n + 1 })), [text])
  return (
    <div className={`ws-slot mono ${className}`}>
      {s.old !== null && (
        <span className="slot-old" key={`o${s.n}`}>
          {s.old}
        </span>
      )}
      <span className={s.n ? "slot-new" : ""} key={`n${s.n}`}>
        {s.cur}
      </span>
    </div>
  )
}

/**
 * Home "selected work" slider.
 *  - idle: the active project fills the panel, dimmed, with its picker on top
 *  - wheel / swipe / arrow keys: the hero shrinks to a card in a column of
 *    thumbnails, the column slides one step, then the new card grows back
 *  - click: the hero brightens and the project page opens
 */
export function WorkSlider({ projects, initialIndex, intro, fromProject, holdBrowse = false, onIndexChange, onOpen }: Props) {
  const n = projects.length
  const root = useRef<HTMLDivElement>(null)
  const items = useRef<(HTMLDivElement | null)[]>([])
  const imgs = useRef<(HTMLImageElement | null)[]>([])
  const cats = useRef<(HTMLDivElement | null)[]>([])
  const names = useRef<(HTMLDivElement | null)[]>([])
  const ticks = useRef<(HTMLDivElement | null)[]>([])
  const info = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(initialIndex)

  const st = useRef({
    pos: initialIndex,
    target: initialIndex,
    e: fromProject ? 1 : 0,
    eTarget: fromProject ? 1 : 0,
    open: fromProject ? 1 : 0, // 1 = undimmed (project look)
    openTarget: 0,
    intro: intro ? 0 : 1,
    introStart: 0,
    settle: 0 as number | undefined,
    snap: 0 as number | undefined,
    shown: initialIndex,
    opening: false,
  })

  const cb = useRef({ onIndexChange, onOpen })
  cb.current = { onIndexChange, onOpen }

  useEffect(() => {
    const s = st.current
    const el = root.current!
    const tickCount = ticks.current.length

    const settleSoon = (ms: number) => {
      window.clearTimeout(s.settle)
      if (holdBrowse) return
      s.settle = window.setTimeout(() => (s.eTarget = 1), ms)
    }

    const goTo = (target: number) => {
      if (s.opening || s.intro < 1) return
      s.target = target
      s.eTarget = 0
      const i = mod(Math.round(target), n)
      s.shown = i
      setActive(i)
      cb.current.onIndexChange(i)
      sounds.tick()
      settleSoon(650)
    }
    const step = (dir: number) => goTo(s.target + dir)

    const open = () => {
      if (s.opening || s.intro < 1) return
      s.opening = true
      s.eTarget = 1
      s.openTarget = 1
      sounds.open()
      const i = mod(Math.round(s.target), n)
      window.setTimeout(() => cb.current.onOpen(i), 750)
    }

    // ---- input: the wheel drives the column continuously, then it snaps to the nearest project
    const onWheel = (ev: WheelEvent) => {
      ev.preventDefault()
      if (s.opening || s.intro < 1) return
      const d = ev.deltaMode === 1 ? ev.deltaY * 30 : ev.deltaY
      s.target += Math.max(-120, Math.min(120, d)) / PX_PER_ITEM
      s.eTarget = 0
      window.clearTimeout(s.settle)
      const i = mod(Math.round(s.target), n)
      if (i !== s.shown) {
        s.shown = i
        setActive(i)
        cb.current.onIndexChange(i)
        sounds.tick()
      }
      window.clearTimeout(s.snap)
      s.snap = window.setTimeout(() => {
        s.target = Math.round(s.target)
        settleSoon(520)
      }, SNAP_MS)
    }
    let touchY = 0
    const onTouchStart = (ev: TouchEvent) => (touchY = ev.touches[0].clientY)
    const onTouchEnd = (ev: TouchEvent) => {
      const dy = touchY - ev.changedTouches[0].clientY
      if (Math.abs(dy) > 40) step(Math.sign(dy))
    }
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "ArrowDown" || ev.key === "ArrowRight") step(1)
      if (ev.key === "ArrowUp" || ev.key === "ArrowLeft") step(-1)
      if (ev.key === "Enter") open()
    }
    const onClick = (ev: MouseEvent) => {
      const k = items.current.findIndex((it) => it && it.contains(ev.target as Node))
      if (k < 0) return
      const d = wrapDist(k, s.pos, n)
      if (Math.abs(d) < 0.5) open()
      else goTo(s.target + Math.round(d))
    }
    el.addEventListener("wheel", onWheel, { passive: false })
    el.addEventListener("touchstart", onTouchStart, { passive: true })
    el.addEventListener("touchend", onTouchEnd)
    el.addEventListener("click", onClick)
    window.addEventListener("keydown", onKey)

    // ---- intro / return choreography
    if (s.intro < 1) {
      s.introStart = performance.now() + 900
      window.setTimeout(() => (s.eTarget = 1), 900 + 1500 + 250)
    } else if (fromProject) {
      s.openTarget = 0
    } else if (holdBrowse) {
      s.e = s.eTarget = 0
      s.settle = undefined
    } else {
      s.eTarget = 1
    }

    // ---- frame loop
    let raf = 0
    let last = performance.now()
    let tickMotion = 0
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      if (s.intro < 1 && now > s.introStart) s.intro = clamp01((now - s.introStart) / 1500)
      s.pos = lerp(s.pos, s.target, 1 - Math.exp(-dt * 7.5))
      if (Math.abs(s.pos - s.target) < 0.0005) s.pos = s.target
      s.e = lerp(s.e, s.eTarget, 1 - Math.exp(-dt * (s.eTarget > s.e ? 5.5 : 9)))
      s.open = lerp(s.open, s.openTarget, 1 - Math.exp(-dt * 6))

      const W = el.clientWidth
      const H = el.clientHeight
      const k = W / 823
      const thumbW = 160 * k
      const thumbH = 178 * k
      const stepY = 218 * k
      const gap = 60 * k
      const cardH = H * 0.772
      const cardW = Math.min(cardH * 0.9, W - 2 * 100 * k)
      const spread = easeInOut(s.intro)
      const near = lerp(cardH / 2 + gap + thumbH / 2, H / 2 + gap + thumbH / 2, s.e)

      for (let i = 0; i < n; i++) {
        const it = items.current[i]
        const im = imgs.current[i]
        if (!it || !im) continue
        const d = wrapDist(i, s.pos, n)
        const ad = Math.abs(d)
        const t1 = Math.min(ad, 1)
        const amt = s.e * Math.max(0, 1 - ad)
        let w = lerp(lerp(cardW, thumbW, t1), W, amt)
        let h = lerp(lerp(cardH, thumbH, t1), H, amt)
        let y = ad <= 1 ? d * near : Math.sign(d) * (near + (ad - 1) * stepY)
        // intro: cards start stacked & tilted in the middle, then fan out
        const rot = (1 - spread) * (((i * 37) % 11) - 5) * 1.6
        const jx = (1 - spread) * (((i * 53) % 9) - 4) * 9 * k
        w = lerp(thumbW * 1.25, w, spread)
        h = lerp(thumbH * 1.25, h, spread)
        y = y * spread + (1 - spread) * (((i * 29) % 7) - 3) * 6 * k
        const hidden = Math.abs(y) - h / 2 > H / 2 + 40
        it.style.visibility = hidden ? "hidden" : "visible"
        if (hidden) continue
        it.style.width = `${w}px`
        it.style.height = `${h}px`
        it.style.transform = `translate3d(${jx - w / 2}px, ${y - h / 2}px, 0) rotate(${rot}deg)`
        it.style.zIndex = String(100 - Math.round(ad * 10))
        const dim = 1 - 0.5 * amt - 0.25 * (1 - s.e) * Math.max(0, 1 - ad) * spread
        im.style.opacity = String(lerp(dim, 1, s.open * Math.max(0, 1 - ad)))
        im.style.transform = `scale(${lerp(lerp(1, 1.16, amt), 1, s.open * Math.max(0, 1 - ad))})`
      }

      // picker labels
      const showInfo = clamp01((s.intro - 0.85) / 0.15) * (1 - s.open)
      if (info.current) {
        info.current.style.opacity = String(showInfo)
        // index + year only while browsing (Figma 01 idle has neither)
        info.current.querySelectorAll<HTMLElement>(".ws-slot").forEach((el) => (el.style.opacity = String(1 - s.e)))
      }
      // labels grow and shrink continuously with the column: the nearer the middle, the bigger
      for (let i = 0; i < n; i++) {
        const d = wrapDist(i, s.pos, n)
        const ad = Math.abs(d)
        const near = smooth(1 - Math.min(ad, 1.6) / 1.6) // 1 in the middle → 0 at 1.6 rows away
        const sc = 0.62 + 0.38 * near
        const op = Math.max(0, near * 1.15 - 0.05)
        for (const node of [cats.current[i], names.current[i]]) {
          if (!node) continue
          node.style.transform = `translate3d(0, ${d * 30}px, 0) scale(${sc})`
          node.style.opacity = String(Math.min(1, op))
        }
      }
      // ticks scroll with the column
      // how far the tick column fades out follows the motion smoothly instead of jumping with each wheel step
      tickMotion = lerp(tickMotion, Math.min(1, Math.abs(s.target - s.pos) * 3 + (1 - s.e)), 1 - Math.exp(-dt * 5))
      const motion = tickMotion
      const off = mod(s.pos * 3.2, 1)
      for (let j = 0; j < tickCount; j++) {
        const tk = ticks.current[j]
        if (!tk) continue
        const y = (j - (tickCount - 1) / 2 - off) * 10
        const ay = Math.abs(y)
        // length eases continuously from the centre tick out, no steps
        const sx = 0.444 + 0.556 * smooth(clamp01(1 - (ay - 2) / 14))
        tk.style.transform = `translateY(${y}px) scaleX(${sx})`
        tk.style.opacity = String(Math.max(0, 1 - ay / (22 + 50 * motion)))
      }
    }
    raf = requestAnimationFrame(frame)

    return () => {
      cancelAnimationFrame(raf)
      window.clearTimeout(s.settle)
      window.clearTimeout(s.snap)
      el.removeEventListener("wheel", onWheel)
      el.removeEventListener("touchstart", onTouchStart)
      el.removeEventListener("touchend", onTouchEnd)
      el.removeEventListener("click", onClick)
      window.removeEventListener("keydown", onKey)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n])

  const p = projects[active]
  return (
    <div className="ws" ref={root} data-name="work-slider">
      {projects.map((pr, i) => (
        <div
          className="ws-item"
          key={pr.slug}
          ref={(el) => void (items.current[i] = el)}
          data-name={`slider/${pr.slug}`}
          style={{ width: 0, height: 0 }}
        >
          <img ref={(el) => void (imgs.current[i] = el)} src={pr.hero.src} alt={pr.hero.alt} draggable={false} />
        </div>
      ))}
      <div className="ws-info" ref={info} style={{ opacity: 0 }} aria-live="polite">
        <Slot className="ws-idx" text={pad(active + 1)} />
        <div className="ws-col ws-cats">
          {projects.map((pr, i) => (
            <div className="ws-label" key={pr.slug} ref={(el) => void (cats.current[i] = el)}>
              {pr.category}
            </div>
          ))}
        </div>
        <div className="ws-ticks">
          {Array.from({ length: 15 }, (_, j) => (
            <div className="ws-tick" key={j} ref={(el) => void (ticks.current[j] = el)} />
          ))}
        </div>
        <div className="ws-col ws-names">
          {projects.map((pr, i) => (
            <div className="ws-label" key={pr.slug} ref={(el) => void (names.current[i] = el)}>
              {pr.title}
            </div>
          ))}
        </div>
        <Slot className="ws-yr" text={p.year} />
      </div>
    </div>
  )
}
