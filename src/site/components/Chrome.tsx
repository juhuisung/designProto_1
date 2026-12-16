import { useEffect, useMemo, useState, type CSSProperties } from "react"
import { CAPTURE } from "../env"
import { designSystem, site, type Info, type Project } from "../content"
import { OrbitClock } from "./OrbitClock"
import { BlurWords, HoverText, RevealWords } from "./text"

/* ---------------------------------------------------------------- header */
export function SiteHeader({ onWork, page = "work" }: { onWork: () => void; page?: "work" | "design-system" | "qr" | "sensor" }) {
  return (
    <header className="site-header mono" data-name="header">
      <nav className="site-nav" aria-label="Primary">
        {site.nav.map((n) =>
          n.id === "work" ? (
            <a key={n.id} href="#/" className="ht-host" aria-current={page === "work" ? "page" : undefined} onClick={(e) => (e.preventDefault(), onWork())}>
              <HoverText text={n.label} />
            </a>
          ) : (
            <a key={n.id} href={`#/${n.id}`} className="ht-host" aria-current={page === n.id ? "page" : undefined}>
              <HoverText text={n.label} />
            </a>
          ),
        )}
      </nav>
      <span className="site-email is-wide ht-host">
        <HoverText text={site.headerRight} />
      </span>
      <a href="#/sensor" className="site-email is-phone ht-host" aria-current={page === "sensor" ? "page" : undefined}>
        <HoverText text={site.sensorLink} />
      </a>
    </header>
  )
}

/* ---------------------------------------------------------------- left panel */
export function ProjectInfo({ info, name }: { info: Info; name: string }) {
  const [inn, setIn] = useState(false)
  useEffect(() => {
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setIn(true)))
    return () => cancelAnimationFrame(id)
  }, [])
  return (
    <div className={`pl-project is-${info.detailLayout}${inn ? " is-in" : ""}`} data-name={name}>
      <p className="pl-project-eyebrow">
        <RevealWords text={info.category} />
      </p>
      <h1 className="pl-project-title">
        <RevealWords text={info.title} delay={0.12} />
      </h1>
      <div className="pl-project-details">
        {info.intro && (
          <div className="pl-project-intro">
            {info.intro.label && (
              <p className="pl-project-label mono">
                <RevealWords text={info.intro.label} delay={0.2} />
              </p>
            )}
            {info.intro.lead && (
              <p className="pl-project-lead">
                <BlurWords text={info.intro.lead} />
              </p>
            )}
            {info.intro.body && (
              <p>
                <BlurWords text={info.intro.body} />
              </p>
            )}
          </div>
        )}
        {info.details.map((d, i) => (
          <div key={d.label} style={{ display: "contents" }}>
            {(i > 0 || info.intro) && <span className="divider" style={{ "--i": i } as CSSProperties} />}
            <div className="pl-project-row">
              <span className="pl-project-label mono">
                <RevealWords text={d.label} delay={0.25 + i * 0.06} />
              </span>
              <div className="pl-project-value">
                {d.lead && <p className="pl-project-lead">{d.lead}</p>}
                {d.value.split("\n\n").map((para, k) => (
                  <p key={k}>
                    <BlurWords text={para} />
                  </p>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export function LeftPanel({ project, section = 0, docs = false, dial = true }: { project: Project | null; section?: number; docs?: boolean; /** false while the dial is off screen (phones, outside #/sensor) */ dial?: boolean }) {
  const info: Info | null = docs ? designSystem[section] : project ? (project.sections?.[section] ?? project) : null
  const key = docs ? "design-system" : project?.slug
  return (
    <section
      className={`panel panel-left${info ? " is-project" : ""}`}
      style={{ "--tint": info?.tint } as CSSProperties}
      data-name="panel-left"
    >
      <div className="pl-top mono" data-name="sensor-title">{site.sensorTitle}</div>
      <div className="pl-clock" data-name="sensor-dial">
        <OrbitClock active={dial && !info} />
      </div>
      {docs && CAPTURE ? (
        <DocsInfoStack />
      ) : (
        info && <ProjectInfo key={`${key}/${section}`} info={info} name={`${docs ? "design-system" : `project/${key}`}/info${section ? `-${section + 1}` : ""}`} />
      )}
    </section>
  )
}

/**
 * Figma capture of the design system page: every part's left-panel text,
 * each placed level with its own part, so all of it can be edited in the frame.
 */
function DocsInfoStack() {
  const [tops, setTops] = useState<number[]>([])
  useEffect(() => {
    const measure = () => {
      const base = document.querySelector(".ds")?.getBoundingClientRect().top ?? 0
      setTops([...document.querySelectorAll(".ds .pm-sec")].map((el) => el.getBoundingClientRect().top - base))
    }
    measure()
    const id = window.setTimeout(measure, 600)
    return () => window.clearTimeout(id)
  }, [])
  return (
    <div className="pl-docs-stack">
      {designSystem.map((d, i) => (
        <div key={i} className="pl-docs-part" style={{ top: tops[i] ?? 0, background: d.tint } as CSSProperties}>
          <ProjectInfo info={d} name={`design-system/info-${i + 1}`} />
        </div>
      ))}
    </div>
  )
}

/**
 * Phones: the left panel's text for one part, placed in the page flow above that part's media
 * (hidden on desktop, where the left panel shows it).
 */
export function MobileInfo({ info, name }: { info: Info; name: string }) {
  return (
    <div className="pm-info-m" style={{ "--tint": info.tint } as CSSProperties}>
      <ProjectInfo info={info} name={name} />
    </div>
  )
}

/* ---------------------------------------------------------------- phone notice */
/** Before the site opens on a phone: a short note on a white screen with the lamp's mint glow breathing behind it. */
export function MobileNotice({ onDone }: { onDone: () => void }) {
  const [inn, setIn] = useState(false)
  const [out, setOut] = useState(false)
  useEffect(() => {
    const r = requestAnimationFrame(() => requestAnimationFrame(() => setIn(true)))
    const a = window.setTimeout(() => setOut(true), 3600)
    const b = window.setTimeout(onDone, 4800)
    return () => (cancelAnimationFrame(r), window.clearTimeout(a), window.clearTimeout(b))
  }, [onDone])
  return (
    <div className={`mn${inn ? " is-in" : ""}${out ? " is-out" : ""}`} role="status">
      <div className="mn-glow" aria-hidden="true" />
      <p className="mn-text">
        PC 환경에서 접속하시면
        <br />
        더욱 쾌적하게 감상하실 수 있습니다.
      </p>
      <p className="mn-sub">천천히 스크롤하며 감상해주세요</p>
    </div>
  )
}

/* ---------------------------------------------------------------- intro curtain */
function raggedPath(seed: number) {
  let x = seed
  const rnd = () => ((x = (x * 9301 + 49297) % 233280) / 233280)
  const pts: string[] = ["M0 0"]
  for (let i = 0; i <= 160; i++) {
    const px = (i / 160) * 1000
    const spike = rnd() < 0.18 ? rnd() * 34 : rnd() * 12
    pts.push(`L${px.toFixed(1)} ${(4 + spike).toFixed(1)}`)
  }
  pts.push("L1000 0Z")
  return pts.join(" ")
}

export function Curtain() {
  const [open, setOpen] = useState(false)
  const [gone, setGone] = useState(false)
  const top = useMemo(() => raggedPath(7), [])
  const bottom = useMemo(() => raggedPath(19), [])
  useEffect(() => {
    const a = window.setTimeout(() => setOpen(true), 350)
    const b = window.setTimeout(() => setGone(true), 1900)
    return () => (window.clearTimeout(a), window.clearTimeout(b))
  }, [])
  if (gone) return null
  return (
    <div className={`curtain${open ? " is-open" : ""}`} aria-hidden="true">
      {[top, bottom].map((d, i) => (
        <div key={i} className={`curtain-half ${i ? "curtain-bottom" : "curtain-top"}`}>
          <svg viewBox="0 0 1000 40" preserveAspectRatio="none">
            <path d={d} fill="var(--color-highlight)" />
          </svg>
        </div>
      ))}
    </div>
  )
}
