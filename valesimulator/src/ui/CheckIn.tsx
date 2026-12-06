import { useEffect, useRef, useState } from 'react'
import { CUSTOMER_BY_ID, SPACES, VEHICLES, ZONES, ZONE_LABEL, calcFee, fmtDur, fmtTime, tl, type Zone } from '../game/data'
import { jobBySpace, spaceState, SPACE_ICON, useGame, type CheckIn as CI } from '../game/store'
import { sfx } from '../game/audio'
import { Btn, Card, ModalShell, Portrait, moodOf } from './common'

const STEPS: { k: CI['stage']; t: string }[] = [
  { k: 'greet', t: 'Karşılama' }, { k: 'requests', t: 'Özel İstekler' }, { k: 'chat', t: 'Sohbet' },
  { k: 'tariff', t: 'Tarife' }, { k: 'inspect', t: 'Hasar Kontrolü' }, { k: 'space', t: 'Park Yeri Seç' },
]

export default function CheckIn() {
  const s = useGame()
  const id = s.ui.activeJob!
  const job = s.jobs[id]
  const logRef = useRef<HTMLDivElement>(null)
  const c = job ? CUSTOMER_BY_ID[job.cid] : null
  const ci = job?.ci
  const say = s.say
  // ilk replik
  useEffect(() => {
    const j = useGame.getState().jobs[id]
    if (!j || !c) return
    if (j.ci.log.length === 0) say(id, 'npc', c.opening)
  }, [id]) // eslint-disable-line
  // istek replikleri
  useEffect(() => {
    const j = useGame.getState().jobs[id]
    if (!j || !c || j.ci.stage !== 'requests') return
    const r = c.requests[j.ci.reqIdx]
    if (r && !j.ci.log.some((l) => l.text === r.line)) say(id, 'npc', r.line)
  }, [job?.ci.stage, job?.ci.reqIdx]) // eslint-disable-line
  useEffect(() => {
    const j = useGame.getState().jobs[id]
    if (!j || !c || j.ci.stage !== 'chat') return
    if (!c.chat) { s.patchCI(id, { stage: 'tariff' }); return }
    if (!j.ci.log.some((l) => l.text === c.chat!.npc)) say(id, 'npc', c.chat.npc)
  }, [job?.ci.stage]) // eslint-disable-line
  useEffect(() => { logRef.current?.scrollTo({ top: 99999, behavior: 'smooth' }) }, [job?.ci.log.length])
  if (!job || !c || !ci) return null
  const spec = VEHICLES[c.vehicleId]
  const m = moodOf(job.satisfaction)
  const close = () => { s.setPanel(null) }
  const go = (stage: CI['stage'], extra: Partial<CI> = {}) => s.patchCI(id, { stage, ...extra })
  const me = (t: string) => say(id, 'me', t)
  const npc = (t: string) => say(id, 'npc', t)
  const stepIdx = STEPS.findIndex((x) => x.k === ci.stage)

  const Opt = ({ text, onClick, disabled }: { text: string; onClick: () => void; disabled?: boolean }) => (
    <button disabled={disabled} onClick={() => { sfx.click(); onClick() }} className="w-full rounded-lg border border-sky-400/30 bg-sky-900/30 px-3 py-2.5 text-left text-sm text-sky-50 transition hover:bg-sky-700/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 disabled:opacity-40">
      <span className="mr-2 text-sky-300">▸</span>{text}
    </button>
  )

  let body: React.ReactNode = null
  if (ci.stage === 'greet') {
    body = (
      <div className="space-y-2">
        <Opt text="İyi günler, hoş geldiniz! Aracınızı teslim alabilirim." onClick={() => { me('İyi günler, hoş geldiniz! Aracınızı teslim alabilirim.'); npc(c.replies.polite); s.bump(id, 4, 'Nazik karşılama'); go('requests', { greeted: true }) }} />
        <Opt text="Buyurun, ne yapabilirim?" onClick={() => { me('Buyurun, ne yapabilirim?'); npc(c.replies.neutral); go('requests', { greeted: true }) }} />
        <Opt text="Aracınızı almadan önce işleyişi ve tarifeyi kısaca anlatayım mı?" onClick={() => { me('Aracınızı almadan önce işleyişi ve tarifeyi kısaca anlatayım mı?'); npc(c.replies.clarify); s.bump(id, 3, 'Açıklayıcı iletişim'); go('requests', { greeted: true }) }} />
      </div>
    )
  } else if (ci.stage === 'requests') {
    const r = c.requests[ci.reqIdx]
    const saved = r && job.requests.some((x) => x.id === r.id)
    const next = () => (ci.reqIdx + 1 < c.requests.length ? go('requests', { reqIdx: ci.reqIdx + 1 }) : go('chat'))
    body = r ? (
      <div className="space-y-2">
        <Opt text={r.ack} disabled={saved} onClick={() => { me(r.ack); s.saveRequest(id, r.id); npc('Teşekkürler.'); sfx.ok() }} />
        <Opt text="Tamamdır." disabled={saved} onClick={() => { me('Tamamdır.'); npc('Peki.'); next() }} />
        <Opt text="Aracınıza ve belgelerinize özen göstereceğim. Başka bir özel isteğiniz var mı?" onClick={() => { me('Başka bir özel isteğiniz var mı?'); npc('Hayır, şimdilik bu kadar.') }} />
        {saved && <div className="rounded-lg border border-emerald-400/40 bg-emerald-950/50 p-2.5 text-sm text-emerald-200">✔ Araç kaydına işlendi: {r.record}</div>}
        <div className="flex justify-end"><Btn variant="amber" onClick={next}>Devam Et →</Btn></div>
      </div>
    ) : <Btn onClick={() => go('chat')}>Devam</Btn>
  } else if (ci.stage === 'chat' && c.chat) {
    body = (
      <div className="space-y-2">
        {c.chat.options.map((o) => (
          <Opt key={o.text} disabled={ci.chatDone} text={o.text} onClick={() => { me(o.text); npc(o.reply); s.bump(id, o.delta, o.delta >= 4 ? 'İyi sohbet' : o.delta < 0 ? 'Soğuk/yetersiz cevap' : undefined); s.patchCI(id, { chatDone: true }) }} />
        ))}
        <Opt text="Şimdi kayıt işlemlerine geçelim." disabled={ci.chatDone} onClick={() => { me('Şimdi kayıt işlemlerine geçelim.'); npc('Tabii.'); s.patchCI(id, { chatDone: true }) }} />
        <div className="flex justify-end"><Btn variant="amber" disabled={!ci.chatDone} onClick={() => go('tariff')}>Tarifeye Geç →</Btn></div>
      </div>
    )
  } else if (ci.stage === 'tariff') {
    const t = job.tariff ?? s.tariff
    const ex = calcFee(100, t)
    body = (
      <div className="space-y-3">
        <Card title="Park Tarifesi">
          <ul className="space-y-1 text-sm text-slate-100">
            <li>• İlk <b>{t.freeMinutes} dakika</b> ücretsizdir.</li>
            <li>• Sonrasında başlanan her saat <b>{tl(t.hourly)}</b> olarak hesaplanır.</li>
            <li>• Günlük en yüksek ücret <b>{tl(t.dailyMax)}</b>.</li>
            <li>• Süre, müşterinin aracını <b>istediği âna</b> kadar hesaplanır; vale gecikmesi ücrete yansımaz.</li>
          </ul>
          <div className="mt-2 rounded bg-white/5 p-2 text-xs text-slate-300">Örnek: Giriş 12:00 · Talep 13:40 → Süre 1 sa. 40 dk. → Tutar: <b className="text-amber-300">{tl(ex.total)}</b></div>
        </Card>
        {!job.tariffExplained ? (
          <Opt text="Tarifeyi müşteriye açıkla" onClick={() => {
            me(`Tarifemiz: ilk ${t.freeMinutes} dakika ücretsiz, sonrasında başlanan her saat ${tl(t.hourly)}, günlük en fazla ${tl(t.dailyMax)}. Ücret, aracınızı istediğiniz âna kadar hesaplanır.`)
            npc(c.tariffReply)
            s.patchJob(id, { tariffExplained: true, tariff: s.tariff })
            s.bump(id, 4, 'Fiyat baştan açıklandı')
          }} />
        ) : <div className="rounded-lg border border-emerald-400/40 bg-emerald-950/50 p-2.5 text-sm text-emerald-200">✔ Tarife açıklandı ve kayda alındı.</div>}
        <div className="flex justify-end"><Btn variant="amber" disabled={!job.tariffExplained} onClick={() => go('inspect')}>Hasar Kontrolüne Geç →</Btn></div>
      </div>
    )
  } else if (ci.stage === 'inspect') {
    body = <Inspect id={id} onDone={() => go('space')} />
  } else if (ci.stage === 'space') {
    body = <SpacePick id={id} onClose={close} />
  }

  return (
    <ModalShell title={`Araç Kaydı — ${c.name}`} sub={`${spec.name} · ${c.plate} · Giriş: ${fmtTime(job.arrival)}`} onClose={close} wide>
      <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
        <div className="space-y-3">
          <Card>
            <div className="flex gap-3">
              <Portrait look={c.look} />
              <div className="text-sm">
                <div className="font-bold">{c.name}</div>
                <div className="text-slate-300">{c.role}, {c.age}</div>
                <div className="text-xs text-slate-400">Ses: {c.voice}</div>
                <div className={`mt-1 text-xs font-semibold ${m.cls}`}>{m.icon} {m.label}</div>
              </div>
            </div>
          </Card>
          <Card title="Araç">
            <div className="text-sm font-bold">{spec.name}</div>
            <div className="text-xs text-slate-300">{spec.cls} · {spec.gearbox} · {spec.fuel}</div>
            <div className="mt-1 text-xs text-slate-400">{spec.note}</div>
            <div className="mt-1 text-xs">Park zorluğu: {'●'.repeat(spec.difficulty)}{'○'.repeat(5 - spec.difficulty)}</div>
            <div className="text-xs">Park sensörü: {spec.sensors ? 'Var' : 'Yok'} · Geri görüş kamerası: {spec.rearCam ? 'Var' : 'Yok'}</div>
          </Card>
          <Card title="Kayıtlı İstekler">
            {job.requests.length === 0 ? <div className="text-xs text-slate-400">Henüz kayıtlı özel istek yok.</div> : job.requests.map((r) => <div key={r.id} className="text-xs text-emerald-200">✔ {r.record}</div>)}
          </Card>
        </div>
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {STEPS.map((st, i) => (
              <div key={st.k} className={`rounded-full border px-3 py-1 text-xs font-semibold ${i === stepIdx ? 'border-amber-300 bg-amber-400 text-slate-900' : i < stepIdx ? 'border-emerald-400/50 text-emerald-300' : 'border-white/15 text-slate-400'}`}>{i < stepIdx ? '✔ ' : `${i + 1}. `}{st.t}</div>
            ))}
          </div>
          <div ref={logRef} className="max-h-52 min-h-24 space-y-2 overflow-auto rounded-xl border border-white/10 bg-black/40 p-3" aria-live="polite">
            {ci.log.map((l, i) => (
              <div key={i} className={`flex ${l.who === 'me' ? 'justify-end' : ''}`}>
                <div className={`max-w-[85%] rounded-xl px-3 py-1.5 ${l.who === 'me' ? 'bg-sky-800/70' : 'bg-slate-700/80'}`}>
                  <div className="text-[10px] font-bold uppercase tracking-wide text-amber-300">{l.who === 'me' ? 'Siz (Vale)' : c.name}</div>
                  <div style={{ fontSize: s.settings.subSize }}>{l.text}</div>
                </div>
              </div>
            ))}
          </div>
          {body}
        </div>
      </div>
    </ModalShell>
  )
}

// ----- Hasar kontrolü -----
function Inspect({ id, onDone }: { id: string; onDone: () => void }) {
  const s = useGame()
  const job = s.jobs[id]
  const c = CUSTOMER_BY_ID[job.cid]
  const [sel, setSel] = useState<Zone | null>(null)
  const inspected = job.ci.inspected
  const truth = (z: Zone) => c.truth.filter((t) => t.zone === z)
  const recorded = (z: Zone) => job.damage.filter((d) => d.zone === z && d.source !== 'shift')
  const examine = (z: Zone) => { setSel(z); if (!inspected.includes(z)) s.patchCI(id, { inspected: [...inspected, z] }); sfx.click() }
  const fill = (z: Zone) => (sel === z ? '#ffd24a' : recorded(z).length ? '#ef4444' : inspected.includes(z) ? '#22c55e' : '#64748b')
  const luggageReq = c.requests.find((r) => r.check === 'luggage')
  const left = ZONES.filter((z) => !inspected.includes(z)).length
  return (
    <div className="grid gap-3 md:grid-cols-[230px_1fr]">
      <div>
        <svg viewBox="0 0 160 300" className="mx-auto h-72" role="img" aria-label="Araç üstten görünüm — bölge seçin">
          <g stroke="#0f172a" strokeWidth="2" style={{ cursor: 'pointer' }}>
            <rect x="35" y="6" width="90" height="34" rx="14" fill={fill('front')} onClick={() => examine('front')} />
            <rect x="40" y="44" width="80" height="62" rx="8" fill={fill('hood')} onClick={() => examine('hood')} />
            <rect x="40" y="110" width="80" height="76" rx="8" fill={fill('roof')} onClick={() => examine('roof')} />
            <rect x="10" y="60" width="26" height="150" rx="10" fill={fill('left')} onClick={() => examine('left')} />
            <rect x="124" y="60" width="26" height="150" rx="10" fill={fill('right')} onClick={() => examine('right')} />
            <rect x="40" y="190" width="80" height="50" rx="8" fill={fill('trunk')} onClick={() => examine('trunk')} />
            <rect x="35" y="246" width="90" height="34" rx="14" fill={fill('rear')} onClick={() => examine('rear')} />
            {[[2, 36], [138, 36], [2, 210], [138, 210]].map(([x, y]) => <rect key={`${x}${y}`} x={x} y={y} width="20" height="40" rx="6" fill={fill('wheels')} onClick={() => examine('wheels')} />)}
          </g>
          <text x="80" y="26" textAnchor="middle" fontSize="11" fill="#0f172a" fontWeight="700">ÖN</text>
          <text x="80" y="266" textAnchor="middle" fontSize="11" fill="#0f172a" fontWeight="700">ARKA</text>
        </svg>
        <div className="text-[11px] text-slate-300">Gri: incelenmedi · Yeşil: hasarsız · Kırmızı: hasar kayıtlı · Sarı: seçili</div>
      </div>
      <div className="space-y-2">
        {c.reported && <div className="rounded-lg border border-amber-400/40 bg-amber-950/40 p-2.5 text-sm"><b className="text-amber-300">{c.name}:</b> "{c.reported.line}" <span className="text-xs text-slate-300">(Müşteri beyanı — {ZONE_LABEL[c.reported.zone]})</span></div>}
        {sel ? (
          <Card title={`İnceleme: ${ZONE_LABEL[sel]}`}>
            {truth(sel).length === 0 ? <div className="text-sm text-emerald-300">✔ Bu bölgede görünür bir hasar yok.</div> : truth(sel).map((t) => {
              const done = recorded(sel).some((d) => d.type === t.type)
              const src = c.reported?.zone === sel ? 'customer' : 'intake'
              return (
                <div key={t.type} className="mb-2 rounded-lg bg-white/5 p-2.5">
                  <div className="text-sm font-semibold">{t.type === 'Kir/Çamur' ? '' : '⚠'} {t.type} — {ZONE_LABEL[sel]}</div>
                  {done ? <div className="text-sm text-emerald-300">✔ Kayda eklendi{recorded(sel).find((d) => d.type === t.type)?.photo ? ' · fotoğraf çekildi' : ''}</div> : (
                    <div className="mt-1.5 flex flex-wrap gap-2">
                      <Btn variant="ghost" onClick={() => s.recordDamage(id, { zone: sel, type: t.type, source: src, photo: false })}>Kayda Ekle</Btn>
                      <Btn variant="ok" onClick={() => { s.recordDamage(id, { zone: sel, type: t.type, source: src, photo: true }); sfx.print() }}> Fotoğraf Çek ve Kaydet</Btn>
                    </div>
                  )}
                </div>
              )
            })}
          </Card>
        ) : <div className="rounded-lg border border-white/10 bg-white/5 p-3 text-sm text-slate-300">Aracın üstten görünümünde bir bölgeye tıklayarak müşteriyle birlikte inceleyin. Teslim öncesi mevcut hasarları kaydetmek, ileride haksız suçlanmanızı önler.</div>}
        {luggageReq && (
          <Card title="Bagaj">
            {job.luggageOut ? <div className="text-sm text-emerald-300">✔ Valizler bagajdan indirildi.</div> : <Btn variant="ghost" onClick={() => { s.patchJob(id, { luggageOut: true }); s.logJob(id, 'Valizler bagajdan indirildi.'); sfx.ok() }}> Valizleri Bagajdan İndir</Btn>}
          </Card>
        )}
        <Card title={`Kayıtlı hasarlar (${job.damage.filter((d) => d.source !== 'shift').length})`}>
          {job.damage.filter((d) => d.source !== 'shift').length === 0 ? <div className="text-xs text-slate-400">Henüz kayıt yok.</div> : job.damage.filter((d) => d.source !== 'shift').map((d, i) => <div key={i} className="text-xs">• {ZONE_LABEL[d.zone]} — {d.type} <span className="text-slate-400">({d.source === 'customer' ? 'müşteri beyanı' : 'teslim öncesi'}{d.photo ? ', fotoğraflı' : ''})</span></div>)}
        </Card>
        {left > 0 && <div className="text-xs text-amber-300">⚠ İncelenmemiş {left} bölge var. Atlarsanız sonradan anlaşmazlık çıkabilir.</div>}
        <div className="flex justify-end"><Btn variant="amber" onClick={onDone}>Hasar Kontrolünü Bitir →</Btn></div>
      </div>
    </div>
  )
}

// ----- Park yeri seçimi -----
function SpacePick({ id, onClose }: { id: string; onClose: () => void }) {
  const s = useGame()
  const job = s.jobs[id]
  const c = CUSTOMER_BY_ID[job.cid]
  const spec = VEHICLES[c.vehicleId]
  const chosen = job.spaceNo
  const rec = c.id === 'kerem' ? 8 : null
  return (
    <div className="space-y-3">
      {rec && <div className="rounded-lg border border-sky-400/40 bg-sky-950/50 p-2.5 text-sm"> Vardiya amirinin notu: bu araç için <b>Park Yeri {rec}</b> uygun (geniş ve çıkışı rahat).</div>}
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-5 lg:grid-cols-8">
        {SPACES.map((sp) => {
          const j = jobBySpace(s, sp.no)
          const mine = j?.id === id
          const free = !j || mine
          const st = spaceState(mine ? null : j)
          return (
            <button
              key={sp.no}
              disabled={!free}
              onClick={() => s.reserveSpace(id, sp.no)}
              aria-label={`Park Yeri ${sp.no}: ${mine ? 'Seçili' : st.label}`}
              className={`rounded-lg border-2 p-2 text-center transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${chosen === sp.no ? 'border-amber-300 bg-amber-400/20' : free ? 'border-emerald-500/50 bg-emerald-950/40 hover:bg-emerald-900/60' : 'border-white/10 bg-black/40 opacity-60'}`}
            >
              <div className="font-mono text-2xl font-black">{sp.no}</div>
              <div className="text-[11px]">{chosen === sp.no ? '◉ Seçili' : `${SPACE_ICON[st.key]} ${st.label}`}</div>
              {rec === sp.no && chosen !== sp.no && <div className="text-[10px] text-sky-300">Önerilen</div>}
            </button>
          )
        })}
      </div>
      <div className="rounded-lg border border-white/10 bg-white/5 p-3 text-sm">
        {chosen ? <>Seçilen yer: <b className="text-amber-300">Park Yeri {chosen}</b> ↔ Anahtar etiketi/kanca <b className="text-amber-300">{chosen}</b>. {spec.name} için yer ölçüsü yeterli.</> : 'Boş bir park yeri seçin.'}
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <Btn variant="ghost" onClick={onClose}>Daha Sonra Devam Et</Btn>
        <Btn variant="ok" disabled={!chosen} onClick={() => { if (s.completeCheckin(id)) { sfx.ok(); sfx.print(); onClose() } }}>Park Yeri Seç ve Anahtarı Al</Btn>
      </div>
      <div className="text-[11px] text-slate-400">Giriş fişi, kayıt tamamlanınca otomatik verilir. Süre: giriş {fmtTime(job.arrival)} → talep anına kadar. Örn. 1 sa. 40 dk. = {tl(calcFee(100, job.tariff ?? s.tariff).total)} ({fmtDur(100)}).</div>
    </div>
  )
}
