import { useEffect, useRef, useState } from "react"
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
