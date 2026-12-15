const params = new URLSearchParams(window.location.search)

/** ?capture — flat layout + whole text layers, for capturing screens into Figma. */
export const CAPTURE = params.has("capture")
/** ?capture&state=browse — freeze the home slider in its browsing layout. */
export const HOLD_BROWSE = params.get("state") === "browse"
/** ?capture&work=<slug> — open a project without using the URL hash. */
export const CAPTURE_WORK = CAPTURE ? params.get("work") : null
/** ?capture&page=design-system — open the design system page without the hash. */
export const CAPTURE_PAGE = CAPTURE ? params.get("page") : null
