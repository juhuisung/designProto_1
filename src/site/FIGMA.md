# LEVIT site ⇄ Figma

Figma file: https://www.figma.com/design/e9eNN5LXxChygNBEKziztm (Page 1)

| Frame | What it shows | Code |
|---|---|---|
| 01 Home — idle | Home at rest: active work fills the right panel | `WorkSlider.tsx`, `Chrome.tsx` (left panel/header) |
| 02 Home — browsing (scroll state) | Mid-scroll: card + thumbnail column + picker | `WorkSlider.tsx` |
| 03–07 Project — `<slug>` | Project page, full scroll length laid flat (05 = Keywords, 06 = Components) | `ProjectPage.tsx`, `Chrome.tsx` (`ProjectInfo`) |
| 08 Design System | `#/design-system`: token docs (colour, type, space), components, live audit | `DesignSystemPage.tsx`, `designSystem` in `content.ts`, tokens in `site.css :root` |

## Where each edit goes

- **Text, images, project order, tint colours, gallery rows** → `content.ts`
  (one `projects[]` entry per project; `category` = small top-left text / left picker column,
  `title` = big title / right picker column, `tags` = the three labels under its NEXT card).
  `media` rows: `pair` = two tiles, `full` = one wide tile, `split` = tall image + two stacked
  boxes, `sequence` = Overview slider — pins in the middle of the view and turns the wheel into
  sideways slides (`PX_PER_FRAME` in components/Dramatic.tsx sets the speed; rows below stay hidden
  until the last frame), `figures` = LEVIT Project pair: poster with counting figures + SDG reel that
  spins, stops on SDG 10 and shows its title (`REEL_*` timings in Live.tsx), `specimen` = Inclusive pair: palette fan + looping type
  specimen, `words` = two images with JUST/LIFT standing up on scroll, `fade` = one shot in each
  colourway cross-fading, `rise` = Scenario slot that pins mid-view while each next image rises
  from below over the last, `embed` = an animation page from `public/anim/` in an iframe
  (Components uses `public/anim/assembly?scrub=1`: the page scroll drives its timeline, and the
  animation reports its background colour so the whole right panel follows it, white → black).
  The live boxes are in components/Live.tsx.
  A tile with `signal` gets the animated Bluetooth rings (Overview / Develop).
  From the second part on, a part's first image opens as it scrolls in (`SectionEnter` in MediaExtras.tsx).
  A project with `sections` (Overview, Keywords, Scenario) is several parts in one page; each part has its own
  left-panel text and tint, and the left panel switches when that part reaches mid-screen.
  Colours come from `palette` in content.ts (LEVIT's five colours).
- **Sensor dial** (home, left; on phones its own page, `#/sensor`) → real board data. `sensor-bridge.ts` (project root, dev server only)
  reads the ESP32 on USB (115200 baud, JSON lines `{"tilt","level","brightness","on"}`) and
  streams it to `/__sensor`; `src/site/sensor.ts` receives it; `components/OrbitClock.tsx` draws it.
  Glow colour/strength → `MINT` in OrbitClock.tsx and the `.panel-left::before` / `.orbit-*` rules.
  With no board the dial reads "Sensor not detected" and breathes on its own (`DEMO_PERIOD`);
  once the board is connected only real readings are shown.
- **Colours, fonts, spacing, radii, type sizes** → token block at the top of `site.css` (`:root`).
  This is the only place raw values live. CSS uses `var(--…)`; TS uses `tok("name")` or, for canvas,
  `rgbOf()` from `tokens.ts`. `audit.ts` reads the sources and counts colours/fonts that skip a token;
  the Audit card on the design system page must stay at 0 / 0. When a Figma edit introduces a new
  colour or size, add a token first, then use it.
- **Layout of a section** → the matching block in `site.css` (`.panel-left`, `.ws-*`, `.pm-*`, `.pl-project-*`).
- New images go in `public/images/` (images taken from Figma are in `public/images/site/`).

## Re-capturing into Figma

Dev server: `http://localhost:8443/designProto_1/`

- `?capture` — flat layout, whole-text layers (home idle)
- `?capture&state=browse` — home frozen mid-scroll
- `?capture&work=<slug>` — a project page laid flat
- `?capture&page=design-system` — the design system page laid flat (frame 08)

Interactions that a static frame cannot show (wheel transition, intro curtain,
letter-roll hover, sensor dial, number roll, image sequence, lightbox) live in code only; Figma frames
define how each state looks.
