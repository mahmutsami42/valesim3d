import { useEffect, useState } from 'react'
import { CUSTOMER_BY_ID, SPEED_LABELS, VEHICLES, fmtTime, tl } from '../game/data'
import { activeJobs, objectiveText, spaceState, SPACE_ICON, useGame } from '../game/store'
import { engineRef } from './GameCanvas'
import type { HudData } from '../game/engine'
import { moodOf } from './common'

const WEATHER: Record<string, string> = { clear: 'Açık, 18°C', rain: 'Yağmurlu, 12°C', fog: 'Sisli, 10°C' }

export default function Hud() {
  const s = useGame()
  const [h, setH] = useState<HudData | null>(null)
  useEffect(() => {
    const id = setInterval(() => { const e = engineRef.current; if (e) setH({ ...e.hud, rects: e.hud.rects }) }, 70)
    return () => clearInterval(id)
  }, [])
  useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      if (useGame.getState().ui.panel !== null || useGame.getState().phase !== 'playing') return
      if (['Digit1', 'Digit2', 'Digit3', 'Digit4'].includes(e.code)) useGame.getState().setSpeed(Number(e.code.slice(5)) - 1)
      if (e.code === 'KeyN') useGame.getState().skipToNext()
    }
    window.addEventListener('keydown', fn)
    return () => window.removeEventListener('keydown', fn)
  }, [])
  const jobs = activeJobs(s)
  const obj = objectiveText(s)
  const driving = h?.mode === 'drive'
  const reqs = driving && h?.jobId ? s.jobs[h.jobId]?.requests ?? [] : []
  const job = driving && h?.jobId ? s.jobs[h.jobId] : null
  const speedLimit = reqs.some((r) => r.id === 'speed')
  const over = speedLimit && (h?.kmh ?? 0) > 20
  const bar = (d: number) => Math.round((1 - Math.min(d, 3) / 3) * 100)
  const sf = driving && h?.hasSensors && s.settings.assistSensors
  return (
    <div className="pointer-events-none absolute inset-0 z-10 select-none text-white">
      {/* saat */}
      <div className="pointer-events-auto absolute left-3 top-3 w-64 rounded-xl border border-white/15 bg-slate-950/75 p-3 backdrop-blur">
        <div className="flex items-end justify-between">
          <div className="font-mono text-4xl font-bold tracking-tight">{fmtTime(s.clock)}</div>
          <div className="text-right text-xs text-slate-300">
            <div>Gün {s.day} · {WEATHER[s.settings.weather]}</div>
            <div>Bahşiş cüzdanı: <b className="text-amber-300">{tl(s.wallet)}</b></div>
          </div>
        </div>
        <div className="mt-2 flex items-center gap-1" role="group" aria-label="Zaman hızı">
          {SPEED_LABELS.map((l, i) => (
            <button key={l} onClick={() => s.setSpeed(i)} className={`flex-1 rounded-md border px-1 py-1 text-xs font-bold ${s.speedIdx === i ? 'border-amber-300 bg-amber-400 text-slate-900' : 'border-white/15 bg-white/5 text-slate-200'}`}>{l}</button>
          ))}
        </div>
        <button onClick={() => s.skipToNext()} className="mt-1.5 w-full rounded-md border border-white/15 bg-white/5 px-2 py-1 text-xs text-slate-200 hover:bg-white/10"> Sonraki Olaya Atla (N)</button>
        <div className="mt-1 text-[10px] text-slate-400">Zaman: 1–4 tuşları · Esc: Menü</div>
      </div>

      {/* iş listesi */}
      <div className="absolute right-3 top-3 w-72 space-y-1.5">
        <div className="rounded-xl border border-white/15 bg-slate-950/75 p-2.5 backdrop-blur">
          <div className="mb-1 text-[11px] font-bold uppercase tracking-widest text-amber-300/90">Aktif Araçlar</div>
          {jobs.length === 0 && <div className="text-xs text-slate-400">Şu an aktif araç yok.</div>}
          {jobs.map((j) => {
            const c = CUSTOMER_BY_ID[j.cid]
            const st = spaceState(j)
            const m = moodOf(j.satisfaction)
            return (
              <div key={j.id} className="flex items-center justify-between gap-2 border-t border-white/5 py-1 text-xs first:border-0">
                <div className="min-w-0">
                  <div className="truncate font-semibold">{j.spaceNo ? `Park Yeri ${j.spaceNo}` : 'Park yeri seçilmedi'} · {c.name}</div>
                  <div className="truncate text-slate-400">{VEHICLES[c.vehicleId].name} · {c.plate}</div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="text-slate-100">{SPACE_ICON[st.key]} {st.label}</div>
                  <div className={m.cls}>{m.icon} {m.label}</div>
                </div>
              </div>
            )
          })}
        </div>
        {s.ui.toasts.map((t) => (
          <div key={t.id} className={`rounded-lg border px-3 py-2 text-sm shadow-lg backdrop-blur ${t.kind === 'err' ? 'border-rose-400/50 bg-rose-950/90' : t.kind === 'warn' ? 'border-amber-400/50 bg-amber-950/90' : t.kind === 'ok' ? 'border-emerald-400/50 bg-emerald-950/90' : 'border-sky-400/40 bg-slate-900/90'}`}>
            <span className="mr-1.5 font-bold">{t.kind === 'err' ? '✖' : t.kind === 'warn' ? '⚠' : t.kind === 'ok' ? '✔' : 'ℹ'}</span>{t.text}
          </div>
        ))}
      </div>

      {/* hedef */}
      <div className="absolute bottom-3 left-3 max-w-md rounded-xl border border-amber-300/40 bg-slate-950/80 px-3 py-2 backdrop-blur">
        <div className="text-[10px] font-bold uppercase tracking-widest text-amber-300">Hedef</div>
        <div className="text-sm">{obj}</div>
        <div className="mt-1 text-[10px] leading-4 text-slate-400">
          {driving
            ? 'W/S gaz-fren-geri · A/D direksiyon · Boşluk el freni · F park et/çık · V görünüm · Q dörtlü · H korna · Z/X koltuk · C/B ayna · R ayarı geri al'
            : 'WASD yürü · Shift koş · Fare bak (sürükle/tıkla) · E etkileşim · Esc menü'}
        </div>
      </div>

      {/* etkileşim istemi */}
      {s.ui.prompt && !driving && (
        <div className="absolute bottom-24 left-1/2 -translate-x-1/2 rounded-xl border border-amber-300/60 bg-slate-950/90 px-5 py-2.5 text-center shadow-xl">
          <span className="mr-2 rounded bg-amber-400 px-2 py-0.5 text-sm font-black text-slate-900">E</span>
          <span className="text-base font-semibold">{s.ui.prompt}</span>
        </div>
      )}
      {!driving && <div className="absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/80 ring-2 ring-black/40" />}
      {h && !h.locked && s.ui.panel === null && (
        <div className="absolute left-1/2 top-4 -translate-x-1/2 rounded-full border border-white/20 bg-black/60 px-4 py-1.5 text-xs text-slate-200">Fareyle bakmak için oyuna tıklayın (veya sürükleyin)</div>
      )}

      {/* sürüş */}
      {driving && h && (
        <>
          {h.view === 'fp' && h.rects && (
            <>
              <MirrorFrame r={h.rects.rear} label="İÇ DİKİZ" />
              <MirrorFrame r={h.rects.left} label="SOL AYNA" />
              <MirrorFrame r={h.rects.right} label="SAĞ AYNA" />
              {h.rearCam && <MirrorFrame r={h.rects.cam} label="GERİ GÖRÜŞ KAMERASI" guide />}
            </>
          )}
          <div className="absolute bottom-3 right-3 w-56 rounded-xl border border-white/15 bg-slate-950/80 p-3 backdrop-blur">
            <div className="text-xs text-slate-300">{h.vehicle}</div>
            <div className="flex items-end justify-between">
              <div className={`font-mono text-5xl font-bold ${over ? 'text-rose-400' : 'text-white'}`}>{Math.round(h.kmh)}<span className="ml-1 text-sm font-normal text-slate-400">km/s</span></div>
              <div className="rounded-md bg-amber-400 px-2.5 py-1 text-2xl font-black text-slate-900" title="Vites">{h.gear}</div>
            </div>
            {speedLimit && <div className={`mt-1 rounded px-2 py-0.5 text-xs font-bold ${over ? 'bg-rose-600' : 'bg-white/10'}`}>{over ? '⚠ HIZ SINIRI AŞILDI: 20 km/s' : 'Müşteri sınırı: 20 km/s'}</div>}
            {sf && (
              <div className="mt-2 space-y-1 text-[11px]">
                <div className="flex items-center gap-2"><span className="w-12">Ön ▲</span><div className="h-2 flex-1 rounded bg-white/10"><div className={`h-2 rounded ${h.sensF < 0.8 ? 'bg-rose-500' : h.sensF < 1.6 ? 'bg-amber-400' : 'bg-emerald-400'}`} style={{ width: `${bar(h.sensF)}%` }} /></div><span className="w-10 text-right">{h.sensF >= 3 ? '—' : `${h.sensF.toFixed(1)} m`}</span></div>
                <div className="flex items-center gap-2"><span className="w-12">Arka ▼</span><div className="h-2 flex-1 rounded bg-white/10"><div className={`h-2 rounded ${h.sensR < 0.8 ? 'bg-rose-500' : h.sensR < 1.6 ? 'bg-amber-400' : 'bg-emerald-400'}`} style={{ width: `${bar(h.sensR)}%` }} /></div><span className="w-10 text-right">{h.sensR >= 3 ? '—' : `${h.sensR.toFixed(1)} m`}</span></div>
              </div>
            )}
            {!h.hasSensors && <div className="mt-1 text-[11px] text-slate-400">Bu araçta park sensörü yok.</div>}
            <div className="mt-1 text-[11px] text-slate-300">Görünüm: {h.view === 'fp' ? 'Sürücü (V)' : 'Dış kamera (V)'}{h.hazard ? ' · ⚠ Dörtlü açık' : ''}</div>
            {job && (job.seat !== 0 || job.mirror !== 0) && <div className="mt-1 rounded bg-amber-500/20 px-2 py-0.5 text-[11px] text-amber-200">Koltuk/ayna ayarı değişti — R ile geri al</div>}
          </div>
        </>
      )}
    </div>
  )
}

function MirrorFrame({ r, label, guide }: { r: { x: number; y: number; w: number; h: number }; label: string; guide?: boolean }) {
  return (
    <div className="absolute rounded-md border-2 border-slate-300/70 shadow-[0_0_0_2px_rgba(0,0,0,0.6)]" style={{ left: r.x, top: r.y, width: r.w, height: r.h }}>
      <div className="absolute -top-0.5 left-1 rounded-b bg-black/70 px-1.5 text-[9px] font-bold tracking-wider text-slate-200">{label}</div>
      {guide && (
        <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 60" preserveAspectRatio="none">
          <path d="M20 60 L35 15 M80 60 L65 15" stroke="#ffd24a" strokeWidth="1.2" fill="none" />
          <path d="M26 42 L74 42 M31 28 L69 28" stroke="#ff4d4d" strokeWidth="1" fill="none" />
        </svg>
      )}
    </div>
  )
}
