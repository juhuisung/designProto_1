import { useEffect, useRef, useState, type CSSProperties } from "react"
import type { MediaRow, Project, Tile } from "../content"
import { site } from "../content"
import { HoverText } from "./text"
import { MobileInfo } from "./Chrome"
import { SectionEnter, SignalRings, useInView } from "./MediaExtras"

/** A part's lead image. On phones it zooms in from the dark once it scrolls into view. */
function Hero({ tile, name, onOpen }: { tile: Tile; name: string; onOpen: (el: HTMLElement) => void }) {
  const [ref, inView] = useInView<HTMLButtonElement>(0.15)
  return (
    <button ref={ref} className={`pm-hero${inView ? " is-in" : ""}`} onClick={(e) => onOpen(e.currentTarget)} data-name={name}>
      <img src={tile.src} alt={tile.alt} />
    </button>
  )
}
import { SequenceSlider, type GateSet } from "./Dramatic"
import { Preview, type PreviewState } from "./Preview"
import { EmbedBox, FadeStack, FigurePair, RiseStack, SpecimenPair, StandWords } from "./Live"

type Props = {
  project: Project
  index: number
  total: number
  next: Project
  capture: boolean
  onNext: () => void
  onClose: () => void
  /** which part of a sectioned page is on screen */
  onSection?: (i: number) => void
}

/** relative luminance 0–1 of a #rrggbb colour */
function luminance(hex: string) {
  const v = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]
}

/** Lenis-style eased wheel scrolling on one element. */
export function useSmoothScroll(
  ref: React.RefObject<HTMLDivElement | null>,
  enabled: boolean,
  resetKey: string,
  gates: GateSet,
) {
  useEffect(() => {
    const el = ref.current
    if (!el || !enabled) return
    el.scrollTop = 0
    let target = 0
    let cur = 0
    let raf = 0
    const max = () => el.scrollHeight - el.clientHeight
    const onWheel = (ev: WheelEvent) => {
      ev.preventDefault()
      let next = target + ev.deltaY
      for (const g of gates) {
        const t = g.wheel(target, ev.deltaY)
        if (t !== null) {
          next = t
          break
        }
      }
      target = Math.max(0, Math.min(max(), next))
      if (!raf) raf = requestAnimationFrame(tick)
    }
    const onNative = () => {
      if (raf) return
      cur = target = el.scrollTop // keyboard / scrollbar / touch
      gates.forEach((g) => g.sync(target))
    }
    const tick = () => {
      cur += (target - cur) * 0.1
      if (Math.abs(target - cur) < 0.4) cur = target
      el.scrollTop = cur
      raf = cur === target ? 0 : requestAnimationFrame(tick)
    }
    el.addEventListener("wheel", onWheel, { passive: false })
    el.addEventListener("scroll", onNative, { passive: true })
    return () => {
      cancelAnimationFrame(raf)
      el.removeEventListener("wheel", onWheel)
      el.removeEventListener("scroll", onNative)
    }
  }, [ref, enabled, resetKey, gates])
}

function MediaTile({ tile, name, onOpen }: { tile: Tile; name: string; onOpen: (el: HTMLElement) => void }) {
  const ref = useRef<HTMLButtonElement>(null)
  const [inView, setInView] = useState(false)
  useEffect(() => {
    const el = ref.current!
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setInView(true)
          io.disconnect()
        }
      },
      { threshold: 0.12 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return (
    <button
      ref={ref}
      className={`pm-tile${inView ? " is-in" : ""}`}
      style={{ aspectRatio: tile.ratio, "--fit": tile.fit ?? "cover", "--tile-bg": tile.bg } as CSSProperties}
      onClick={() => onOpen(ref.current!)}
      data-name={name}
      aria-label={`Open ${tile.alt}`}
    >
      <span className="pm-tile-media">
        <img src={tile.src} alt={tile.alt} loading="lazy" />
        {tile.signal && <SignalRings {...tile.signal} />}
      </span>
    </button>
  )
}

/** Right panel of a project: full-bleed hero, media grid, next-project card. */
export function ProjectPage({ project, next, capture, onNext, onClose, onSection }: Props) {
  const scroller = useRef<HTMLDivElement>(null)
  const [preview, setPreview] = useState<PreviewState | null>(null)
  const [gates] = useState<GateSet>(() => new Set())
  // Components: the right panel takes the assembly animation's background colour
  const [pageBg, setPageBg] = useState<string | null>(null)
  useEffect(() => setPageBg(null), [project.slug])
  const dark = pageBg ? luminance(pageBg) < 0.4 : false
  // rows after a sequence wait until its last frame has been shown
  const hasSeq = (project.sections ?? [project]).some((p) => p.media.some((r) => r.kind === "sequence"))
  const [holding, setHolding] = useState(hasSeq && !capture)
  useEffect(() => setHolding(hasSeq && !capture), [project.slug, hasSeq, capture])
  useSmoothScroll(scroller, !capture, project.slug, gates)

  // NEXT: the next project's image grows from its card until it fills the panel,
  // exactly where that project's hero sits, then the page switches under it
  type Box = { left: number; top: number; width: number; height: number }
  const [grow, setGrow] = useState<{ from: Box; to: Box; src: string; go: boolean; done: boolean } | null>(null)
  const goNext = (card: HTMLElement | null) => {
    const sc = scroller.current
    if (!card || !sc || grow) return onNext()
    const r = card.getBoundingClientRect()
    const v = sc.getBoundingClientRect()
    const pad = parseFloat(getComputedStyle(sc).getPropertyValue("--frame-pad")) || 8
    setGrow({
      from: { left: r.left, top: r.top, width: r.width, height: r.height },
      to: { left: v.left, top: v.top, width: v.width, height: window.innerHeight - 2 * pad },
      src: next.hero.src,
      go: false,
      done: false,
    })
    requestAnimationFrame(() => requestAnimationFrame(() => setGrow((g) => g && { ...g, go: true })))
    window.setTimeout(onNext, 1000)
  }
  // once the next page is in, let the overlay go
  useEffect(() => {
    if (!grow) return
    const a = window.setTimeout(() => setGrow((g) => g && { ...g, done: true }), 120)
    const b = window.setTimeout(() => setGrow(null), 520)
    return () => (window.clearTimeout(a), window.clearTimeout(b))
  }, [project.slug]) // eslint-disable-line react-hooks/exhaustive-deps

  // every image, in page order, for the lightbox
  const parts = project.sections ?? [project]
  const tiles: Tile[] = []
  parts.forEach((part) => {
    if (part.hero) tiles.push(part.hero)
    part.media.forEach((r) => {
      if (r.kind === "pair") tiles.push(...r.tiles)
      else if (r.kind === "words") tiles.push(...r.tiles, ...(r.below ? [r.below] : []))
      else if (r.kind === "full") tiles.push(r.tile)
      else if (r.kind === "sequence" || r.kind === "rise") tiles.push(...r.frames)
    })
  })

  // sectioned pages: tell the left panel which part is on screen
  const secRefs = useRef<(HTMLElement | null)[]>([])
  const sectioned = !!project.sections
  useEffect(() => {
    const sc = scroller.current
    if (!sc || !sectioned || !onSection) return
    let raf = 0
    let last = -1
    const run = () => {
      raf = 0
      const mid = sc.getBoundingClientRect().top + sc.clientHeight * 0.5
      let i = 0
      secRefs.current.forEach((el, k) => {
        if (el && el.getBoundingClientRect().top <= mid) i = k
      })
      if (i !== last) onSection((last = i))
    }
    const on = () => void (raf ||= requestAnimationFrame(run))
    sc.addEventListener("scroll", on, { passive: true })
    run()
    return () => {
      cancelAnimationFrame(raf)
      sc.removeEventListener("scroll", on)
    }
  }, [sectioned, onSection, project.slug])
  let n = 0
  const openAt = (i: number) => (el: HTMLElement) => setPreview({ index: i, from: el.getBoundingClientRect() })
  const name = (i: number) => `media/${project.slug}/${String(i).padStart(2, "0")}`
  const img = (t: Tile) => {
    const i = ++n
    return <MediaTile key={i} tile={t} name={name(i)} onOpen={openAt(i)} />
  }
  const renderRow = (row: MediaRow, r: string) => {
    if (row.kind === "figures") return <FigurePair key={r} row={row} />
    if (row.kind === "specimen") return <SpecimenPair key={r} row={row} />
    if (row.kind === "fade")
      return (
        <div className="pm-row pm-row--full" key={r}>
          <FadeStack frames={row.frames} />
        </div>
      )
    if (row.kind === "embed")
      return (
        <div className="pm-row pm-row--full" key={r}>
          <EmbedBox src={row.src} title={row.title} ratio={row.ratio} bg={row.bg} scroller={scroller} onBg={setPageBg} />
        </div>
      )
    if (row.kind === "rise") {
      const first = n + 1
      n += row.frames.length
      return (
        <div className="pm-row pm-row--full" key={r}>
          <RiseStack frames={row.frames} scroller={scroller} onOpen={(f, el) => openAt(first + f)(el)} />
        </div>
      )
    }
    if (row.kind === "words") {
      const first = n + 1
      n += row.below ? 3 : 2
      return (
        <StandWords key={r} tiles={row.tiles} words={row.words} below={row.below} scroller={scroller} onOpen={(k, el) => openAt(first + k)(el)} />
      )
    }

            if (row.kind === "full")
              return (
                <div className="pm-row pm-row--full" key={r}>
                  {img(row.tile)}
                </div>
              )
            if (row.kind === "pair")
              return (
                <div className="pm-row" key={r}>
                  {row.tiles.map(img)}
                </div>
              )
            const first = n + 1
            n += row.frames.length
            return (
              <div className="pm-row pm-row--full pm-row--seq" key={r}>
                <SequenceSlider
                  frames={row.frames}
                  scroller={scroller}
                  gates={gates}
                  onDone={(d) => setHolding(!d)}
                  onOpen={(f, el) => openAt(first + f)(el)}
                />
              </div>
            )
  }

  // NEXT: on touch screens it plays its hover state once it comes into view
  const [nextRef, nextSeen] = useInView<HTMLButtonElement>(0.9, "0px 0px -20% 0px")
  return (
    <>
      <div
        className={`pr-scroll${pageBg ? " has-page-bg" : ""}${dark ? " is-dark" : ""}`}
        ref={scroller}
        style={pageBg ? ({ "--page-bg": pageBg } as CSSProperties) : undefined}
        data-name={`project/${project.slug}/media`}
      >
        <div className={`pm${holding ? " is-holding" : ""}`}>
          {parts.map((part, pi) => {
            const heroAt = !part.hero || (n === 0 && pi === 0) ? n : ++n
            const hero = part.hero && (
              <Hero tile={part.hero} name={`media/${project.slug}/hero${pi ? `-${pi + 1}` : ""}`} onOpen={(el) => openAt(heroAt)(el)} />
            )
            const rows = part.media.map((row, r) => renderRow(row, `${pi}-${r}`))
            // parts after the first open with their lead image (or first row) growing in
            const lead = hero ?? rows.shift()
            const content = (
              <>
                <MobileInfo info={part} name={`project/${project.slug}/info-m${pi ? `-${pi + 1}` : ""}`} />
                {pi > 0 ? <SectionEnter scroller={scroller}>{lead}</SectionEnter> : lead}
                {rows}
              </>
            )
            return sectioned ? (
              <section className="pm-sec" key={pi} ref={(el) => void (secRefs.current[pi] = el)} data-name={`section/${pi + 1}`}>
                {content}
              </section>
            ) : (
              <div style={{ display: "contents" }} key={pi}>
                {content}
              </div>
            )
          })}
          <section className="pm-next" data-name="next-project">
            <div className="pm-next-inner">
              <button ref={nextRef} className={`pm-next-hover ht-host${nextSeen ? " is-seen" : ""}`} onClick={(e) => goNext(e.currentTarget.querySelector<HTMLElement>(".pm-next-card"))}>
                <p className="pm-next-label">
                  <HoverText text={site.nextLabel} />
                </p>
                <div className="pm-next-card">
                  <img src={next.hero.src} alt={next.hero.alt} />
                </div>
              </button>
              <div className="pm-next-info mono">
                {next.tags.map((t) => (
                  <span key={t}>{t}</span>
                ))}
              </div>
              <h2>{next.title}</h2>
            </div>
          </section>
        </div>
      </div>
      <button className="pr-close" onClick={onClose} aria-label="Close project" data-name="close">
        <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="1.4" />
        </svg>
      </button>
      {grow && (
        <div
          className={`pm-grow${grow.go ? " is-go" : ""}${grow.done ? " is-done" : ""}`}
          style={(grow.go ? grow.to : grow.from) as CSSProperties}
          aria-hidden="true"
        >
          <img src={grow.src} alt="" />
        </div>
      )}
      {preview && <Preview tiles={tiles} state={preview} onChange={setPreview} onClose={() => setPreview(null)} />}
    </>
  )
}
