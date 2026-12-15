import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react"
import { designSystem, palette, swatches } from "../content"
import { MobileInfo } from "./Chrome"
import { readTokens, runAudit, type TokenGroup } from "../audit"
import { CAPTURE } from "../env"
import { raw } from "../tokens"
import { useSmoothScroll } from "./ProjectPage"
import type { GateSet } from "./Dramatic"
import { HoverText, RevealWords } from "./text"
import { useInView } from "./MediaExtras"

const BASE = import.meta.env.BASE_URL
const BOX_SAMPLE: Record<string, string> = {
  "text-box-xl": "LIFT",
  "text-box-l": "Pastel Mint",
  "text-box-m": "Soft Ivory",
  "text-box-s": "등록 장애인",
  "text-box-xs": "KOREA STATISTICS",
}

/** how a token value is written on the page: hex in capitals, references by bare name */
const show = (v: string) => v.replace(/var\(--([\w-]+)\)/g, "$1").replace(/#[0-9a-f]{3,8}\b/gi, (h) => h.toUpperCase())

/** token name → value as the page resolves it right now (falls back to the source text) */
function useLive(groups: TokenGroup[]) {
  const [live, setLive] = useState<Record<string, string>>({})
  useEffect(() => {
    const m: Record<string, string> = {}
    groups.forEach((g) =>
      g.tokens.forEach((t) => (m[t.name] = raw(t.name) || t.value)),
    )
    setLive(m)
  }, [groups])
  return (name: string, fallback: string) => live[name] || fallback
}

/** a number that counts up from 0 once `run` turns true */
function CountUp({ n, run }: { n: number; run: boolean }) {
  const [v, setV] = useState(CAPTURE ? n : 0)
  useEffect(() => {
    if (!run || CAPTURE) return
    let raf = 0
    const t0 = performance.now()
    const tick = (now: number) => {
      const k = Math.min(1, (now - t0) / 1400)
      setV(Math.round(n * (1 - Math.pow(1 - k, 3))))
      if (k < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [run, n])
  return <>{v}</>
}

/** stagger index for children that animate in one after another */
const st = (i: number) => ({ "--i": i }) as CSSProperties

/** A card wipes up when it scrolls in; its title slides out of a mask and its items follow in turn. */
function Card({
  title,
  children,
  className = "",
}: {
  title?: string
  children: ReactNode
  className?: string
}) {
  // observe an unclipped wrapper: the card itself starts fully clipped, which reads as "not visible"
  const [ref, inView] = useInView<HTMLDivElement>(0.12)
  return (
    <div ref={ref} className={`ds-card-wrap${inView ? " is-in" : ""}`}>
      <div className={`ds-card ${className}${inView ? " is-in" : ""}`}>
        {title && (
          <header className="ds-card-head">
            <h3 className="ds-h">
              <RevealWords text={title} delay={0.15} />
            </h3>
          </header>
        )}
        {children}
      </div>
    </div>
  )
}

const GROUP = (groups: TokenGroup[], key: string) =>
  groups.find((g) => g.group.toLowerCase().includes(key))?.tokens ?? []

/** Right panel of #/design-system: token docs + component roles + live audit. */
export function DesignSystemPage({
  onSection,
}: {
  onSection: (i: number) => void
}) {
  const scroller = useRef<HTMLDivElement>(null)
  const [gates] = useState<GateSet>(() => new Set())
  useSmoothScroll(scroller, !CAPTURE, "design-system", gates)
  const groups = useMemo(readTokens, [])
  const audit = useMemo(runAudit, [])
  const val = useLive(groups)
  const count = (key: string) =>
    groups
      .filter((g) => g.group.toLowerCase().startsWith(key))
      .reduce((n, g) => n + g.tokens.length, 0)

  // the left panel follows the part in the middle of the view
  const secs = useRef<(HTMLElement | null)[]>([])
  useEffect(() => {
    const sc = scroller.current
    if (!sc) return
    let raf = 0
    let last = -1
    const run = () => {
      raf = 0
      const mid = sc.getBoundingClientRect().top + sc.clientHeight * 0.5
      let i = 0
      secs.current.forEach(
        (el, k) => el && el.getBoundingClientRect().top <= mid && (i = k),
      )
      if (i !== last) onSection((last = i))
    }
    const on = () => void (raf ||= requestAnimationFrame(run))
    sc.addEventListener("scroll", on, { passive: true })
    run()
    return () => {
      cancelAnimationFrame(raf)
      sc.removeEventListener("scroll", on)
    }
  }, [onSection])
  const sec = (i: number) => (el: HTMLElement | null) =>
    void (secs.current[i] = el)

  const colourGroups = groups.filter((g) => g.group.startsWith("colour"))
  const pageScale = GROUP(groups, "scale (page)")
  const boxScale = GROUP(groups, "scale (inside")
  const fam = GROUP(groups, "families")
  const space = GROUP(groups, "space")
  const shape = GROUP(groups, "shape")
  const weights = GROUP(groups, "weight").filter((t) =>
    t.name.startsWith("weight"),
  )
  const rhythm = GROUP(groups, "weight").filter(
    (t) => !t.name.startsWith("weight"),
  )

  return (
    <div className="pr-scroll ds" ref={scroller} data-name="design-system">
      <div className="pm">
        {/* ------------------------------------------------ cover */}
        <section className="pm-sec" ref={sec(0)} data-name="ds/cover">
          <MobileInfo info={designSystem[0]} name="design-system/info-m-1" />
          <Card className="ds-cover">
            <h2 className="ds-display">
              <RevealWords text="Simply lit." delay={0.2} />
              <br />
              <RevealWords text="Simply tokens." delay={0.35} />
            </h2>
            <div className="ds-figures">
              {[
                [count("colour"), "Colour tokens"],
                [count("type"), "Type tokens"],
                [count("space") + count("shape"), "Space & shape"],
                [audit.colours + audit.fonts, "Off-token uses"],
              ].map(([n, l], i) => (
                <div
                  key={l as string}
                  className="ds-figure ds-item"
                  style={st(i)}
                >
                  <span className="ds-figure-n">
                    <CountUp n={n as number} run />
                  </span>
                  <span className="mono ds-sub">{l}</span>
                </div>
              ))}
            </div>
          </Card>
        </section>

        {/* ------------------------------------------------ colour */}
        <section className="pm-sec" ref={sec(1)} data-name="ds/colour">
          <MobileInfo info={designSystem[1]} name="design-system/info-m-2" />
          {colourGroups.map((g) => (
            <Card
              key={g.group}
              title={g.group
                .replace(/^colour, /, "")
                .replace(/^./, (c) => c.toUpperCase())}
            >
              <div className="ds-swatches">
                {g.tokens.map((t, i) => (
                  <div key={t.name} className="ds-swatch ds-item" style={st(i)}>
                    <span
                      className="ds-chip"
                      style={{ background: `var(--${t.name})` }}
                    />
                    <span className="ds-token mono">{t.name}</span>
                    <span className="ds-value mono">
                      {show(val(t.name, t.value))}
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </section>

        {/* ------------------------------------------------ typography */}
        <section className="pm-sec" ref={sec(2)} data-name="ds/type">
          <MobileInfo info={designSystem[2]} name="design-system/info-m-3" />
          <Card title="Families">
            <div className="ds-fams">
              {fam.map((t, i) => (
                <div key={t.name} className="ds-fam ds-item" style={st(i)}>
                  <span
                    className="ds-fam-aa"
                    style={{ fontFamily: `var(--${t.name})` }}
                  >
                    Aa 가
                  </span>
                  <span className="ds-token mono">{t.name}</span>
                  <span className="ds-note">
                    {show(t.value).split(",")[0].replace(/"/g, "")}
                  </span>
                </div>
              ))}
            </div>
          </Card>
          <Card title="Page scale">
            <div className="ds-scale">
              {pageScale.map((t, i) => (
                <div
                  key={t.name}
                  className="ds-scale-row ds-rise"
                  style={st(i)}
                >
                  <span className="ds-token mono">{t.name}</span>
                  <span
                    className={`ds-scale-sample${
                      t.name.startsWith("text-mono") ? " is-mono" : ""
                    }`}
                    style={{ fontSize: `var(--${t.name})` } as CSSProperties}
                  >
                    {t.name.startsWith("text-mono")
                      ? "Tilting sensor 24°"
                      : t.name === "text-14"
                        ? "조명을 들어 올리면 켜집니다."
                        : "LEVIT"}
                  </span>
                  <span className="ds-value mono">{show(t.value)}</span>
                </div>
              ))}
            </div>
          </Card>
          <Card title="Box scale">
            <div className="ds-boxscale">
              {/* one box at the size the site uses, every box size inside it */}
              <div
                className="ds-box ds-item"
                style={{ background: palette.yellow }}
              >
                {boxScale.map((t, i) => (
                  <span
                    key={t.name}
                    className="ds-rise"
                    style={{ fontSize: `var(--${t.name})`, ...st(i + 2) }}
                  >
                    {BOX_SAMPLE[t.name] ?? t.name}
                  </span>
                ))}
              </div>
              <div className="ds-table is-single">
                {boxScale.map((t) => (
                  <div key={t.name} className="ds-table-row">
                    <span className="ds-token mono">{t.name}</span>
                    <span className="ds-note">{t.note}</span>
                    <span className="ds-value mono">{show(t.value)}</span>
                  </div>
                ))}
              </div>
            </div>
          </Card>
          <Card title="Weight, leading, tracking">
            <div className="ds-weights">
              {weights.map((t, i) => (
                <div key={t.name} className="ds-weight ds-item" style={st(i)}>
                  <span
                    className="ds-weight-sample"
                    style={{ fontWeight: `var(--${t.name})` }}
                  >
                    Levit 빛
                  </span>
                  <span className="ds-token mono">{t.name}</span>
                  <span className="ds-value mono">{show(t.value)}</span>
                </div>
              ))}
            </div>
            <div className="ds-table">
              {rhythm.map((t) => (
                <div key={t.name} className="ds-table-row">
                  <span className="ds-token mono">{t.name}</span>
                  <span className="ds-value mono">{show(t.value)}</span>
                </div>
              ))}
            </div>
          </Card>
        </section>

        {/* ------------------------------------------------ spacing */}
        <section className="pm-sec" ref={sec(3)} data-name="ds/space">
          <MobileInfo info={designSystem[3]} name="design-system/info-m-4" />
          <Card title="Space">
            <div className="ds-space">
              {space.map((t, i) => (
                <div key={t.name} className="ds-space-row">
                  <span className="ds-token mono">{t.name}</span>
                  <span
                    className="ds-bar"
                    style={{ width: `var(--${t.name})`, ...st(i) }}
                  />
                  <span className="ds-value mono">{show(t.value)}</span>
                </div>
              ))}
            </div>
          </Card>
          <Card title="Shape & motion">
            <div className="ds-table">
              {shape.map((t) => (
                <div key={t.name} className="ds-table-row">
                  <span className="ds-token mono">{t.name}</span>
                  {t.name === "panel-radius" && <span className="ds-radius" />}
                  <span className="ds-value mono">{show(t.value)}</span>
                </div>
              ))}
            </div>
          </Card>
        </section>

        {/* ------------------------------------------------ components */}
        <section className="pm-sec" ref={sec(4)} data-name="ds/components">
          <MobileInfo info={designSystem[4]} name="design-system/info-m-5" />
          <Card title="Components">
            <div className="ds-comps">
              <Comp name="Label" tokens="mono, text-mono-12, color-body">
                <span className="mono pl-project-label">Background</span>
              </Comp>
              <Comp name="Nav link" tokens="mono, color-blend, letter roll">
                <span className="ds-nav mono ht-host">
                  <HoverText text="Work" />
                </span>
              </Comp>
              <Comp
                name="Detail row"
                tokens="text-14, weight-light, color-divider"
                wide
              >
                <div className="pl-project is-split is-in ds-static">
                  <div className="pl-project-row">
                    <span className="pl-project-label mono">Target user</span>
                    <div className="pl-project-value">
                      <p>
                        상지 기능 장애 등으로 일상적인 제품 사용에 어려움을 겪는
                        사용자
                      </p>
                    </div>
                  </div>
                  <span className="divider" />
                  <div className="pl-project-row">
                    <span className="pl-project-label mono">SDG</span>
                    <div className="pl-project-value">
                      <p className="pl-project-lead">SDG 10. 불평등 감소</p>
                    </div>
                  </div>
                </div>
              </Comp>
              <Comp name="Media tile" tokens="panel-radius, scale-in reveal">
                <span className="pm-tile is-in ds-tile">
                  <span className="pm-tile-media">
                    <img src={`${BASE}images/site/ov-knob.jpg`} alt="" />
                  </span>
                </span>
              </Comp>
              <Comp
                name="Box type"
                tokens="font-body, weight-bold, tracking-display"
              >
                <span
                  className="ds-boxtype"
                  style={{ background: swatches[4].color }}
                >
                  <span>{swatches[4].name}</span>
                </span>
              </Comp>
              <Comp
                name="Heading"
                tokens="font-body, weight-bold, tracking-heading"
              >
                <span className="ds-heading-sample">Effortless</span>
              </Comp>
              <Comp name="Close button" tokens="color-bg, panel-radius">
                <span className="pr-close ds-static-btn" aria-hidden="true">
                  <svg viewBox="0 0 20 20" fill="none">
                    <path
                      d="M5 5l10 10M15 5L5 15"
                      stroke="currentColor"
                      strokeWidth="1.4"
                    />
                  </svg>
                </span>
              </Comp>
            </div>
          </Card>
        </section>

        {/* ------------------------------------------------ audit */}
        <section className="pm-sec" ref={sec(5)} data-name="ds/audit">
          <MobileInfo info={designSystem[5]} name="design-system/info-m-6" />
          <Card
            title="Audit"
            className="ds-audit"
          >
            <div className="ds-figures">
              <div className="ds-figure">
                <span className="ds-figure-n">
                  <CountUp n={audit.colours} run />
                </span>
                <span className="mono ds-sub">Off-token colours</span>
              </div>
              <div className="ds-figure">
                <span className="ds-figure-n">
                  <CountUp n={audit.fonts} run />
                </span>
                <span className="mono ds-sub">Off-token fonts</span>
              </div>
            </div>
            {audit.findings.length ? (
              <ul className="ds-findings mono">
                {audit.findings.map((f, i) => (
                  <li key={i}>
                    {f.file}:{f.line} — {f.kind} — {f.text}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="ds-pass">모든 색과 폰트가 토큰을 거칩니다.</p>
            )}
          </Card>
        </section>
      </div>
    </div>
  )
}

let compN = 0
function Comp({
  name,
  tokens,
  children,
  wide,
}: {
  name: string
  tokens: string
  children: ReactNode
  wide?: boolean
}) {
  const [i] = useState(() => compN++ % 8)
  return (
    <div className={`ds-comp ds-item${wide ? " is-wide" : ""}`} style={st(i)}>
      <div className="ds-comp-stage">{children}</div>
      <span className="ds-token mono">{name}</span>
      <span className="ds-note">{tokens}</span>
    </div>
  )
}
