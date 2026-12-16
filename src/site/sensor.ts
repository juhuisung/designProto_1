/**
 * Live feed from the LEVIT board for the home dial.
 *
 * The board (ESP32) sends one JSON line ~20× a second over USB:
 *   {"tilt":3.3,"level":0.00,"brightness":0,"on":false}
 *     tilt        tilt angle in degrees
 *     level       light level 0–1 (what drives the LED)
 *     brightness  LED duty 0–255
 *     on          whether the light is on
 *
 * The dev server (sensor-bridge.ts) reads the USB port and streams those
 * lines to /__sensor. With no board the dial says "Sensor not detected"
 * and breathes slowly on its own (OrbitClock.tsx); once the board is
 * connected only its real readings are shown.
 */

export type Reading = { tilt: number; level: number; brightness: number; on: boolean }
export type SensorStatus = "connecting" | "connected" | "offline"

/**
 * Tilt the board reports while the lamp stands untouched (measured 2026-12-15: 1.7–2.0°, mean 1.87°).
 * It is subtracted so the resting lamp reads 0°. Re-measure if the board is remounted.
 */
export const TILT_ZERO = 1.87

/** the dial adds at most one number to the ring every this many ms */
export const READING_GAP = 1500

type Listener = (r: Reading) => void
const listeners = new Set<Listener>()
const backlogs = new Set<(rows: Reading[]) => void>()
const statusListeners = new Set<(s: SensorStatus) => void>()
let status: SensorStatus = "connecting"
let started = false
/** recent readings, one per READING_GAP, so a dial mounted later starts with a full-ish ring */
let recent: Reading[] = []
let recentAt = 0
const RECENT_MAX = 30

const parse = (o: unknown): Reading | null => {
  if (!o || typeof o !== "object") return null
  const r = o as Record<string, unknown>
  const raw = Number(r.tilt)
  if (!Number.isFinite(raw)) return null
  const tilt = Math.max(0, raw - TILT_ZERO) // resting lamp = 0°
  const level = Math.min(1, Math.max(0, Number(r.level) || 0))
  return { tilt, level, brightness: Number(r.brightness) || 0, on: r.on === true || (r.on === undefined && level > 0) }
}

const setStatus = (s: SensorStatus) => {
  if (s === status) return
  status = s
  statusListeners.forEach((l) => l(s))
}

function start() {
  if (typeof EventSource === "undefined") return setStatus("offline")
  const es = new EventSource(`${location.origin}/__sensor`)
  let lastAt = 0
  es.addEventListener("status", (e) => setStatus((e as MessageEvent).data === "connected" ? "connected" : "offline"))
  es.addEventListener("history", (e) => {
    try {
      const rows = (JSON.parse((e as MessageEvent).data) as unknown[]).map(parse).filter((r): r is Reading => !!r)
      if (!rows.length) return
      recent = rows.slice(-RECENT_MAX)
      recentAt = Date.now()
      backlogs.forEach((b) => b(recent))
    } catch {
      /* ignore */
    }
  })
  es.addEventListener("reading", (e) => {
    try {
      const r = parse(JSON.parse((e as MessageEvent).data))
      if (!r) return
      lastAt = Date.now()
      if (lastAt - recentAt >= READING_GAP) {
        recentAt = lastAt
        recent = [...recent, r].slice(-RECENT_MAX)
      }
      setStatus("connected")
      listeners.forEach((l) => l(r))
    } catch {
      /* ignore */
    }
  })
  es.onerror = () => setStatus("offline") // e.g. the deployed site, where no bridge runs
  // board unplugged while the stream stays open
  window.setInterval(() => status === "connected" && Date.now() - lastAt > 3000 && setStatus("offline"), 1000)
}

/** `fn` gets every reading; `backlog` gets recent readings (oldest first) when the stream opens. */
export function subscribeSensor(
  fn: Listener,
  opts: { backlog?: (rows: Reading[]) => void; status?: (s: SensorStatus) => void } = {},
) {
  listeners.add(fn)
  if (opts.backlog) {
    backlogs.add(opts.backlog)
    if (recent.length) opts.backlog(recent)
  }
  if (opts.status) {
    statusListeners.add(opts.status)
    opts.status(status)
  }
  if (!started) {
    started = true
    start()
  }
  return () => {
    listeners.delete(fn)
    if (opts.backlog) backlogs.delete(opts.backlog)
    if (opts.status) statusListeners.delete(opts.status)
  }
}
