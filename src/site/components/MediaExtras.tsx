import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react"
import { CAPTURE } from "../env"

/** true once the element has scrolled into view (stays true). */
export function useInView<T extends Element>(threshold = 0.25, rootMargin = "0px") {
  const ref = useRef<T>(null)
  const [inView, setInView] = useState(CAPTURE)
  useEffect(() => {
    const el = ref.current
    if (!el || CAPTURE) return
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setInView(true)
          io.disconnect()
        }
      },
      { threshold, rootMargin },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [threshold, rootMargin])
  return [ref, inView] as const
}

const ENTER_END = 0.18 // the image is fully open once its top is this far down the view (0 = top, 1 = bottom)

/**
 * The first image of every part after the first: it comes up as a small card
 * and opens to full width as the page scrolls, while the picture inside
 * settles from a close-up. Follows the scroll both ways (--q: 1 = closed, 0 = open).
 */
export function SectionEnter({ scroller, children }: { scroller: RefObject<HTMLDivElement | null>; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    const sc = scroller.current
    if (!el || !sc || CAPTURE || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let raf = 0
    const run = () => {
      raf = 0
      const v = sc.getBoundingClientRect()
      const at = (el.getBoundingClientRect().top - v.top) / v.height
      const q = Math.min(1, Math.max(0, (at - ENTER_END) / (1 - ENTER_END)))
      el.style.setProperty("--q", (q * q * (3 - 2 * q)).toFixed(4))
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
  return (
    <div className="sec-enter" ref={ref}>
      {children}
    </div>
  )
}

/** Dashed rings turning slowly around a point of the image, with a soft wave going out (wireless pairing). */
export function SignalRings({ x, y }: { x: number; y: number }) {
  return (
    <svg className="sig" style={{ left: `${x}%`, top: `${y}%` } as CSSProperties} viewBox="-100 -100 200 200" aria-hidden="true">
      <filter id="sig-blur" x="-100%" y="-100%" width="300%" height="300%">
        <feGaussianBlur stdDeviation="12" />
      </filter>
      <circle className="sig-glow" r="37" filter="url(#sig-blur)" />
      <circle className="sig-wave" r="35" />
      <circle className="sig-wave is-late" r="35" />
      <circle className="sig-ring is-inner" r="35" />
      <circle className="sig-ring is-outer" r="55" />
    </svg>
  )
}
