import { useEffect, useRef, useState } from 'react'
import { CAMERAS, CUSTOMERS, CUSTOMER_BY_ID, SOURCE_LABEL, SPACES, VEHICLES, ZONE_LABEL, calcFee, fmtDate, fmtDur, fmtTime, tl, type CamId } from '../game/data'
import { TABS, activeJobs, jobBySpace, jobFee, spaceState, SPACE_ICON, STATUS_LABEL, useGame, type Job, type Receipt, type Settings, type Tab } from '../game/store'
import { engineRef } from './GameCanvas'
import { HookGrid } from './KeyWall'
import { Btn, Card, ModalShell, ReceiptPaper, moodOf } from './common'
import { sfx } from '../game/audio'

const WEATHER: Record<string, string> = { clear: 'Açık, 18°C', rain: 'Yağmurlu, 12°C', fog: 'Sisli, 10°C' }
const ICON: Record<Tab, string> = { 'Vardiya': '◔', 'Otopark': 'P', 'Araç Kayıtları': '≡', 'Anahtarlar': '♦', 'Müşteri Kuyruğu': '☰', 'Kamera Kayıtları': '●', 'Kayıp Eşyalar': '◇', 'Ödemeler': '₺', 'Olay Raporları': '⚠', 'Personel': '☺', 'Ayarlar': '⚙' }

export default function Computer() {
  const s = useGame()
  const tab = s.ui.tab
  const onKey = (e: React.KeyboardEvent) => {
    const i = TABS.indexOf(tab)
    if (e.key === 'ArrowDown') { s.setTab(TABS[(i + 1) % TABS.length]); e.preventDefault() }
    if (e.key === 'ArrowUp') { s.setTab(TABS[(i + TABS.length - 1) % TABS.length]); e.preventDefault() }
  }
  return (
    <ModalShell title="VALE YÖNETİM SİSTEMİ" sub={`${fmtDate(s.day)} · ${fmtTime(s.clock)} · ${WEATHER[s.settings.weather]}`} onClose={() => s.setPanel(null)} wide>
      <div className="grid gap-3 md:grid-cols-[190px_1fr]">
        <nav className="flex flex-row gap-1 overflow-x-auto md:flex-col" onKeyDown={onKey} aria-label="Sekmeler">
          {TABS.map((t) => (
            <button key={t} onClick={() => { sfx.click(); s.setTab(t) }} className={`whitespace-nowrap rounded-lg border px-3 py-2 text-left text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${tab === t ? 'border-amber-300 bg-amber-400 text-slate-900' : 'border-white/10 bg-white/5 text-slate-100 hover:bg-white/10'}`}>
              <span className="mr-2 inline-block w-4 text-center">{ICON[t]}</span>{t}
            </button>
          ))}
        </nav>
        <div className="min-h-[60vh]">
          {tab === 'Vardiya' && <Dashboard />}
          {tab === 'Otopark' && <LotTab />}
          {tab === 'Araç Kayıtları' && <RecordsTab />}
          {tab === 'Anahtarlar' && <Card title="Anahtar Durumu (15 kanca)"><HookGrid /><div className="mt-2 text-xs text-slate-400">Fiziksel anahtar duvarı ile bu liste her zaman aynıdır.</div></Card>}
          {tab === 'Müşteri Kuyruğu' && <QueueTab />}
          {tab === 'Kamera Kayıtları' && <CameraTab />}
          {tab === 'Kayıp Eşyalar' && <LostTab />}
          {tab === 'Ödemeler' && <PaymentsTab />}
          {tab === 'Olay Raporları' && <IncidentsTab />}
          {tab === 'Personel' && <StaffTab />}
          {tab === 'Ayarlar' && <SettingsView />}
        </div>
      </div>
    </ModalShell>
  )
}

function Stat({ label, value, sub, accent }: { label: string; value: string; sub?: string; accent?: boolean }) {
  return (
    <div className="rounded-xl border border-white/10 bg-slate-900/70 p-3">
      <div className="text-[11px] uppercase tracking-wider text-slate-400">{label}</div>
      <div className={`text-2xl font-bold ${accent ? 'text-amber-300' : ''}`}>{value}</div>
      {sub && <div className="text-xs text-slate-400">{sub}</div>}
    </div>
  )
}

function Dashboard() {
  const s = useGame()
  const jobs = activeJobs(s)
  const occupied = jobs.filter((j) => j.spaceNo && ['parking', 'parked', 'requested', 'retrieving', 'ready', 'payment'].includes(j.status)).length
  const reserved = jobs.filter((j) => j.spaceNo).length
  const queue = jobs.filter((j) => ['arriving', 'waiting', 'checkin'].includes(j.status))
  const income = s.ledger.filter((l) => l.kind === 'ücret').reduce((a, b) => a + b.amount, 0)
  const tips = s.ledger.filter((l) => l.kind === 'bahşiş').reduce((a, b) => a + b.amount, 0)
  const reqs = jobs.filter((j) => ['requested', 'retrieving', 'ready'].includes(j.status))
  const inc = s.incidents.filter((i) => ['Çarpışma', 'Şikayet', 'Anlaşmazlık'].includes(i.kind))
  const t = s.tariff
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Saat · Hava" value={fmtTime(s.clock)} sub={WEATHER[s.settings.weather]} />
        <Stat label="Müsait park yeri" value={`${15 - reserved} / 15`} sub={`${occupied} dolu · ${reserved - occupied} rezerve`} accent />
        <Stat label="Müşteri kuyruğu" value={String(queue.length)} sub={queue.length ? queue.map((j) => `${CUSTOMER_BY_ID[j.cid].name.split(' ')[0]} (${fmtDur(s.clock - j.arrival)})`).join(', ') : 'Bekleyen yok'} />
        <Stat label="Gelir · Bahşiş" value={tl(income)} sub={`Bahşiş: ${tl(tips)}`} />
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <Card title="Vardiya Durumu">
          <div className="text-sm">Gün {s.day} · Tamamlanan: {Object.values(s.jobs).filter((j) => j.status === 'closed').length} / {CUSTOMERS.length} araç</div>
          <div className="mt-1 text-sm text-slate-300">İtibar: {s.reputation >= 75 ? 'Çok iyi' : s.reputation >= 55 ? 'İyi' : s.reputation >= 35 ? 'Orta' : 'Düşük'} ({Math.round(s.reputation)}/100)</div>
          <div className="mt-2 flex flex-wrap gap-2">
            <Btn variant="ghost" onClick={() => s.skipToNext()}> Sonraki Olaya Atla</Btn>
            <Btn variant="amber" onClick={() => s.endShift()}>Vardiyayı Bitir</Btn>
          </div>
        </Card>
        <Card title="Aktif Müşteri Talepleri">
          {reqs.length === 0 ? <div className="text-sm text-slate-400">Şu an araç isteyen müşteri yok.</div> : reqs.map((j) => (
            <div key={j.id} className="flex justify-between border-t border-white/5 py-1 text-sm first:border-0"><span>Park Yeri {j.spaceNo} · {CUSTOMER_BY_ID[j.cid].name}</span><span className="text-amber-300">⚑ {fmtTime(j.requestAt!)} · {STATUS_LABEL[j.status]}</span></div>
          ))}
        </Card>
        <Card title="Güncel Tarife">
          <div className="text-sm">İlk {t.freeMinutes} dk. ücretsiz · Başlanan her saat <b>{tl(t.hourly)}</b> · Günlük tavan {tl(t.dailyMax)}</div>
          <div className="mt-1 text-xs text-slate-300">Örnek: 12:00 → 13:40 = {fmtDur(100)} = <b className="text-amber-300">{tl(calcFee(100, t).total)}</b></div>
        </Card>
        <Card title="Çözülmemiş Şikayet / Olaylar">
          {inc.length === 0 ? <div className="text-sm text-slate-400">Kayıtlı olay yok. Böyle devam!</div> : inc.slice(-4).map((i) => <div key={i.id} className="border-t border-white/5 py-1 text-sm first:border-0">⚠ {fmtTime(i.t)} · {i.title}</div>)}
        </Card>
      </div>
    </div>
  )
}

function LotTab() {
  const s = useGame()
  const [sel, setSel] = useState<number>(8)
  const j = jobBySpace(s, sel)
  const cell = (no: number) => {
    const jj = jobBySpace(s, no)
    const st = spaceState(jj)
    const col = st.key === 'free' ? 'border-emerald-500/60 bg-emerald-950/40' : st.key === 'requested' ? 'border-rose-400/70 bg-rose-950/50' : st.key === 'ready' || st.key === 'payment' ? 'border-sky-400/70 bg-sky-950/50' : 'border-amber-400/60 bg-amber-950/40'
    return (
      <button key={no} onClick={() => setSel(no)} aria-label={`Park Yeri ${no}: ${st.label}`} className={`rounded-lg border-2 p-1.5 text-center focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${col} ${sel === no ? 'ring-2 ring-white' : ''}`}>
        <div className="font-mono text-xl font-black">{no}</div>
        <div className="text-[10px] font-semibold">{SPACE_ICON[st.key]} {st.label}</div>
        <div className="truncate text-[10px] text-slate-300">{jj ? CUSTOMER_BY_ID[jj.cid].plate : '—'}</div>
      </button>
    )
  }
  return (
    <div className="grid gap-3 lg:grid-cols-[1fr_320px]">
      <Card title="Otopark Haritası">
        <div className="mb-1 text-[11px] text-slate-400">Kuzey sıra (A) — Park Yerleri 1–8</div>
        <div className="grid grid-cols-8 gap-1.5">{SPACES.filter((x) => x.row === 'A').map((x) => cell(x.no))}</div>
        <div className="my-2 rounded bg-white/5 py-1 text-center text-[11px] tracking-[0.3em] text-slate-400">← SÜRÜŞ YOLU →</div>
        <div className="mb-1 text-[11px] text-slate-400">Orta sıra (B) — Park Yerleri 9–15</div>
        <div className="grid grid-cols-8 gap-1.5">{SPACES.filter((x) => x.row === 'B').map((x) => cell(x.no))}</div>
        <div className="mt-2 text-[11px] text-slate-400">Durumlar metin ve simgeyle gösterilir: ○ Boş · ◔ Rezerve · ➜ Park ediliyor · ● Dolu · ⚑ Araç istendi · ↩ Teslime çıkarılıyor · ✔ Hazır · ₺ Ödeme bekleniyor</div>
      </Card>
      <Card title={`Park Yeri ${sel}`}>
        {!j ? <div className="text-sm text-emerald-300">○ Boş — atama yapılabilir.</div> : <JobDetail j={j} />}
      </Card>
    </div>
  )
}

function JobDetail({ j }: { j: Job }) {
  const s = useGame()
  const c = CUSTOMER_BY_ID[j.cid]
  const spec = VEHICLES[c.vehicleId]
  const end = j.requestAt ?? s.clock
  const fee = jobFee(j, s.tariff, end)
  const m = moodOf(j.satisfaction)
  return (
    <div className="space-y-1.5 text-sm">
      <div><b>{spec.name}</b> · {c.plate}</div>
      <div>Müşteri: {c.name} <span className={m.cls}>({m.icon} {m.label})</span></div>
      <div>Giriş: <b>{fmtTime(j.arrival)}</b>{j.requestAt != null && <> · Talep: <b>{fmtTime(j.requestAt)}</b></>}</div>
      <div>Faturalanabilir süre: <b>{fmtDur(fee.dur)}</b> {j.requestAt == null ? '(şu ana kadar)' : '(talep anına kadar)'} → <b className="text-amber-300">{tl(fee.total)}</b></div>
      <div>Anahtar: {j.key === 'hook' ? ` ${j.spaceNo} numaralı kancada` : j.key === 'player' ? '↻ Sizde (kullanımda)' : 'Müşteride'}</div>
      <div>Görev durumu: {STATUS_LABEL[j.status]}</div>
      <div className="text-xs text-slate-300">Özel istekler: {j.requests.length ? j.requests.map((r) => r.record).join(' ') : 'Kayıtlı istek yok'}</div>
      <div className="text-xs text-slate-300">Hasar notları: {j.damage.length ? j.damage.map((d) => `${ZONE_LABEL[d.zone]} ${d.type} (${SOURCE_LABEL[d.source]})`).join('; ') : 'Kayıt yok'}</div>
    </div>
  )
}

function RecordsTab() {
  const s = useGame()
  const all = Object.values(s.jobs)
  const [id, setId] = useState<string | null>(all[0]?.id ?? null)
  const j = id ? s.jobs[id] : null
  return (
    <div className="grid gap-3 lg:grid-cols-[260px_1fr]">
      <Card title="Araç Kayıtları">
        {all.length === 0 && <div className="text-sm text-slate-400">Henüz kayıt yok.</div>}
        <div className="space-y-1">
          {all.map((x) => (
            <button key={x.id} onClick={() => setId(x.id)} className={`w-full rounded-lg border px-2.5 py-1.5 text-left text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${id === x.id ? 'border-amber-300 bg-amber-400/10' : 'border-white/10 bg-white/5'}`}>
              <div className="font-semibold">{x.spaceNo ? `Park Yeri ${x.spaceNo}` : 'Park yeri —'} · {CUSTOMER_BY_ID[x.cid].plate}</div>
              <div className="text-xs text-slate-400">{CUSTOMER_BY_ID[x.cid].name} · {STATUS_LABEL[x.status]}</div>
            </button>
          ))}
        </div>
      </Card>
      {j ? (
        <div className="space-y-3">
          <Card title={`Kayıt ${j.id} · Giriş fişi ${j.receiptNo ?? '—'}`}><JobDetail j={j} /></Card>
          <Card title="Hasar ve Durum Kayıtları">
            {j.damage.length === 0 ? <div className="text-sm text-slate-400">Kayıtlı hasar yok.</div> : j.damage.map((d, i) => (
              <div key={i} className="border-t border-white/5 py-1 text-sm first:border-0">
                <b>{ZONE_LABEL[d.zone]}</b> — {d.type} · <span className={d.source === 'shift' ? 'text-rose-300' : 'text-sky-300'}>{SOURCE_LABEL[d.source]}</span>{d.photo ? ' ·  fotoğraflı' : ''}{d.note ? ` · ${d.note}` : ''}
              </div>
            ))}
          </Card>
          <Card title="Zaman Çizelgesi">{j.timeline.map((t, i) => <div key={i} className="text-xs"><span className="mr-2 font-mono text-amber-300">{fmtTime(t.t)}</span>{t.text}</div>)}</Card>
        </div>
      ) : <Card><div className="text-sm text-slate-400">Bir kayıt seçin.</div></Card>}
    </div>
  )
}

function QueueTab() {
  const s = useGame()
  const jobs = activeJobs(s).filter((j) => ['arriving', 'waiting', 'checkin'].includes(j.status))
  const upcoming = CUSTOMERS.filter((c) => !Object.values(s.jobs).some((j) => j.cid === c.id)).sort((a, b) => a.arrive - b.arrive)
  return (
    <div className="space-y-3">
      <Card title="Şu An Bekleyenler">
        {jobs.length === 0 ? <div className="text-sm text-slate-400">Karşılanmayı bekleyen müşteri yok.</div> : jobs.map((j) => {
          const c = CUSTOMER_BY_ID[j.cid]
          const m = moodOf(j.satisfaction)
          return <div key={j.id} className="flex justify-between border-t border-white/5 py-1.5 text-sm first:border-0"><span>{c.name} · {VEHICLES[c.vehicleId].name} ({c.plate})</span><span>Bekleme: {fmtDur(s.clock - j.arrival)} · <span className={m.cls}>{m.icon} {m.label}</span></span></div>
        })}
      </Card>
      <Card title="Beklenen Müşteriler (vardiya programı)">
        {upcoming.length === 0 ? <div className="text-sm text-slate-400">Bugün için tüm müşteriler geldi.</div> : upcoming.map((c) => (
          <div key={c.id} className="flex justify-between border-t border-white/5 py-1 text-sm first:border-0"><span>{fmtTime(c.arrive)} · {c.name}</span><span className="text-slate-400">{VEHICLES[c.vehicleId].cls}</span></div>
        ))}
      </Card>
    </div>
  )
}

// ---- Kamera ----
function drawLot(g: CanvasRenderingContext2D, W: number, H: number, cam: CamId | null, live: boolean, mark?: { x: number; z: number }) {
  const sc = Math.min(W / 64, H / 44)
  const ox = W / 2, oz = H * 0.52
  const P = (x: number, z: number): [number, number] => [ox + x * sc, oz + z * sc]
  g.fillStyle = '#20252b'; g.fillRect(0, 0, W, H)
  g.fillStyle = '#2f353c'; const [lx, lz] = P(-30, -23); g.fillRect(lx, lz, 60 * sc, 39 * sc)
  g.fillStyle = '#1a1d21'; const [rx, rz] = P(-32, 20); g.fillRect(rx, rz, 64 * sc, 6 * sc)
  g.strokeStyle = '#cfd6dd'; g.lineWidth = 1; g.font = `bold ${Math.max(9, sc * 1.1)}px Arial`; g.textAlign = 'center'; g.fillStyle = '#9fb3c4'
  for (const sp of SPACES) {
    const [x, z] = P(sp.cx - sp.w / 2, sp.cz - sp.d / 2)
    g.strokeRect(x, z, sp.w * sc, sp.d * sc)
    g.fillText(String(sp.no), x + (sp.w * sc) / 2, z + (sp.d * sc) / 2 + 4)
  }
  g.fillStyle = '#4a5560'; { const [x, z] = P(-27, 2); g.fillRect(x, z, 6 * sc, 8 * sc); g.fillStyle = '#9fb3c4'; g.fillText('KABİN', x + 3 * sc, z + 4 * sc) }
  g.strokeStyle = '#ffd24a'; { const [x, z] = P(-5.8, 8); g.strokeRect(x, z, 3.6 * sc, 5.9 * sc) }
  g.strokeStyle = '#5fd68a'; { const [x, z] = P(3.2, 8); g.strokeRect(x, z, 3.6 * sc, 5.9 * sc) }
  if (live) {
    const e = engineRef.current
    if (e) {
      for (const car of e.cars.values()) {
        g.save(); const [x, z] = P(car.x, car.z); g.translate(x, z); g.rotate(-car.h)
        g.fillStyle = car.spec.color; g.fillRect(-car.spec.width * sc / 2, -car.spec.length * sc / 2, car.spec.width * sc, car.spec.length * sc)
        g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(-car.spec.width * sc / 2, -car.spec.length * sc / 2, car.spec.width * sc, 3)
        g.restore()
      }
      for (const h of e.humans.values()) if (h.visible) { const [x, z] = P(h.x, h.z); g.fillStyle = '#ffd24a'; g.beginPath(); g.arc(x, z, 3, 0, 7); g.fill() }
      const [x, z] = P(e.driving ? e.driving.x : e.px, e.driving ? e.driving.z : e.pz); g.fillStyle = '#4ade80'; g.beginPath(); g.arc(x, z, 4, 0, 7); g.fill()
    }
  }
  if (mark) { const [x, z] = P(mark.x, mark.z); g.strokeStyle = '#ff4d4d'; g.lineWidth = 3; g.beginPath(); g.arc(x, z, 12, 0, 7); g.stroke(); g.fillStyle = '#ff4d4d'; g.beginPath(); g.arc(x, z, 3, 0, 7); g.fill() }
  // kapsama maskesi
  const cov: Record<CamId, [number, number, number, number]> = { K1: [-16, 5.5, 32, 14], K2: [-30, -23, 60, 11], K3: [-30, -12, 60, 10], K4: [-32, 1, 14, 10] }
  if (cam) {
    const [cx, cz, cw, ch] = cov[cam]
    const [x, z] = P(cx, cz)
    g.fillStyle = 'rgba(0,0,0,0.78)'
    g.beginPath(); g.rect(0, 0, W, H); g.rect(x, z, cw * sc, ch * sc); g.fill('evenodd')
  }
}
function CamCanvas({ cam, live, mark, offline }: { cam: CamId; live: boolean; mark?: { x: number; z: number }; offline?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const clock = useGame((s) => s.clock)
  useEffect(() => {
    let raf = 0
    const draw = () => {
      const cv = ref.current
      if (!cv) return
      const g = cv.getContext('2d')!
      if (offline) {
        const img = g.createImageData(cv.width, cv.height)
        for (let i = 0; i < img.data.length; i += 4) { const v = Math.random() * 70; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255 }
        g.putImageData(img, 0, 0)
        g.fillStyle = '#ff4d4d'; g.font = 'bold 28px Arial'; g.textAlign = 'center'; g.fillText('SİNYAL YOK', cv.width / 2, cv.height / 2); g.font = '14px Arial'; g.fillStyle = '#ddd'; g.fillText('Kamera çevrimdışı', cv.width / 2, cv.height / 2 + 24)
      } else drawLot(g, cv.width, cv.height, cam, live, mark)
      g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = 'bold 13px monospace'
      g.fillText(`${cam} · ${live ? 'CANLI' : 'KAYIT'} · ${fmtTime(clock)}`, 8, 18)
      if (live && !offline && Math.floor(performance.now() / 600) % 2 === 0) { g.fillStyle = '#ff2d2d'; g.beginPath(); g.arc(cv.width - 14, 14, 5, 0, 7); g.fill() }
      raf = requestAnimationFrame(draw)
    }
    draw()
    return () => cancelAnimationFrame(raf)
  }, [cam, live, mark?.x, mark?.z, offline, clock])
  return <canvas ref={ref} width={560} height={340} className="w-full rounded-lg border border-white/15 bg-black" role="img" aria-label={`${cam} kamera görüntüsü`} />
}
function CameraTab() {
  const s = useGame()
  const cam = s.ui.camSel
  const online = s.camOnline[cam]
  const [evId, setEvId] = useState<number | null>(null)
  const events = s.camLog.filter((e) => e.cam === cam && e.visible).slice().reverse()
  const ev = events.find((e) => e.id === evId)
  const setCam = (c: CamId) => { useGame.setState((st) => ({ ui: { ...st.ui, camSel: c } })); setEvId(null) }
  return (
    <div className="grid gap-3 lg:grid-cols-[1fr_300px]">
      <div className="space-y-2">
        <div className="flex flex-wrap gap-1.5">
          {CAMERAS.map((c) => (
            <button key={c.id} onClick={() => setCam(c.id)} className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${cam === c.id ? 'border-amber-300 bg-amber-400 text-slate-900' : 'border-white/15 bg-white/5'}`}>{c.id} {s.camOnline[c.id] ? '● Çevrimiçi' : '✖ Çevrimdışı'}</button>
          ))}
        </div>
        <div className="text-sm text-slate-300">{CAMERAS.find((c) => c.id === cam)!.name} — {CAMERAS.find((c) => c.id === cam)!.desc}</div>
        <CamCanvas cam={cam} live={!ev} offline={!online && !ev} mark={ev ? { x: ev.x, z: ev.z } : undefined} />
        {ev && <div className="rounded-lg border border-amber-400/40 bg-amber-950/40 p-2 text-sm"> Kayıt {fmtTime(ev.t)}: {ev.text} <Btn variant="ghost" className="ml-2 !py-0.5" onClick={() => setEvId(null)}>Canlıya Dön</Btn></div>}
        {!online && (
          <div className="rounded-lg border border-rose-400/40 bg-rose-950/40 p-2 text-sm">
            ✖ {cam} kamerası çevrimdışı (kablo arızası). Bu kameranın kapsadığı alanda kayıt alınmıyor.{' '}
            {cam === 'K3' && (s.camRepairAt != null ? <b>Onarım yolda: ~{fmtTime(s.camRepairAt)}</b> : <Btn variant="amber" className="ml-1 !py-0.5" onClick={() => s.repairCamera()}>Onarım Talebi Gönder</Btn>)}
          </div>
        )}
        <div className="text-[11px] text-slate-400">Kameralar yalnızca park alanını ve kabini görür; araç içlerini kaydetmez. Kapsam dışındaki bölgelerde (karanlık alan) olaylar kaydedilmez.</div>
      </div>
      <Card title="Kayıt Oynatma (son olaylar)">
        <div className="max-h-[52vh] space-y-1 overflow-auto">
          {events.length === 0 && <div className="text-sm text-slate-400">Bu kamerada kayıtlı olay yok.</div>}
          {events.map((e) => (
            <button key={e.id} onClick={() => setEvId(e.id)} className={`w-full rounded-lg border px-2 py-1.5 text-left text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${evId === e.id ? 'border-amber-300 bg-amber-400/10' : 'border-white/10 bg-white/5'}`}>
              <span className="mr-1.5 font-mono text-amber-300">{fmtTime(e.t)}</span>{e.text}
            </button>
          ))}
        </div>
      </Card>
    </div>
  )
}

function LostTab() {
  const s = useGame()
  return (
    <Card title="Kayıp Eşya Kayıtları">
      {s.lost.length === 0 ? <div className="text-sm text-slate-400">Kayıtlı kayıp eşya yok. Açıkta unutulan eşyaları aracı park ettikten sonra fark edebilirsiniz.</div> : (
        <div className="overflow-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase text-slate-400"><tr><th className="p-1.5">Park Yeri</th><th>Bulunma</th><th>Eşya</th><th>Bulunduğu yer</th><th>Kaydeden</th><th>Raf</th><th>Durum</th></tr></thead>
            <tbody>
              {s.lost.map((l) => (
                <tr key={l.id} className="border-t border-white/10">
                  <td className="p-1.5 font-bold">{l.spaceNo}</td><td>{fmtTime(l.foundAt)}</td><td>{l.desc}</td><td>{l.where}</td><td>{l.by}</td><td>{l.shelf}</td>
                  <td>{l.returned ? <span className="text-emerald-300">✔ Teslim edildi ({fmtTime(l.returnedAt!)})</span> : <span className="text-amber-300">◔ Emanette</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="mt-2 text-xs text-slate-400">İade, müşteri araç teslimi sırasında "Eşyayı Teslim Et" ile yapılır.</div>
    </Card>
  )
}

function PaymentsTab() {
  const s = useGame()
  const [r, setR] = useState<Receipt | null>(s.receipts[s.receipts.length - 1] ?? null)
  const net = s.ledger.filter((l) => l.player).reduce((a, b) => a + b.amount, 0)
  return (
    <div className="grid gap-3 lg:grid-cols-[1fr_300px]">
      <div className="space-y-3">
        <Card title="Fişler">
          {s.receipts.length === 0 ? <div className="text-sm text-slate-400">Henüz fiş kesilmedi.</div> : s.receipts.map((x) => (
            <button key={x.no} onClick={() => setR(x)} className="flex w-full justify-between border-t border-white/5 py-1.5 text-left text-sm first:border-0 hover:bg-white/5"><span>{x.no} · Park Yeri {x.spaceNo} · {x.name}</span><span>{fmtDur(x.duration)} · <b>{tl(x.total)}</b> · {x.method}</span></button>
          ))}
        </Card>
        <Card title="Gelir–Gider Defteri (neden kazandın / kaybettin)">
          {s.ledger.length === 0 ? <div className="text-sm text-slate-400">Kayıt yok.</div> : s.ledger.map((l, i) => (
            <div key={i} className="flex justify-between border-t border-white/5 py-1 text-sm first:border-0"><span><span className="mr-2 font-mono text-amber-300">{fmtTime(l.t)}</span>{l.label}{l.player ? '' : ' (işletme geliri)'}</span><span className={l.amount < 0 ? 'text-rose-300' : 'text-emerald-300'}>{l.amount > 0 ? '+' : ''}{tl(l.amount)}</span></div>
          ))}
          <div className="mt-2 border-t border-white/10 pt-1 text-sm font-bold">Sizin net kazancınız: {tl(net)}</div>
        </Card>
      </div>
      <Card title="Fiş Önizleme">{r ? <ReceiptPaper r={r} /> : <div className="text-sm text-slate-400">Bir fiş seçin.</div>}</Card>
    </div>
  )
}

function IncidentsTab() {
  const s = useGame()
  return (
    <Card title="Olay Raporları">
      {s.incidents.length === 0 ? <div className="text-sm text-slate-400">Henüz olay raporu yok.</div> : s.incidents.slice().reverse().map((i) => (
        <div key={i.id} className="border-t border-white/5 py-2 text-sm first:border-0">
          <div className="font-semibold"><span className="mr-2 font-mono text-amber-300">{fmtTime(i.t)}</span>[{i.kind}] {i.title}</div>
          <div className="text-xs text-slate-300">{i.text}</div>
        </div>
      ))}
      <div className="mt-2 text-xs text-slate-400">Kademeli sistem: müşteri sorusu → amir açıklaması → kayıt/kamera incelemesi → uyarı veya kesinti. Küçük hatalar kariyeri bitirmez.</div>
    </Card>
  )
}

function StaffTab() {
  const s = useGame()
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <Card title="Personel">
        <div className="space-y-1.5 text-sm">
          <div> <b>Siz</b> — Vale Görevlisi · Vardiya 12:00–22:00</div>
          <div> <b>Tuncay Özkan</b> — Vardiya Amiri (uzaktan, telefonla)</div>
          <div> <b>Murat Çelik</b> — Güvenlik (kamera sistemi sorumlusu)</div>
        </div>
      </Card>
      <Card title="Durum">
        <div className="text-sm">İtibar: <b>{Math.round(s.reputation)}/100</b></div>
        <div className="mt-1 h-2 rounded bg-white/10"><div className="h-2 rounded bg-amber-400" style={{ width: `${s.reputation}%` }} /></div>
        <div className="mt-2 text-sm">Cüzdan: <b className="text-amber-300">{tl(s.wallet)}</b></div>
      </Card>
      <Card title="Yükseltmeler (kariyer — üretimde)">
        <ul className="space-y-1 text-sm text-slate-400"><li> Ek kamera ve K3 güvenilirliği</li><li> VIP bölümü ve ek park yerleri</li><li> Gelişmiş ödeme terminali</li><li> Kişisel araç ve garaj</li></ul>
      </Card>
      <Card title="Müşteri Profilleri (bugün)">
        <div className="space-y-0.5 text-xs text-slate-300">{CUSTOMERS.map((c) => <div key={c.id}>{c.name} — {c.role}</div>)}</div>
      </Card>
    </div>
  )
}

function SRow({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="flex items-center justify-between gap-3 border-t border-white/5 py-1.5 text-sm first:border-0"><span>{label}</span>{children}</label>
}
function SRange({ k, min, max, step }: { k: keyof Settings; min: number; max: number; step: number }) {
  const v = useGame((s) => s.settings[k]) as number
  const patch = useGame((s) => s.patchSettings)
  return <input type="range" min={min} max={max} step={step} value={v} onChange={(e) => patch({ [k]: Number(e.target.value) })} className="w-40 accent-amber-400" />
}
function SCheck({ k }: { k: keyof Settings }) {
  const v = useGame((s) => s.settings[k]) as boolean
  const patch = useGame((s) => s.patchSettings)
  return <input type="checkbox" checked={v} onChange={(e) => patch({ [k]: e.target.checked })} className="h-4 w-4 accent-amber-400" />
}
function SNum({ k, label }: { k: 'freeMinutes' | 'hourly' | 'dailyMax'; label: string }) {
  const t = useGame((s) => s.tariff)
  const set = useGame((s) => s.setTariff)
  return <SRow label={label}><input type="number" min={0} value={t[k]} onChange={(e) => set({ ...t, [k]: Math.max(0, Number(e.target.value)) })} className="w-24 rounded border border-white/20 bg-slate-800 px-2 py-1 text-right" /></SRow>
}

export function SettingsView() {
  const s = useGame()
  const st = s.settings
  const [a, setA] = useState('12:00')
  const [b, setB] = useState('13:40')
  const mins = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m }
  const dur = Math.max(0, mins(b) - mins(a))
  const res = calcFee(dur, s.tariff)
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <Card title="Tarife (yapılandırılabilir)">
        <SNum k="freeMinutes" label="Ücretsiz süre (dk.)" />
        <SNum k="hourly" label="Saatlik ücret (TL)" />
        <SNum k="dailyMax" label="Günlük tavan (TL)" />
        <div className="mt-1 text-[11px] text-slate-400">Değişiklikler yalnızca yeni açılan kayıtlara uygulanır; tarife müşteriye kayıt anında açıklanır ve kayda sabitlenir.</div>
        <div className="mt-3 rounded-lg bg-white/5 p-2.5">
          <div className="mb-1 text-xs font-bold text-amber-300">Tarife Sınaması</div>
          <div className="flex flex-wrap items-center gap-2 text-sm">Giriş <input type="time" value={a} onChange={(e) => setA(e.target.value)} className="rounded border border-white/20 bg-slate-800 px-1" /> Talep <input type="time" value={b} onChange={(e) => setB(e.target.value)} className="rounded border border-white/20 bg-slate-800 px-1" /></div>
          <div className="mt-1 text-sm">Süre: {fmtDur(dur)} · Tutar: <b className="text-amber-300">{tl(res.total)}</b> {a === '12:00' && b === '13:40' && (res.total === 200 ? <span className="text-emerald-300">✔ Örnek test 200 TL</span> : <span className="text-rose-300">✖ Örnek 200 TL vermiyor</span>)}</div>
        </div>
      </Card>
      <Card title="Grafik ve Oynanış">
        <SRow label="Kalite ön ayarı"><select value={st.quality} onChange={(e) => s.patchSettings({ quality: e.target.value as typeof st.quality })} className="rounded border border-white/20 bg-slate-800 px-2 py-1"><option value="low">Düşük</option><option value="medium">Orta</option><option value="high">Yüksek</option></select></SRow>
        <SRow label="Hava durumu"><select value={st.weather} onChange={(e) => s.patchSettings({ weather: e.target.value as typeof st.weather })} className="rounded border border-white/20 bg-slate-800 px-2 py-1"><option value="clear">Açık</option><option value="rain">Yağmurlu</option><option value="fog">Sisli</option></select></SRow>
        <SRow label="Görüş açısı"><SRange k="fov" min={55} max={100} step={1} /></SRow>
        <SRow label="Fare hassasiyeti"><SRange k="sens" min={0.3} max={2.5} step={0.1} /></SRow>
        <SRow label="Altyazı boyutu"><SRange k="subSize" min={13} max={26} step={1} /></SRow>
        <SRow label="Kamera sarsıntısını azalt"><SCheck k="calmCam" /></SRow>
      </Card>
      <Card title="Ses">
        <SRow label="Ana ses"><SRange k="volMaster" min={0} max={1} step={0.05} /></SRow>
        <SRow label="Motor / araç"><SRange k="volEngine" min={0} max={1} step={0.05} /></SRow>
        <SRow label="Arayüz ve efekt"><SRange k="volUi" min={0} max={1} step={0.05} /></SRow>
        <div className="mt-1 text-[11px] text-slate-400">Prototipte sesler kodla üretilmiştir; stüdyo sesi ve seslendirme üretim aşamasındadır.</div>
      </Card>
      <Card title="Sürüş Yardımları">
        <SRow label="Park yeri çizgisi vurgusu"><SCheck k="assistLines" /></SRow>
        <SRow label="Park sensörü göstergesi"><SCheck k="assistSensors" /></SRow>
        <SRow label="Basitleştirilmiş direksiyon"><SCheck k="assistSimple" /></SRow>
        <div className="mt-2"><Btn variant="ghost" onClick={() => s.setPanel('help')}>Öğreticiyi Yeniden Oynat</Btn></div>
      </Card>
    </div>
  )
}
