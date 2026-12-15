import { useEffect, useRef, useState, type RefObject } from "react"
import type { Tile } from "../content"
import { CAPTURE } from "../env"
import { useInView } from "./MediaExtras"

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

/* ======================================================================
 * Image slider (Overview). When the slot reaches the middle of the view
 * the page stops scrolling and the wheel turns the frames instead; only
 * after the last frame does the page move on. Works both ways.
 * ==================================================================== */

/** A gate takes wheel input away from the page scroll. */
export type ScrollGate = {
  /** return the new scroll target if the gate used this delta, else null */
  wheel: (from: number, delta: number) => number | null
  /** native (non-wheel) scroll moved the page to `pos` */
  sync: (pos: number) => void
}
export type GateSet = Set<ScrollGate>

const PX_PER_FRAME = 650 // wheel distance per frame — slow on purpose
/* phones have no wheel: the slot sticks in the view and the frames follow the scroll position */
const PHONE_SVH_PER_FRAME = 55 // scroll distance per frame, in % of the screen height
const isPhone = () => window.matchMedia("(max-width: 760px)").matches
const ease = (t: number) => t * t * (3 - 2 * t)

export function SequenceSlider({
  frames,
  scroller,
  gates,
  onDone,
  onOpen,
}: {
  frames: Tile[]
  scroller: RefObject<HTMLDivElement | null>
  gates: GateSet
  onDone: (done: boolean) => void
  onOpen: (frame: number, el: HTMLElement) => void
}) {
  const box = useRef<HTMLButtonElement>(null)
  const strip = useRef<HTMLSpanElement>(null)
  const [shown, setShown] = useState(0)
  const [inRef, inView] = useInView<HTMLButtonElement>(0.12)
  const N = frames.length
  const doneRef = useRef(onDone)
  doneRef.current = onDone
  const [phone] = useState(() => !CAPTURE && isPhone())
  const track = useRef<HTMLDivElement>(null)

  // phones: frames follow the scroll position through a sticky track; the next image follows right after the last frame
  useEffect(() => {
    const sc = scroller.current
    if (!sc || !phone) return
    doneRef.current(true) // never hold back the rows below
    const max = N - 1
    let prog = 0
    let disp = 0
    let raf = 0
    const read = () => {
      const t = track.current!.getBoundingClientRect()
      const b = box.current!.getBoundingClientRect()
      const range = t.height - b.height
      prog = range > 0 ? clamp01((b.top - t.top) / range) * max : 0
    }
    const tick = () => {
      disp += (prog - disp) * 0.18
      if (Math.abs(prog - disp) < 0.001) disp = prog
      const i = Math.min(max - 1, Math.floor(disp))
      const pos = max <= 0 ? 0 : i + ease(clamp01(disp - i))
      strip.current!.style.transform = `translate3d(${(-pos * 100) / N}%,0,0)`
      setShown(Math.round(pos))
      raf = disp === prog ? 0 : requestAnimationFrame(tick)
    }
    const on = () => (read(), void (raf ||= requestAnimationFrame(tick)))
    sc.addEventListener("scroll", on, { passive: true })
    on()
    return () => {
      sc.removeEventListener("scroll", on)
      cancelAnimationFrame(raf)
    }
  }, [scroller, phone, N])

  useEffect(() => {
    const sc = scroller.current
    if (!sc || CAPTURE || phone) return
    const max = N - 1
    let prog = 0 // where the wheel has taken us, in frames
    let disp = 0 // what is drawn, eased toward prog
    let raf = 0
    let done = false

    const draw = () => {
      const i = Math.min(max - 1, Math.floor(disp))
      const pos = max <= 0 ? 0 : i + ease(clamp01(disp - i))
      strip.current!.style.transform = `translate3d(${(-pos * 100) / N}%,0,0)`
      setShown(Math.round(pos))
      const d = disp > max - 0.02
      if (d !== done) doneRef.current((done = d))
    }
    const tick = () => {
      disp += (prog - disp) * 0.075
      if (Math.abs(prog - disp) < 0.001) disp = prog
      draw()
      raf = disp === prog ? 0 : requestAnimationFrame(tick)
    }
    const kick = () => void (raf ||= requestAnimationFrame(tick))

    // the scroll position at which the slot is centred in the view
    const pin = () => {
      const r = box.current!.getBoundingClientRect()
      const v = sc.getBoundingClientRect()
      return sc.scrollTop + r.top - v.top + r.height / 2 - v.height / 2
    }

    const gate: ScrollGate = {
      wheel(from, delta) {
        const p = pin()
        if (delta > 0 && prog < max && from <= p + 0.5 && from + delta >= p) {
          const raw = prog + (delta - Math.max(0, p - from)) / PX_PER_FRAME
          prog = Math.min(max, raw)
          kick()
          return p + (raw - prog) * PX_PER_FRAME
        }
        if (delta < 0 && prog > 0 && from >= p - 0.5 && from + delta <= p) {
          const raw = prog + (delta + Math.max(0, from - p)) / PX_PER_FRAME
          prog = Math.max(0, raw)
          kick()
          return p + (raw - prog) * PX_PER_FRAME
        }
        return null
      },
      sync(pos) {
        // scrollbar / keys / touch skip the lock: snap to the matching end
        const p = pin()
        const want = pos > p + 2 ? max : pos < p - 2 ? 0 : prog
        if (want !== prog) {
          prog = want
          kick()
        }
      },
    }
    gates.add(gate)
    draw()
    return () => {
      gates.delete(gate)
      cancelAnimationFrame(raf)
    }
  }, [scroller, gates, N, phone])

  const slot = (
    <button
      ref={(n) => {
        box.current = n
        inRef.current = n
      }}
      className={`pm-tile sl${inView ? " is-in" : ""}`}
      style={{ aspectRatio: frames[0].ratio }}
      onClick={() => onOpen(shown, box.current!)}
      aria-label={`Open ${frames[shown].alt}`}
    >
      <span className="pm-tile-media">
        <span className="sl-strip" ref={strip} style={{ width: `${N * 100}%` }}>
          {frames.map((f, i) => (
            <img key={i} src={f.src} alt={i === shown ? f.alt : ""} style={{ width: `${100 / N}%` }} />
          ))}
        </span>
      </span>
    </button>
  )
  if (!phone) return slot
  const r = frames[0].ratio
  return (
    <div className="sl-track" ref={track} style={{ height: `calc(${100 / r}vw + ${(N - 1) * PHONE_SVH_PER_FRAME}svh)` }}>
      <div className="sl-sticky" style={{ top: `max(56px, calc(50svh - ${50 / r}vw))` }}>
        {slot}
      </div>
    </div>
  )
}
