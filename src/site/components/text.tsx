import { Fragment, type CSSProperties } from "react"
import { CAPTURE } from "../env"

/** Letter-roll label: on hover of the nearest `.ht-host`, letters slide up and a copy rolls in. */
export function HoverText({ text }: { text: string }) {
  if (CAPTURE) return <span>{text}</span>
  const chars = [...text]
  const label = (cls: string) => (
    <span className={`ht-label ${cls}`} aria-hidden={cls === "ht-next" || undefined}>
      {chars.map((c, i) => (
        <span className="ht-mask" key={i}>
          <span className="ht-ch" style={{ "--i": i } as CSSProperties}>
            {c === " " ? " " : c}
          </span>
        </span>
      ))}
    </span>
  )
  return (
    <span className="ht">
      {label("ht-cur")}
      {label("ht-next")}
    </span>
  )
}

/** Words that slide up from a mask, staggered. Parent toggles `.is-in`. */
export function RevealWords({ text, delay = 0 }: { text: string; delay?: number }) {
  if (CAPTURE) return <>{text}</>
  return (
    <>
      {text.split(" ").map((w, i) => (
        <Fragment key={i}>
          {i > 0 && " "}
          <span className="reveal">
            <span className="reveal-in" style={{ "--i": i, "--d": `${delay}s` } as CSSProperties}>
              {w}
            </span>
          </span>
        </Fragment>
      ))}
    </>
  )
}

/** Words that fade in from blur in a random order. Parent toggles `.is-in`. */
export function BlurWords({ text }: { text: string }) {
  if (CAPTURE) return <>{text}</>
  return (
    <>
      {text.split(" ").map((w, i) => (
        <span key={i}>
          <span className="word" style={{ "--r": pseudo(i) } as CSSProperties}>
            {w}
          </span>{" "}
        </span>
      ))}
    </>
  )
}

const pseudo = (i: number) => {
  const x = Math.sin(i * 12.9898) * 43758.5453
  return x - Math.floor(x)
}

export const ArrowIcon = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 14 14" fill="none" aria-hidden="true">
    <path d="M3.5 10.5L10.5 3.5M10.5 3.5H4.9M10.5 3.5V9.1" stroke="currentColor" strokeWidth="1.2" />
  </svg>
)
