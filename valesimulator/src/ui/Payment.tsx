import { useEffect, useRef, useState } from 'react'
import { CUSTOMER_BY_ID, VEHICLES, ZONE_LABEL, fmtDate, fmtDur, fmtTime, tl } from '../game/data'
import { jobFee, useGame } from '../game/store'
import { sfx } from '../game/audio'
import { Btn, Card, ModalShell, Portrait, ReceiptPaper, moodOf, type ReceiptView } from './common'

type Step = 'review' | 'method' | 'cash' | 'card' | 'receipt'
type CardState = 'ready' | 'reading' | 'connecting' | 'approved' | 'declined'
const BILLS = [5, 10, 20, 50, 100, 200, 500]
const NOTES = [100, 50, 20, 10, 5, 1]

export default function Payment() {
  const s = useGame()
  const id = s.ui.activeJob!
  const job = s.jobs[id]
  const [step, setStep] = useState<Step>('review')
  const [method, setMethod] = useState<'Kart' | 'Nakit'>('Kart')
  const [change, setChange] = useState<number[]>([])
  const [cardState, setCardState] = useState<CardState>('ready')
  const [attempts, setAttempts] = useState(0)
  const [printed, setPrinted] = useState(false)
  const [dispText, setDispText] = useState('')
  const timers = useRef<number[]>([])
  const jobRef = useRef(job)
  jobRef.current = job
  useEffect(() => () => {
    timers.current.forEach(clearTimeout)
    const j = useGame.getState().jobs[id]
    if (j && j.status === 'payment') useGame.getState().patchJob(id, { status: 'ready' })
  }, [id])
  if (!job || job.requestAt == null) return null
  const c = CUSTOMER_BY_ID[job.cid]
  const spec = VEHICLES[c.vehicleId]
  const fee = jobFee(job, s.tariff, job.requestAt)
  const t = job.tariff ?? s.tariff
  const m = moodOf(job.satisfaction)
  const close = () => s.setPanel(null)
  const luggageReq = c.requests.find((r) => r.check === 'luggage')
  const seatReq = job.requests.some((r) => r.id === 'seat') || c.requests.some((r) => r.check === 'seatMirror')
  const seatBroken = job.seat !== 0 || job.mirror !== 0
  const lostPending = job.lost === 'stored' || job.lost === 'ignored' || job.lost === 'noticed'
  const disputeOpen = job.dispute === 'open'
  const blocked = (!!luggageReq && !job.luggageIn) || lostPending || disputeOpen
  const base = BILLS.find((b) => b >= fee.total) ?? Math.ceil(fee.total / 100) * 100
  const nextBill = BILLS.find((b) => b > base) ?? base + 100
  const tender = fee.total === 0 ? 0 : ['hulya', 'cem', 'jonas'].includes(c.id) ? nextBill : base
  const needChange = tender - fee.total
  const given = change.reduce((a, b) => a + b, 0)
  const preview: ReceiptView = { no: job.receiptNo ? job.receiptNo.replace('GF', 'FİŞ') : 'FİŞ-—', name: c.name, plate: c.plate, vehicle: spec.name, spaceNo: job.spaceNo!, entry: job.arrival, requestAt: job.requestAt, duration: fee.dur, hours: fee.hours, total: fee.total, method, tender: method === 'Nakit' ? tender : undefined, change: method === 'Nakit' ? needChange : undefined, date: fmtDate(s.day) }

  const startCard = () => {
    setCardState('reading'); sfx.terminal()
    timers.current.push(window.setTimeout(() => { setCardState('connecting'); sfx.terminal() }, 1300))
    timers.current.push(window.setTimeout(() => {
      const fail = c.cardFail && attempts === 0
      setAttempts((a) => a + 1)
      if (fail) { setCardState('declined'); sfx.err() } else { setCardState('approved'); sfx.approve() }
    }, 2700))
  }
  const finalize = () => {
    const rec = s.completePayment(id, method, method === 'Nakit' ? tender : undefined, method === 'Nakit' ? needChange : undefined)
    if (rec) {
      const j2 = useGame.getState().jobs[id]
      const mood = j2.satisfaction
      s.toast(`${c.name}: "${mood >= 70 ? c.thanks : c.grumble}"`, mood >= 70 ? 'ok' : 'warn')
      s.toast(rec.tip > 0 ? `Bahşiş: ${tl(rec.tip)}` : 'Bu ziyarette bahşiş bırakılmadı.', rec.tip > 0 ? 'ok' : 'info')
      sfx.ok()
    }
    close()
  }

  const Check = ({ ok, children }: { ok: boolean; children: React.ReactNode }) => (
    <div className={`flex items-start gap-2 text-sm ${ok ? 'text-emerald-300' : 'text-amber-300'}`}><span>{ok ? '✔' : '⚠'}</span><div>{children}</div></div>
  )

  return (
    <ModalShell title="Ödemeyi Tamamla" sub={`${c.name} · ${spec.name} · ${c.plate} · Park Yeri ${job.spaceNo}`} onClose={close} wide>
      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="space-y-3">
          {step === 'review' && (
            <>
              <Card title="Hesap">
                <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-4">
                  <div><div className="text-xs text-slate-400">Giriş</div><div className="text-lg font-bold">{fmtTime(job.arrival)}</div></div>
                  <div><div className="text-xs text-slate-400">Araç talebi</div><div className="text-lg font-bold">{fmtTime(job.requestAt)}</div></div>
                  <div><div className="text-xs text-slate-400">Süre</div><div className="text-lg font-bold">{fmtDur(fee.dur)}</div></div>
                  <div><div className="text-xs text-slate-400">Tutar</div><div className="text-lg font-bold text-amber-300">{tl(fee.total)}</div></div>
                </div>
                <div className="mt-2 text-xs text-slate-300">Hesap: {fee.hours} başlanmış saat × {tl(t.hourly)} (ilk {t.freeMinutes} dk. ücretsiz, günlük tavan {tl(t.dailyMax)}). Süre, müşterinin aracı istediği ({fmtTime(job.requestAt)}) âna kadar hesaplandı; vale gecikmesi ücrete yansımadı.</div>
              </Card>
              <Card title="Teslim Kontrolü">
                <div className="space-y-1.5">
                  <Check ok={job.shiftCost === 0}>{job.shiftCost === 0 ? 'Vardiya sırasında araçta yeni hasar oluşmadı.' : `Vardiya sırasında oluşan hasar: ${job.damage.filter((d) => d.source === 'shift').map((d) => `${ZONE_LABEL[d.zone]} (${d.type})`).join(', ')}. Onarım bedeli ${tl(job.shiftCost)} maaşınızdan düşülecek.`}</Check>
                  {seatReq && <Check ok={!seatBroken}>{!seatBroken ? 'Koltuk ve ayna ayarları müşterinin bıraktığı gibi.' : 'Koltuk/ayna ayarı değişmiş! Müşteri fark edecek (araç içinde R tuşuyla geri alınabilirdi).'}</Check>}
                  {luggageReq && (
                    <Check ok={job.luggageIn}>
                      {job.luggageIn ? 'Valizler bagaja yerleştirildi.' : <span className="flex flex-wrap items-center gap-2">Valizler henüz bagaja yerleştirilmedi. <Btn variant="ghost" onClick={() => { s.patchJob(id, { luggageIn: true }); s.logJob(id, 'Valizler bagaja yerleştirildi.'); sfx.ok() }}> Valizleri Bagaja Yerleştir</Btn></span>}
                    </Check>
                  )}
                  {c.lostItem && (
                    <Check ok={job.lost === 'returned'}>
                      {job.lost === 'returned' ? 'Kayıp eşya müşteriye teslim edildi.' : (
                        <span className="flex flex-wrap items-center gap-2">
                          Müşteri soruyor: "{c.lostItem.name} araçta mıydı?"
                          <Btn variant="ghost" disabled={job.lost === 'none'} onClick={() => s.returnLost(id)}> Eşyayı Teslim Et ({job.lost === 'stored' ? 'kayıtlı' : 'kayıt dışı'})</Btn>
                        </span>
                      )}
                    </Check>
                  )}
                  {c.dispute && job.dispute !== 'none' && (
                    <div className={`rounded-lg border p-2.5 text-sm ${disputeOpen ? 'border-rose-400/50 bg-rose-950/40' : 'border-emerald-400/40 bg-emerald-950/30'}`}>
                      {disputeOpen ? (
                        <>
                          <div className="font-semibold text-rose-200">{c.name}: "{c.dispute.line}"</div>
                          <div className="mb-2 text-xs text-slate-300">Kanıtla yanıt verin, ya da telafi önerin. Kanıtsız suçlama kabul etmeyin; ama kanıtınız yoksa dürüst olun.</div>
                          <div className="flex flex-wrap gap-2">
                            <Btn variant="ghost" onClick={() => setDispText(s.resolveDispute(id, 'record').text)}> Giriş Kaydını Göster</Btn>
                            <Btn variant="ghost" onClick={() => setDispText(s.resolveDispute(id, 'camera').text)}> Kamera Kaydını İncele</Btn>
                            <Btn variant="amber" onClick={() => setDispText(s.resolveDispute(id, 'apologize').text)}> Özür Dile, 150 TL Telafi Et</Btn>
                          </div>
                          {dispText && <div className="mt-2 text-xs text-amber-200">{dispText}</div>}
                        </>
                      ) : <span className="text-emerald-300">✔ Anlaşmazlık çözüldü. {dispText}</span>}
                    </div>
                  )}
                </div>
              </Card>
              <div className="flex justify-end"><Btn variant="amber" disabled={blocked} onClick={() => setStep('method')}>Ödeme Yöntemine Geç →</Btn></div>
              {blocked && <div className="text-right text-xs text-amber-300">Devam etmek için yukarıdaki açık maddeleri tamamlayın.</div>}
            </>
          )}
          {step === 'method' && (
            <Card title="Ödeme Yöntemi">
              <div className="mb-3 text-2xl font-bold">Toplam: <span className="text-amber-300">{tl(fee.total)}</span></div>
              <div className="mb-2 text-sm text-slate-300">{c.name} nasıl ödemek istiyor?</div>
              <div className="flex gap-3">
                <Btn variant="primary" className="flex-1 py-5 text-lg" onClick={() => { setMethod('Kart'); setStep('card'); setCardState('ready') }}> Kart</Btn>
                <Btn variant="ok" className="flex-1 py-5 text-lg" onClick={() => { setMethod('Nakit'); setStep('cash') }}> Nakit</Btn>
              </div>
            </Card>
          )}
          {step === 'cash' && (
            <Card title="Nakit Ödeme">
              <div className="text-sm">Tutar: <b>{tl(fee.total)}</b> · Müşterinin verdiği: <b className="text-amber-300">{tl(tender)}</b></div>
              <div className="mt-1 text-lg font-bold">Para üstü: {tl(needChange)}</div>
              {needChange > 0 ? (
                <>
                  <div className="mt-2 flex flex-wrap gap-2">{NOTES.map((n) => <Btn key={n} variant="ghost" onClick={() => setChange([...change, n])}>+ {n} TL</Btn>)}<Btn variant="danger" onClick={() => setChange([])}>Sıfırla</Btn></div>
                  <div className="mt-2 text-sm">Verilecek: <b className={given === needChange ? 'text-emerald-300' : given > needChange ? 'text-rose-300' : 'text-amber-300'}>{tl(given)}</b> {change.length > 0 && <span className="text-slate-400">({change.join(' + ')})</span>}</div>
                  <div className="mt-3 flex justify-end"><Btn variant="ok" onClick={() => { if (given === needChange) { sfx.ok(); setStep('receipt') } else { sfx.err(); s.toast(given > needChange ? `Fazla verdiniz. Doğru para üstü: ${tl(needChange)}.` : `Eksik verdiniz. Doğru para üstü: ${tl(needChange)}.`, 'err') } }}>Para Üstünü Ver</Btn></div>
                </>
              ) : (
                <div className="mt-3 flex justify-end"><Btn variant="ok" onClick={() => { sfx.ok(); setStep('receipt') }}>Para Üstü Yok — Tahsil Et</Btn></div>
              )}
            </Card>
          )}
          {step === 'card' && (
            <Card title="Ödeme Terminali">
              <div className="mx-auto w-72 rounded-2xl border-4 border-slate-600 bg-slate-800 p-4 shadow-xl">
                <div className="mb-3 rounded-lg bg-[#0f2a1a] p-3 text-center font-mono text-green-300">
                  <div className="text-2xl font-bold">{tl(fee.total)}</div>
                  <div className="mt-1 min-h-10 text-sm">
                    {cardState === 'ready' && 'Kartınızı yaklaştırın'}
                    {cardState === 'reading' && <span className="animate-pulse">Kart okunuyor…</span>}
                    {cardState === 'connecting' && <span className="animate-pulse">Bankaya bağlanıyor…</span>}
                    {cardState === 'approved' && <span className="font-bold text-emerald-300">✔ ONAYLANDI</span>}
                    {cardState === 'declined' && <span className="font-bold text-rose-400">✖ RED — Limit yetersiz</span>}
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-1.5">{'123456789*0#'.split('').map((k) => <div key={k} className="rounded bg-slate-700 py-1.5 text-center text-sm font-bold text-slate-300">{k}</div>)}</div>
              </div>
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                {(cardState === 'ready' || cardState === 'declined') && <Btn variant="primary" onClick={startCard}>{cardState === 'declined' ? 'Tekrar Dene' : 'Terminali Müşteriye Uzat'}</Btn>}
                {cardState === 'declined' && <Btn variant="ok" onClick={() => { setMethod('Nakit'); setStep('cash') }}>Nakit Öde</Btn>}
                {cardState === 'approved' && <Btn variant="ok" onClick={() => setStep('receipt')}>Devam →</Btn>}
              </div>
              {cardState === 'declined' && <div className="mt-2 text-center text-xs text-amber-200">Kart reddedildi. Müşteri tekrar deneyebilir ya da nakit ödeyebilir.</div>}
              <div className="mt-2 text-center text-[11px] text-slate-400">Tüm ödemeler oyun içi kurgudur; gerçek bir banka bağlantısı yoktur.</div>
            </Card>
          )}
          {step === 'receipt' && (
            <Card title="Fiş">
              {!printed ? (
                <div className="text-center"><div className="mb-3 text-sm">Ödeme alındı ({method}). Müşteriye fiş verin.</div><Btn variant="amber" onClick={() => { setPrinted(true); sfx.print() }}> Fiş Yazdır</Btn></div>
              ) : (
                <div className="space-y-3 overflow-hidden"><ReceiptPaper r={preview} printing /><div className="text-center"><Btn variant="ok" onClick={finalize}>İşlemi Kapat · Anahtarı Müşteriye Ver</Btn></div></div>
              )}
            </Card>
          )}
        </div>
        <div className="space-y-3">
          <Card><div className="flex gap-3"><Portrait look={c.look} size={80} /><div className="text-sm"><div className="font-bold">{c.name}</div><div className="text-xs text-slate-300">{c.role}</div><div className={`mt-1 text-xs font-semibold ${m.cls}`}>{m.icon} {m.label}</div></div></div></Card>
          <Card title="Kayıtlı Notlar">
            {job.requests.length === 0 && <div className="text-xs text-slate-400">Kayıtlı özel istek yok.</div>}
            {job.requests.map((r) => <div key={r.id} className="text-xs">• {r.record}</div>)}
            <div className="mt-1 text-xs text-slate-400">Giriş fişi: {job.receiptNo}</div>
          </Card>
          <div className="text-xs text-slate-400">Hatırlatma: Sistem tarifesi sadece tavan ve süreye göre işler; ücret yerden bağımsızdır.</div>
        </div>
      </div>
    </ModalShell>
  )
}
