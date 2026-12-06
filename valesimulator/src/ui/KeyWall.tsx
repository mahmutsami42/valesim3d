import { useState } from 'react'
import { activeJobs, hookState, jobBySpace, useGame } from '../game/store'
import { CUSTOMER_BY_ID, VEHICLES } from '../game/data'
import { sfx } from '../game/audio'
import { ModalShell } from './common'

export function HookGrid({ interactive, selected, onPick }: { interactive?: boolean; selected?: number | null; onPick?: (n: number) => void }) {
  const s = useGame()
  return (
    <div className="grid grid-cols-5 gap-2 rounded-xl border-4 border-amber-900/70 bg-[#3b2a1c] p-3">
      {Array.from({ length: 15 }, (_, i) => i + 1).map((n) => {
        const st = hookState(s, n)
        const j = jobBySpace(s, n)
        const label = st === 'present' ? 'Anahtar mevcut' : st === 'inUse' ? 'Kullanımda' : 'Boş'
        const icon = st === 'present' ? '♦' : st === 'inUse' ? '↻' : '○'
        const requested = j && j.status === 'requested'
        return (
          <button
            key={n}
            disabled={!interactive}
            onClick={() => onPick?.(n)}
            className={`relative rounded-lg border-2 p-2 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${selected === n ? 'ring-2 ring-amber-300' : ''} ${st === 'present' ? 'border-emerald-400/70 bg-emerald-950/60' : st === 'inUse' ? 'border-amber-400/70 bg-amber-950/60' : 'border-white/15 bg-black/30'} ${interactive ? 'hover:brightness-125' : 'cursor-default'}`}
            aria-label={`Kanca ${n}: ${label}`}
          >
            <div className="flex items-center justify-between">
              <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-lg font-black text-white">{n}</span>
              <span className="text-lg">{icon}</span>
            </div>
            <div className="mt-1 text-[11px] font-semibold text-slate-100">{label}</div>
            <div className="truncate text-[10px] text-slate-300">{j ? VEHICLES[CUSTOMER_BY_ID[j.cid].vehicleId].name : '—'}</div>
            {requested && <div className="absolute -right-1 -top-1 rounded bg-rose-600 px-1.5 text-[10px] font-bold">⚑ İSTENDİ</div>}
          </button>
        )
      })}
    </div>
  )
}

export default function KeyWall() {
  const s = useGame()
  const held = activeJobs(s).filter((j) => j.key === 'player' && j.spaceNo).map((j) => j.spaceNo!)
  const [sel, setSel] = useState<number | null>(null)
  const key = sel && held.includes(sel) ? sel : held[0] ?? null
  const pick = (n: number) => {
    const j = jobBySpace(s, n)
    if (key != null) {
      if (s.hangKey(key, n)) sfx.key()
      else sfx.err()
      setSel(null)
      return
    }
    if (j && j.key === 'hook') { if (s.takeKey(n)) { sfx.key(); s.setPanel(null) } else sfx.err(); return }
    s.toast(`Kanca ${n} boş. Elinde asılacak anahtar yok.`, 'info')
  }
  return (
    <ModalShell title="Anahtar Duvarı" sub="Kanca numarası = Park Yeri numarası = Anahtar etiketi" onClose={() => s.setPanel(null)}>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-slate-300">Elindeki anahtarlar:</span>
        {held.length === 0 && <span className="text-slate-400">Yok</span>}
        {held.map((n) => (
          <button key={n} onClick={() => setSel(n)} className={`rounded-md border px-3 py-1 font-mono font-bold ${key === n ? 'border-amber-300 bg-amber-400 text-slate-900' : 'border-white/20 bg-white/10'}`}> {n}</button>
        ))}
      </div>
      <p className="mb-3 text-sm text-slate-300">
        {key != null ? <>Seçili anahtar <b className="text-amber-300">{key}</b> numaralı. Asmak için <b>{key} numaralı kancaya</b> tıklayın.</> : 'Araç istendiğinde, ilgili kancadaki anahtara tıklayarak alabilirsiniz.'}
      </p>
      <HookGrid interactive selected={key} onPick={pick} />
    </ModalShell>
  )
}
