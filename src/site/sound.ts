/** Tiny WebAudio UI sounds — off until the visitor turns SOUND on. */
let ctx: AudioContext | null = null
let enabled = false

export function setSoundEnabled(on: boolean) {
  enabled = on
  if (on && !ctx) ctx = new AudioContext()
  if (on) void ctx?.resume()
}

function blip(freq: number, dur: number, gain: number) {
  if (!enabled || !ctx) return
  const t = ctx.currentTime
  const o = ctx.createOscillator()
  const g = ctx.createGain()
  o.type = "sine"
  o.frequency.setValueAtTime(freq, t)
  o.frequency.exponentialRampToValueAtTime(freq * 0.6, t + dur)
  g.gain.setValueAtTime(gain, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(ctx.destination)
  o.start(t)
  o.stop(t + dur)
}

export const sounds = {
  tick: () => blip(1800, 0.05, 0.05),
  open: () => blip(520, 0.25, 0.08),
  hover: () => blip(2400, 0.03, 0.02),
}
