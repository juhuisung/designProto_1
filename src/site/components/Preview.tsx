import { useEffect, useLayoutEffect, useState } from "react"
import type { Tile } from "../content"

export type PreviewState = { index: number; from: DOMRect }
type Rect = { top: number; left: number; width: number; height: number }

const fitRect = (ratio: number): Rect => {
  const W = window.innerWidth
  const H = window.innerHeight
  const padX = W * 0.0833 + 41
  const top = 80
  const bottom = 110
  const aw = W - padX * 2
  const ah = H - top - bottom
  let width = aw
  let height = width / ratio
  if (height > ah) {
    height = ah
    width = height * ratio
  }
  return { top: top + (ah - height) / 2, left: (W - width) / 2, width, height }
}

/** Lightbox: the clicked tile flies from its spot to the centre; ←/→ to browse. */
export function Preview({
  tiles,
  state,
  onChange,
  onClose,
}: {
  tiles: Tile[]
  state: PreviewState
  onChange: (s: PreviewState) => void
  onClose: () => void
}) {
  const from: Rect = { top: state.from.top, left: state.from.left, width: state.from.width, height: state.from.height }
  const [entered, setEntered] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const tile = tiles[state.index]

  useLayoutEffect(() => {
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setEntered(true)))
    return () => cancelAnimationFrame(id)
  }, [])

  const close = () => {
    setLeaving(true)
    setEntered(false)
    window.setTimeout(onClose, 720)
  }
  const go = (d: number) => onChange({ ...state, index: (state.index + d + tiles.length) % tiles.length })

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close()
      if (e.key === "ArrowRight") go(1)
      if (e.key === "ArrowLeft") go(-1)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  })

  const r = entered && !leaving ? fitRect(tile.ratio) : from
  return (
    <div className={`pv${entered ? " is-entered" : ""}`} onClick={close} onWheel={(e) => e.stopPropagation()}>
      <div className="pv-backdrop" />
      <div className="pv-media" style={{ top: r.top, left: r.left, width: r.width, height: r.height }}>
        <img src={tile.src} alt={tile.alt} />
      </div>
      <div className="pv-bar mono" onClick={(e) => e.stopPropagation()}>
        <span>
          {String(state.index + 1).padStart(2, "0")} <span className="pv-total">/ {String(tiles.length).padStart(2, "0")}</span>
        </span>
        <div className="pv-nav">
          <button onClick={() => go(-1)}>Prev</button>
          <span className="pv-sep" />
          <button onClick={() => go(1)}>Next</button>
        </div>
        <button onClick={close}>Close</button>
      </div>
    </div>
  )
}
