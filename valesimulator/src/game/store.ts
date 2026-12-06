import { create } from 'zustand'
import {
  CAMERAS, CUSTOMER_BY_ID, CUSTOMERS, DEFAULT_TARIFF, SPACES, SPEED_STEPS, START_CLOCK, VEHICLES, WAGE, ZONE_LABEL, BUSINESS, BUSINESS_ADDR,
  calcFee, camAt, fmtDate, fmtDur, fmtTime, tl,
  type CamId, type Damage, type Tariff, type Zone,
} from './data'

export type JobStatus = 'arriving' | 'waiting' | 'checkin' | 'parking' | 'parked' | 'requested' | 'retrieving' | 'ready' | 'payment' | 'closed'
export const STATUS_LABEL: Record<JobStatus, string> = {
  arriving: 'Araç yolda', waiting: 'Müşteri bekliyor', checkin: 'Kayıt yapılıyor', parking: 'Park ediliyor', parked: 'Dolu',
  requested: 'Araç istendi', retrieving: 'Teslime çıkarılıyor', ready: 'Araç teslime hazır', payment: 'Ödeme bekleniyor', closed: 'Kapandı',
}
export const SPACE_ICON: Record<string, string> = {
  free: '○', reserved: '◔', parking: '➜', parked: '●', requested: '⚑', retrieving: '↩', ready: '✔', payment: '₺',
}

export interface CheckIn {
  stage: 'greet' | 'requests' | 'chat' | 'tariff' | 'inspect' | 'space'
  reqIdx: number
  log: { who: 'npc' | 'me'; text: string }[]
  inspected: Zone[]
  greeted: boolean
  chatDone: boolean
}
export interface Job {
  id: string
  cid: string
  status: JobStatus
  spaceNo: number | null
  arrival: number
  requestAt: number | null
  requests: { id: string; record: string }[]
  damage: Damage[]
  shiftCost: number
  key: 'customer' | 'player' | 'hook'
  tariff: Tariff | null
  tariffExplained: boolean
  seat: number
  mirror: number
  maxKmh: number
  satisfaction: number
  reasons: string[]
  lost: 'none' | 'noticed' | 'stored' | 'returned' | 'ignored'
  dispute: 'none' | 'open' | 'resolved'
  luggageOut: boolean
  luggageIn: boolean
  informCount: number
  informedAt: number | null
  receiptNo: string | null
  parkLabel: string | null
  timeline: { t: number; text: string }[]
  ci: CheckIn
  paid: boolean
}
export interface LostItem { id: number; jobId: string; spaceNo: number | null; foundAt: number; desc: string; where: string; by: string; shelf: string; returned: boolean; returnedAt?: number }
export interface Receipt {
  no: string; jobId: string; name: string; plate: string; vehicle: string; spaceNo: number; entry: number; requestAt: number
  duration: number; hours: number; total: number; method: 'Kart' | 'Nakit'; tender?: number; change?: number; tip: number; date: string; paidAt: number
}
export interface LedgerEntry { t: number; label: string; amount: number; kind: string; player: boolean }
export interface Incident { id: number; t: number; kind: 'Çarpışma' | 'Şikayet' | 'Anlaşmazlık' | 'Kamera' | 'Kayıp Eşya' | 'Övgü'; title: string; text: string; jobId?: string; spaceNo?: number | null }
export interface CamEvent { id: number; t: number; cam: CamId | null; x: number; z: number; text: string; jobId?: string; spaceNo?: number | null; visible: boolean }
export interface Toast { id: number; text: string; kind: 'info' | 'ok' | 'warn' | 'err' }
export type Panel = null | 'computer' | 'keywall' | 'checkin' | 'payment' | 'pause' | 'lostnotice' | 'help'
export type Tab = 'Vardiya' | 'Otopark' | 'Araç Kayıtları' | 'Anahtarlar' | 'Müşteri Kuyruğu' | 'Kamera Kayıtları' | 'Kayıp Eşyalar' | 'Ödemeler' | 'Olay Raporları' | 'Personel' | 'Ayarlar'
export const TABS: Tab[] = ['Vardiya', 'Otopark', 'Araç Kayıtları', 'Anahtarlar', 'Müşteri Kuyruğu', 'Kamera Kayıtları', 'Kayıp Eşyalar', 'Ödemeler', 'Olay Raporları', 'Personel', 'Ayarlar']

export interface Settings {
  quality: 'low' | 'medium' | 'high'
  sens: number
  volMaster: number
  volEngine: number
  volUi: number
  assistLines: boolean
  assistSensors: boolean
  assistSimple: boolean
  weather: 'clear' | 'rain' | 'fog'
  subSize: number
  fov: number
  calmCam: boolean
}
export const DEFAULT_SETTINGS: Settings = {
  quality: 'medium', sens: 1, volMaster: 0.7, volEngine: 0.6, volUi: 0.7, assistLines: true, assistSensors: true, assistSimple: false,
  weather: 'clear', subSize: 16, fov: 72, calmCam: false,
}

interface Game {
  phase: 'menu' | 'playing' | 'report'
  day: number
  clock: number
  speedIdx: number
  paused: boolean
  seq: number
  worldVersion: number
  jobs: Record<string, Job>
  lost: LostItem[]
  receipts: Receipt[]
  ledger: LedgerEntry[]
  incidents: Incident[]
  camLog: CamEvent[]
  camOnline: Record<CamId, boolean>
  camRepairAt: number | null
  reputation: number
  wallet: number
  tariff: Tariff
  settings: Settings
  ui: { panel: Panel; tab: Tab; activeJob: string | null; prompt: string | null; toasts: Toast[]; camSel: CamId; hasSave: boolean; helpSeen: boolean }

  startShift: (fresh: boolean) => void
  nextDay: () => void
  toMenu: () => void
  save: () => void
  load: () => boolean
  tick: (dt: number) => void
  setPanel: (p: Panel, jobId?: string | null) => void
  setTab: (t: Tab) => void
  setSpeed: (i: number) => void
  setPaused: (b: boolean) => void
  skipToNext: () => void
  toast: (text: string, kind?: Toast['kind']) => void
  setPrompt: (p: string | null) => void
  patchSettings: (p: Partial<Settings>) => void
  setTariff: (t: Tariff) => void
  patchJob: (id: string, p: Partial<Job> | ((j: Job) => Partial<Job>)) => void
  patchCI: (id: string, p: Partial<CheckIn>) => void
  bump: (id: string, d: number, reason?: string) => void
  logJob: (id: string, text: string) => void
  say: (id: string, who: 'npc' | 'me', text: string) => void
  saveRequest: (id: string, reqId: string) => void
  recordDamage: (id: string, d: Damage) => void
  reserveSpace: (id: string, no: number | null) => boolean
  completeCheckin: (id: string) => boolean
  hangKey: (spaceNo: number, hookNo: number) => boolean
  takeKey: (hookNo: number) => boolean
  onArrivedDrop: (id: string) => void
  onParked: (id: string, score: number, label: string) => void
  onCollision: (c: { jobId: string; otherJobId?: string; kmh: number; zone: Zone; x: number; z: number; what: string }) => void
  markReady: (id: string) => void
  trackSpeed: (id: string, kmh: number) => void
  adjustSeat: (id: string, what: 'seat' | 'mirror', d: number) => void
  restoreSeat: (id: string) => void
  informCustomer: (id: string) => void
  logLost: (id: string) => void
  ignoreLost: (id: string) => void
  returnLost: (id: string) => void
  resolveDispute: (id: string, how: 'record' | 'camera' | 'apologize') => { ok: boolean; text: string }
  completePayment: (id: string, method: 'Kart' | 'Nakit', tender?: number, change?: number) => Receipt | null
  repairCamera: () => void
  endShift: () => boolean
  camEvent: (e: { x: number; z: number; text: string; jobId?: string; spaceNo?: number | null }) => void
  addIncident: (i: Omit<Incident, 'id' | 't'>) => void
}

const SAVE_KEY = 'vale-gece-vardiyasi-v1'
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

export function activeJobs(s: { jobs: Record<string, Job> }): Job[] {
  return Object.values(s.jobs).filter((j) => j.status !== 'closed')
}
export function jobBySpace(s: { jobs: Record<string, Job> }, no: number): Job | null {
  return Object.values(s.jobs).find((j) => j.spaceNo === no && j.status !== 'closed') ?? null
}
export function spaceState(job: Job | null): { key: string; label: string } {
  if (!job) return { key: 'free', label: 'Boş' }
  switch (job.status) {
    case 'checkin': case 'waiting': case 'arriving': return { key: 'reserved', label: 'Rezerve' }
    case 'parking': return { key: 'parking', label: 'Park ediliyor' }
    case 'parked': return { key: 'parked', label: 'Dolu' }
    case 'requested': return { key: 'requested', label: 'Araç istendi' }
    case 'retrieving': return { key: 'retrieving', label: 'Teslime çıkarılıyor' }
    case 'ready': return { key: 'ready', label: 'Araç teslime hazır' }
    case 'payment': return { key: 'payment', label: 'Ödeme bekleniyor' }
    default: return { key: 'free', label: 'Boş' }
  }
}
export function hookState(s: { jobs: Record<string, Job> }, no: number): 'present' | 'inUse' | 'empty' {
  const j = jobBySpace(s, no)
  if (!j) return 'empty'
  if (j.key === 'hook') return 'present'
  if (j.key === 'player') return 'inUse'
  return 'empty'
}
export function jobFee(j: Job, t: Tariff, endAt: number) {
  const dur = Math.max(0, endAt - j.arrival)
  return { dur, ...calcFee(dur, j.tariff ?? t) }
}
export function objectiveText(s: Game): string {
  const jobs = activeJobs(s)
  if (s.phase !== 'playing') return ''
  const by = (st: JobStatus) => jobs.find((j) => j.status === st)
  const nm = (j: Job) => CUSTOMER_BY_ID[j.cid].name
  let j: Job | undefined
  if ((j = by('payment') ?? by('ready'))) return `Ödemeyi tamamla: ${nm(j)} · Teslim Noktası`
  if ((j = jobs.find((x) => x.status === 'retrieving'))) return `Aracı Teslim Noktasına getir: Park Yeri ${j.spaceNo}`
  if ((j = by('requested'))) return `Anahtar duvarından ${j.spaceNo} numaralı anahtarı al (Park Yeri ${j.spaceNo})`
  if ((j = jobs.find((x) => x.status === 'parking'))) return `Aracı Park Yeri ${j.spaceNo}'ye park et`
  if (jobs.some((x) => x.key === 'player' && x.status === 'parked')) { const k = jobs.find((x) => x.key === 'player' && x.status === 'parked')!; return `${k.spaceNo} numaralı anahtarı yerine as` }
  if ((j = by('waiting') ?? by('checkin'))) return `Müşteriyi karşıla: ${nm(j)} · Karşılama Noktası`
  if (jobs.some((x) => x.key === 'player')) { const k = jobs.find((x) => x.key === 'player')!; return `${k.spaceNo} numaralı anahtarı yerine as` }
  const total = Object.keys(s.jobs).length
  if (total >= CUSTOMERS.length) return 'Tüm müşteriler tamamlandı. Vardiyayı bitirebilirsin.'
  return 'Sıradaki müşteri bekleniyor. Dilersen "Sonraki Olaya Atla" ile zamanı ilerlet.'
}

const emptyCI = (): CheckIn => ({ stage: 'greet', reqIdx: 0, log: [], inspected: [], greeted: false, chatDone: false })
const baseDay = (day: number) => ({
  day, clock: START_CLOCK, speedIdx: 1, paused: false, seq: 1, jobs: {} as Record<string, Job>, lost: [] as LostItem[], receipts: [] as Receipt[],
  ledger: [] as LedgerEntry[], incidents: [] as Incident[], camLog: [] as CamEvent[],
  camOnline: { K1: true, K2: true, K3: false, K4: true } as Record<CamId, boolean>, camRepairAt: null as number | null,
})

export const useGame = create<Game>((set, get) => {
  const addToast = (text: string, kind: Toast['kind'] = 'info') => {
    const id = Date.now() + Math.random()
    set((s) => ({ ui: { ...s.ui, toasts: [...s.ui.toasts.slice(-3), { id, text, kind }] } }))
    setTimeout(() => set((s) => ({ ui: { ...s.ui, toasts: s.ui.toasts.filter((t) => t.id !== id) } })), 5200)
  }
  const mut = (id: string, p: Partial<Job> | ((j: Job) => Partial<Job>)) =>
    set((s) => {
      const j = s.jobs[id]
      if (!j) return {}
      const patch = typeof p === 'function' ? p(j) : p
      return { jobs: { ...s.jobs, [id]: { ...j, ...patch } } }
    })
  const log = (id: string, text: string) => mut(id, (j) => ({ timeline: [...j.timeline, { t: get().clock, text }] }))
  const reason = (id: string, d: number, why?: string) =>
    mut(id, (j) => ({
      satisfaction: clamp(j.satisfaction + d, 0, 100),
      reasons: why && !j.reasons.includes((d > 0 ? '+ ' : '− ') + why) ? [...j.reasons, (d > 0 ? '+ ' : '− ') + why] : j.reasons,
    }))
  const camEv = (e: { x: number; z: number; text: string; jobId?: string; spaceNo?: number | null }) =>
    set((s) => {
      const cam = camAt(e.x, e.z)
      const visible = cam !== null && s.camOnline[cam]
      return { camLog: [...s.camLog, { id: s.seq, t: s.clock, cam, visible, ...e }], seq: s.seq + 1 }
    })
  const incident = (i: Omit<Incident, 'id' | 't'>) => set((s) => ({ incidents: [...s.incidents, { ...i, id: s.seq, t: s.clock }], seq: s.seq + 1 }))
  const ledgerAdd = (label: string, amount: number, kind: string, player: boolean) =>
    set((s) => ({ ledger: [...s.ledger, { t: s.clock, label, amount, kind, player }], wallet: player ? s.wallet + amount : s.wallet }))

  let saved = false
  try { saved = !!localStorage.getItem(SAVE_KEY) } catch { /* yok */ }

  return {
    phase: 'menu',
    ...baseDay(1),
    worldVersion: 0,
    reputation: 60,
    wallet: 0,
    tariff: DEFAULT_TARIFF,
    settings: DEFAULT_SETTINGS,
    ui: { panel: null, tab: 'Vardiya', activeJob: null, prompt: null, toasts: [], camSel: 'K1', hasSave: saved, helpSeen: false },

    startShift: (fresh) => {
      set((s) => ({
        phase: 'playing', ...baseDay(fresh ? 1 : s.day), worldVersion: s.worldVersion + 1,
        reputation: fresh ? 60 : s.reputation, wallet: fresh ? 0 : s.wallet,
        ui: { ...s.ui, panel: s.ui.helpSeen ? null : 'help', toasts: [] },
      }))
      addToast('Vardiya başladı. İlk müşteri 12:00\u2019de geliyor; kabini ve alanı gözden geçir.', 'info')
    },
    nextDay: () => get().startShift(false) as void,
    toMenu: () => set((s) => ({ phase: 'menu', ui: { ...s.ui, panel: null } })),
    save: () => {
      const s = get()
      const data = { day: s.day, clock: s.clock, seq: s.seq, jobs: s.jobs, lost: s.lost, receipts: s.receipts, ledger: s.ledger, incidents: s.incidents, camLog: s.camLog.slice(-200), camOnline: s.camOnline, camRepairAt: s.camRepairAt, reputation: s.reputation, wallet: s.wallet, tariff: s.tariff, settings: s.settings }
      try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); set((x) => ({ ui: { ...x.ui, hasSave: true } })) } catch { /* yok */ }
    },
    load: () => {
      try {
        const raw = localStorage.getItem(SAVE_KEY)
        if (!raw) return false
        const d = JSON.parse(raw)
        const jobs: Record<string, Job> = d.jobs
        for (const j of Object.values(jobs)) {
          if (j.status === 'arriving' || j.status === 'checkin') j.status = 'waiting'
          if (j.status === 'retrieving') { j.status = 'requested'; j.key = 'hook' }
          if (j.status === 'payment') j.status = 'ready'
        }
        set((s) => ({ ...d, jobs, phase: 'playing', paused: false, speedIdx: 1, worldVersion: s.worldVersion + 1, ui: { ...s.ui, panel: null, toasts: [], helpSeen: true } }))
        addToast('Kayıt yüklendi.', 'ok')
        return true
      } catch { return false }
    },
    tick: (dt) => {
      const s = get()
      if (s.phase !== 'playing' || s.paused || s.ui.panel === 'pause' || s.ui.panel === 'help') return
      const dm = dt * SPEED_STEPS[s.speedIdx]
      const clock = s.clock + dm
      let jobs = s.jobs
      let changed = false
      const toastQ: [string, Toast['kind']][] = []
      const camQ: { x: number; z: number; text: string; jobId?: string; spaceNo?: number | null }[] = []
      const ensure = () => { if (!changed) { jobs = { ...jobs }; changed = true } }
      let seq = s.seq
      // yeni müşteri
      for (const c of CUSTOMERS) {
        if (clock >= c.arrive - 14 && !Object.values(jobs).some((j) => j.cid === c.id)) {
          ensure()
          const id = `İŞ-${String(seq++).padStart(4, '0')}`
          jobs[id] = {
            id, cid: c.id, status: 'arriving', spaceNo: null, arrival: c.arrive, requestAt: null, requests: [], damage: [], shiftCost: 0, key: 'customer',
            tariff: null, tariffExplained: false, seat: 0, mirror: 0, maxKmh: 0, satisfaction: 70, reasons: [], lost: 'none', dispute: 'none', luggageOut: false, luggageIn: false,
            informCount: 0, informedAt: null, receiptNo: null, parkLabel: null, timeline: [{ t: c.arrive, text: `Araç girişe geldi (${c.plate}).` }], ci: emptyCI(), paid: false,
          }
        }
      }
      for (const j of Object.values(jobs)) {
        const c = CUSTOMER_BY_ID[j.cid]
        // araç talebi
        if (j.requestAt == null && clock >= c.request && (j.status === 'parked' || j.status === 'parking')) {
          ensure()
          const nj = { ...j, requestAt: c.request, timeline: [...j.timeline, { t: c.request, text: 'Müşteri aracını istedi.' }] }
          if (j.status === 'parked') nj.status = 'requested'
          jobs[j.id] = nj
          toastQ.push([`Park Yeri ${j.spaceNo}: Araç istendi (${fmtTime(c.request)}) — ${c.name}`, 'warn'])
          camQ.push({ x: 8, z: 14, text: `${c.name} aracını istedi (Park Yeri ${j.spaceNo}).`, jobId: j.id, spaceNo: j.spaceNo })
        }
        const cur = jobs[j.id]
        // sabırsızlık
        const waitingGreet = cur.status === 'waiting' && clock - cur.arrival > 6
        const waitingCar = ['requested', 'retrieving', 'ready'].includes(cur.status) && cur.requestAt != null && clock - cur.requestAt > 7 && (cur.informedAt == null || clock - cur.informedAt > 10)
        if (waitingGreet || waitingCar) {
          ensure()
          const f = (1.5 - c.patience) * 0.9
          const why = waitingGreet ? 'Karşılanmak için bekletildi' : 'Araç teslimi gecikti'
          jobs[j.id] = { ...cur, satisfaction: clamp(cur.satisfaction - dm * f, 0, 100), reasons: cur.reasons.includes('− ' + why) ? cur.reasons : [...cur.reasons, '− ' + why] }
        }
      }
      let camOnline = s.camOnline
      let camRepairAt = s.camRepairAt
      if (camRepairAt != null && clock >= camRepairAt) {
        camOnline = { ...camOnline, K3: true }; camRepairAt = null
        toastQ.push(['K3 kamerası onarıldı ve yeniden çevrimiçi.', 'ok'])
      }
      set({ clock, jobs: changed ? jobs : s.jobs, seq, camOnline, camRepairAt })
      toastQ.forEach(([t, k]) => addToast(t, k))
      camQ.forEach((e) => camEv(e))
    },
    setPanel: (p, jobId) => set((s) => ({ ui: { ...s.ui, panel: p, activeJob: jobId === undefined ? s.ui.activeJob : jobId, helpSeen: s.ui.helpSeen || s.ui.panel === 'help' } })),
    setTab: (t) => set((s) => ({ ui: { ...s.ui, tab: t } })),
    setSpeed: (i) => set({ speedIdx: i }),
    setPaused: (b) => set({ paused: b }),
    skipToNext: () => {
      const s = get()
      const urgent = Object.values(s.jobs).some((j) => ['waiting', 'checkin', 'parking', 'requested', 'retrieving', 'ready', 'payment'].includes(j.status))
      if (urgent) return addToast('Önce bekleyen işleri tamamla; ardından zamanı atlayabilirsin.', 'warn')
      const upcoming = CUSTOMERS.filter((c) => !Object.values(s.jobs).some((j) => j.cid === c.id) && c.arrive - 14 > s.clock).map((c) => c.arrive - 14)
      const reqs = Object.values(s.jobs).filter((j) => j.status === 'parked' && j.requestAt == null).map((j) => CUSTOMER_BY_ID[j.cid].request)
      const t = Math.min(...upcoming, ...reqs)
      if (!isFinite(t)) return addToast('Atlanacak başka olay yok.', 'info')
      set({ clock: t - 0.2 })
      addToast(`Zaman ${fmtTime(t)} civarına ilerletildi.`, 'info')
    },
    toast: addToast,
    setPrompt: (p) => { if (get().ui.prompt !== p) set((s) => ({ ui: { ...s.ui, prompt: p } })) },
    patchSettings: (p) => set((s) => ({ settings: { ...s.settings, ...p } })),
    setTariff: (t) => set({ tariff: t }),
    patchJob: mut,
    patchCI: (id, p) => mut(id, (j) => ({ ci: { ...j.ci, ...p } })),
    bump: reason,
    logJob: log,
    say: (id, who, text) => mut(id, (j) => ({ ci: { ...j.ci, log: [...j.ci.log, { who, text }] } })),
    saveRequest: (id, reqId) => {
      const j = get().jobs[id]
      const r = CUSTOMER_BY_ID[j.cid].requests.find((x) => x.id === reqId)
      if (!r || j.requests.some((x) => x.id === reqId)) return
      mut(id, { requests: [...j.requests, { id: r.id, record: r.record }] })
      log(id, `Özel istek kaydedildi: ${r.record}`)
      reason(id, 4, 'İstekleri not alındı')
    },
    recordDamage: (id, d) => {
      const j = get().jobs[id]
      if (j.damage.some((x) => x.zone === d.zone && x.type === d.type && x.source !== 'shift')) return
      mut(id, { damage: [...j.damage, d] })
      log(id, `Hasar kaydı: ${ZONE_LABEL[d.zone]} – ${d.type}${d.photo ? ' (fotoğraflı)' : ''}`)
    },
    reserveSpace: (id, no) => {
      const s = get()
      if (no !== null && jobBySpace(s, no) && jobBySpace(s, no)!.id !== id) { addToast(`Park Yeri ${no} başka bir araca ayrılmış. Boş bir yer seçin.`, 'err'); return false }
      mut(id, { spaceNo: no })
      return true
    },
    completeCheckin: (id) => {
      const s = get()
      const j = s.jobs[id]
      if (!j || j.spaceNo == null) { addToast('Önce bir park yeri seçmelisin.', 'err'); return false }
      if (!j.tariffExplained) { addToast('Araç kabul edilmeden önce tarifeyi müşteriye açıklamalısın.', 'err'); return false }
      const c = CUSTOMER_BY_ID[j.cid]
      const dup = Object.values(s.jobs).find((x) => x.id !== id && x.spaceNo === j.spaceNo && x.status !== 'closed')
      if (dup) { addToast(`Park Yeri ${j.spaceNo} zaten kullanılıyor.`, 'err'); return false }
      const no = `GF-${String(s.receipts.length + Object.values(s.jobs).filter((x) => x.receiptNo).length + 101)}`
      const missed = c.requests.filter((r) => !j.requests.some((x) => x.id === r.id))
      mut(id, { status: 'parking', key: 'player', receiptNo: no })
      log(id, `Giriş fişi ${no} verildi. Anahtar ${j.spaceNo} numaralı etiketle teslim alındı.`)
      if (missed.length) reason(id, -6, 'Özel istek kayda alınmadı')
      const anyReq = c.requests.find((r) => r.check === 'luggage')
      if (anyReq && !j.luggageOut) reason(id, -8, 'Valizler indirilmedi')
      camEv({ x: -4, z: 11, text: `Anahtar teslim alındı, Park Yeri ${j.spaceNo} atandı.`, jobId: id, spaceNo: j.spaceNo })
      get().save()
      addToast(`Park Yeri ${j.spaceNo} atandı. Anahtar sende — aracı park et, sonra ${j.spaceNo} numaralı kancaya as.`, 'ok')
      return true
    },
    hangKey: (spaceNo, hookNo) => {
      const j = jobBySpace(get(), spaceNo)
      if (!j || j.key !== 'player') { addToast('Elinde bu numaralı bir anahtar yok.', 'err'); return false }
      if (spaceNo !== hookNo) { addToast(`Bu anahtarın etiketi ${spaceNo}. ${hookNo} numaralı kancaya asılamaz.`, 'err'); return false }
      mut(j.id, { key: 'hook' })
      log(j.id, `Anahtar ${hookNo} numaralı kancaya asıldı.`)
      camEv({ x: -25, z: 6, text: `Anahtar ${hookNo} numaralı kancaya asıldı.`, jobId: j.id, spaceNo })
      addToast(`Anahtar ${hookNo} numaralı kancaya asıldı.`, 'ok')
      return true
    },
    takeKey: (hookNo) => {
      const j = jobBySpace(get(), hookNo)
      if (!j || j.key !== 'hook') { addToast('Bu kancada anahtar yok.', 'err'); return false }
      if (j.status !== 'requested') { addToast(`Park Yeri ${hookNo} için henüz araç talebi yok. Müşteri isteyince anahtarı alabilirsin.`, 'warn'); return false }
      mut(j.id, { key: 'player', status: 'retrieving' })
      log(j.id, `${hookNo} numaralı anahtar kancadan alındı.`)
      addToast(`${hookNo} numaralı anahtar alındı. Aracı Teslim Noktasına getir.`, 'ok')
      return true
    },
    onArrivedDrop: (id) => {
      const j = get().jobs[id]
      if (!j || j.status !== 'arriving') return
      const c = CUSTOMER_BY_ID[j.cid]
      mut(id, { status: 'waiting' })
      const vis = c.truth.filter((t) => t.type !== 'Kir/Çamur').map((t) => `${ZONE_LABEL[t.zone]}: ${t.type}`)
      camEv({ x: -4, z: 12, text: `${c.plate} plakalı ${VEHICLES[c.vehicleId].name} teslim noktasında durdu.${vis.length ? ' Görünür mevcut hasar: ' + vis.join(', ') + '.' : ' Belirgin hasar görünmüyor.'}`, jobId: id })
      addToast(`${c.name} (${VEHICLES[c.vehicleId].name}) karşılama noktasında bekliyor.`, 'warn')
    },
    onParked: (id, score, label) => {
      const s = get()
      const j = s.jobs[id]
      const c = CUSTOMER_BY_ID[j.cid]
      mut(id, { status: j.requestAt != null ? 'requested' : 'parked', parkLabel: label })
      log(id, `Park edildi: Park Yeri ${j.spaceNo} (${label}).`)
      reason(id, (score - 65) / 8, score >= 80 ? 'Özenli park' : score < 60 ? 'Özensiz park' : undefined)
      const sp = SPACES.find((x) => x.no === j.spaceNo)!
      camEv({ x: sp.cx, z: sp.cz, text: `Park Yeri ${j.spaceNo}: ${c.plate} park edildi (${label}).`, jobId: id, spaceNo: j.spaceNo })
      if (c.lostItem && j.lost === 'none') {
        mut(id, { lost: 'noticed' })
        set((x) => ({ ui: { ...x.ui, panel: 'lostnotice', activeJob: id } }))
      }
      if (j.requestAt != null) addToast(`Müşteri aracını çoktan istedi! Park Yeri ${j.spaceNo}.`, 'warn')
    },
    onCollision: ({ jobId, otherJobId, kmh, zone, x, z, what }) => {
      const s = get()
      const j = s.jobs[jobId]
      if (!j) return
      const spec = VEHICLES[CUSTOMER_BY_ID[j.cid].vehicleId]
      const sev = clamp(kmh / 18, 0.15, 1)
      const cost = Math.max(100, Math.round((spec.partCost * sev * 0.12) / 50) * 50)
      const type = kmh > 9 ? 'Ezik' : 'Çizik'
      mut(jobId, (q) => ({ damage: [...q.damage, { zone, type, source: 'shift', photo: false, note: `${what}, ${Math.round(kmh)} km/s` }], shiftCost: q.shiftCost + cost }))
      reason(jobId, -(8 + sev * 22), 'Araç vardiya sırasında hasar gördü')
      log(jobId, `Çarpışma: ${ZONE_LABEL[zone]} – ${type} (${what}).`)
      camEv({ x, z, text: `Çarpışma: ${CUSTOMER_BY_ID[j.cid].plate} (${what}), ~${Math.round(kmh)} km/s.`, jobId, spaceNo: j.spaceNo })
      const cam = camAt(x, z)
      const ev = cam && get().camOnline[cam] ? `${cam} kamerasında kayıt mevcut.` : 'Olay anı hiçbir kamera tarafından kaydedilmedi (kör nokta veya çevrimdışı kamera).'
      incident({ kind: 'Çarpışma', title: `Çarpışma — ${spec.name}`, text: `${what}. Bölge: ${ZONE_LABEL[zone]}. Tahmini onarım: ${tl(cost)}. ${ev}`, jobId, spaceNo: j.spaceNo })
      addToast(`Çarpışma! ${ZONE_LABEL[zone]} – ${type}. Tahmini onarım ${tl(cost)}.`, 'err')
      if (otherJobId && s.jobs[otherJobId]) {
        const oj = s.jobs[otherJobId]
        const ospec = VEHICLES[CUSTOMER_BY_ID[oj.cid].vehicleId]
        const oc = Math.max(100, Math.round((ospec.partCost * sev * 0.12) / 50) * 50)
        mut(otherJobId, (q) => ({ damage: [...q.damage, { zone: 'left', type, source: 'shift', photo: false, note: 'Park halindeyken çarpıldı' }], shiftCost: q.shiftCost + oc }))
        reason(otherJobId, -(10 + sev * 20), 'Park halindeki araca çarpıldı')
        incident({ kind: 'Çarpışma', title: `Park halindeki araca çarpma — ${ospec.name}`, text: `Park Yeri ${oj.spaceNo} aracı hasar aldı. Tahmini onarım: ${tl(oc)}.`, jobId: otherJobId, spaceNo: oj.spaceNo })
      }
    },
    markReady: (id) => {
      const j = get().jobs[id]
      const c = CUSTOMER_BY_ID[j.cid]
      mut(id, { status: 'ready', dispute: c.dispute && j.dispute === 'none' ? 'open' : j.dispute })
      log(id, 'Araç teslim noktasına getirildi.')
      camEv({ x: 5, z: 11, text: `${c.plate} teslim noktasına getirildi.`, jobId: id, spaceNo: j.spaceNo })
      addToast(`Park Yeri ${j.spaceNo}: Araç teslime hazır. Müşteriyle ödemeyi tamamla.`, 'ok')
    },
    trackSpeed: (id, kmh) => { const j = get().jobs[id]; if (j && kmh > j.maxKmh + 0.5) mut(id, { maxKmh: kmh }) },
    adjustSeat: (id, what, d) => {
      const j = get().jobs[id]
      if (!j) return
      mut(id, what === 'seat' ? { seat: clamp(j.seat + d, -4, 4) } : { mirror: clamp(j.mirror + d, -5, 5) })
      if (j.requests.some((r) => r.id === 'seat')) addToast('Uyarı: Müşteri koltuk ve ayna ayarlarına dokunulmamasını istemişti. R ile eski haline getirebilirsin.', 'warn')
    },
    restoreSeat: (id) => { mut(id, { seat: 0, mirror: 0 }); addToast('Koltuk ve ayna ayarları müşterinin ayarına döndürüldü.', 'ok') },
    informCustomer: (id) => {
      const j = get().jobs[id]
      const c = CUSTOMER_BY_ID[j.cid]
      mut(id, { informCount: j.informCount + 1, informedAt: get().clock })
      reason(id, 5, 'Müşteri bilgilendirildi')
      log(id, 'Müşteriye durum bilgisi verildi.')
      addToast(`${c.name}: "${j.status === 'parked' ? 'Aracınız güvende, numaralı park yerinde.' : 'Teşekkürler, bekliyorum.'}"`, 'ok')
    },
    logLost: (id) => {
      const s = get()
      const j = s.jobs[id]
      const c = CUSTOMER_BY_ID[j.cid]
      if (!c.lostItem) return
      const n = s.lost.length + 1
      const item: LostItem = { id: n, jobId: id, spaceNo: j.spaceNo, foundAt: s.clock, desc: c.lostItem.name, where: c.lostItem.where, by: 'Vardiya görevlisi (siz)', shelf: `Raf A-${n}`, returned: false }
      set({ lost: [...s.lost, item] })
      mut(id, { lost: 'stored' })
      log(id, `Kayıp eşya kaydı açıldı: ${c.lostItem.name}.`)
      incident({ kind: 'Kayıp Eşya', title: `Kayıp eşya kaydı — Park Yeri ${j.spaceNo}`, text: `${c.lostItem.name} (${c.lostItem.where}) ${item.shelf} rafına konuldu.`, jobId: id, spaceNo: j.spaceNo })
      addToast(`Eşya kaydedildi ve ${item.shelf} rafına konuldu.`, 'ok')
      get().save()
    },
    ignoreLost: (id) => { mut(id, { lost: 'ignored' }); addToast('Eşya kayıt altına alınmadı. Müşteri sorarsa kanıtlayamazsınız.', 'warn') },
    returnLost: (id) => {
      const s = get()
      const j = s.jobs[id]
      const wasStored = j.lost === 'stored'
      set({ lost: s.lost.map((l) => (l.jobId === id ? { ...l, returned: true, returnedAt: s.clock } : l)) })
      mut(id, { lost: 'returned' })
      if (wasStored) reason(id, 12, 'Kayıp eşya düzgün teslim edildi')
      else reason(id, -6, 'Eşya kayıt altına alınmadan teslim edildi')
      log(id, 'Kayıp eşya müşteriye teslim edildi.')
      addToast('Eşya müşteriye teslim edildi.', 'ok')
    },
    resolveDispute: (id, how) => {
      const s = get()
      const j = s.jobs[id]
      const c = CUSTOMER_BY_ID[j.cid]
      const d = c.dispute!
      const done = (text: string) => { mut(id, { dispute: 'resolved' }); log(id, text); return { ok: true, text } }
      if (how === 'record') {
        const rec = j.damage.find((x) => x.zone === d.zone && x.source !== 'shift')
        if (!rec) { reason(id, -4, 'İddia kayıtla kanıtlanamadı'); return { ok: false, text: 'Giriş kaydında bu bölgede hasar görünmüyor. Kayıtla kanıtlanamıyor; kamera kaydını inceleyin.' } }
        reason(id, rec.photo ? 14 : 9, 'Giriş kaydı ile açıklandı')
        incident({ kind: 'Anlaşmazlık', title: `Anlaşmazlık çözüldü — Park Yeri ${j.spaceNo}`, text: `${ZONE_LABEL[d.zone]} hasarı giriş kaydında${rec.photo ? ' ve fotoğraflarda' : ''} mevcut. Müşteri ikna oldu.`, jobId: id, spaceNo: j.spaceNo })
        return done(`Giriş kaydı gösterildi: ${ZONE_LABEL[d.zone]} – ${rec.type} teslimde mevcuttu.`)
      }
      if (how === 'camera') {
        const ev = s.camLog.find((e) => e.jobId === id && e.cam === 'K1' && e.visible && e.text.includes(ZONE_LABEL[d.zone]))
        if (!ev) return { ok: false, text: 'İlgili kamera kaydı bulunamadı veya kamera çevrimdışıydı.' }
        reason(id, 8, 'Kamera kaydı ile açıklandı')
        incident({ kind: 'Anlaşmazlık', title: `Anlaşmazlık çözüldü — Park Yeri ${j.spaceNo}`, text: `K1 kaydı (${fmtTime(ev.t)}): ${ev.text}`, jobId: id, spaceNo: j.spaceNo })
        return done(`K1 kamera kaydı (${fmtTime(ev.t)}) hasarın girişte zaten var olduğunu gösteriyor.`)
      }
      ledgerAdd(`Tazminat — Park Yeri ${j.spaceNo} (${ZONE_LABEL[d.zone]})`, -150, 'tazminat', true)
      reason(id, 2, 'Hizmet telafisi yapıldı')
      incident({ kind: 'Anlaşmazlık', title: `Tazminat ödendi — Park Yeri ${j.spaceNo}`, text: 'Kanıt aranmadan 150 TL tazminat ödendi. Çizik giriş kaydında yoktu.', jobId: id, spaceNo: j.spaceNo })
      return done('Özür dilendi ve 150 TL telafi yapıldı.')
    },
    completePayment: (id, method, tender, change) => {
      const s = get()
      const j = s.jobs[id]
      if (!j || j.requestAt == null || j.spaceNo == null) return null
      const c = CUSTOMER_BY_ID[j.cid]
      const spec = VEHICLES[c.vehicleId]
      const fee = jobFee(j, s.tariff, j.requestAt)
      // sözü verilen isteklerin kontrolü
      let sat = j.satisfaction
      const why: string[] = [...j.reasons]
      const pen = (d: number, t: string) => { sat = clamp(sat + d, 0, 100); why.push('− ' + t) }
      for (const r of c.requests) {
        if (r.check === 'seatMirror' && (j.seat !== 0 || j.mirror !== 0)) pen(-20, 'Koltuk/ayna ayarı bozuldu')
        if (r.check === 'speed' && j.maxKmh > 20.5) pen(-22, `Otopark hız sınırı aşıldı (${Math.round(j.maxKmh)} km/s)`)
        if (r.check === 'luggage' && !j.luggageIn) pen(-8, 'Valizler bagaja yerleştirilmedi')
        if (r.check === 'inform' && j.informCount === 0) pen(-15, 'Park sonrası bilgilendirme yapılmadı')
      }
      if (j.informCount > 0 && c.id === 'selin') { sat = clamp(sat + 4, 0, 100) }
      const tip = sat >= 85 ? Math.max(10, Math.round((fee.total * 0.15 * (0.5 + c.tipBase)) / 5) * 5) : sat >= 70 ? Math.round((fee.total * 0.05 * (0.5 + c.tipBase)) / 5) * 5 : 0
      const no = `FİŞ-${String(1000 + s.receipts.length + 1)}`
      const rec: Receipt = { no, jobId: id, name: c.name, plate: c.plate, vehicle: spec.name, spaceNo: j.spaceNo, entry: j.arrival, requestAt: j.requestAt, duration: fee.dur, hours: fee.hours, total: fee.total, method, tender, change, tip, date: fmtDate(s.day), paidAt: s.clock }
      set({ receipts: [...s.receipts, rec] })
      ledgerAdd(`Otopark ücreti — Park Yeri ${j.spaceNo} (${method})`, fee.total, 'ücret', false)
      if (tip > 0) ledgerAdd(`Bahşiş — ${c.name}`, tip, 'bahşiş', true)
      if (j.shiftCost > 0) ledgerAdd(`Hasar bedeli — Park Yeri ${j.spaceNo}`, -j.shiftCost, 'hasar', true)
      mut(id, { status: 'closed', paid: true, key: 'customer', satisfaction: sat, reasons: why })
      log(id, `Ödeme alındı (${method}) ${tl(fee.total)}. Kayıt kapandı.`)
      const rep = clamp(s.reputation + (sat - 62) / 10, 0, 100)
      set({ reputation: rep })
      if (sat < 45) incident({ kind: 'Şikayet', title: `Müşteri şikayeti — ${c.name}`, text: `${c.grumble} (Park Yeri ${j.spaceNo}). Etkenler: ${why.filter((x) => x.startsWith('−')).join('; ') || 'belirtilmedi'}.`, jobId: id, spaceNo: j.spaceNo })
      else if (sat >= 85) incident({ kind: 'Övgü', title: `Olumlu yorum — ${c.name}`, text: c.thanks, jobId: id, spaceNo: j.spaceNo })
      camEv({ x: 5, z: 11, text: `Teslim tamamlandı, Park Yeri ${j.spaceNo} boşaldı.`, jobId: id, spaceNo: j.spaceNo })
      get().save()
      return rec
    },
    repairCamera: () => {
      const s = get()
      if (s.camOnline.K3 || s.camRepairAt != null) return
      set({ camRepairAt: s.clock + 25 })
      addToast('K3 kamerası için onarım talebi gönderildi. Tahmini süre: 25 dk.', 'ok')
    },
    endShift: () => {
      const s = get()
      if (Object.keys(s.jobs).length < CUSTOMERS.length || Object.values(s.jobs).some((j) => j.status !== 'closed')) {
        addToast('Vardiya bitirilemez: tüm müşteriler gelip kayıtları kapanmalı.', 'err')
        return false
      }
      ledgerAdd('Vardiya maaşı', WAGE, 'maaş', true)
      get().save()
      set({ phase: 'report', paused: true, ui: { ...get().ui, panel: null } })
      return true
    },
    camEvent: camEv,
    addIncident: incident,
  }
})

// Yardımcı: sınama için tarife örneği
export const SELF_TEST = () => {
  const r = calcFee(100, DEFAULT_TARIFF)
  return { dur: fmtDur(100), total: tl(r.total), ok: r.total === 200 }
}
export { CAMERAS, BUSINESS, BUSINESS_ADDR }
