import { useEffect, useRef } from "react"

/** Animated tiled noise overlay (opacity .07), refreshed ~12 times a second. */
export function FilmGrain() {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const S = 200
    const c = document.createElement("canvas")
    c.width = c.height = S
    const g = c.getContext("2d")!
    const frames = Array.from({ length: 6 }, () => {
      const d = g.createImageData(S, S)
      for (let i = 0; i < d.data.length; i += 4) {
        const v = Math.random() * 255
        d.data[i] = d.data[i + 1] = d.data[i + 2] = v
        d.data[i + 3] = 255
      }
      g.putImageData(d, 0, 0)
      return `url(${c.toDataURL()})`
    })
    let f = 0
    const id = window.setInterval(() => {
      if (ref.current) ref.current.style.backgroundImage = frames[f++ % frames.length]
    }, 83)
    return () => window.clearInterval(id)
  }, [])
  return <div ref={ref} className="grain" style={{ backgroundSize: "200px 200px" }} aria-hidden="true" />
}
