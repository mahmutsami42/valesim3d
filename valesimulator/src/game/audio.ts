import { useGame } from './store'

// Basit, kod ile üretilen sesler (gerçek stüdyo kaydı değildir — prototip)
let ctx: AudioContext | null = null
let engOsc: OscillatorNode | null = null
let engOsc2: OscillatorNode | null = null
let engGain: GainNode | null = null

function ac(): AudioContext | null {
  try {
    if (!ctx) ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)()
    if (ctx.state === 'suspended') void ctx.resume()
    return ctx
  } catch { return null }
}

export function beep(freq = 660, dur = 0.08, type: OscillatorType = 'sine', vol = 0.12, delay = 0) {
  const c = ac()
  if (!c) return
  const s = useGame.getState().settings
  const o = c.createOscillator()
  const g = c.createGain()
  o.type = type
  o.frequency.value = freq
  const t = c.currentTime + delay
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol * s.volUi * s.volMaster), t + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(c.destination)
  o.start(t)
  o.stop(t + dur + 0.02)
}
export const sfx = {
  click: () => beep(520, 0.05, 'triangle'),
  ok: () => { beep(660, 0.09, 'sine'); beep(880, 0.12, 'sine', 0.12, 0.09) },
  err: () => { beep(220, 0.18, 'sawtooth', 0.1) },
  key: () => { beep(1800, 0.05, 'square', 0.05); beep(2400, 0.06, 'square', 0.04, 0.06); beep(2000, 0.05, 'square', 0.04, 0.12) },
  print: () => { for (let i = 0; i < 8; i++) beep(300 + (i % 2) * 60, 0.05, 'square', 0.04, i * 0.07) },
  terminal: () => beep(1200, 0.1, 'square', 0.06),
  approve: () => { beep(880, 0.1, 'sine', 0.14); beep(1320, 0.2, 'sine', 0.14, 0.12) },
  crash: () => { beep(90, 0.3, 'sawtooth', 0.25); beep(60, 0.4, 'square', 0.2, 0.03) },
  horn: () => beep(420, 0.35, 'square', 0.1),
}

export function engineStart(hz: number, electric: boolean) {
  const c = ac()
  if (!c || engOsc) return
  engGain = c.createGain()
  engGain.gain.value = 0
  engOsc = c.createOscillator()
  engOsc2 = c.createOscillator()
  engOsc.type = electric ? 'sine' : 'sawtooth'
  engOsc2.type = 'square'
  engOsc.frequency.value = hz || 300
  engOsc2.frequency.value = (hz || 300) / 2
  const f = c.createBiquadFilter()
  f.type = 'lowpass'
  f.frequency.value = electric ? 2200 : 500
  engOsc.connect(f)
  engOsc2.connect(f)
  f.connect(engGain).connect(c.destination)
  engOsc.start()
  engOsc2.start()
}
export function engineUpdate(hz: number, speedFrac: number, throttle: number, electric: boolean) {
  if (!engOsc || !engOsc2 || !engGain || !ctx) return
  const s = useGame.getState().settings
  const base = electric ? 180 + speedFrac * 900 : hz * (1 + speedFrac * 5 + throttle * 0.6)
  engOsc.frequency.setTargetAtTime(base, ctx.currentTime, 0.08)
  engOsc2.frequency.setTargetAtTime(base / 2, ctx.currentTime, 0.08)
  const vol = (electric ? 0.012 : 0.03 + throttle * 0.03) * s.volEngine * s.volMaster
  engGain.gain.setTargetAtTime(vol, ctx.currentTime, 0.1)
}
export function engineStop() {
  if (!engOsc || !engOsc2 || !engGain) return
  try { engOsc.stop(); engOsc2.stop() } catch { /* yok */ }
  engGain.disconnect()
  engOsc = engOsc2 = null
  engGain = null
}
