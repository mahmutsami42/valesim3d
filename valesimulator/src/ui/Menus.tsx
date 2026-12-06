import { CUSTOMERS, CUSTOMER_BY_ID, START_CLOCK, VEHICLES, fmtDate, fmtDur, fmtTime, tl } from '../game/data'
import { useGame } from '../game/store'
import { engineRef } from './GameCanvas'
import { Btn, Card, ModalShell } from './common'
import { SettingsView } from './Computer'
import { sfx } from '../game/audio'
import { useState } from 'react'

export function MainMenu() {
  const s = useGame()
  const [showHelp, setShowHelp] = useState(false)
  return (
    <div className="absolute inset-0 z-20 flex items-center bg-gradient-to-r from-black/85 via-black/55 to-transparent p-6 md:p-14">
      <div className="max-w-xl">
        <div className="mb-2 inline-block rounded border border-amber-300/50 px-2 py-0.5 text-xs font-bold uppercase tracking-[0.3em] text-amber-300">Dikey Dilim Prototipi</div>
        <h1 className="text-5xl font-black leading-none tracking-tight text-white md:text-7xl">VALE<span className="text-amber-400">:</span><br />GECE VARDİYASI</h1>
        <p className="mt-4 text-lg text-slate-200">Gazi Vale &amp; Otopark'ta çalış. Müşterileri karşıla, araçları kaydet, numaralı yerlere park et, anahtarları asıp geri teslim et ve ödemeyi tamamla.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Btn variant="amber" className="!px-6 !py-3 text-lg" autoFocus onClick={() => { sfx.ok(); s.startShift(true) }}>Vardiyayı Başlat</Btn>
          {s.ui.hasSave && <Btn variant="primary" className="!px-6 !py-3 text-lg" onClick={() => s.load()}>Kayıtlı Oyuna Devam Et</Btn>}
          <Btn variant="ghost" className="!px-6 !py-3 text-lg" onClick={() => setShowHelp(true)}>Nasıl Oynanır</Btn>
        </div>
        <div className="mt-8 text-xs text-slate-400">Prototip: 15 numaralı park yeri · 8 kurgusal araç · 8 müşteri · tam vardiya döngüsü · otomatik kayıt. Araç adları kurgusaldır.</div>
      </div>
      {showHelp && <HelpPanel onClose={() => setShowHelp(false)} />}
    </div>
  )
}

export function HelpPanel({ onClose }: { onClose: () => void }) {
  return (
    <ModalShell title="Nasıl Oynanır — Öğretici" onClose={onClose} wide>
      <div className="grid gap-3 md:grid-cols-2">
        <Card title="Vardiya Döngüsü">
          <ol className="list-decimal space-y-1 pl-5 text-sm">
            <li>Karşılama Noktası'ndaki müşteriye yaklaş, <b>E</b> ile konuş.</li>
            <li>İstekleri kaydet, tarifeyi açıkla, hasar kontrolü yap, <b>Park Yeri</b> seç.</li>
            <li>Anahtarı alıp araca bin (<b>E</b>), numaralı yere park et (<b>F</b>).</li>
            <li>Kabine git; anahtarı <b>aynı numaralı kancaya</b> as (Anahtar Duvarı).</li>
            <li>Müşteri aracını isteyince kancadan anahtarı al, aracı yeşil Teslim Noktası'na getir.</li>
            <li>Müşteriyle <b>Ödemeyi Tamamla</b>: nakit/kart, fiş, kapanış.</li>
          </ol>
        </Card>
        <Card title="Kontroller">
          <ul className="space-y-1 text-sm">
            <li><b>WASD</b> yürü · <b>Shift</b> koş · Fare/sürükle: bak · <b>E</b> etkileşim · <b>Esc</b> menü</li>
            <li><b>W/S</b> gaz-fren-geri · <b>A/D</b> direksiyon · <b>Boşluk</b> el freni</li>
            <li><b>F</b> aracı park et/araçtan çık · <b>V</b> iç/dış kamera · <b>Q</b> dörtlü · <b>H</b> korna</li>
            <li><b>Z/X</b> koltuk · <b>C/B</b> ayna ayarı · <b>R</b> ayarı müşterinin haline döndür</li>
            <li><b>1–4</b> zaman hızı · <b>N</b> sonraki olaya atla</li>
          </ul>
        </Card>
        <Card title="İpuçları">
          <ul className="list-disc space-y-1 pl-5 text-sm">
            <li>Mavi numaralı çizgilerin içine, paralel ve taşmadan park et.</li>
            <li>Sensörlü araçlarda sağ alttaki ön/arka mesafe göstergesine bak.</li>
            <li>Müşterinin istediği koltuk/ayna ve hız sınırı gibi sözlere uy.</li>
            <li>Hasarları girişte fotoğrafla; anlaşmazlıkta kanıt olur.</li>
            <li>Süre, müşterinin aracı istediği âna kadar hesaplanır.</li>
          </ul>
        </Card>
        <Card title="Takıldıysan">
          <p className="text-sm">Esc menüsünden <b>Kabine Git</b>, <b>Aracı Kurtar</b> veya <b>Kaydet</b> kullanabilirsin. Fare kilitlenmezse oyun alanında sürükleyerek de bakabilirsin.</p>
        </Card>
      </div>
      <div className="mt-3 text-right"><Btn variant="amber" onClick={onClose}>Anladım, Başla</Btn></div>
    </ModalShell>
  )
}

export function PauseMenu() {
  const s = useGame()
  const e = () => engineRef.current
  const [settings, setSettings] = useState(false)
  const resume = () => s.setPanel(null)
  const tp = (w: 'booth' | 'drop' | 'handover') => { e()?.teleport(w); resume() }
  return (
    <ModalShell title="Duraklatıldı" sub="Oyun zamanı durdu" onClose={resume}>
      {settings ? (
        <>
          <SettingsView />
          <div className="mt-3"><Btn variant="ghost" onClick={() => setSettings(false)}>← Geri</Btn></div>
        </>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          <Btn variant="amber" autoFocus onClick={resume}>Devam Et</Btn>
          <Btn variant="ghost" onClick={() => setSettings(true)}>Ayarlar</Btn>
          <Btn variant="ghost" onClick={() => tp('booth')}>Kabine Git</Btn>
          <Btn variant="ghost" onClick={() => tp('drop')}>Karşılama Noktasına Git</Btn>
          <Btn variant="ghost" onClick={() => tp('handover')}>Teslim Noktasına Git</Btn>
          <Btn variant="ghost" onClick={() => { e()?.rescue(); resume() }}>Aracı Kurtar (sıkışma)</Btn>
          <Btn variant="primary" onClick={() => { s.save(); s.toast('Oyun kaydedildi.', 'ok') }}>Kaydet</Btn>
          <Btn variant="ghost" onClick={() => s.setPanel('help')}>Nasıl Oynanır</Btn>
          <Btn variant="danger" className="sm:col-span-2" onClick={() => { s.save(); s.toMenu() }}>Kaydet ve Ana Menüye Dön</Btn>
        </div>
      )}
    </ModalShell>
  )
}

export function LostNotice() {
  const s = useGame()
  const id = s.ui.activeJob!
  const j = s.jobs[id]
  if (!j) return null
  const c = CUSTOMER_BY_ID[j.cid]
  const it = c.lostItem!
  return (
    <ModalShell title="Açıkta Kalan Eşya" sub={`Park Yeri ${j.spaceNo} · ${VEHICLES[c.vehicleId].name} · ${c.plate}`}>
      <p className="mb-2 text-base">Araçtan inerken <b>{it.where.toLowerCase()}</b> duran bir eşya fark ettin: <b className="text-amber-300">{it.name}</b>.</p>
      <p className="mb-4 text-sm text-slate-300">Kapalı bölmeleri aramadın; eşya açıkta görünüyordu. Doğru işlem eşyayı kayıt altına alıp numaralı emanet rafına koymaktır.</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <Btn variant="ok" onClick={() => { s.logLost(id); s.setPanel(null) }}>Kayıt Altına Al ve Emanete Koy</Btn>
        <Btn variant="ghost" onClick={() => { s.ignoreLost(id); s.setPanel(null) }}>Kayıt Açma (yerinde bırak)</Btn>
      </div>
    </ModalShell>
  )
}

export function Report() {
  const s = useGame()
  const jobs = Object.values(s.jobs)
  const income = s.ledger.filter((l) => l.kind === 'ücret').reduce((a, b) => a + b.amount, 0)
  const tips = s.ledger.filter((l) => l.kind === 'bahşiş').reduce((a, b) => a + b.amount, 0)
  const dmg = s.ledger.filter((l) => l.kind === 'hasar').reduce((a, b) => a + b.amount, 0)
  const comp = s.ledger.filter((l) => l.kind === 'tazminat' || l.kind === 'ceza').reduce((a, b) => a + b.amount, 0)
  const wage = s.ledger.filter((l) => l.kind === 'maaş').reduce((a, b) => a + b.amount, 0)
  const net = s.ledger.filter((l) => l.player).reduce((a, b) => a + b.amount, 0)
  const avg = jobs.length ? jobs.reduce((a, b) => a + b.satisfaction, 0) / jobs.length : 0
  const complaints = s.incidents.filter((i) => i.kind === 'Şikayet').length
  const crashes = s.incidents.filter((i) => i.kind === 'Çarpışma').length
  const score = avg - crashes * 4 - complaints * 6
  const grade = score >= 82 ? 'A' : score >= 70 ? 'B' : score >= 56 ? 'C' : 'D'
  const gradeText = { A: 'Mükemmel vardiya', B: 'İyi vardiya', C: 'Fena değil, gelişebilir', D: 'Zor bir vardiya' }[grade]
  const reasons = jobs.flatMap((j) => j.reasons.map((r) => ({ r, n: CUSTOMER_BY_ID[j.cid].name })))
  return (
    <div className="absolute inset-0 z-30 overflow-auto bg-slate-950/95 p-4 md:p-10">
      <div className="mx-auto max-w-5xl">
        <div className="flex items-end justify-between">
          <div>
            <div className="text-xs font-bold uppercase tracking-[0.3em] text-amber-300">Vardiya Sonu Raporu · {fmtDate(s.day)}</div>
            <h2 className="text-4xl font-black text-white">{gradeText}</h2>
          </div>
          <div className="flex h-24 w-24 items-center justify-center rounded-2xl border-4 border-amber-400 bg-amber-400/10 text-6xl font-black text-amber-300" aria-label={`Not ${grade}`}>{grade}</div>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            ['Teslim edilen araç', `${jobs.filter((j) => j.status === 'closed').length} / ${CUSTOMERS.length}`],
            ['Çalışma süresi', fmtDur(s.clock - START_CLOCK)],
            ['Tahsil edilen ücret', tl(income)],
            ['Bahşiş', tl(tips)],
            ['Hasar olayı', String(crashes)],
            ['Şikayet', String(complaints)],
            ['Ortalama memnuniyet', `%${Math.round(avg)}`],
            ['İtibar', `${Math.round(s.reputation)}/100`],
          ].map(([a, b]) => <div key={a} className="rounded-xl border border-white/10 bg-slate-900 p-3"><div className="text-[11px] uppercase text-slate-400">{a}</div><div className="text-2xl font-bold text-white">{b}</div></div>)}
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <Card title="Maaşınız (neden kazandınız / kaybettiniz)">
            <div className="space-y-1 text-sm">
              <div className="flex justify-between"><span>Vardiya maaşı</span><b className="text-emerald-300">+{tl(wage)}</b></div>
              <div className="flex justify-between"><span>Bahşişler</span><b className="text-emerald-300">+{tl(tips)}</b></div>
              <div className="flex justify-between"><span>Araç hasar bedelleri</span><b className="text-rose-300">{tl(dmg)}</b></div>
              <div className="flex justify-between"><span>Tazminat / ceza</span><b className="text-rose-300">{tl(comp)}</b></div>
              <div className="flex justify-between border-t border-white/10 pt-1 text-lg"><span>Net kazanç</span><b className="text-amber-300">{tl(net)}</b></div>
            </div>
            <div className="mt-2 text-xs text-slate-400">İşletmeye tahsil edilen otopark ücreti ({tl(income)}) maaşınıza dahil değildir.</div>
          </Card>
          <Card title="Müşteri Etkenleri">
            <div className="max-h-48 space-y-0.5 overflow-auto text-xs">{reasons.length === 0 ? 'Kayıt yok' : reasons.map((x, i) => <div key={i} className={x.r.startsWith('+') ? 'text-emerald-300' : 'text-rose-300'}>{x.r} — {x.n}</div>)}</div>
          </Card>
          <Card title="Kayıp Eşya">
            {s.lost.length === 0 ? <div className="text-sm text-slate-400">Kayıt yok.</div> : s.lost.map((l) => <div key={l.id} className="text-sm">{l.desc} (Park Yeri {l.spaceNo}) — {l.returned ? <span className="text-emerald-300">✔ Teslim edildi</span> : <span className="text-amber-300">Emanette</span>}</div>)}
          </Card>
          <Card title="Araç Bazında">
            <div className="space-y-0.5 text-xs">{s.receipts.map((r) => <div key={r.no}>{fmtTime(r.entry)}–{fmtTime(r.requestAt)} · {r.name} · {fmtDur(r.duration)} · {tl(r.total)} · {r.method}{r.tip ? ` · bahşiş ${tl(r.tip)}` : ''}</div>)}</div>
          </Card>
        </div>
        <div className="mt-5 flex flex-wrap gap-3">
          <Btn variant="amber" className="!px-6 !py-3" onClick={() => s.nextDay()}>Yeni Vardiya (Gün {s.day + 1})</Btn>
          <Btn variant="ghost" className="!px-6 !py-3" onClick={() => s.toMenu()}>Ana Menü</Btn>
        </div>
      </div>
    </div>
  )
}
