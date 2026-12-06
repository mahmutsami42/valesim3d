// ============ VERİ KATMANI (veri güdümlü: araç, müşteri, tarife, park yerleri) ============

export type Zone = 'front' | 'hood' | 'roof' | 'left' | 'right' | 'rear' | 'trunk' | 'wheels'
export const ZONES: Zone[] = ['front', 'hood', 'roof', 'left', 'right', 'rear', 'trunk', 'wheels']
export const ZONE_LABEL: Record<Zone, string> = {
  front: 'Ön Tampon',
  hood: 'Kaput',
  roof: 'Tavan',
  left: 'Sol Kapılar',
  right: 'Sağ Kapılar',
  rear: 'Arka Tampon',
  trunk: 'Bagaj Kapağı',
  wheels: 'Jantlar',
}
export type DamageType = 'Çizik' | 'Ezik' | 'Kırık Far/Stop' | 'Jant Sürtmesi' | 'Kir/Çamur'
export type DamageSource = 'intake' | 'customer' | 'shift'
export interface Damage {
  zone: Zone
  type: DamageType
  source: DamageSource
  photo: boolean
  note?: string
}
export const SOURCE_LABEL: Record<DamageSource, string> = {
  intake: 'Teslim öncesi mevcut hasar',
  customer: 'Müşteri beyanı',
  shift: 'Vardiya sırasında oluşan hasar',
}

export type Style = 'classic' | 'city' | 'hatch' | 'sedan' | 'suv' | 'van' | 'super'
export interface VehicleSpec {
  id: string
  name: string
  cls: string
  style: Style
  color: string
  length: number
  width: number
  height: number
  wheelbase: number
  maxKmh: number
  accel: number
  brake: number
  maxSteer: number
  steerRate: number
  partCost: number
  value: number
  gearbox: string
  fuel: string
  rearCam: boolean
  sensors: boolean
  difficulty: number
  engineHz: number
  electric?: boolean
  note: string
}

// Not: Araç adları kurgusaldır; gerçek markalarla resmî bir bağlantı ima edilmez.
export const VEHICLES: Record<string, VehicleSpec> = {
  bora: { id: 'bora', name: 'Bora Prestij', cls: 'Lüks sedan', style: 'sedan', color: '#1d2634', length: 4.95, width: 1.9, height: 1.45, wheelbase: 2.95, maxKmh: 190, accel: 3.4, brake: 7.5, maxSteer: 0.55, steerRate: 5, partCost: 9000, value: 2400000, gearbox: 'Otomatik', fuel: 'Benzin', rearCam: true, sensors: true, difficulty: 3, engineHz: 52, note: 'Uzun gövde, geniş dönüş çapı. Park sensörlü.' },
  cita: { id: 'cita', name: 'Çita Mini', cls: 'Şehir arabası', style: 'city', color: '#f0b928', length: 3.6, width: 1.6, height: 1.5, wheelbase: 2.3, maxKmh: 140, accel: 2.8, brake: 6.5, maxSteer: 0.68, steerRate: 6, partCost: 3500, value: 650000, gearbox: 'Manuel', fuel: 'Benzin', rearCam: false, sensors: false, difficulty: 1, engineHz: 68, note: 'Kısa ve çevik. Kör nokta fazla, sensör yok.' },
  yolcu: { id: 'yolcu', name: 'Yolcu Aile V', cls: 'Minivan', style: 'van', color: '#e6eaf0', length: 4.9, width: 1.95, height: 1.85, wheelbase: 3.0, maxKmh: 150, accel: 2.4, brake: 6, maxSteer: 0.5, steerRate: 4.5, partCost: 6500, value: 1300000, gearbox: 'Otomatik', fuel: 'Dizel', rearCam: true, sensors: true, difficulty: 4, engineHz: 44, note: 'Yüksek ve uzun. Geri görüş kamerası şart.' },
  aslan: { id: 'aslan', name: 'Aslan GT', cls: 'Süper spor', style: 'super', color: '#c4141c', length: 4.6, width: 1.95, height: 1.2, wheelbase: 2.65, maxKmh: 300, accel: 6.5, brake: 10, maxSteer: 0.5, steerRate: 7, partCost: 45000, value: 14000000, gearbox: 'Çift kavramalı', fuel: 'Benzin', rearCam: true, sensors: true, difficulty: 5, engineHz: 78, note: 'Çok hassas gaz. Alçak, kör noktalar geniş.' },
  tosun: { id: 'tosun', name: 'Tosun 1.6 Klasik', cls: 'Klasik / eski', style: 'classic', color: '#e8e1cd', length: 4.2, width: 1.62, height: 1.4, wheelbase: 2.45, maxKmh: 130, accel: 2.2, brake: 5, maxSteer: 0.62, steerRate: 3, partCost: 2500, value: 150000, gearbox: 'Manuel', fuel: 'Benzin/LPG', rearCam: false, sensors: false, difficulty: 3, engineHz: 60, note: 'Direksiyon ağır, frenler zayıf. Sevilen bir hatıra.' },
  kaya: { id: 'kaya', name: 'Kaya X', cls: 'SUV', style: 'suv', color: '#3a5a48', length: 4.75, width: 1.95, height: 1.7, wheelbase: 2.8, maxKmh: 190, accel: 3.0, brake: 7, maxSteer: 0.52, steerRate: 5, partCost: 8000, value: 1900000, gearbox: 'Otomatik', fuel: 'Dizel', rearCam: true, sensors: true, difficulty: 3, engineHz: 46, note: 'Yüksek oturuş, geniş gövde.' },
  pars: { id: 'pars', name: 'Pars 1.2', cls: 'Hatchback', style: 'hatch', color: '#98a2ad', length: 4.0, width: 1.7, height: 1.5, wheelbase: 2.5, maxKmh: 160, accel: 2.7, brake: 6.5, maxSteer: 0.6, steerRate: 5, partCost: 3500, value: 700000, gearbox: 'Manuel', fuel: 'Benzin', rearCam: false, sensors: false, difficulty: 2, engineHz: 62, note: 'Standart aile hatchback aracı.' },
  volt: { id: 'volt', name: 'Volt-E', cls: 'Elektrikli', style: 'hatch', color: '#2aa7c9', length: 4.3, width: 1.85, height: 1.55, wheelbase: 2.7, maxKmh: 180, accel: 4.5, brake: 7.5, maxSteer: 0.58, steerRate: 6, partCost: 8000, value: 1500000, gearbox: 'Tek vitesli', fuel: 'Elektrik', rearCam: true, sensors: true, difficulty: 2, engineHz: 0, electric: true, note: 'Sessiz; yaya uyarı sesi var. Anında tork.' },
}

export interface Tariff {
  freeMinutes: number
  hourly: number
  dailyMax: number
}
export const DEFAULT_TARIFF: Tariff = { freeMinutes: 15, hourly: 100, dailyMax: 800 }

/** Kural: İlk X dakika ücretsiz. Sonrasında başlanan her saat tam saat sayılır. Günlük tavan uygulanır. */
export function calcFee(minutes: number, t: Tariff): { hours: number; total: number } {
  if (minutes <= t.freeMinutes) return { hours: 0, total: 0 }
  const hours = Math.ceil(minutes / 60)
  return { hours, total: Math.min(hours * t.hourly, t.dailyMax) }
}

export const pad = (n: number) => String(n).padStart(2, '0')
export function fmtTime(min: number): string {
  const m = Math.floor(((min % 1440) + 1440) % 1440)
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`
}
export function fmtDur(min: number): string {
  const m = Math.max(0, Math.round(min))
  const h = Math.floor(m / 60)
  const r = m % 60
  if (h === 0) return `${r} dk.`
  if (r === 0) return `${h} sa.`
  return `${h} sa. ${r} dk.`
}
export function tl(n: number): string {
  const sign = n < 0 ? '-' : ''
  return `${sign}${Math.abs(Math.round(n)).toLocaleString('tr-TR')} TL`
}
export function fmtDate(day: number): string {
  const d = new Date(2026, 2, 13 + day)
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`
}

// ============ PARK YERLERİ (1–15) ============
export interface Space {
  no: number
  cx: number
  cz: number
  w: number
  d: number
  row: 'A' | 'B'
}
export const SPACES: Space[] = []
for (let i = 0; i < 8; i++) SPACES.push({ no: i + 1, cx: -9.8 + 2.8 * i, cz: -19.5, w: 2.8, d: 5.4, row: 'A' })
for (let i = 0; i < 7; i++) SPACES.push({ no: i + 9, cx: -8.4 + 2.8 * i, cz: -6.8, w: 2.8, d: 5.4, row: 'B' })

export const DROP = { x: -4, z: 11, heading: Math.PI }
export const HANDOVER = { x: 5, z: 11, heading: Math.PI }
export const WAIT_SPOT = { x: 9, z: 13.5 }

// ============ KAMERALAR ============
export type CamId = 'K1' | 'K2' | 'K3' | 'K4'
export const CAMERAS: { id: CamId; name: string; desc: string }[] = [
  { id: 'K1', name: 'K1 · Giriş ve Teslim Noktası', desc: 'Giriş yolu, karşılama ve teslim alanı' },
  { id: 'K2', name: 'K2 · Park Alanı A (1–8)', desc: 'Kuzey sıra park yerleri' },
  { id: 'K3', name: 'K3 · Park Alanı B (9–15)', desc: 'Orta sıra park yerleri' },
  { id: 'K4', name: 'K4 · Vale Kabini', desc: 'Kabin içi ve anahtar duvarı' },
]
export function camAt(x: number, z: number): CamId | null {
  if (x < -18 && z > 1 && z < 11) return 'K4'
  if (z > 5.5 && x > -16 && x < 16) return 'K1'
  if (z < -12) return 'K2'
  if (z >= -12 && z < -2) return 'K3'
  return null
}

// ============ MÜŞTERİLER ============
export interface Look {
  skin: string
  hair: string
  shirt: string
  pants: string
  height: number
  build: number
  hairStyle: 'short' | 'long' | 'none' | 'cap'
  beard?: boolean
}
export interface Req {
  id: string
  line: string
  ack: string
  record: string
  check: 'seatMirror' | 'speed' | 'luggage' | 'inform' | 'none'
}
export interface ChatOpt {
  text: string
  delta: number
  reply: string
}
export interface Customer {
  id: string
  name: string
  role: string
  age: number
  voice: string
  look: Look
  vehicleId: string
  plate: string
  arrive: number
  request: number
  patience: number
  tipBase: number
  lingers?: boolean
  opening: string
  replies: { polite: string; neutral: string; clarify: string }
  requests: Req[]
  tariffReply: string
  truth: { zone: Zone; type: DamageType }[]
  reported?: { zone: Zone; line: string }
  dispute?: { zone: Zone; line: string }
  lostItem?: { name: string; where: string }
  chat?: { npc: string; options: ChatOpt[] }
  waitLine: string
  thanks: string
  grumble: string
  cardFail?: boolean
}

const T = (h: number, m: number) => h * 60 + m

export const CUSTOMERS: Customer[] = [
  {
    id: 'kerem', name: 'Kerem Aydın', role: 'Aceleci iş insanı', age: 41, voice: 'Hızlı, kısa cümleler',
    look: { skin: '#d9a77c', hair: '#2a2018', shirt: '#2c3e5c', pants: '#1b1f27', height: 1.82, build: 1, hairStyle: 'short' },
    vehicleId: 'bora', plate: '34 KRM 740', arrive: T(12, 0), request: T(13, 40), patience: 0.25, tipBase: 0.7,
    opening: 'İyi günler. Toplantıya geç kalıyorum, hızlı halledelim lütfen.',
    replies: { polite: 'Teşekkürler, sağ olun. Hemen anlatayım.', neutral: 'Aracı bırakıyorum, anahtarı da vereceğim.', clarify: 'Evet, kısaca söyleyin ama çok uzatmayalım.' },
    requests: [{ id: 'seat', line: 'Toplantım uzun sürecek. Lütfen koltuk ve ayna ayarlarını değiştirmeyin.', ack: 'Not aldım. Koltuk ve ayna ayarlarına dokunmayacağım.', record: 'Koltuk ve ayna ayarlarına dokunulmayacak.', check: 'seatMirror' }],
    tariffReply: 'Tamam, tarife makul. Yeter ki aracım çizilmesin.',
    truth: [{ zone: 'wheels', type: 'Jant Sürtmesi' }],
    waitLine: 'Beş dakikadır bekliyorum, aracım hâlâ gelmedi mi?',
    thanks: 'Teşekkürler, tam zamanında. Bu sizin için.', grumble: 'Beklemek zorunda kaldım. Bunu not alacağım.',
  },
  {
    id: 'hulya', name: 'Hülya Tan', role: 'Düzenli müşteri', age: 63, voice: 'Sıcak, sohbet sever',
    look: { skin: '#e2b896', hair: '#cfcfcf', shirt: '#9d4a64', pants: '#3a3a4a', height: 1.62, build: 0.95, hairStyle: 'long' },
    vehicleId: 'cita', plate: '06 HLY 112', arrive: T(12, 20), request: T(14, 5), patience: 0.9, tipBase: 0.8,
    opening: 'Merhaba evladım, yine ben geldim! Nasılsın bakalım?',
    replies: { polite: 'Sağ ol, ellerin dert görmesin. Hep böyle nazik olursun.', neutral: 'Hı hı, işini yap tabii, işini yap.', clarify: 'Ay, anlat bakalım, ben dinlerim.' },
    requests: [{ id: 'radio', line: 'Radyoda sevdiğim istasyon açık. Değiştirme olur mu?', ack: 'Radyo istasyonuna dokunmayacağım, merak etmeyin.', record: 'Radyo istasyonu değiştirilmeyecek.', check: 'none' }],
    tariffReply: 'Biliyorum, biliyorum. Hep aynı tarife değil mi?',
    truth: [{ zone: 'rear', type: 'Çizik' }],
    reported: { zone: 'rear', line: 'Arka tamponda eski bir çizik var, market arabası çarpmıştı. Not al da sonra karışmasın.' },
    chat: { npc: 'Bugün çarşıda indirim var diyorlar, sen biliyor musun?', options: [
      { text: 'Duydum, Gazi Caddesi\u2019ndeki mağazalarda varmış. İyi alışverişler!', delta: 6, reply: 'Ay çok güzel, hemen bakayım!' },
      { text: 'Bilmiyorum, kusura bakmayın.', delta: 0, reply: 'Olsun evladım, ben bakarım.' },
      { text: 'Sizi bekletmemek için hemen araca geçeyim.', delta: -2, reply: 'Peki peki, git bakalım.' } ] },
    waitLine: 'Acele yok evladım, ben beklerim.',
    thanks: 'Sağ ol evladım. Şu harçlığı da al.', grumble: 'Eskiden daha özenliydin ama...',
  },
  {
    id: 'demir', name: 'Nesrin Demir', role: 'Çocuklu aile', age: 36, voice: 'Yorgun ama kibar',
    look: { skin: '#c68e63', hair: '#3b2a1d', shirt: '#e0c15a', pants: '#2a3f5a', height: 1.68, build: 1.05, hairStyle: 'long' },
    vehicleId: 'yolcu', plate: '35 NSR 358', arrive: T(12, 50), request: T(14, 30), patience: 0.5, tipBase: 0.5,
    opening: 'İyi günler! Çocuklarla biraz yoğunuz, bagajda da valizler var.',
    replies: { polite: 'Çok teşekkürler, çocuklar zaten çok yoruldu.', neutral: 'Evet, hemen toparlıyoruz.', clarify: 'Tabii, kısaca anlatın; çocuklar sabırsızlanıyor.' },
    requests: [{ id: 'bag', line: 'Bagajdaki valizleri indirmemize yardım eder misiniz? Çocuk koltuklarına da dokunmayın lütfen.', ack: 'Valizleri indirmenize yardım edeceğim, çocuk koltuklarına dokunmayacağım.', record: 'Valizler indirilecek; çocuk koltuklarına dokunulmayacak.', check: 'luggage' }],
    tariffReply: 'Anladım, saat başı. Çocuklarla çok uzun sürmez umarım.',
    truth: [{ zone: 'right', type: 'Ezik' }],
    lostItem: { name: 'Sarı çocuk şemsiyesi', where: 'Arka koltuk, açıkta' },
    waitLine: 'Çocuklar yoruldu, araç ne zaman gelir acaba?',
    thanks: 'Çok sağ olun, çocuklar da teşekkür eder. Bu sizin için.', grumble: 'Çocuklarla bu kadar beklemek zor oldu.',
  },
  {
    id: 'emre', name: 'Emre Koç', role: 'Araba tutkunu', age: 29, voice: 'Heyecanlı, teknik terimler',
    look: { skin: '#e0b48a', hair: '#1a1a1a', shirt: '#1c1c1c', pants: '#4a5360', height: 1.76, build: 0.95, hairStyle: 'cap', beard: true },
    vehicleId: 'aslan', plate: '34 AGT 007', arrive: T(13, 15), request: T(15, 0), patience: 0.6, tipBase: 0.6,
    opening: 'Selam! Dikkat et, bu bir Aslan GT. Gaza biraz dokunsan bile bağırır.',
    replies: { polite: 'Süper, böyle devam. Araba kullanmayı bilen birine benziyorsun.', neutral: 'Tamam. Kontak yerine start düğmesi var, direksiyonun üstünde.', clarify: 'Şöyle: frene bas, kırmızı düğmeye bas. Vites otomatik, D\u2019ye al yeter.' },
    requests: [{ id: 'speed', line: 'Park alanında 20 km/s\u2019nin üstüne çıkma. Lastikler soğuk, ön takım hassas.', ack: 'Park alanı içinde 20 km/s sınırına uyacağım.', record: 'Otopark içinde azami 20 km/s.', check: 'speed' }],
    tariffReply: 'Fiyat umurumda değil, aracım çizilmesin yeter.',
    truth: [{ zone: 'wheels', type: 'Jant Sürtmesi' }, { zone: 'hood', type: 'Kir/Çamur' }],
    chat: { npc: 'Motor 4.0 litre, çift turbo. Biliyorsun değil mi?', options: [
      { text: 'Gerçekten etkileyici. Çok dikkatli süreceğim.', delta: 5, reply: 'İşte böyle! Ses güzel gelirse dinle.' },
      { text: 'Kaç beygir güç üretiyor?', delta: 3, reply: 'Sekiz yüze yakın. Ama yavaş git, anlaştık mı?' },
      { text: 'Sizin için sorun yok, işime bakıyorum.', delta: -1, reply: 'Hmm... peki, tamam.' } ] },
    waitLine: 'Motoru ısıtmadan zorlamayın demiştim, hazır mı?',
    thanks: 'Harika iş! Bir dahaki sefere yine sen ol.', grumble: 'Bu araca bu şekilde davranılmaz.',
  },
  {
    id: 'selin', name: 'Selin Arslan', role: 'Endişeli müşteri', age: 34, voice: 'Hızlı, tedirgin',
    look: { skin: '#e8c3a2', hair: '#5a3a24', shirt: '#6a8b72', pants: '#2c2c36', height: 1.66, build: 0.9, hairStyle: 'long' },
    vehicleId: 'tosun', plate: '35 SLN 131', arrive: T(13, 45), request: T(14, 50), patience: 0.35, tipBase: 0.4, lingers: true,
    opening: 'Merhaba... Bu araba babamdan kaldı, çok dikkat edeceğinizi umuyorum.',
    replies: { polite: 'Teşekkür ederim, içim biraz rahatladı.', neutral: 'Peki... ama çok tedirginim.', clarify: 'Evet lütfen, her şeyi açıkça anlatın.' },
    requests: [{ id: 'slow', line: 'Lütfen yavaş sürün ve park ettikten sonra bana bilgi verin. Camlara da dokunmayın.', ack: 'Yavaş sürüp park ettikten sonra size bilgi vereceğim.', record: 'Yavaş sürüş; park sonrası müşteriye bilgi verilecek; camlara dokunulmayacak.', check: 'inform' }],
    tariffReply: 'Tamam... peki. Ücreti sonradan artırmazsınız değil mi?',
    truth: [{ zone: 'left', type: 'Çizik' }, { zone: 'front', type: 'Kir/Çamur' }],
    dispute: { zone: 'left', line: 'Sol kapıda bu çizik yoktu! Teslim ederken pırıl pırıldı!' },
    chat: { npc: 'Park yeri güvenli mi? Kamera var mı?', options: [
      { text: 'Otoparkta kameralar var; aracınız numaralı park yerinde olacak.', delta: 6, reply: 'Ah, iyi... biraz rahatladım.' },
      { text: 'Kameraların kapsama alanı sınırlı ama sizi bilgilendireceğim.', delta: 8, reply: 'Dürüst olmanız hoşuma gitti, teşekkürler.' },
      { text: 'Merak etmeyin, her şey çok güvenli.', delta: 1, reply: 'Umarım öyledir...' } ] },
    waitLine: 'Araç yolda mı? Bir şey olmadı değil mi?',
    thanks: 'İyi ki dikkatli davrandınız. Teşekkürler!', grumble: 'Aracımın başına bir şey gelirse sizi sorumlu tutarım.',
  },
  {
    id: 'jonas', name: 'Jonas Weber', role: 'Turist', age: 52, voice: 'Yabancı aksanlı, yavaş',
    look: { skin: '#f0cfae', hair: '#b9b5ae', shirt: '#d97b3c', pants: '#8a8670', height: 1.88, build: 1.15, hairStyle: 'short' },
    vehicleId: 'kaya', plate: '07 JWB 520', arrive: T(14, 20), request: T(16, 10), patience: 0.8, tipBase: 0.6,
    opening: 'Merhaba, iyi günler! Ben turist. Aracımı bırakmak istiyorum, tamam mı?',
    replies: { polite: 'Çok güzel, teşekkür ederim! Türkler çok misafirperver.', neutral: 'Evet, evet, tamam.', clarify: 'Evet lütfen, yavaş anlatın. Türkçem az.' },
    requests: [{ id: 'nav', line: 'Navigasyon ekranı açık kalsın, kapatmayın lütfen.', ack: 'Navigasyon ekranına dokunmayacağım.', record: 'Navigasyon ekranı açık kalacak.', check: 'none' }],
    tariffReply: 'Saatlik yüz lira... Anladım, teşekkürler.',
    truth: [{ zone: 'hood', type: 'Kir/Çamur' }],
    chat: { npc: 'Sahil Yolu\u2019na buradan nasıl gidiyorum, biliyor musunuz?', options: [
      { text: 'Caddeden sağa dönün, iki ışık sonra Sahil Yolu tabelasını izleyin.', delta: 8, reply: 'Harika, çok teşekkürler! Tamam, iki ışık.' },
      { text: 'Kabinde bir harita var, size bir tane vereyim.', delta: 4, reply: 'Ah, çok nazik! Harita iyi olur.' },
      { text: 'Bilmiyorum, kusura bakmayın.', delta: -3, reply: 'Anladım, sorun değil.' } ] },
    waitLine: 'Aracım... ne zaman? Sorun yok, bekliyorum.',
    thanks: 'Çok teşekkürler! Türkiye harika. Bu sizin için.', grumble: 'Biraz uzun sürdü, ama tamam.',
  },
  {
    id: 'cem', name: 'Cem Yılmaz', role: 'Bütçeye dikkat eden müşteri', age: 24, voice: 'Rahat, samimi',
    look: { skin: '#c99a73', hair: '#18120d', shirt: '#7a2e2e', pants: '#394a63', height: 1.74, build: 0.85, hairStyle: 'short', beard: true },
    vehicleId: 'pars', plate: '16 CMY 216', arrive: T(17, 10), request: T(18, 30), patience: 0.65, tipBase: 0.35,
    opening: 'Selam abi, fiyat ne kadar? Önceden söyle de sonra şaşırmayalım.',
    replies: { polite: 'Sağ ol abi, böyle açık konuşmak güzel.', neutral: 'Tamam, anlat bakalım.', clarify: 'Evet anlat, kafam karışmasın.' },
    requests: [{ id: 'far', line: 'Yer fark etmez ama ücret yerden bağımsız değil mi?', ack: 'Ücret yerden bağımsız; sadece süreye göre hesaplanır.', record: 'Müşteriye tarife açıklandı: ücret yerden bağımsız.', check: 'none' }],
    tariffReply: 'Tamam, süre kısa tutarsa ucuz. Anlaştık.',
    truth: [{ zone: 'rear', type: 'Ezik' }, { zone: 'right', type: 'Çizik' }],
    chat: { npc: 'Park yeri uzak olursa ücret değişir mi?', options: [
      { text: 'Hayır, ücret yerden bağımsız; sadece süreye göre.', delta: 6, reply: 'Süper, tamam o zaman.' },
      { text: 'Tarifeyi birlikte okuyalım.', delta: 4, reply: 'İyi fikir, bir bakayım.' },
      { text: 'Bilmiyorum.', delta: -6, reply: 'Hmm, güven vermedi bu...' } ] },
    waitLine: 'Acelem yok ama uzatmayalım abi.',
    thanks: 'Sağ ol abi, hesap kitap net. Al şunu.', grumble: 'Bu kadar beklemek beni yordu.',
  },
  {
    id: 'ece', name: 'Ece Güneş', role: 'Konser müşterisi', age: 27, voice: 'Neşeli, enerjik',
    look: { skin: '#b57e57', hair: '#7a1f3a', shirt: '#2b2b66', pants: '#1c1c1c', height: 1.7, build: 0.92, hairStyle: 'long' },
    vehicleId: 'volt', plate: '34 ECE 190', arrive: T(18, 30), request: T(21, 5), patience: 0.5, tipBase: 0.7, cardFail: true,
    opening: 'Selam! Konser 19:30\u2019da başlıyor, çıkışta hemen arabamı isterim, bekletmeyin olur mu?',
    replies: { polite: 'Harikasın! Umarım müzik kadar işin de iyi gider.', neutral: 'Tamam, anahtar burada.', clarify: 'Evet söyle, ama konsere geç kalmayayım.' },
    requests: [{ id: 'cable', line: 'Şarj kablosu bagajda, ona dokunma lütfen. Çıkışta 21:05 gibi gelirim.', ack: 'Bagaja dokunmayacağım; 21:05 civarında aracınız hazır olacak.', record: 'Bagaja dokunulmayacak; müşteri 21:05 civarı gelecek.', check: 'none' }],
    tariffReply: 'Tamam, kartla ödeyeceğim, değil mi?',
    truth: [{ zone: 'trunk', type: 'Çizik' }],
    chat: { npc: 'Konser çıkışında kalabalık olur, araç hazır olur değil mi?', options: [
      { text: 'Çıkış zamanınızı bildirirseniz aracı önceden hazırlarım.', delta: 6, reply: 'Süper, mesaj atarım!' },
      { text: 'Kalabalıkta biraz gecikme olabilir.', delta: -1, reply: 'Anladım, yine de acele edin lütfen.' },
      { text: 'Garanti veremem.', delta: -4, reply: 'Hmm... pek içimi rahatlatmadı.' } ] },
    waitLine: 'Konser çıkışında hemen arabamı isterim, hâlâ hazır değil mi?',
    thanks: 'Mükemmel! İyi geceler, bu senin için.', grumble: 'Kalabalıkta beni bekletmeniz hiç hoş olmadı.',
  },
]

export const CUSTOMER_BY_ID: Record<string, Customer> = Object.fromEntries(CUSTOMERS.map((c) => [c.id, c]))

export const SPEED_STEPS = [0.5, 1, 3, 10]
export const SPEED_LABELS = ['1×', '2×', '6×', '20×']
export const BUSINESS = 'Gazi Vale & Otopark'
export const BUSINESS_ADDR = 'Gazi Cad. No: 24, Merkez'
export const START_CLOCK = T(11, 45)
export const WAGE = 900
