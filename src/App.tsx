import { useCallback, useEffect, useState } from "react"
import { projects } from "./site/content"
import { Curtain, LeftPanel, MobileNotice, SiteHeader } from "./site/components/Chrome"
import { FilmGrain } from "./site/components/FilmGrain"
import { ProjectPage } from "./site/components/ProjectPage"
import { WorkSlider } from "./site/components/WorkSlider"
import { DesignSystemPage } from "./site/components/DesignSystemPage"
import { QrPage } from "./site/components/QrPage"
import { CAPTURE, CAPTURE_PAGE, CAPTURE_WORK, HOLD_BROWSE } from "./site/env"

/*
 * Routes (hash based, so it works on GitHub Pages):
 *   #/                 home (clock + work slider)
 *   #/work/<slug>      project page
 *   #/sensor           phones: the tilt-sensor dial on its own page (wider screens show it on home)
 *   #/design-system    design system docs (tokens, components, audit)
 * Add ?capture to the URL to lay pages out flat for the Figma capture,
 * and ?capture&state=browse to freeze the home slider mid-browse.
 */

const slugFromHash = () => {
  const m = window.location.hash.match(/^#\/work\/([\w-]+)/)
  const slug = m?.[1] ?? CAPTURE_WORK
  return slug ? projects.findIndex((p) => p.slug === slug) : -1
}

/** phones get the stacked layout (see the @media block at the end of site.css) and a short notice first */
const PHONE = "(max-width: 760px)"
const isPhone = () => window.matchMedia(PHONE).matches

const isSensor = () => window.location.hash.startsWith("#/sensor")

const isQr = () => window.location.hash.startsWith("#/qr")

const isDocs = () => window.location.hash.startsWith("#/design-system") || CAPTURE_PAGE === "design-system"

export default function App() {
  const [docs, setDocs] = useState(isDocs)
  const [qr, setQr] = useState(isQr)
  const [sensorRoute, setSensorRoute] = useState(isSensor)
  const [phone, setPhone] = useState(isPhone)
  useEffect(() => {
    const mq = window.matchMedia(PHONE)
    const on = () => setPhone(mq.matches)
    mq.addEventListener("change", on)
    return () => mq.removeEventListener("change", on)
  }, [])
  const sensor = sensorRoute && phone
  const [openIdx, setOpenIdx] = useState(slugFromHash)
  const [index, setIndex] = useState(() => Math.max(0, slugFromHash()))
  const [cameBack, setCameBack] = useState(false)
  const [section, setSection] = useState(0)
  useEffect(() => setSection(0), [openIdx])
  const [firstLoad] = useState(() => slugFromHash() < 0 && !isDocs() && !CAPTURE)
  useEffect(() => {
    document.documentElement.classList.toggle("is-capture", CAPTURE)
    document.documentElement.classList.toggle("is-browse", CAPTURE && HOLD_BROWSE)
  }, [])

  useEffect(() => {
    const onHash = () => {
      setDocs(isDocs())
      setQr(isQr())
      setSensorRoute(isSensor())
      setSection(0)
      const i = slugFromHash()
      setOpenIdx((prev) => {
        if (prev >= 0 && i < 0) setCameBack(true)
        return i
      })
      if (i >= 0) setIndex(i)
    }
    window.addEventListener("hashchange", onHash)
    return () => window.removeEventListener("hashchange", onHash)
  }, [])

  const open = useCallback((i: number) => {
    window.location.hash = `#/work/${projects[i].slug}`
  }, [])
  const goHome = useCallback(() => {
    if (/^#\/(work\/|design-system|qr|sensor)/.test(window.location.hash)) window.location.hash = "#/"
  }, [])

  const [notice, setNotice] = useState(() => !CAPTURE && isPhone())
  const endNotice = useCallback(() => setNotice(false), [])

  const project = !docs && !qr && openIdx >= 0 ? projects[openIdx] : null
  if (notice) return <MobileNotice onDone={endNotice} />
  return (
    <div className={`home${project || docs || qr ? " is-detail" : sensor ? " is-sensor" : ""}`}>
      <div className="panels">
        <LeftPanel project={project} section={section} docs={docs} dial={!phone || sensor} />
        <section className="panel panel-right" data-name="panel-right">
          <SiteHeader onWork={goHome} page={docs ? "design-system" : qr ? "qr" : sensor ? "sensor" : "work"} />
          {sensor ? null : qr ? (
            <QrPage key="qr" />
          ) : docs ? (
            <DesignSystemPage key="docs" onSection={setSection} />
          ) : project ? (
            <ProjectPage
              key="project"
              project={project}
              index={openIdx}
              total={projects.length}
              next={projects[(openIdx + 1) % projects.length]}
              capture={CAPTURE}
              onNext={() => open((openIdx + 1) % projects.length)}
              onClose={goHome}
              onSection={setSection}
            />
          ) : (
            <WorkSlider
              key="slider"
              projects={projects}
              initialIndex={index}
              intro={firstLoad && !cameBack}
              fromProject={cameBack}
              holdBrowse={HOLD_BROWSE}
              onIndexChange={setIndex}
              onOpen={open}
            />
          )}
        </section>
      </div>
      {firstLoad && <Curtain />}
      {!CAPTURE && <FilmGrain />}
    </div>
  )
}
