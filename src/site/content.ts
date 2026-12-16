/**
 * LEVIT site — every piece of copy, image and colour lives here.
 *
 * Mirrors the Figma frames "01 Home", "02 Home — browsing",
 * "03 Project Background — levit project" and "04 … Overview".
 * When a Figma frame is edited, only this file (and, for layout/colour,
 * tokens in site.css) needs to change.
 */

import { tok } from "./tokens"

const BASE = import.meta.env.BASE_URL
const img = (file: string) => `${BASE}images/${file}`

export type Tile = { src: string; alt: string; ratio: number; fit?: "cover" | "contain"; bg?: string; /** wireless signal rings around this point, in % of the image */ signal?: { x: number; y: number } }

/** LEVIT colour palette (Figma note: "LEVIT의 5가지 컬러") */
export const palette = {
  mint: tok("brand-mint"),
  blue: tok("brand-blue"),
  yellow: tok("brand-yellow"),
  rose: tok("brand-rose"),
  ivory: tok("brand-ivory"),
}

/** the five LEVIT colours with the names shown on screen */
export const swatches: Swatch[] = [
  { name: "Pastel Blue", ko: "블루", color: palette.blue },
  { name: "Warm Yellow", ko: "옐로", color: palette.yellow },
  { name: "Soft Ivory", ko: "아이보리", color: palette.ivory },
  { name: "Powder Rose", ko: "로즈", color: palette.rose },
  { name: "Pastel Mint", ko: "민트", color: palette.mint },
]

/** a named colour; `color` is a token reference, only the names are ever shown */
export type Swatch = { name: string; ko: string; color: string }

/**
 * RunX-style pair: a typographic poster whose figures count up (left)
 * and a reel of the 17 SDGs that spins, slows down and picks one (right).
 */
export type FigureRow = {
  kind: "figures"
  poster: { title: string; meta: [string, string]; rows: { label: string; value: number; decimals?: number; suffix?: string }[] }
  /** `color` (token reference) floods the box when the reel stops on `pick` */
  sdg: { total: number; pick: number; title: string; color: string }
  /** height / width of each box */
  ratio: number
}

/** Travala-style pair: a fan of colour planes (left) and a looping type specimen (right). */
export type SpecimenRow = {
  kind: "specimen"
  colors: Swatch[]
  /** background of the type box (token reference) */
  typeBg: string
  /** first line pair splits apart: [whole word, first part, second part] */
  word: [string, string, string]
  lines: string[]
  ratio: number
}

export type MediaRow =
  | { kind: "pair"; tiles: [Tile, Tile] }
  | { kind: "full"; tile: Tile }
  /** one image slot; the frames slide in from the side as you scroll past it */
  | { kind: "sequence"; frames: Tile[] }
  | FigureRow
  | SpecimenRow
  /** two images with one big word each (the words stand up at mid-screen) and an optional wide image
   *  below; all of them pop in together */
  | { kind: "words"; tiles: [Tile, Tile]; words: [string, string]; below?: Tile }
  /** the slot pins mid-screen and each next image rises up from below over the last (Scenario) */
  | { kind: "rise"; frames: Tile[] }
  /** the same shot in several colourways, cross-fading in a loop */
  | { kind: "fade"; frames: Tile[] }
  /** a self-contained animation page (public/anim/…) in an iframe */
  | { kind: "embed"; src: string; title: string; ratio: number; bg: string }

export type Detail = { label: string; lead?: string; value: string }

/** Everything the left panel shows. */
export type Info = {
  /** big title in the left panel; right column of the home picker */
  title: string
  /** small text in the left panel's top-left corner; left column of the home picker */
  category: string
  /** left panel colour while this is on screen */
  tint: string
  /** "split": label | value on one line (LEVIT Project). "stack": label above value (Overview). */
  detailLayout: "split" | "stack"
  /** small mono label, bold line and/or paragraph above the detail rows (Keywords, Scenario) */
  intro?: { label?: string; lead?: string; body?: string }
  details: Detail[]
}

/** One part of a long page; the left panel switches to it when it scrolls in. */
export type Section = Info & { /** full-height lead image; without it the part opens with its first media row */ hero?: Tile; media: MediaRow[] }

export type Project = Info & {
  slug: string
  year: string
  hero: Tile
  /** when set, the page is these parts one after another (Keywords) */
  sections?: Section[]
  /** three small labels shown under this project's card in the previous page's NEXT block */
  tags: [string, string, string]
  media: MediaRow[]
}

export const site = {
  brand: "LEVIT",
  /** small caption above the sensor dial on the home page */
  sensorTitle: "Tilting sensor",
  /** unit after the centre angle */
  angleUnit: "°",
  nav: [
    { id: "work", label: "Work" },
    { id: "design-system", label: "Design system" },
    { id: "qr", label: "QR" },
  ],
  /** the published address — what the QR tab encodes */
  url: "https://juhuisung.github.io/designProto_1/",
  /** viewing notes: phone notice and QR tab */
  notice: {
    pc: "PC 환경에서 접속하시면\n더욱 쾌적하게 감상하실 수 있습니다.",
    mobile: "모바일에서는 천천히 스크롤하며 감상해주세요.",
  },
  headerRight: "Design prototyping",
  /** phones: takes the place of headerRight and opens the dial's own page (#/sensor) */
  sensorLink: "Tilting sensor",
  nextLabel: "Next",
}

const S = (file: string, alt: string, w: number, h: number): Tile => ({ src: img(`site/${file}`), alt, ratio: w / h })

const T = {
  lpHero: S("lp-hero.jpg", "A child holding the LEVIT lamp up like a torch", 823, 884),
  lpRoom: S("lp-room.jpg", "LEVIT lamp on a yellow bedside table", 409, 732),
  lpWalk: S("lp-walk.jpg", "Someone carrying LEVIT through a sunlit room", 823, 1022),
  lpBedside: S("lp-bedside.jpg", "Mint LEVIT lamp on a bedside drawer", 823, 1022),
  ovHero: S("ov-hero.jpg", "Two mint LEVIT lamps, glowing", 823, 884),
  ovStanding: S("ov-standing.jpg", "LEVIT standing, front three-quarter view", 823, 552),
  ovColors: S("ov-colors.jpg", "LEVIT in five pastel colours", 823, 552),
  ovArm: S("ov-arm.jpg", "Close-up of the LEVIT handle joint", 823, 395),
  ovKnob: S("ov-knob.jpg", "Close-up of the brushed aluminium knob", 407, 407),
  ovGlass: S("ov-glass.jpg", "Close-up of the ribbed translucent shade", 407, 407),
  ovDevBody: S("ov-dev-body.jpg", "LEVIT with a USB-C port at the foot of its handle", 406, 406),
  ovDevPort: S("ov-dev-port.jpg", "Close-up of a USB-C cable plugged into LEVIT", 406, 406),
  ovDevPhone: { ...S("ov-dev-phone.jpg", "A phone pairing with LEVIT over Bluetooth", 822, 551), signal: { x: 40.4, y: 30.6 } } as Tile,
  kwHero: S("kw-next.jpg", "A man lighting his way with LEVIT", 481, 360),
  effHero: S("kw-eff-hero.jpg", "An older man walking through his living room, lighting the way with LEVIT", 823, 884),
  effJust: S("kw-just.jpg", "A hand lifting the mint LEVIT by its handle", 407, 407),
  effLift: S("kw-lift.jpg", "A hand holding LEVIT upright", 407, 407),
  effWide: S("kw-eff-wide.jpg", "A laughing woman swinging LEVIT", 823, 406),
  retroHero: S("kw-retro-hero.jpg", "Yellow LEVIT beside a retro radio on a bedside table", 823, 884),
  retroSq: S("kw-retro-sq.jpg", "A child holding the yellow LEVIT against a yellow wall", 823, 823),
  retroWide: S("kw-retro-wide2.jpg", "Yellow LEVIT in front of green tiles", 823, 517),
  incHero: S("kw-inc-hero.jpg", "Rose LEVIT on a glossy white bedside table", 823, 884),
  sc1Hero: S("sc-1-hero.jpg", "Mint LEVIT on a bedside table at night", 823, 884),
  sc2Hero: S("sc-2-hero.jpg", "A girl reaching for the light switch in a power cut", 823, 881),
  sc2Wide: S("sc-2-a.jpg", "A hand lifting the glowing LEVIT off a shelf", 823, 552),
  cpHero: S("cp-hero.jpg", "Wireframe render of LEVIT showing the parts inside", 823, 884),
  moon: { src: img("moon.webp"), alt: "Moon light study", ratio: 1 },
} satisfies Record<string, Tile>

/** Overview: the standing lamp turns as you scroll (Figma: image 8 → image 7, 4, 13, 14). */
const turn: Tile[] = [
  T.ovStanding,
  S("ov-seq1.jpg", "LEVIT, side view", 823, 552),
  S("ov-seq2.jpg", "LEVIT, three-quarter view", 823, 552),
  S("ov-seq3.jpg", "LEVIT, top view", 823, 552),
  S("ov-seq4.jpg", "LEVIT, back view", 823, 552),
]

/** Overview (Figma "04 Project — night-ritual"): the concept, then how the product was developed further. */
const overviewSections: Section[] = [
  {
    category: "Design",
    title: "Overview",
    tint: tok("tint-mint"),
    detailLayout: "stack",
    details: [
      {
        label: "Concept",
        lead: "LEVIT: Portable Tilting Lamp",
        value:
          "기울기 센서를 활용해 들어 올리는 동작만으로 빛을 켜고, 자연스러운 움직임으로 빛의 방향과 밝기를 조절하는 휴대용 조명입니다. 직관적인 인터랙션과 인체공학적인 형태를 통해 일상 속 다양한 상황에서 편안한 조명 경험을 제공합니다.",
      },
      { label: "Design Keywords", value: "Effortless, Retro-Chic, Inclusive" },
      { label: "Mood", value: "부드러운, 레트로 시크, 감각적인" },
      { label: "Shape", value: "원통형, 산업적 디자인" },
      { label: "CMF", value: "파스텔 민트, 반광택, 알루미늄, 반투명" },
    ],
    hero: T.ovHero,
    media: [
      { kind: "sequence", frames: turn },
      { kind: "full", tile: T.ovColors },
      { kind: "full", tile: T.ovArm },
      { kind: "pair", tiles: [T.ovKnob, T.ovGlass] },
    ],
  },
  {
    category: "Industrial",
    title: "Develop",
    tint: tok("tint-mint"),
    detailLayout: "split",
    details: [
      { label: "Charging port", value: "USB-C 충전 단자를 추가해 더욱 자유롭게 휴대할 수 있도록 개선했습니다." },
      { label: "Bluetooth", value: "블루투스 연결을 통해 스마트폰으로 램프의 위치를 확인하고, 원격으로 조명을 제어할 수 있도록 확장했습니다." },
    ],
    media: [
      { kind: "pair", tiles: [T.ovDevBody, T.ovDevPort] },
      { kind: "full", tile: T.ovDevPhone },
    ],
  },
]

/** Concept — Keywords (Figma "05 Project — cmf-study"): three parts, the left panel follows. */
const keywordSections: Section[] = [
  {
    category: "Keyword 1",
    title: "Effortless",
    tint: tok("tint-sage"),
    detailLayout: "split",
    intro: {
      lead: "힘을 덜고, 정교한 조작 없이 자연스러운 움직임으로 빛을 조절합니다.",
      body: "기존의 복잡한 조작 과정을 줄이고, 사용자의 움직임을 자연스럽게 제품의 작동으로 연결합니다.",
    },
    details: [
      { label: "Mood", value: "간편한, 직관적인, 부드러운" },
      { label: "Shape", value: "인체공학적, 자연스러운 그립, 유선형" },
      { label: "Detail", value: "기울기 센서, 자동 점등, 밝기 조절" },
      { label: "CMF", value: "부드러운 반광택 미감" },
    ],
    hero: T.effHero,
    media: [
      { kind: "words", tiles: [T.effJust, T.effLift], words: ["JUST", "LIFT"], below: T.effWide },
    ],
  },
  {
    category: "Keyword 2",
    title: "Retro-Chic",
    tint: tok("tint-yellow"),
    detailLayout: "split",
    intro: {
      lead: "빈티지한 감성과 현대적인 조형미를 담아냅니다.",
      body: "레트로한 색감과 부드러운 형태를 현대적으로 재해석하여, 기능적인 조명에 감각적인 디자인 요소를 더합니다.",
    },
    details: [
      { label: "Mood", value: "복고적인, 따뜻한, 현대적인" },
      { label: "Shape", value: "둥근, 유기적인, 부드러운 실루엣" },
      { label: "Detail", value: "곡선형 헤드와 손잡이, 금속 포인트" },
      { label: "CMF", value: "반광택 플라스틱과 알루미늄의 대비" },
    ],
    hero: T.retroHero,
    media: [
      { kind: "full", tile: T.retroSq },
      { kind: "full", tile: T.retroWide },
    ],
  },
  {
    category: "Keyword 3",
    title: "Inclusive",
    tint: tok("tint-rose"),
    detailLayout: "split",
    intro: {
      lead: "다양한 신체적 조건을 고려해 누구나 편안하게 사용할 수 있는 디자인을 추구합니다.",
      body: "사용자의 신체적 차이를 디자인에 반영하고, 직관적인 조작 방식과 인체공학적인 형태를 통해 누구나 독립적으로 사용할 수 있는 조명 경험을 제공합니다.",
    },
    details: [
      { label: "Mood", value: "포용적인, 편안한" },
      { label: "Shape", value: "인체 중심의, 안정적인, 직관적인" },
      { label: "Detail", value: "수평형 손잡이, 손목 회전 최소화" },
      { label: "CMF", value: "파스텔 민트, 블루, 아이보리, 따뜻한 옐로, 로즈" },
    ],
    hero: T.incHero,
    media: [
      {
        kind: "specimen",
        colors: swatches,
        typeBg: palette.mint,
        word: ["TYPOGRAPHY", "TYPO", "GRA PHY"],
        lines: ["HELVETICA", "NEUE", "FONT", "FAMILY"],
        ratio: 544 / 408,
      },
      {
        kind: "fade",
        frames: [
          S("kw-inc-c0.jpg", "A hand holding the rose LEVIT", 823, 368),
          S("kw-inc-c1.jpg", "A hand holding the mint LEVIT", 823, 368),
          S("kw-inc-c2.jpg", "A hand holding the blue LEVIT", 823, 368),
          S("kw-inc-c3.jpg", "A hand holding the ivory LEVIT", 823, 368),
          S("kw-inc-c4.jpg", "A hand holding the yellow LEVIT", 823, 368),
        ],
      },
    ],
  },
]

/** Scenario (Figma "07 Project — moonlight"): two situations, the left panel follows. */
const scenarioSections: Section[] = [
  {
    category: "Application",
    title: "Scenario",
    tint: tok("tint-blush"),
    detailLayout: "split",
    intro: { label: "Scenario 1", body: "어두운 밤, 집 안을 이동해야 할 때" },
    details: [
      { label: "Situation", value: "밤중에 잠에서 깨어 화장실에 가거나 물을 마시기 위해 어두운 실내를 이동합니다." },
      { label: "Need", value: "천장 조명을 켜면 주변 사람의 수면을 방해할 수 있고, 어두운 환경에서는 이동 경로와 주변 장애물을 확인하기 어렵습니다." },
      { label: "LEVIT", value: "LEVIT을 들어 올려 조명을 켜고, 이동 방향으로 빛을 비추어 주변 환경과 이동 경로를 확인합니다." },
      { label: "Design insight", value: "어두운 환경에서도 이동 경로와 주변 장애물을 확인하여 안전하게 이동할 수 있도록 돕습니다." },
    ],
    hero: T.sc1Hero,
    media: [
      {
        kind: "rise",
        frames: [
          S("sc-1-a.jpg", "A hand reaching for LEVIT on the bedside table", 823, 552),
          S("sc-1-b.jpg", "LEVIT lights up as it is lifted off the bedside table", 823, 552),
          S("sc-1-c.jpg", "Walking through the dark living room with LEVIT lighting the way", 823, 552),
        ],
      },
    ],
  },
  {
    category: "Application",
    title: "Scenario",
    tint: tok("tint-cream"),
    detailLayout: "split",
    intro: { label: "Scenario 2", body: "갑작스러운 정전으로 조명이 필요한 순간" },
    details: [
      { label: "Situation", value: "갑작스러운 정전으로 실내 조명이 꺼지고, 주변 상황이나 분전반의 위치를 확인해야 합니다." },
      { label: "Need", value: "고정형 조명을 사용할 수 없는 상황에서 주변을 확인할 수 있는 독립적인 광원이 필요합니다." },
      { label: "LEVIT", value: "휴대용 조명인 LEVIT을 들어 올려 즉시 점등하고, 필요한 방향으로 빛을 비추어 주변을 확인합니다." },
      { label: "Design insight", value: "휴대성과 간편한 조작으로 비상 상황에서도 조명을 제공합니다." },
    ],
    hero: T.sc2Hero,
    media: [
      {
        kind: "rise",
        frames: [T.sc2Wide, S("sc-2-b.jpg", "Checking the breaker panel by LEVIT's light", 823, 552)],
      },
    ],
  },
]

export const projects: Project[] = [
  {
    slug: "levit-project",
    title: "LEVIT Project",
    category: "Project Background",
    year: "2026",
    tint: tok("tint-mint"),
    hero: T.lpHero,
    detailLayout: "split",
    details: [
      {
        label: "Background",
        value:
          "조명은 일상적으로 사용하는 제품이지만, 손으로 제품을 잡고 버튼을 누르거나 손목을 돌리는 등 다양한 신체적 움직임을 요구합니다.\n\n이러한 동작은 손가락 관절염, 악력 저하, 상지 기능 제한을 가진 사용자에게 일상적인 사용 장벽이 될 수 있습니다.\n\nLEVIT은 기존 조명의 조작 방식에 주목하여, 더 적은 힘과 움직임으로 누구나 자연스럽게 사용할 수 있는 조명을 제안합니다.",
      },
      { label: "Target user", value: "상지 기능 장애 등으로 일상적인 제품 사용에 어려움을 겪는 사용자를 타깃으로 합니다." },
      {
        label: "Project goal",
        value: "신체적 능력과 관계없이 누구나 독립적으로 사용할 수 있는 조명을 구현하고, 유니버설 디자인의 가치를 일상적인 제품 경험으로 확장합니다.",
      },
      { label: "SDG", lead: "SDG 10. 불평등 감소", value: "신체적 조건에 따른 제품 사용의 격차를 줄이고 포용적인 사용 환경을 지향합니다." },
    ],
    tags: ["Background", "Project Goal", "SDG"],
    media: [
      {
        kind: "figures",
        poster: {
          title: "Registered\nDisabilities",
          meta: ["KOREA", "STATISTICS"],
          rows: [
            { label: "등록 장애인", value: 2627761 },
            { label: "지체장애인", value: 1113722 },
            { label: "지체장애 비율", value: 42.4, decimals: 1, suffix: "%" },
            { label: "인구 대비", value: 5.1, decimals: 1, suffix: "%" },
          ],
        },
        sdg: { total: 17, pick: 10, title: "Reduced\nInequalities", color: tok("sdg-10") },
        ratio: 544 / 408,
      },
      { kind: "full", tile: { ...T.lpWalk, ratio: 823 / 892 } },
      { kind: "full", tile: T.lpBedside },
    ],
  },
  {
    slug: "overview",
    ...overviewSections[0],
    year: "2026",
    hero: T.ovHero,
    tags: ["Design", "Concept", "Detail"],
    media: [],
    sections: overviewSections,
  },
  {
    slug: "keywords",
    ...keywordSections[0],
    category: "Concept",
    title: "Keywords",
    year: "2026",
    hero: T.effHero,
    tags: ["Effortless", "Retro-Chic", "Inclusive"],
    media: [],
    sections: keywordSections,
  },
  {
    slug: "components",
    title: "Components",
    category: "Engineering",
    year: "2026",
    tint: tok("tint-stone"),
    hero: T.cpHero,
    detailLayout: "split",
    details: [
      { label: "메인보드", value: "ESP32 개발 보드" },
      { label: "LED 모듈", value: "네오픽셀 16구 링형 RGB LED" },
      { label: "센서", value: "기울기 센서" },
      { label: "브레드보드", value: "400핀 브레드보드" },
      { label: "연결 와이어", value: "수-수 점퍼 와이어 (짧은형)" },
      {
        label: "하우징",
        value:
          "모든 전자 부품을 제품 몸통 내부에 통합하여 외부 노출을 최소화했습니다. 특히 빵판을 LED 바로 위에 수직으로 배치해 내부 공간을 효율적으로 활용하고, 전체 하우징의 부피를 최소화했습니다.",
      },
    ],
    tags: ["Main Board", "Sensor", "Housing"],
    media: [
      {
        kind: "embed",
        src: `${BASE}anim/assembly/index.html?scrub=1`,
        title: "ESP32, tilt sensor, jumper wires and the 16-LED ring snapping onto the breadboard, then lighting up inside the housing",
        ratio: 1,
        bg: tok("color-bg"),
      },
    ],
  },
  {
    slug: "scenario",
    ...scenarioSections[0],
    year: "2026",
    tags: ["Scenario 1", "Scenario 2", "Design Insight"],
    media: [],
    sections: scenarioSections,
  },
]

/**
 * Design system page (#/design-system). One entry per part of the page;
 * the left panel switches as each part reaches mid-screen.
 * Every value shown on the page is read live from site.css, so editing a
 * token there updates the docs too.
 */
export const designSystem: Info[] = [
  {
    category: "Design system",
    title: "LEVIT DS",
    tint: tok("color-bg"),
    detailLayout: "split",
    intro: {
      lead: "LEVIT 사이트의 모든 화면은 하나의 토큰 세트로 그려집니다.",
      body: "색, 타이포그래피, 간격은 스타일시트 맨 위의 토큰 블록에서만 정의하고, 화면의 모든 요소는 이 토큰을 참조합니다. 토큰 값을 바꾸면 사이트와 이 문서가 함께 바뀝니다.",
    },
    details: [
      { label: "Source", value: "스타일시트 맨 위의 토큰 블록 한 곳에서 모든 값을 관리합니다." },
      { label: "Roles", value: "같은 역할의 요소는 같은 토큰을 씁니다. 제목은 모두 굵게 쓰고, 박스 안 글자는 하나의 타입 역할을 공유합니다." },
    ],
  },
  {
    category: "Design system",
    title: "Colour",
    tint: tok("tint-mint"),
    detailLayout: "split",
    intro: { body: "인터페이스 색은 따뜻한 잉크와 종이 톤 두 축으로, 제품 색은 LEVIT의 다섯 가지 컬러로 구성됩니다." },
    details: [
      { label: "Interface", value: "바탕, 배경, 제목, 본문, 비활성, 구분선, 강조, 미디어" },
      { label: "Product", value: "파스텔 민트, 파스텔 블루, 웜 옐로, 파우더 로즈, 소프트 아이보리" },
      { label: "Tints", value: "왼쪽 화면의 배경색입니다. 페이지 파트마다 하나씩 배정됩니다." },
      { label: "Light", value: "홈 센서 다이얼의 조명 표현에만 씁니다. 민트를 밝게 끌어올린 단계입니다." },
    ],
  },
  {
    category: "Design system",
    title: "Typography",
    tint: tok("tint-yellow"),
    detailLayout: "split",
    intro: { body: "본문 서체와 모노 서체 두 가지, 페이지용 크기와 박스용 크기, 네 단계의 굵기로 이루어집니다." },
    details: [
      { label: "Body", value: "제목, 본문, 박스 안 글자에 모두 씁니다. 제목은 굵기와 크기로만 구분합니다." },
      { label: "Mono", value: "라벨, 내비게이션, 센서 값에 씁니다." },
      { label: "Box scale", value: "박스 너비에 비례하는 단위라서, 박스 크기가 달라도 글자 비율이 그대로 유지됩니다." },
    ],
  },
  {
    category: "Design system",
    title: "Spacing",
    tint: tok("tint-sage"),
    detailLayout: "split",
    intro: { body: "8px 간격을 기본 단위로, 패널 안쪽은 32px로 정리합니다." },
    details: [
      { label: "Frame", value: "8px. 패널 사이, 타일 사이, 화면 가장자리" },
      { label: "Panel", value: "32px. 패널 안쪽 여백" },
      { label: "Rhythm", value: "상세 행 사이 20px, 섹션 사이 112px" },
      { label: "Radius", value: "0px. 패널, 타일, 버튼 모두 직각 모서리입니다." },
    ],
  },
  {
    category: "Design system",
    title: "Components",
    tint: tok("tint-rose"),
    detailLayout: "split",
    intro: { body: "같은 역할을 하는 요소는 하나의 스타일로 통일했습니다." },
    details: [
      { label: "Label", value: "모노 12px, 대문자, 본문 색" },
      { label: "Detail row", value: "라벨과 값, 행 사이마다 구분선" },
      { label: "Media tile", value: "직각 모서리, 아래 모서리에서 커지며 등장" },
      { label: "Box type", value: "본문 서체, 굵게, 좁은 자간, 제목 색" },
    ],
  },
  {
    category: "Design system",
    title: "Audit",
    tint: tok("tint-blush"),
    detailLayout: "split",
    intro: { body: "사이트 소스 전체를 읽어 토큰을 거치지 않은 색과 폰트를 찾습니다." },
    details: [
      { label: "Colour", value: "색상 코드와 색 이름은 토큰 블록 밖에서 0건이어야 합니다." },
      { label: "Font", value: "서체, 굵기, 크기는 토큰으로만 지정합니다." },
      { label: "Exception", value: "3D 조립 애니메이션은 사진과 같은 렌더 에셋으로 보고 제외합니다. 배경색만 토큰에서 받습니다." },
    ],
  },
]
