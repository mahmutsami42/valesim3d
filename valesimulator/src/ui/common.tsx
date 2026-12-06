import type { ReactNode } from 'react'
import { BUSINESS, BUSINESS_ADDR, fmtDur, fmtTime, tl, type Look } from '../game/data'
import type { Receipt } from '../game/store'
import { sfx } from '../game/audio'

export function Btn({ children, onClick, variant = 'primary', disabled, className = '', title, autoFocus }: {
  children: ReactNode; onClick?: () => void; variant?: 'primary' | 'ghost' | 'danger' | 'ok' | 'amber'; disabled?: boolean; className?: string; title?: string; autoFocus?: boolean
}) {
  const v = {
    primary: 'bg-sky-600 hover:bg-sky-500 text-white border-sky-400/40',
    ghost: 'bg-white/5 hover:bg-white/10 text-slate-100 border-white/15',
    danger: 'bg-rose-700 hover:bg-rose-600 text-white border-rose-400/40',
    ok: 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-300/40',
    amber: 'bg-amber-500 hover:bg-amber-400 text-slate-900 border-amber-200/60',
  }[variant]
  return (
    <button
      autoFocus={autoFocus}
      title={title}
      disabled={disabled}
      onClick={() => { sfx.click(); onClick?.() }}
      className={`rounded-lg border px-3.5 py-2 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 disabled:cursor-not-allowed disabled:opacity-40 ${v} ${className}`}
    >
      {children}
    </button>
  )
}

export function Card({ children, className = '', title }: { children: ReactNode; className?: string; title?: string }) {
  return (
    <div className={`rounded-xl border border-white/10 bg-slate-900/70 p-3.5 ${className}`}>
      {title && <div className="mb-2 text-[11px] font-bold uppercase tracking-widest text-amber-300/90">{title}</div>}
      {children}
    </div>
  )
}

export function ModalShell({ title, onClose, children, wide = false, sub }: { title: string; onClose?: () => void; children: ReactNode; wide?: boolean; sub?: string }) {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/55 p-3 backdrop-blur-[2px]">
      <div className={`flex max-h-[94vh] w-full flex-col overflow-hidden rounded-2xl border border-white/15 bg-slate-950/95 shadow-2xl ${wide ? 'max-w-6xl' : 'max-w-3xl'}`}>
        <div className="flex items-center justify-between border-b border-white/10 bg-gradient-to-r from-slate-900 to-slate-800 px-5 py-3">
          <div>
            <div className="text-lg font-bold text-white">{title}</div>
            {sub && <div className="text-xs text-slate-400">{sub}</div>}
          </div>
          {onClose && <Btn variant="ghost" onClick={onClose}>Kapat (Esc)</Btn>}
        </div>
        <div className="min-h-0 flex-1 overflow-auto p-4">{children}</div>
      </div>
    </div>
  )
}

export function moodOf(sat: number): { label: string; icon: string; cls: string } {
  if (sat >= 80) return { label: 'Memnun', icon: '☺', cls: 'text-emerald-300' }
  if (sat >= 60) return { label: 'Sakin', icon: '◔', cls: 'text-sky-300' }
  if (sat >= 40) return { label: 'Sabırsız', icon: '⚠', cls: 'text-amber-300' }
  return { label: 'Sinirli', icon: '✖', cls: 'text-rose-300' }
}

export function Portrait({ look, size = 96 }: { look: Look; size?: number }) {
  const hair = look.hairStyle
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className="rounded-xl bg-gradient-to-b from-slate-700 to-slate-800" role="img" aria-label="Müşteri portresi">
      <path d="M12 100 Q14 72 50 70 Q86 72 88 100Z" fill={look.shirt} />
      <rect x="43" y="56" width="14" height="16" fill={look.skin} />
      {hair === 'long' && <path d="M26 48 Q22 18 50 16 Q78 18 74 48 L74 74 L64 74 L64 44 L36 44 L36 74 L26 74Z" fill={look.hair} />}
      <ellipse cx="50" cy="44" rx={19 * (look.build > 1.05 ? 1.08 : 1)} ry="22" fill={look.skin} />
      {hair === 'short' && <path d="M30 40 Q30 18 50 18 Q70 18 70 40 Q62 28 50 28 Q38 28 30 40Z" fill={look.hair} />}
      {hair === 'cap' && (<><path d="M29 38 Q30 17 50 17 Q70 17 71 38Z" fill="#c4141c" /><rect x="52" y="34" width="28" height="5" rx="2" fill="#a30f16" /></>)}
      {hair === 'none' && <path d="M32 34 Q50 24 68 34 Q60 26 50 26 Q40 26 32 34Z" fill={look.hair} opacity="0.35" />}
      <circle cx="42" cy="45" r="2.2" fill="#111" />
      <circle cx="58" cy="45" r="2.2" fill="#111" />
      <path d="M43 56 Q50 61 57 56" stroke="#7a3b2e" strokeWidth="2" fill="none" strokeLinecap="round" />
      {look.beard && <path d="M33 52 Q50 78 67 52 Q60 66 50 66 Q40 66 33 52Z" fill={look.hair} opacity="0.85" />}
    </svg>
  )
}

export type ReceiptView = Pick<Receipt, 'no' | 'name' | 'plate' | 'vehicle' | 'spaceNo' | 'entry' | 'requestAt' | 'duration' | 'hours' | 'total' | 'method' | 'date'> & { tender?: number; change?: number; tip?: number }
export function ReceiptPaper({ r, printing }: { r: ReceiptView; printing?: boolean }) {
  return (
    <div className={`mx-auto w-72 bg-[#f6f3ea] p-4 font-mono text-[13px] leading-6 text-slate-800 shadow-xl ${printing ? 'animate-[slide_1.4s_ease-out]' : ''}`} style={{ clipPath: 'polygon(0 0,100% 0,100% 98%,95% 100%,90% 98%,85% 100%,80% 98%,75% 100%,70% 98%,65% 100%,60% 98%,55% 100%,50% 98%,45% 100%,40% 98%,35% 100%,30% 98%,25% 100%,20% 98%,15% 100%,10% 98%,5% 100%,0 98%)' }}>
      <div className="text-center font-bold">{BUSINESS}</div>
      <div className="text-center text-[11px]">{BUSINESS_ADDR}</div>
      <div className="my-1 border-t border-dashed border-slate-500" />
      <div>Fiş No: {r.no}</div>
      <div>Tarih: {r.date}</div>
      <div>Plaka: {r.plate}</div>
      <div>Araç: {r.vehicle}</div>
      <div className="font-bold">Park Yeri {r.spaceNo}</div>
      <div className="my-1 border-t border-dashed border-slate-500" />
      <div>Giriş: {fmtTime(r.entry)}</div>
      <div>Talep: {fmtTime(r.requestAt)}</div>
      <div>Süre: {fmtDur(r.duration)}</div>
      <div className="text-[11px] text-slate-600">({r.hours} başlanmış saat)</div>
      <div className="text-base font-bold">Tutar: {tl(r.total)}</div>
      <div>Ödeme: {r.method}</div>
      {r.method === 'Nakit' && r.tender != null && <div className="text-[12px]">Alınan: {tl(r.tender)} · Para üstü: {tl(r.change ?? 0)}</div>}
      {!!r.tip && <div className="text-[12px]">Bahşiş: {tl(r.tip)}</div>}
      <div className="my-1 border-t border-dashed border-slate-500" />
      <div className="text-center text-[11px]">Teşekkür ederiz, iyi günler dileriz.</div>
    </div>
  )
}
