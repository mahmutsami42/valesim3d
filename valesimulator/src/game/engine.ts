import * as THREE from 'three'
import { useGame, activeJobs, type Job } from './store'
import { CUSTOMER_BY_ID, DROP, HANDOVER, SPACES, VEHICLES, WAIT_SPOT, type Look, type Space, type VehicleSpec } from './data'
import { engineStart, engineStop, engineUpdate, sfx } from './audio'

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const PI = Math.PI

// ---------- Çarpışma geometrisi ----------
interface OBB { x: number; z: number; hx: number; hz: number; r: number; jobId?: string; label: string }
function axes(o: OBB) { const c = Math.cos(o.r), s = Math.sin(o.r); return { lx: [c, -s], f: [s, c] } }
function overlap(a: OBB, b: OBB): boolean {
  const A = axes(a), B = axes(b)
  const sep = (ax: number[]) => {
    const pa = Math.abs(ax[0] * A.lx[0] + ax[1] * A.lx[1]) * a.hx + Math.abs(ax[0] * A.f[0] + ax[1] * A.f[1]) * a.hz
    const pb = Math.abs(ax[0] * B.lx[0] + ax[1] * B.lx[1]) * b.hx + Math.abs(ax[0] * B.f[0] + ax[1] * B.f[1]) * b.hz
    return Math.abs((b.x - a.x) * ax[0] + (b.z - a.z) * ax[1]) > pa + pb
  }
  return !(sep(A.lx) || sep(A.f) || sep(B.lx) || sep(B.f))
}
function pushCircle(px: number, pz: number, rad: number, o: OBB): [number, number] | null {
  const c = Math.cos(o.r), s = Math.sin(o.r)
  const dx = px - o.x, dz = pz - o.z
  const a = dx * c - dz * s, b = dx * s + dz * c
  let da = a - clamp(a, -o.hx, o.hx), db = b - clamp(b, -o.hz, o.hz)
  let d = Math.hypot(da, db)
  if (d >= rad) return null
  if (d < 1e-5) {
    const pa = o.hx - Math.abs(a), pb = o.hz - Math.abs(b)
    if (pa < pb) { da = Math.sign(a) || 1; db = 0; d = -pa } else { da = 0; db = Math.sign(b) || 1; d = -pb }
  } else { da /= d; db /= d }
  const push = rad - d
  return [(c * da + s * db) * push, (-s * da + c * db) * push]
}

// ---------- Doku yardımcıları ----------
function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void): THREE.CanvasTexture {
  const cv = document.createElement('canvas')
  cv.width = w; cv.height = h
  draw(cv.getContext('2d')!, w, h)
  const t = new THREE.CanvasTexture(cv)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}
function signMesh(text: string, w: number, h: number, bg: string, fg: string, sub?: string): THREE.Mesh {
  const tex = canvasTex(512, Math.round(512 * (h / w)), (c, W, H) => {
    c.fillStyle = bg; c.fillRect(0, 0, W, H)
    c.strokeStyle = fg; c.lineWidth = 8; c.strokeRect(10, 10, W - 20, H - 20)
    c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'
    c.font = `bold ${sub ? H * 0.42 : H * 0.5}px Arial, sans-serif`
    c.fillText(text, W / 2, sub ? H * 0.38 : H / 2, W - 40)
    if (sub) { c.font = `${H * 0.2}px Arial, sans-serif`; c.fillText(sub, W / 2, H * 0.76, W - 40) }
  })
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.25, roughness: 0.7 }))
}

// ---------- Araç ----------
interface CarEnt {
  id: string
  spec: VehicleSpec
  group: THREE.Group
  tires: THREE.Mesh[]
  frontPivots: THREE.Group[]
  steerWheel: THREE.Group
  interior: THREE.Group
  brakeMat: THREE.MeshStandardMaterial
  indMats: THREE.MeshStandardMaterial[]
  dashMat: THREE.MeshBasicMaterial
  x: number; z: number; h: number; v: number; steer: number; thr: number
  mode: 'path' | 'static' | 'player'
  path?: { pts: { x: number; z: number }[]; i: number; hold?: number; done?: () => void; final?: number; vmax: number }
  leaving?: boolean
  gear: 'D' | 'R'
  eye: { x: number; y: number; z: number }
  mirrorPos: { l: THREE.Vector3; r: THREE.Vector3; c: THREE.Vector3 }
}
const STYLE: Record<string, { cabL: number; cabZ: number; clr: number; bodyF: number }> = {
  classic: { cabL: 0.5, cabZ: -0.03, clr: 0.2, bodyF: 0.44 },
  city: { cabL: 0.62, cabZ: -0.06, clr: 0.2, bodyF: 0.42 },
  hatch: { cabL: 0.64, cabZ: -0.1, clr: 0.2, bodyF: 0.42 },
  sedan: { cabL: 0.46, cabZ: -0.05, clr: 0.18, bodyF: 0.42 },
  suv: { cabL: 0.65, cabZ: -0.06, clr: 0.3, bodyF: 0.46 },
  van: { cabL: 0.78, cabZ: 0.04, clr: 0.26, bodyF: 0.42 },
  super: { cabL: 0.42, cabZ: -0.1, clr: 0.12, bodyF: 0.56 },
}
const dashTex = canvasTex(256, 96, () => { /* sonradan çizilir */ })
function buildCar(spec: VehicleSpec): Omit<CarEnt, 'id' | 'x' | 'z' | 'h' | 'v' | 'steer' | 'thr' | 'mode' | 'gear'> {
  const g = new THREE.Group()
  const st = STYLE[spec.style]
  const L = spec.length, W = spec.width, H = spec.height
  const body = new THREE.MeshStandardMaterial({ color: spec.color, metalness: 0.65, roughness: 0.25 })
  const glass = new THREE.MeshStandardMaterial({ color: '#0e1722', metalness: 0.9, roughness: 0.05, transparent: true, opacity: 0.88 })
  const dark = new THREE.MeshStandardMaterial({ color: '#15171a', roughness: 0.9 })
  const wr = spec.style === 'suv' ? 0.38 : spec.style === 'super' ? 0.33 : spec.style === 'van' ? 0.34 : 0.31
  const clr = st.clr
  const bodyH = H * st.bodyF
  const bodyTop = clr + bodyH
  const cabH = H - bodyTop
  const cabL = L * st.cabL
  const cabZ = L * st.cabZ
  const add = (m: THREE.Mesh, cast = true) => { m.castShadow = cast; g.add(m); return m }
  const bx = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = g) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
    m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m
  }
  add(new THREE.Mesh(new THREE.BoxGeometry(W, bodyH, L), body)).position.set(0, clr + bodyH / 2, 0)
  bx(W * 0.9, cabH * 0.94, cabL, glass, 0, bodyTop + cabH * 0.47, cabZ)
  bx(W * 0.92, 0.06, cabL * 0.92, body, 0, H - 0.02, cabZ)
  // sütunlar
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(0.06, cabH * 0.94, 0.07, body, sx * W * 0.45, bodyTop + cabH * 0.47, cabZ + sz * cabL * 0.5)
  if (spec.style === 'super') {
    bx(W * 0.9, 0.05, 0.4, dark, 0, H + 0.08, -L / 2 + 0.3)
    bx(0.05, 0.14, 0.2, dark, W * 0.3, H + 0.02, -L / 2 + 0.3)
    bx(0.05, 0.14, 0.2, dark, -W * 0.3, H + 0.02, -L / 2 + 0.3)
  }
  if (spec.style === 'suv' || spec.style === 'van') bx(W * 0.7, 0.04, cabL * 0.8, dark, 0, H + 0.03, cabZ)
  // ışıklar
  const headMat = new THREE.MeshStandardMaterial({ color: '#fff7dd', emissive: '#fff2b8', emissiveIntensity: 0.6 })
  const brakeMat = new THREE.MeshStandardMaterial({ color: '#7a0b0b', emissive: '#ff1a1a', emissiveIntensity: 0.2 })
  const indMats: THREE.MeshStandardMaterial[] = []
  for (const sx of [-1, 1]) {
    bx(0.3, 0.1, 0.05, headMat, sx * W * 0.32, clr + bodyH * 0.7, L / 2)
    bx(0.3, 0.09, 0.05, brakeMat, sx * W * 0.34, clr + bodyH * 0.72, -L / 2)
    for (const sz of [-1, 1]) {
      const im = new THREE.MeshStandardMaterial({ color: '#8a5a00', emissive: '#ff9a00', emissiveIntensity: 0 })
      indMats.push(im)
      bx(0.12, 0.06, 0.05, im, sx * W * 0.44, clr + bodyH * 0.5, sz * (L / 2))
    }
  }
  bx(W * 0.98, 0.1, 0.1, dark, 0, clr + 0.08, L / 2 - 0.02)
  bx(W * 0.98, 0.1, 0.1, dark, 0, clr + 0.08, -L / 2 + 0.02)
  // tekerlekler
  const tires: THREE.Mesh[] = []
  const frontPivots: THREE.Group[] = []
  const tg = new THREE.CylinderGeometry(wr, wr, 0.25, 20)
  tg.rotateZ(PI / 2)
  const rg = new THREE.CylinderGeometry(wr * 0.62, wr * 0.62, 0.27, 12)
  rg.rotateZ(PI / 2)
  const tireMat = new THREE.MeshStandardMaterial({ color: '#16171a', roughness: 0.95 })
  const rimMat = new THREE.MeshStandardMaterial({ color: '#b9c0c8', metalness: 0.9, roughness: 0.3 })
  for (const sx of [-1, 1]) for (const sz of [1, -1]) {
    const pv = new THREE.Group()
    pv.position.set(sx * (W / 2 - 0.1), wr, sz * spec.wheelbase * 0.5)
    const t = new THREE.Mesh(tg, tireMat); t.castShadow = true
    const r = new THREE.Mesh(rg, rimMat)
    t.add(r)
    pv.add(t); g.add(pv); tires.push(t)
    if (sz === 1) frontPivots.push(pv)
  }
  // yan aynalar
  const mirrorZ = cabZ + cabL * 0.5 - 0.15
  for (const sx of [-1, 1]) bx(0.1, 0.1, 0.16, body, sx * (W / 2 + 0.07), bodyTop + 0.05, mirrorZ)
  // iç mekân
  const interior = new THREE.Group()
  g.add(interior)
  const ex = W * 0.24
  const ey = bodyTop + cabH * 0.5
  const ez = cabZ - cabL * 0.12
  bx(W * 0.86, 0.02, cabL * 0.95, dark, 0, bodyTop + 0.03, cabZ, interior)
  const seatMat = new THREE.MeshStandardMaterial({ color: '#2a2724', roughness: 0.8 })
  for (const sx of [-1, 1]) {
    bx(0.5, 0.12, 0.5, seatMat, sx * ex, bodyTop + 0.12, ez - 0.45, interior)
    bx(0.5, 0.55, 0.1, seatMat, sx * ex, bodyTop + 0.4, ez - 0.7, interior)
  }
  bx(0.5, 0.12, 0.5, seatMat, 0, bodyTop + 0.12, ez - 1.3, interior)
  bx(1.3, 0.5, 0.1, seatMat, 0, bodyTop + 0.35, ez - 1.55, interior)
  const dashZ = cabZ + cabL * 0.5 - 0.22
  bx(W * 0.86, 0.2, 0.42, dark, 0, bodyTop + 0.15, dashZ, interior)
  bx(W * 0.86, 0.04, 0.3, new THREE.MeshStandardMaterial({ color: '#25282d' }), 0, bodyTop + 0.27, dashZ - 0.02, interior)
  const dashMat = new THREE.MeshBasicMaterial({ map: dashTex })
  const dm = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.13), dashMat)
  dm.position.set(ex, bodyTop + 0.3, dashZ - 0.215 - 0.1 + 0.0)
  dm.position.z = dashZ - 0.215
  dm.rotation.y = PI
  dm.rotation.x = 0.25
  dm.position.y = bodyTop + 0.27
  interior.add(dm)
  // ayna (iç dikiz)
  bx(0.26, 0.07, 0.03, dark, 0, H - 0.12, cabZ + cabL * 0.5 - 0.08, interior)
  // direksiyon + eller
  const steerWheel = new THREE.Group()
  steerWheel.position.set(ex, bodyTop + 0.3, dashZ - 0.32)
  steerWheel.rotation.x = -0.9
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.021, 8, 28), new THREE.MeshStandardMaterial({ color: '#111', roughness: 0.6 }))
  steerWheel.add(ring)
  const sp = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.025, 0.02), dark)
  steerWheel.add(sp)
  const skin = new THREE.MeshStandardMaterial({ color: '#d9a77c', roughness: 0.7 })
  for (const sx of [-1, 1]) {
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), skin)
    hand.position.set(sx * 0.17, 0, 0.01)
    steerWheel.add(hand)
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.28, 8), new THREE.MeshStandardMaterial({ color: '#2c3e5c' }))
    arm.position.set(sx * 0.17, -0.1, -0.12)
    arm.rotation.x = 1.0
    steerWheel.add(arm)
  }
  interior.add(steerWheel)
  g.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).receiveShadow = false })
  return {
    spec, group: g, tires, frontPivots, steerWheel, interior, brakeMat, indMats, dashMat,
    eye: { x: ex, y: ey + 0.1, z: ez },
    mirrorPos: {
      l: new THREE.Vector3(W / 2 + 0.07, bodyTop + 0.1, mirrorZ),
      r: new THREE.Vector3(-(W / 2 + 0.07), bodyTop + 0.1, mirrorZ),
      c: new THREE.Vector3(0, H - 0.2, cabZ - cabL * 0.5),
    },
  }
}

// ---------- İnsan ----------
interface Human {
  g: THREE.Group
  legs: THREE.Group[]
  arms: THREE.Group[]
  x: number; z: number; tx: number; tz: number
  visible: boolean
  phase: number
  hideOnArrive: boolean
  speed: number
  watch: number
  face: { x: number; z: number } | null
  seed: number
}
function buildHuman(look: Look): Pick<Human, 'g' | 'legs' | 'arms'> {
  const g = new THREE.Group()
  const m = (c: string) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 })
  const b = look.build
  const mk = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, p: THREE.Object3D = g) => {
    const me = new THREE.Mesh(geo, mat); me.position.set(x, y, z); me.castShadow = true; p.add(me); return me
  }
  const legs: THREE.Group[] = []
  for (const sx of [-1, 1]) {
    const lg = new THREE.Group(); lg.position.set(sx * 0.1 * b, 0.86, 0); g.add(lg)
    mk(new THREE.BoxGeometry(0.14 * b, 0.82, 0.16 * b), m(look.pants), 0, -0.41, 0, lg)
    mk(new THREE.BoxGeometry(0.15 * b, 0.07, 0.26), m('#1a1a1a'), 0, -0.84, 0.05, lg)
    legs.push(lg)
  }
  mk(new THREE.BoxGeometry(0.42 * b, 0.6, 0.24 * b), m(look.shirt), 0, 1.18, 0)
  const arms: THREE.Group[] = []
  for (const sx of [-1, 1]) {
    const ag = new THREE.Group(); ag.position.set(sx * 0.27 * b, 1.44, 0); g.add(ag)
    mk(new THREE.BoxGeometry(0.1, 0.52, 0.1), m(look.shirt), 0, -0.26, 0, ag)
    mk(new THREE.SphereGeometry(0.05, 8, 8), m(look.skin), 0, -0.56, 0, ag)
    arms.push(ag)
  }
  const skin = m(look.skin)
  mk(new THREE.CylinderGeometry(0.05, 0.06, 0.1, 8), skin, 0, 1.53, 0)
  mk(new THREE.SphereGeometry(0.125, 14, 12), skin, 0, 1.67, 0)
  mk(new THREE.BoxGeometry(0.03, 0.03, 0.02), m('#111'), -0.05, 1.69, 0.115)
  mk(new THREE.BoxGeometry(0.03, 0.03, 0.02), m('#111'), 0.05, 1.69, 0.115)
  const hair = m(look.hair)
  if (look.hairStyle === 'short') { const h = mk(new THREE.SphereGeometry(0.13, 12, 8, 0, PI * 2, 0, PI * 0.55), hair, 0, 1.69, -0.01); h.rotation.x = -0.2 }
  if (look.hairStyle === 'long') {
    const h = mk(new THREE.SphereGeometry(0.135, 12, 8, 0, PI * 2, 0, PI * 0.55), hair, 0, 1.69, -0.01); h.rotation.x = -0.2
    mk(new THREE.BoxGeometry(0.26, 0.3, 0.08), hair, 0, 1.55, -0.1)
  }
  if (look.hairStyle === 'cap') {
    mk(new THREE.CylinderGeometry(0.13, 0.135, 0.07, 12), m('#c4141c'), 0, 1.76, 0)
    mk(new THREE.BoxGeometry(0.18, 0.015, 0.14), m('#c4141c'), 0, 1.74, 0.14)
  }
  if (look.beard) mk(new THREE.BoxGeometry(0.15, 0.07, 0.05), hair, 0, 1.6, 0.09)
  g.scale.set(look.height / 1.75, look.height / 1.75, look.height / 1.75)
  return { g, legs, arms }
}

// ---------- Motor ----------
export interface HudData {
  mode: 'walk' | 'drive'
  kmh: number
  gear: string
  view: 'fp' | 'tp'
  steer: number
  sensF: number
  sensR: number
  rearCam: boolean
  locked: boolean
  vehicle: string
  hasSensors: boolean
  hasRear: boolean
  hazard: boolean
  rects: { rear: R; left: R; right: R; cam: R } | null
  jobId: string | null
}
type R = { x: number; y: number; w: number; h: number }

export class Engine {
  container: HTMLElement
  renderer: THREE.WebGLRenderer
  scene = new THREE.Scene()
  camera: THREE.PerspectiveCamera
  hemi: THREE.HemisphereLight
  sun: THREE.DirectionalLight
  lamps: THREE.SpotLight[] = []
  lampMats: THREE.MeshStandardMaterial[] = []
  winMats: THREE.MeshStandardMaterial[] = []
  headSpot: THREE.SpotLight
  boothLight: THREE.PointLight
  rain: THREE.LineSegments
  statics: OBB[] = []
  cars = new Map<string, CarEnt>()
  humans = new Map<string, Human>()
  ambient: Human[] = []
  traffic: { c: ReturnType<typeof buildCar>; dir: number; v: number; z: number; x: number }[] = []
  hooks: THREE.Group[] = []
  beacon: THREE.Group
  beaconMat: THREE.MeshBasicMaterial
  bayHi: THREE.Mesh
  raf = 0
  last = performance.now()
  keys = new Set<string>()
  yaw = 0; pitch = 0; lookYaw = 0
  px = -4; pz = 20
  mode: 'walk' | 'drive' = 'walk'
  driving: CarEnt | null = null
  view: 'fp' | 'tp' = 'fp'
  worldVer = -1
  prevPanel: string | null = 'x'
  prevQuality = ''
  shake = 0
  lastHit = 0
  bob = 0
  hazard = false
  blink = 0
  dashT = 0
  menuT = 0
  cand: { d: number; text: string; act: () => void } | null = null
  hud: HudData = { mode: 'walk', kmh: 0, gear: 'D', view: 'fp', steer: 0, sensF: 3, sensR: 3, rearCam: false, locked: false, vehicle: '', hasSensors: false, hasRear: false, hazard: false, rects: null, jobId: null }
  dragging = false
  lockedAt = 0
  rts: { rear: THREE.WebGLRenderTarget; left: THREE.WebGLRenderTarget; right: THREE.WebGLRenderTarget; cam: THREE.WebGLRenderTarget }
  mcams: { rear: THREE.PerspectiveCamera; left: THREE.PerspectiveCamera; right: THREE.PerspectiveCamera; cam: THREE.PerspectiveCamera }
  uiScene = new THREE.Scene()
  uiCam = new THREE.OrthographicCamera(-0.5, 0.5, 0.5, -0.5, 0, 10)
  quad: THREE.Mesh
  quadMat: THREE.MeshBasicMaterial
  unsub: () => void
  listeners: [EventTarget, string, EventListener][] = []

  constructor(container: HTMLElement) {
    this.container = container
    const w = container.clientWidth || 800, h = container.clientHeight || 600
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    this.renderer.setSize(w, h)
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.renderer.shadowMap.autoUpdate = false
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.05
    container.appendChild(this.renderer.domElement)
    this.renderer.domElement.style.display = 'block'
    this.camera = new THREE.PerspectiveCamera(72, w / h, 0.1, 400)
    this.camera.rotation.order = 'YXZ'
    this.scene.background = new THREE.Color('#8fc4ef')
    this.scene.fog = new THREE.Fog('#8fc4ef', 60, 220)
    this.hemi = new THREE.HemisphereLight('#cfe6ff', '#4a4a44', 1)
    this.scene.add(this.hemi)
    this.sun = new THREE.DirectionalLight('#fff3dd', 2.2)
    this.sun.castShadow = true
    this.sun.shadow.camera.left = -40; this.sun.shadow.camera.right = 40; this.sun.shadow.camera.top = 40; this.sun.shadow.camera.bottom = -40
    this.sun.shadow.camera.near = 1; this.sun.shadow.camera.far = 200
    this.sun.shadow.bias = -0.0004
    this.scene.add(this.sun, this.sun.target)
    this.headSpot = new THREE.SpotLight('#fff4d6', 0, 40, 0.5, 0.5, 1)
    this.scene.add(this.headSpot, this.headSpot.target)
    this.boothLight = new THREE.PointLight('#ffe2a8', 9, 14)
    this.boothLight.position.set(-24, 2.7, 6)
    this.scene.add(this.boothLight)
    this.rain = this.buildRain()
    this.scene.add(this.rain)

    this.buildWorld()
    this.beaconMat = new THREE.MeshBasicMaterial({ color: '#ffb020', transparent: true, opacity: 0.28, depthWrite: false })
    this.beacon = new THREE.Group()
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 7, 20, 1, true), this.beaconMat)
    cyl.position.y = 3.5
    this.beacon.add(cyl)
    this.beacon.visible = false
    this.scene.add(this.beacon)
    this.bayHi = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 5.4), new THREE.MeshBasicMaterial({ color: '#ffd24a', transparent: true, opacity: 0.35, depthWrite: false }))
    this.bayHi.rotation.x = -PI / 2
    this.bayHi.position.y = 0.035
    this.bayHi.visible = false
    this.scene.add(this.bayHi)

    const mkRT = (w2: number, h2: number) => new THREE.WebGLRenderTarget(w2, h2)
    this.rts = { rear: mkRT(512, 112), left: mkRT(256, 144), right: mkRT(256, 144), cam: mkRT(384, 240) }
    const mc = (fov: number, asp: number) => new THREE.PerspectiveCamera(fov, asp, 0.2, 150)
    this.mcams = { rear: mc(45, 4.5), left: mc(40, 1.78), right: mc(40, 1.78), cam: mc(80, 1.6) }
    for (const c of Object.values(this.mcams)) c.rotation.order = 'YXZ'
    this.quadMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false })
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.quadMat)
    this.uiScene.add(this.quad)
    this.uiCam.position.z = 5

    this.bindEvents()
    this.unsub = useGame.subscribe((s, p) => {
      if (s.jobs !== p.jobs || s.worldVersion !== p.worldVersion) this.refreshHooks()
    })
    this.refreshHooks()
    this.loop = this.loop.bind(this)
    this.raf = requestAnimationFrame(this.loop)
  }

  // ---------- Olay dinleyicileri ----------
  on(t: EventTarget, ev: string, fn: (e: never) => void) {
    t.addEventListener(ev, fn as unknown as EventListener)
    this.listeners.push([t, ev, fn as unknown as EventListener])
  }
  bindEvents() {
    const el = this.renderer.domElement
    this.on(window, 'resize', () => this.resize())
    this.on(window, 'blur', () => this.keys.clear())
    this.on(window, 'keydown', (e: KeyboardEvent) => {
      const st = useGame.getState()
      if (st.phase !== 'playing') return
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return
      if (e.code === 'Escape') {
        if (st.ui.panel === null) { st.setPanel('pause'); this.unlock() } else if (st.ui.panel === 'pause') st.setPanel(null)
        else if (st.ui.panel === 'computer' || st.ui.panel === 'keywall' || st.ui.panel === 'help') st.setPanel(null)
        return
      }
      if (st.ui.panel !== null) return
      this.keys.add(e.code)
      if (['Space', 'ArrowUp', 'ArrowDown', 'Tab'].includes(e.code)) e.preventDefault()
      if (e.repeat) return
      if (e.code === 'KeyE' && this.mode === 'walk') this.cand?.act()
      if (e.code === 'KeyF' && this.mode === 'drive') this.exitCar()
      if (e.code === 'KeyV') this.view = this.view === 'fp' ? 'tp' : 'fp'
      if (e.code === 'KeyH') sfx.horn()
      if (e.code === 'KeyQ' && this.mode === 'drive') this.hazard = !this.hazard
      if (this.mode === 'drive' && this.driving) {
        const id = this.driving.id
        if (e.code === 'KeyZ') st.adjustSeat(id, 'seat', -1)
        if (e.code === 'KeyX') st.adjustSeat(id, 'seat', 1)
        if (e.code === 'KeyC') st.adjustSeat(id, 'mirror', -1)
        if (e.code === 'KeyB') st.adjustSeat(id, 'mirror', 1)
        if (e.code === 'KeyR') st.restoreSeat(id)
      }
    })
    this.on(window, 'keyup', (e: KeyboardEvent) => this.keys.delete(e.code))
    this.on(el, 'mousedown', () => {
      if (useGame.getState().ui.panel !== null) return
      this.dragging = true
      this.tryLock()
    })
    this.on(window, 'mouseup', () => (this.dragging = false))
    this.on(window, 'mousemove', (e: MouseEvent) => {
      if (useGame.getState().ui.panel !== null) return
      if ((document.pointerLockElement === el || this.dragging) && Math.abs(e.movementX) < 250 && Math.abs(e.movementY) < 250) {
        const s = 0.0022 * useGame.getState().settings.sens
        if (this.mode === 'walk') this.yaw -= e.movementX * s
        else this.lookYaw = clamp(this.lookYaw - e.movementX * s, -2.3, 2.3)
        this.pitch = clamp(this.pitch - e.movementY * s, -1.2, 1.2)
      }
    })
    this.on(document, 'pointerlockchange', () => {
      const locked = document.pointerLockElement === el
      this.hud.locked = locked
      if (!locked && performance.now() - this.lockedAt > 400) {
        const st = useGame.getState()
        if (st.phase === 'playing' && st.ui.panel === null) st.setPanel('pause')
      }
    })
  }
  tryLock() {
    try {
      this.lockedAt = performance.now()
      const p = this.renderer.domElement.requestPointerLock() as unknown as Promise<void> | undefined
      if (p && typeof p.catch === 'function') p.catch(() => { /* kilitlenemedi: sürükleyerek bakış */ })
    } catch { /* yok */ }
  }
  unlock() { try { if (document.pointerLockElement) document.exitPointerLock() } catch { /* yok */ } }
  resize() {
    const w = this.container.clientWidth, h = this.container.clientHeight
    if (!w || !h) return
    this.renderer.setSize(w, h)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
  }
  dispose() {
    cancelAnimationFrame(this.raf)
    this.unsub()
    this.listeners.forEach(([t, e, f]) => t.removeEventListener(e, f))
    engineStop()
    this.unlock()
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }

  // ---------- Dünya ----------
  addStatic(x: number, z: number, hx: number, hz: number, label: string, r = 0) { this.statics.push({ x, z, hx, hz, r, label }) }
  box(w: number, h: number, d: number, color: THREE.ColorRepresentation, x: number, y: number, z: number, opts: { rough?: number; metal?: number; cast?: boolean; recv?: boolean } = {}) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: opts.rough ?? 0.85, metalness: opts.metal ?? 0 }))
    m.position.set(x, y, z); m.castShadow = opts.cast ?? true; m.receiveShadow = opts.recv ?? true
    this.scene.add(m)
    return m
  }
  plane(w: number, d: number, mat: THREE.Material, x: number, y: number, z: number) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat)
    m.rotation.x = -PI / 2; m.position.set(x, y, z); m.receiveShadow = true
    this.scene.add(m)
    return m
  }
  building(x: number, z: number, w: number, d: number, h: number, color: string, sign?: { text: string; bg: string; fg: string }, faceZ = 1) {
    const win = canvasTex(128, 128, (c) => {
      c.fillStyle = '#d6d3cc'; c.fillRect(0, 0, 128, 128)
      c.fillStyle = '#26384d'
      for (const wx of [8, 72]) for (const wy of [10, 72]) c.fillRect(wx, wy, 48, 46)
    })
    const em = canvasTex(128, 128, (c) => {
      c.fillStyle = '#000'; c.fillRect(0, 0, 128, 128)
      let s = (x * 13 + z * 7 + 3) | 0
      for (const wx of [8, 72]) for (const wy of [10, 72]) { s = (s * 1103515245 + 12345) & 0x7fffffff; if ((s >> 8) % 100 < 45) { c.fillStyle = '#ffd68a'; c.fillRect(wx, wy, 48, 46) } }
    })
    for (const t of [win, em]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(Math.max(1, Math.round(w / 3.4)), Math.max(1, Math.round(h / 3.4))) }
    const mat = new THREE.MeshStandardMaterial({ color, map: win, emissiveMap: em, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.9 })
    this.winMats.push(mat)
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
    m.position.set(x, h / 2, z); m.castShadow = true; m.receiveShadow = true
    this.scene.add(m)
    this.addStatic(x, z, w / 2, d / 2, 'Bina')
    if (sign) {
      const s = signMesh(sign.text, Math.min(w - 1, 8), 1.5, sign.bg, sign.fg)
      s.position.set(x, 3.3, z + faceZ * (d / 2 + 0.06))
      if (faceZ < 0) s.rotation.y = PI
      this.scene.add(s)
      const aw = this.box(Math.min(w - 0.5, 8.4), 0.12, 1.1, '#444', x, 2.45, z + faceZ * (d / 2 + 0.5))
      aw.rotation.x = faceZ * 0.35
    }
  }
  tree(x: number, z: number) {
    this.box(0.3, 2.2, 0.3, '#5a4630', x, 1.1, z)
    const f = new THREE.Mesh(new THREE.SphereGeometry(1.5, 10, 8), new THREE.MeshStandardMaterial({ color: '#3d6b3a', roughness: 1 }))
    f.position.set(x, 3.3, z); f.castShadow = true
    this.scene.add(f)
    this.addStatic(x, z, 0.3, 0.3, 'Ağaç')
  }
  lamp(x: number, z: number, withLight: boolean) {
    this.box(0.14, 6.5, 0.14, '#3a3d42', x, 3.25, z)
    const mat = new THREE.MeshStandardMaterial({ color: '#fff3cf', emissive: '#ffd68a', emissiveIntensity: 0 })
    this.lampMats.push(mat)
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.14, 0.4), mat)
    head.position.set(x, 6.55, z)
    this.scene.add(head)
    this.addStatic(x, z, 0.15, 0.15, 'Direk')
    if (withLight) {
      const sp = new THREE.SpotLight('#ffe0a8', 0, 28, 1.1, 0.7, 1.2)
      sp.position.set(x, 6.4, z)
      sp.target.position.set(x, 0, z)
      this.scene.add(sp, sp.target)
      this.lamps.push(sp)
    }
  }
  buildRain() {
    const n = 1400
    const pos = new Float32Array(n * 6)
    for (let i = 0; i < n; i++) {
      const x = (Math.random() - 0.5) * 60, y = Math.random() * 25, z = (Math.random() - 0.5) * 60
      pos.set([x, y, z, x, y - 0.6, z], i * 6)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#b8c8dc', transparent: true, opacity: 0.45 }))
    l.frustumCulled = false
    l.visible = false
    return l
  }
  buildWorld() {
    const S = this.scene
    // zemin
    const asphalt = new THREE.MeshStandardMaterial({ color: '#2b2e33', roughness: 0.95 })
    const lotMat = new THREE.MeshStandardMaterial({ color: '#3b3f45', roughness: 0.92 })
    const walk = new THREE.MeshStandardMaterial({ color: '#9b9a94', roughness: 0.95 })
    const grass = new THREE.MeshStandardMaterial({ color: '#59634f', roughness: 1 })
    this.plane(500, 500, grass, 0, -0.02, 0)
    this.plane(320, 12, asphalt, 0, 0.0, 28)
    this.plane(320, 5, walk, 0, 0.02, 20.5)
    this.plane(320, 5, walk, 0, 0.02, 36.5)
    this.plane(61, 40, lotMat, 0, 0.03, -3.5)
    this.plane(26, 6, lotMat, 0.5, 0.03, 19)
    // yol çizgileri
    const dash = new THREE.MeshBasicMaterial({ color: '#e8e8e0' })
    for (let x = -150; x < 150; x += 6) this.plane(3, 0.15, dash, x, 0.02, 28)
    for (let i = 0; i < 8; i++) this.plane(0.6, 3.2, dash, 22 + i * 1.1, 0.025, 28)
    // park yerleri
    for (const sp of SPACES) this.buildBay(sp)
    // karşılama / teslim alanları
    const zoneTex = (txt: string, col: string) => canvasTex(256, 420, (c, w, h) => {
      c.clearRect(0, 0, w, h); c.strokeStyle = col; c.lineWidth = 14; c.strokeRect(10, 10, w - 20, h - 20)
      c.fillStyle = col; c.textAlign = 'center'; c.font = 'bold 44px Arial'; c.fillText(txt, w / 2, h - 50)
      c.font = 'bold 30px Arial'; c.fillText('VALE', w / 2, 70)
    })
    for (const [pt, txt, col] of [[DROP, 'KARŞILAMA', '#ffd24a'], [HANDOVER, 'TESLİM', '#5fd68a']] as const) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 5.9), new THREE.MeshBasicMaterial({ map: zoneTex(txt, col), transparent: true }))
      m.rotation.x = -PI / 2; m.position.set(pt.x, 0.045, pt.z); S.add(m)
    }
    // çitler ve duvar
    const fenceMat = '#c9ccd0'
    const wall = this.box(61, 2.2, 0.5, '#8d8f93', 0, 1.1, -23.2); void wall
    this.addStatic(0, -23.2, 30.5, 0.3, 'Duvar')
    this.box(0.4, 1.2, 40, fenceMat, -30.2, 0.6, -3.5); this.addStatic(-30.2, -3.5, 0.3, 20, 'Çit')
    this.box(0.4, 1.2, 40, fenceMat, 30.2, 0.6, -3.5); this.addStatic(30.2, -3.5, 0.3, 20, 'Çit')
    this.box(22, 1.2, 0.4, fenceMat, -19, 0.6, 16.2); this.addStatic(-19, 16.2, 11, 0.3, 'Çit')
    this.box(21, 1.2, 0.4, fenceMat, 19.5, 0.6, 16.2); this.addStatic(19.5, 16.2, 10.5, 0.3, 'Çit')
    // giriş kemeri
    this.box(0.4, 4.8, 0.4, '#30343a', -8, 2.4, 16.2); this.box(0.4, 4.8, 0.4, '#30343a', 9, 2.4, 16.2)
    this.addStatic(-8, 16.2, 0.3, 0.3, 'Direk'); this.addStatic(9, 16.2, 0.3, 0.3, 'Direk')
    this.box(17.4, 1.6, 0.4, '#20242a', 0.5, 5.2, 16.2)
    const arch = signMesh('GAZİ VALE & OTOPARK', 15.6, 1.3, '#16365f', '#ffffff', undefined)
    arch.position.set(0.5, 5.2, 16.42); S.add(arch)
    const arch2 = signMesh('ÇIKIŞ · YAVAŞ GİDİN', 15.6, 1.3, '#16365f', '#ffffff')
    arch2.position.set(0.5, 5.2, 15.98); arch2.rotation.y = PI; S.add(arch2)
    const tar = signMesh('TARİFE KABİNDE', 4, 0.7, '#f2f2f2', '#16365f')
    tar.position.set(-9.5, 1.5, 16.45); S.add(tar)
    const lim = signMesh('MAKS. 20 km/s', 3.4, 0.7, '#fff', '#c4141c')
    lim.position.set(0, 1.5, -22.9); S.add(lim)
    const info = signMesh('PARK ALANI · ARAÇLAR VALE İLE', 9, 1, '#16365f', '#fff')
    info.position.set(14, 1.5, -22.9); S.add(info)
    // bayrak
    this.box(0.1, 9, 0.1, '#bbb', 25, 4.5, 14)
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.6), new THREE.MeshBasicMaterial({
      side: THREE.DoubleSide,
      map: canvasTex(240, 160, (c, w, h) => {
        c.fillStyle = '#d4121f'; c.fillRect(0, 0, w, h)
        c.fillStyle = '#fff'; c.beginPath(); c.arc(w * 0.38, h / 2, h * 0.28, 0, PI * 2); c.fill()
        c.fillStyle = '#d4121f'; c.beginPath(); c.arc(w * 0.44, h / 2, h * 0.23, 0, PI * 2); c.fill()
        c.fillStyle = '#fff'; c.beginPath(); c.arc(w * 0.6, h / 2, h * 0.08, 0, PI * 2); c.fill()
      }),
    }))
    flag.position.set(26.3, 8, 14); S.add(flag)
    this.addStatic(25, 14, 0.2, 0.2, 'Bayrak direği')

    this.buildBooth()

    // yol işaretleri
    const sp1 = signMesh('P', 1.1, 1.1, '#1b5fc1', '#fff'); sp1.position.set(10.3, 2.6, 21.2); S.add(sp1); this.box(0.1, 2.6, 0.1, '#777', 10.3, 1.3, 21)
    const sp2 = signMesh('DUR', 1.1, 1.1, '#c4141c', '#fff'); sp2.position.set(-9.5, 2.4, 21); S.add(sp2); this.box(0.1, 2.4, 0.1, '#777', -9.5, 1.2, 20.9)
    const sp3 = signMesh('30', 1, 1, '#fff', '#c4141c'); sp3.position.set(14, 2.4, 21); S.add(sp3); this.box(0.1, 2.4, 0.1, '#777', 14, 1.2, 20.9)
    // otobüs durağı
    this.box(4, 0.15, 1.6, '#3a4b5e', 36, 2.6, 21.5); this.box(0.1, 2.6, 1.6, '#cbd4dc', 34.1, 1.3, 21.5); this.box(0.1, 2.6, 1.6, '#cbd4dc', 37.9, 1.3, 21.5)
    const dur = signMesh('DURAK', 1.6, 0.6, '#1b5fc1', '#fff'); dur.position.set(36, 3.1, 20.7); dur.rotation.y = PI; S.add(dur)
    // direkler
    ;[[-26, 19.5], [-12, 19.5], [16, 19.5], [30, 19.5], [-40, 37], [-10, 37], [20, 37], [48, 37], [-26, -4], [26, -4], [0, -21], [0, 8]].forEach(([x, z], i) => this.lamp(x, z, i >= 6 && i < 12 ? true : i < 4))
    ;[[-34, 21], [-18, 21], [22, 21], [-44, 36], [4, 37], [34, 37]].forEach(([x, z]) => this.tree(x, z))
    // binalar — karşı sokak (dükkânlar)
    const shops: [string, string, string][] = [['ECZANE', '#0f6b3a', '#fff'], ['Çınar Kafe', '#5a3a22', '#ffe8c0'], ['Lokanta Sultan', '#8b1e1e', '#fff'], ['SİMİTÇİ', '#d9a21b', '#2b1a00'], ['Kuaför Nazlı', '#6a3b78', '#fff'], ['OTEL BOĞAZ', '#16365f', '#ffd24a'], ['MARKET', '#c4141c', '#fff'], ['Oto Yıkama', '#1b5fc1', '#fff'], ['Tamirci Usta', '#333', '#ffd24a']]
    shops.forEach(([t, bg, fg], i) => {
      const x = -52 + i * 12.5
      this.building(x, 46, 11, 14, 9 + (i % 3) * 3.5, ['#c9b79c', '#b8a58a', '#d3c7b0', '#a9a396'][i % 4], { text: t, bg, fg }, -1)
    })
    // yan ve arka binalar
    ;[[-50, -10, 14, 30, 22], [-50, 22, 14, 14, 16], [50, -10, 14, 30, 26], [50, 8, 14, 12, 14], [-30, -40, 22, 14, 30], [0, -42, 20, 14, 22], [30, -40, 22, 14, 34]].forEach(([x, z, w, d, h], i) =>
      this.building(x, z, w, d, h, ['#bdb4a5', '#a8a091', '#cfc6b6', '#9e9a90'][i % 4]))
    const kk = signMesh('KÜLTÜR MERKEZİ · KONSER', 12, 1.6, '#201030', '#ffd24a'); kk.position.set(50, 6, 14.1); kk.rotation.y = PI / 2 * 0; S.add(kk); kk.position.set(43, 6, 8); kk.rotation.y = -PI / 2
    // trafik
    const ids = ['bora', 'cita', 'pars', 'kaya', 'tosun', 'yolcu']
    ids.forEach((id, i) => {
      const b = buildCar(VEHICLES[id])
      const dir = i % 2 === 0 ? 1 : -1
      const x = -120 + i * 45
      b.group.position.set(x, 0, dir > 0 ? 30.6 : 26.4)
      b.group.rotation.y = dir > 0 ? PI / 2 : -PI / 2
      b.interior.visible = false
      S.add(b.group)
      this.traffic.push({ c: b, dir, v: 6 + (i % 3) * 2.2, z: dir > 0 ? 30.6 : 26.4, x })
    })
    // yayalar
    const looks: Look[] = [
      { skin: '#d9a77c', hair: '#2a2018', shirt: '#4a7a9b', pants: '#2a2a3a', height: 1.78, build: 1, hairStyle: 'short' },
      { skin: '#c68e63', hair: '#222', shirt: '#c25a5a', pants: '#3a4a5a', height: 1.64, build: 0.9, hairStyle: 'long' },
      { skin: '#eac7a6', hair: '#6b4a2a', shirt: '#7a9b4a', pants: '#554', height: 1.7, build: 1.1, hairStyle: 'cap' },
      { skin: '#b57e57', hair: '#111', shirt: '#e0c15a', pants: '#222', height: 1.85, build: 1.2, hairStyle: 'none', beard: true },
      { skin: '#e2b896', hair: '#ccc', shirt: '#6a3b78', pants: '#333', height: 1.6, build: 0.95, hairStyle: 'long' },
    ]
    looks.forEach((lk, i) => {
      const b = buildHuman(lk)
      const h: Human = { ...b, x: -40 + i * 18, z: i % 2 ? 21 : 36.5, tx: 60, tz: i % 2 ? 21 : 36.5, visible: true, phase: i * 2, hideOnArrive: false, speed: 1.1 + i * 0.12, watch: 0, face: null, seed: i }
      h.g.position.set(h.x, 0, h.z)
      S.add(h.g)
      this.ambient.push(h)
    })
  }
  buildBay(sp: Space) {
    const tex = canvasTex(256, 512, (c, w, h) => {
      c.clearRect(0, 0, w, h)
      c.strokeStyle = '#f4f4f0'; c.lineWidth = 12
      c.beginPath(); c.moveTo(6, 0); c.lineTo(6, h); c.moveTo(w - 6, 0); c.lineTo(w - 6, h)
      if (sp.row === 'A') { c.moveTo(0, 6); c.lineTo(w, 6) } else { c.moveTo(0, h - 6); c.lineTo(w, h - 6) }
      c.stroke()
      const y = sp.row === 'A' ? h - 120 : 120
      c.fillStyle = '#1b5fc1'; c.beginPath(); c.roundRect(w / 2 - 70, y - 62, 140, 124, 18); c.fill()
      c.strokeStyle = '#fff'; c.lineWidth = 6; c.stroke()
      c.fillStyle = '#fff'; c.font = 'bold 100px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'
      c.fillText(String(sp.no), w / 2, y + 6)
    })
    const m = new THREE.Mesh(new THREE.PlaneGeometry(sp.w, sp.d), new THREE.MeshBasicMaterial({ map: tex, transparent: true }))
    m.rotation.x = -PI / 2
    m.position.set(sp.cx, 0.04, sp.cz)
    this.scene.add(m)
    // dik numara levhası
    const post = sp.row === 'A' ? -22.5 : -4.0
    if (sp.row === 'A') {
      const s = signMesh(String(sp.no), 0.8, 0.8, '#1b5fc1', '#fff')
      s.position.set(sp.cx, 1.7, post + 0.1)
      this.scene.add(s)
    } else {
      this.box(0.08, 1.6, 0.08, '#555', sp.cx, 0.8, post)
      const s = signMesh(String(sp.no), 0.8, 0.8, '#1b5fc1', '#fff')
      s.position.set(sp.cx, 1.9, post - 0.06)
      s.rotation.y = PI
      this.scene.add(s)
      this.addStatic(sp.cx, post, 0.08, 0.08, 'Levha direği')
    }
  }
  buildBooth() {
    const S = this.scene
    this.box(6.4, 0.12, 8.4, '#7d7a72', -24, 0.07, 6)
    this.box(0.25, 3.1, 8.4, '#cfd3d8', -27, 1.55, 6); this.addStatic(-27, 6, 0.2, 4.2, 'Kabin duvarı')
    this.box(6.2, 3.1, 0.25, '#cfd3d8', -24, 1.55, 2); this.addStatic(-24, 2, 3.1, 0.2, 'Kabin duvarı')
    this.box(6.2, 3.1, 0.25, '#cfd3d8', -24, 1.55, 10); this.addStatic(-24, 10, 3.1, 0.2, 'Kabin duvarı')
    this.box(6.8, 0.2, 8.8, '#2c3440', -24, 3.2, 6)
    const bs = signMesh('VALE KABİNİ', 4.2, 0.8, '#16365f', '#ffd24a'); bs.position.set(-20.55, 3.2, 6); bs.rotation.y = PI / 2; S.add(bs)
    // masa + bilgisayar
    this.box(2.6, 0.85, 0.9, '#6a4b32', -23, 0.45, 3.0); this.addStatic(-23, 3.0, 1.3, 0.45, 'Masa')
    this.box(0.9, 0.55, 0.05, '#0c0f14', -23, 1.3, 2.7)
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.47), new THREE.MeshBasicMaterial({
      map: canvasTex(256, 144, (c, w, h) => {
        c.fillStyle = '#10243d'; c.fillRect(0, 0, w, h)
        c.fillStyle = '#ffd24a'; c.font = 'bold 20px Arial'; c.fillText('VALE YÖNETİM', 14, 30)
        c.fillStyle = '#9fd0ff'; c.font = '14px Arial'; c.fillText('Vardiya · Otopark · Anahtarlar', 14, 56)
        c.fillStyle = '#2d6a4f'; for (let i = 0; i < 15; i++) c.fillRect(14 + (i % 8) * 28, 76 + Math.floor(i / 8) * 30, 22, 22)
      }),
    }))
    scr.position.set(-23, 1.3, 2.74); scr.rotation.y = 0; S.add(scr)
    this.box(0.4, 0.3, 0.3, '#ddd', -21.9, 1.0, 3.0)
    this.box(0.3, 0.12, 0.2, '#222', -23.9, 0.92, 3.1)
    this.box(0.5, 0.18, 0.3, '#444', -22.6, 0.94, 3.3)
    // kayıp eşya dolabı
    this.box(1.6, 2.1, 0.55, '#516070', -24.5, 1.05, 9.6); this.addStatic(-24.5, 9.6, 0.8, 0.3, 'Dolap')
    const lp = signMesh('KAYIP EŞYA', 1.4, 0.35, '#c4141c', '#fff'); lp.position.set(-24.5, 1.75, 9.3); lp.rotation.y = PI; S.add(lp)
    // personel panosu
    const nb = signMesh('VARDİYA PANOSU', 1.8, 1.2, '#2b4a3a', '#fff', 'Hız sınırı 20 km/s'); nb.position.set(-21.9, 1.9, 2.15); nb.rotation.y = 0; S.add(nb)
    // anahtar duvarı
    this.box(0.1, 2.2, 4.2, '#3b2a1c', -26.82, 1.6, 6)
    const hk = signMesh('ANAHTAR DUVARI', 3.4, 0.4, '#16365f', '#fff'); hk.position.set(-26.74, 2.85, 6); hk.rotation.y = PI / 2; S.add(hk)
    for (let i = 0; i < 15; i++) {
      const row = Math.floor(i / 5), col = i % 5
      const z = 4.5 + (4 - col) * 0.75, y = 2.35 - row * 0.62
      const lab = signMesh(String(i + 1), 0.3, 0.2, '#101820', '#fff')
      lab.position.set(-26.74, y - 0.32, z); lab.rotation.y = PI / 2; S.add(lab)
      const hookM = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.16, 6), new THREE.MeshStandardMaterial({ color: '#b0b6bd', metalness: 0.8 }))
      hookM.rotation.z = PI / 2; hookM.position.set(-26.7, y, z); S.add(hookM)
      const key = new THREE.Group()
      key.position.set(-26.62, y - 0.02, z)
      const tag = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.24, 0.16), new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL((i * 0.067) % 1, 0.7, 0.5) }))
      tag.position.y = -0.14
      const num = signMesh(String(i + 1), 0.13, 0.13, '#ffffff', '#111')
      num.position.set(0.02, -0.14, 0); num.rotation.y = PI / 2
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.008, 6, 12), new THREE.MeshStandardMaterial({ color: '#c0c6cd', metalness: 0.9 }))
      ring.rotation.y = PI / 2
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.1, 0.03), new THREE.MeshStandardMaterial({ color: '#c0c6cd', metalness: 0.9 }))
      blade.position.y = -0.33
      key.add(tag, num, ring, blade)
      S.add(key)
      this.hooks[i] = key
    }
  }
  refreshHooks() {
    const st = useGame.getState()
    for (let i = 0; i < 15; i++) {
      const j = Object.values(st.jobs).find((x) => x.spaceNo === i + 1 && x.status !== 'closed')
      if (this.hooks[i]) this.hooks[i].visible = !!j && j.key === 'hook'
    }
  }

  // ---------- Dünya senkronu ----------
  makeCar(job: Job): CarEnt {
    const c = CUSTOMER_BY_ID[job.cid]
    const spec = VEHICLES[c.vehicleId]
    const b = buildCar(spec)
    const car: CarEnt = { id: job.id, ...b, x: 0, z: 0, h: 0, v: 0, steer: 0, thr: 0, mode: 'static', gear: 'D' }
    car.interior.visible = false
    this.scene.add(car.group)
    this.cars.set(job.id, car)
    return car
  }
  makeHuman(job: Job): Human {
    const c = CUSTOMER_BY_ID[job.cid]
    const b = buildHuman(c.look)
    const h: Human = { ...b, x: 0, z: 0, tx: 0, tz: 0, visible: false, phase: Math.random() * 6, hideOnArrive: false, speed: 1.25, watch: 0, face: null, seed: job.cid.length }
    h.g.visible = false
    this.scene.add(h.g)
    this.humans.set(job.id, h)
    return h
  }
  placeCar(car: CarEnt, x: number, z: number, h: number) { car.x = x; car.z = z; car.h = h; car.v = 0; car.mode = 'static'; this.applyCar(car) }
  baySpot(no: number) { const sp = SPACES.find((s) => s.no === no)!; return { x: sp.cx, z: sp.cz } }
  syncWorld() {
    for (const c of this.cars.values()) this.scene.remove(c.group)
    for (const h of this.humans.values()) this.scene.remove(h.g)
    this.cars.clear(); this.humans.clear()
    if (this.driving) { engineStop(); this.driving = null }
    this.mode = 'walk'
    this.px = -4; this.pz = 20; this.yaw = PI
    this.pitch = 0
    const st = useGame.getState()
    for (const j of activeJobs(st)) this.ensureEntities(j, true)
    this.refreshHooks()
  }
  ensureEntities(j: Job, instant = false) {
    let car = this.cars.get(j.id)
    let hum = this.humans.get(j.id)
    if (!car) {
      car = this.makeCar(j)
      if (j.status === 'arriving') {
        this.placeCar(car, -80, 30.6, PI / 2)
        car.mode = 'path'
        car.path = { pts: [{ x: -80, z: 30.6 }, { x: -12, z: 30.6 }, { x: -6.5, z: 26.5 }, { x: DROP.x, z: 21 }, { x: DROP.x, z: DROP.z }], i: 1, hold: 3, vmax: 10, final: DROP.heading, done: () => useGame.getState().onArrivedDrop(j.id) }
      } else if (['parked', 'requested'].includes(j.status) && j.spaceNo) {
        const p = this.baySpot(j.spaceNo)
        this.placeCar(car, p.x, p.z, PI)
      } else if (['ready', 'payment'].includes(j.status)) this.placeCar(car, HANDOVER.x, HANDOVER.z, HANDOVER.heading)
      else this.placeCar(car, DROP.x, DROP.z, DROP.heading)
    }
    if (!hum) {
      hum = this.makeHuman(j)
      if (instant) {
        const d = this.desired(j)
        if (d && !d.hide) { hum.x = hum.tx = d.x; hum.z = hum.tz = d.z; hum.visible = true; hum.g.visible = true }
      }
    }
  }
  desired(j: Job): { x: number; z: number; hide?: boolean } | null {
    const c = CUSTOMER_BY_ID[j.cid]
    switch (j.status) {
      case 'arriving': return null
      case 'waiting': case 'checkin': return { x: DROP.x - 2.7, z: DROP.z + 0.6 }
      case 'parking': case 'parked':
        return c.lingers ? WAIT_SPOT : { x: 10, z: 38, hide: true }
      case 'requested': case 'retrieving': return WAIT_SPOT
      case 'ready': case 'payment': return { x: HANDOVER.x - 2.7, z: HANDOVER.z + 0.6 }
      default: return { x: 10, z: 38, hide: true }
    }
  }
  dropBusy(except: string): boolean {
    for (const j of activeJobs(useGame.getState())) {
      if (j.id === except) continue
      const car = this.cars.get(j.id)
      if (!car) continue
      if (['waiting', 'checkin'].includes(j.status) || (j.status === 'parking' && Math.hypot(car.x - DROP.x, car.z - DROP.z) < 4.5) || (j.status === 'arriving' && car.mode === 'path' && car.path && car.path.i >= 4)) return true
    }
    return false
  }

  // ---------- Araç fiziği ----------
  applyCar(car: CarEnt) {
    car.group.position.set(car.x, 0, car.z)
    car.group.rotation.y = car.h
    car.frontPivots.forEach((p) => (p.rotation.y = car.steer))
  }
  obbOf(car: CarEnt): OBB { return { x: car.x, z: car.z, hx: car.spec.width / 2, hz: car.spec.length / 2, r: car.h, jobId: car.id, label: 'Araç' } }
  obstaclesFor(self: CarEnt | null): OBB[] {
    const out = [...this.statics]
    for (const c of this.cars.values()) if (c !== self && c.mode !== 'path') out.push(this.obbOf(c))
    return out
  }
  sensor(car: CarEnt, dir: number, obs: OBB[]): number {
    const f = [Math.sin(car.h) * dir, Math.cos(car.h) * dir]
    for (let d = 0.2; d <= 3; d += 0.2) {
      const o: OBB = { x: car.x + f[0] * (d + 0.0), z: car.z + f[1] * (d + 0.0), hx: car.spec.width / 2 * 0.95, hz: car.spec.length / 2, r: car.h, label: '' }
      for (const b of obs) if (overlap(o, b)) return Math.max(0, d - 0.2)
    }
    return 3
  }
  updatePlayerCar(car: CarEnt, dt: number, enabled: boolean) {
    const spec = car.spec
    const k = (c: string) => enabled && this.keys.has(c)
    const st = useGame.getState()
    const job = st.jobs[car.id]
    const up = k('KeyW') || k('ArrowUp'), down = k('KeyS') || k('ArrowDown')
    const left = k('KeyA') || k('ArrowLeft'), right = k('KeyD') || k('ArrowRight')
    const hb = k('Space')
    const auto = spec.gearbox !== 'Manuel'
    if (down && car.v <= 0.3) car.gear = 'R'
    if (up && car.v >= -0.3) car.gear = 'D'
    const dirSign = car.gear === 'D' ? 1 : -1
    const wantGas = (car.gear === 'D' && up) || (car.gear === 'R' && down)
    const wantBrake = (car.gear === 'D' && down && car.v > 0.2) || (car.gear === 'R' && up && car.v < -0.2)
    const tRate = spec.accel > 5 ? 3.2 : 1.8
    car.thr += ((wantGas ? 1 : 0) - car.thr) * Math.min(1, dt * tRate)
    const vmax = spec.maxKmh / 3.6
    let a = 0
    if (wantGas) a = car.thr * spec.accel * (1 - Math.abs(car.v) / vmax) * dirSign
    else if (auto && !wantBrake && !hb && Math.abs(car.v) < 1.4) a = dirSign * 0.9
    let brake = 0
    if (wantBrake) brake = spec.brake
    if (hb) brake = Math.max(brake, 9)
    const drag = car.v * 0.12 + Math.sign(car.v) * 0.25
    let nv = car.v + (a - drag) * dt
    if (brake > 0) { const dv = brake * dt; nv = Math.abs(nv) <= dv ? 0 : nv - Math.sign(nv) * dv }
    if (!wantGas && !wantBrake && !hb && Math.abs(nv) < 0.05 && !auto) nv = 0
    car.v = nv
    const simple = st.settings.assistSimple
    const sMax = spec.maxSteer / (1 + Math.abs(car.v) * (simple ? 0.22 : 0.1))
    const target = ((left ? 1 : 0) - (right ? 1 : 0)) * sMax
    car.steer += (target - car.steer) * Math.min(1, dt * spec.steerRate * (target === 0 ? 1.4 : 1))
    const ox = car.x, oz = car.z, oh = car.h
    car.h += (car.v / spec.wheelbase) * Math.tan(car.steer) * dt
    car.x += Math.sin(car.h) * car.v * dt
    car.z += Math.cos(car.h) * car.v * dt
    const obs = this.obstaclesFor(car)
    const me = this.obbOf(car)
    let hit: OBB | null = null
    for (const o of obs) if (overlap(me, o)) { hit = o; break }
    if (car.x < -64 || car.x > 64 || car.z > 37.5 || car.z < -22.5) hit = { x: 0, z: 0, hx: 0, hz: 0, r: 0, label: 'Sınır' }
    if (hit) {
      const imp = Math.abs(car.v)
      const dx = car.x - ox, dz = car.z - oz
      const dF = dx * Math.sin(oh) + dz * Math.cos(oh), dL = dx * Math.cos(oh) - dz * Math.sin(oh)
      const zone = Math.abs(dF) >= Math.abs(dL) ? (dF >= 0 ? 'front' : 'rear') : dL >= 0 ? 'left' : 'right'
      car.x = ox; car.z = oz; car.h = oh
      car.v = imp > 1 ? -Math.sign(car.v) * 0.5 : 0
      const now = performance.now()
      if (imp > 0.9 && now - this.lastHit > 1400 && hit.label !== 'Sınır') {
        this.lastHit = now
        if (!st.settings.calmCam) this.shake = 0.35
        sfx.crash()
        st.onCollision({ jobId: car.id, otherJobId: hit.jobId, kmh: imp * 3.6, zone, x: car.x, z: car.z, what: hit.label === 'Araç' ? 'Başka bir araca çarpıldı' : `Çarpılan nesne: ${hit.label}` })
      }
    }
    if (job) {
      st.trackSpeed(car.id, Math.abs(car.v) * 3.6)
    }
    // görsel
    const wheelSpin = (car.v * dt) / 0.33
    car.tires.forEach((t) => (t.rotation.x += wheelSpin))
    car.steerWheel.rotation.z = -car.steer * 4.5
    const braking = wantBrake || hb
    car.brakeMat.emissiveIntensity = braking ? 2.2 : 0.25
    this.applyCar(car)
    const sf = obs
    this.hud.sensF = spec.sensors && st.settings.assistSensors ? this.sensor(car, 1, sf) : 3
    this.hud.sensR = spec.sensors && st.settings.assistSensors ? this.sensor(car, -1, sf) : 3
    this.hud.kmh = Math.abs(car.v) * 3.6
    this.hud.gear = Math.abs(car.v) < 0.1 && !wantGas ? (car.gear === 'R' ? 'R' : 'N') : car.gear
    this.hud.steer = car.steer / spec.maxSteer
    engineUpdate(spec.engineHz, Math.min(1, Math.abs(car.v) / vmax * 3), wantGas ? car.thr : 0, !!spec.electric)
  }
  updateDash(car: CarEnt) {
    const st = useGame.getState()
    const j = st.jobs[car.id]
    const c = dashTex.image as HTMLCanvasElement
    const g = c.getContext('2d')!
    g.fillStyle = '#05080c'; g.fillRect(0, 0, 256, 96)
    g.fillStyle = '#7fe3ff'; g.font = 'bold 40px Arial'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'
    g.fillText(String(Math.round(this.hud.kmh)), 14, 52)
    g.font = '14px Arial'; g.fillStyle = '#9fb3c4'; g.fillText('km/s', 14, 72)
    g.fillStyle = '#ffd24a'; g.font = 'bold 44px Arial'; g.fillText(this.hud.gear, 120, 56)
    g.fillStyle = '#9fb3c4'; g.font = '13px Arial'; g.fillText(car.spec.fuel === 'Elektrik' ? 'Şarj %82' : 'Yakıt 3/4', 150, 24)
    if (j?.maxKmh && j.requests.some((r) => r.id === 'speed') && this.hud.kmh > 20) { g.fillStyle = '#ff4d4d'; g.fillText('LİMİT 20', 160, 80) }
    dashTex.needsUpdate = true
  }
  exitCar() {
    const car = this.driving
    if (!car) return
    const st = useGame.getState()
    const j = st.jobs[car.id]
    if (!j) return
    if (Math.abs(car.v) > 0.6) return st.toast('Önce aracı durdurun.', 'warn')
    if (j.status === 'parking') {
      const r = this.evalPark(car, j.spaceNo!)
      if (!r.ok) { sfx.err(); return st.toast(r.msg, 'err') }
      car.mode = 'static'
      this.leaveCar(car)
      st.onParked(j.id, r.score, r.label)
      sfx.ok()
      return
    }
    if (j.status === 'retrieving') {
      if (Math.hypot(car.x - HANDOVER.x, car.z - HANDOVER.z) > 5.2) { sfx.err(); return st.toast('Aracı Teslim Noktasına (yeşil çerçeve) getirin.', 'err') }
      car.mode = 'static'
      this.leaveCar(car)
      st.markReady(j.id)
      return
    }
    car.mode = 'static'
    this.leaveCar(car)
  }
  leaveCar(car: CarEnt) {
    engineStop()
    car.v = 0; car.thr = 0
    car.interior.visible = false
    this.yaw = car.h + PI + this.lookYaw
    this.lookYaw = 0
    const left = [Math.cos(car.h), -Math.sin(car.h)]
    this.px = car.x + left[0] * (car.spec.width / 2 + 0.8)
    this.pz = car.z + left[1] * (car.spec.width / 2 + 0.8)
    this.mode = 'walk'
    this.driving = null
    car.brakeMat.emissiveIntensity = 0.25
  }
  enterCar(car: CarEnt) {
    const st = useGame.getState()
    this.driving = car
    this.mode = 'drive'
    car.mode = 'player'
    car.gear = 'D'
    this.lookYaw = 0; this.pitch = -0.05
    engineStart(car.spec.engineHz, !!car.spec.electric)
    sfx.key()
    const j = st.jobs[car.id]
    const reqs = j?.requests.map((r) => r.record) ?? []
    if (reqs.length) st.toast(`Müşteri isteği: ${reqs.join(' ')}`, 'warn')
    if (car.spec.gearbox === 'Manuel') st.toast('Manuel şanzımanlı araç: otomatik debriyaj yardımı açık.', 'info')
  }
  evalPark(car: CarEnt, no: number): { ok: boolean; msg: string; score: number; label: string } {
    const bay = SPACES.find((s) => s.no === no)!
    const inside = SPACES.find((s) => Math.abs(car.x - s.cx) <= s.w / 2 && Math.abs(car.z - s.cz) <= s.d / 2)
    if (!inside) return { ok: false, msg: `Araç Park Yeri ${no} içinde değil. Aracı mavi numaralı çizgilerin arasına alın.`, score: 0, label: '' }
    if (inside.no !== no) return { ok: false, msg: `Bu araç Park Yeri ${no}'e park edilmeli; şu an Park Yeri ${inside.no} içindesiniz.`, score: 0, label: '' }
    const l = [Math.cos(car.h), -Math.sin(car.h)], f = [Math.sin(car.h), Math.cos(car.h)]
    let over = 0
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      const px = car.x + l[0] * a * car.spec.width / 2 + f[0] * b * car.spec.length / 2
      const pz = car.z + l[1] * a * car.spec.width / 2 + f[1] * b * car.spec.length / 2
      over = Math.max(over, Math.abs(px - bay.cx) - bay.w / 2, Math.abs(pz - bay.cz) - bay.d / 2)
    }
    const ang = ((car.h % PI) + PI) % PI
    const deg = (Math.min(ang, PI - ang) * 180) / PI
    if (over > 0.3) return { ok: false, msg: `Araç çizgilere taşıyor (${Math.round(over * 100)} cm). Biraz düzeltin.`, score: 0, label: '' }
    if (deg > 14) return { ok: false, msg: `Araç park yerine paralel değil (${Math.round(deg)}°). Düzeltin.`, score: 0, label: '' }
    const score = clamp(100 - Math.max(0, over) * 120 - deg * 2.2, 40, 100)
    return { ok: true, msg: '', score, label: score >= 85 ? 'Mükemmel' : score >= 65 ? 'İyi' : 'Kabul edilebilir' }
  }
  rescue() {
    const car = this.driving
    const st = useGame.getState()
    if (!car) return st.toast('Kurtarılacak bir araç yok. Araçtayken deneyin.', 'warn')
    const j = st.jobs[car.id]
    car.v = 0; car.steer = 0
    const p = j?.status === 'retrieving' ? { x: HANDOVER.x, z: HANDOVER.z + 3 } : { x: 0, z: 6 }
    car.x = p.x; car.z = p.z; car.h = PI
    this.applyCar(car)
    st.toast('Araç güvenli bir noktaya alındı.', 'ok')
  }
  teleport(where: 'booth' | 'drop' | 'handover') {
    if (this.mode === 'drive') this.exitCarForce()
    const p = where === 'booth' ? { x: -22, z: 6, yaw: PI / 2 + PI } : where === 'drop' ? { x: DROP.x - 4.5, z: DROP.z + 2, yaw: -PI / 2 } : { x: HANDOVER.x - 4.5, z: HANDOVER.z + 3, yaw: -PI / 2 }
    this.px = p.x; this.pz = p.z; this.yaw = p.yaw
  }
  exitCarForce() {
    const car = this.driving
    if (!car) return
    car.mode = 'static'
    this.leaveCar(car)
  }

  // ---------- Ana döngü ----------
  loop() {
    this.raf = requestAnimationFrame(this.loop)
    const now = performance.now()
    const dt = Math.min(0.05, (now - this.last) / 1000)
    this.last = now
    this.update(dt, now / 1000)
    this.render()
  }
  update(dt: number, t: number) {
    const st = useGame.getState()
    if (this.worldVer !== st.worldVersion) { this.worldVer = st.worldVersion; this.syncWorld() }
    const q = st.settings.quality
    if (q !== this.prevQuality) this.applyQuality(q)
    if (st.phase === 'playing') st.tick(dt)
    const enabled = st.phase === 'playing' && st.ui.panel === null
    if (this.prevPanel !== null && st.ui.panel === null && st.phase === 'playing') this.tryLock()
    if (st.ui.panel !== null && this.prevPanel === null) { this.keys.clear(); if (st.ui.panel !== 'pause') this.unlock() }
    this.prevPanel = st.ui.panel
    this.updateEnv(st.clock, st.settings.weather, t)
    this.blink += dt
    // varlıklar
    if (st.phase === 'playing') {
      for (const j of activeJobs(st)) this.ensureEntities(j)
      for (const [id, car] of this.cars) {
        const j = st.jobs[id]
        if (!j || (j.status === 'closed' && !car.leaving)) {
          if (!car.leaving) this.startLeaving(id, car)
        }
        if (car.mode === 'path') this.followPath(car, dt, j)
        if (car.mode === 'static' || car.mode === 'path') { car.steer *= 0.9; car.frontPivots.forEach((p) => (p.rotation.y = car.steer)) }
        const ind = (this.hazard && car === this.driving) || (car.mode === 'path' && Math.abs(car.steer) > 0.12)
        const on = ind && Math.floor(this.blink * 2.5) % 2 === 0
        car.indMats.forEach((m) => (m.emissiveIntensity = on ? 3 : 0))
      }
      this.updateHumans(st, dt)
    } else {
      this.menuT += dt
    }
    this.updateAmbient(dt)
    // oyuncu
    if (st.phase === 'playing') {
      if (this.mode === 'walk') this.updateWalk(dt, enabled)
      else if (this.driving) {
        this.updatePlayerCar(this.driving, dt, enabled)
        this.dashT += dt
        if (this.dashT > 0.1) { this.dashT = 0; this.updateDash(this.driving) }
      }
      this.updateTarget(st)
      this.updateCamera(dt, st.settings.fov)
    } else this.menuCamera()
    this.hud.mode = this.mode
    this.hud.view = this.view
    this.hud.vehicle = this.driving?.spec.name ?? ''
    this.hud.hasSensors = !!this.driving?.spec.sensors
    this.hud.hasRear = !!this.driving?.spec.rearCam
    this.hud.rearCam = !!this.driving?.spec.rearCam && this.driving.gear === 'R' && this.view === 'fp'
    this.hud.hazard = this.hazard
    this.hud.jobId = this.driving?.id ?? null
    // rain
    this.rain.visible = st.settings.weather === 'rain'
    if (this.rain.visible) {
      const a = this.rain.geometry.getAttribute('position') as THREE.BufferAttribute
      for (let i = 0; i < a.count; i += 2) {
        let y = a.getY(i) - dt * 22
        if (y < 0) y += 25
        a.setY(i, y); a.setY(i + 1, y - 0.6)
      }
      a.needsUpdate = true
      this.rain.position.set(this.camera.position.x, 0, this.camera.position.z)
    }
    // trafik
    for (const tr of this.traffic) {
      tr.x += tr.dir * tr.v * dt
      if (tr.x > 130) tr.x = -130
      if (tr.x < -130) tr.x = 130
      tr.c.group.position.x = tr.x
      tr.c.tires.forEach((w) => (w.rotation.x += (tr.v * dt) / 0.33))
    }
    // anahtar duvarı ışığı
    this.boothLight.intensity = 9 + this.nightF * 12
  }
  nightF = 0
  applyQuality(q: string) {
    this.prevQuality = q
    const dpr = window.devicePixelRatio || 1
    this.renderer.setPixelRatio(q === 'low' ? 0.75 : q === 'medium' ? Math.min(dpr, 1.25) : Math.min(dpr, 2))
    this.renderer.shadowMap.enabled = q !== 'low'
    const size = q === 'high' ? 2048 : 1024
    this.sun.castShadow = q !== 'low'
    if (this.sun.shadow.mapSize.x !== size) { this.sun.shadow.mapSize.set(size, size); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null }
    this.scene.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m) m.needsUpdate = true })
    this.resize()
  }
  startLeaving(id: string, car: CarEnt) {
    car.leaving = true
    const h = this.humans.get(id)
    if (h) { h.visible = false; h.g.visible = false }
    this.humans.delete(id)
    if (h) this.scene.remove(h.g)
    car.mode = 'path'
    car.path = { pts: [{ x: car.x, z: car.z }, { x: car.x, z: 19 }, { x: 4, z: 25.5 }, { x: -6, z: 26.5 }, { x: -140, z: 26.5 }], i: 1, vmax: 9, done: () => { this.scene.remove(car.group); this.cars.delete(id) } }
    if (car.path.pts[0].z > 19) car.path.pts.splice(1, 1)
    if (this.driving === car) this.exitCarForce()
  }
  followPath(car: CarEnt, dt: number, j: Job | undefined) {
    const p = car.path
    if (!p) { car.mode = 'static'; return }
    const tgt = p.pts[p.i]
    if (!tgt) { car.mode = 'static'; car.v = 0; if (p.final !== undefined) car.h = p.final; p.done?.(); return }
    const dx = tgt.x - car.x, dz = tgt.z - car.z
    const dist = Math.hypot(dx, dz)
    const last = p.i === p.pts.length - 1
    let spd = Math.min(p.vmax, last ? dist * 1.0 + 0.4 : p.vmax)
    if (p.hold === p.i && j && this.dropBusy(j.id) && dist < 1.5) spd = 0
    if (p.hold === p.i && j && this.dropBusy(j.id) && dist < 6) spd = Math.min(spd, dist * 0.8)
    const want = Math.atan2(dx, dz)
    let dh = want - car.h
    while (dh > PI) dh -= PI * 2
    while (dh < -PI) dh += PI * 2
    car.h += clamp(dh, -dt * 2.6, dt * 2.6)
    car.steer = clamp(dh * 0.6, -0.5, 0.5)
    car.v = spd
    car.x += Math.sin(car.h) * spd * dt
    car.z += Math.cos(car.h) * spd * dt
    car.tires.forEach((w) => (w.rotation.x += (spd * dt) / 0.33))
    if (dist < (last ? 0.25 : 1.6) && spd > 0.0) {
      p.i++
      if (p.i >= p.pts.length) { car.mode = 'static'; car.v = 0; if (p.final !== undefined) car.h = p.final; this.applyCar(car); p.done?.(); return }
    }
    this.applyCar(car)
  }
  updateHumans(st: ReturnType<typeof useGame.getState>, dt: number) {
    for (const [id, h] of this.humans) {
      const j = st.jobs[id]
      if (!j) continue
      const c = CUSTOMER_BY_ID[j.cid]
      const car = this.cars.get(id)
      const d = this.desired(j)
      if (d) {
        if (!h.visible && !d.hide) {
          // görünür ol: araçtan in veya sokaktan gel
          h.visible = true; h.g.visible = true
          if (j.status === 'waiting' || j.status === 'checkin') { h.x = DROP.x - 1.7; h.z = DROP.z } else if (j.status === 'ready' || j.status === 'payment') { h.x = HANDOVER.x - 1.7; h.z = HANDOVER.z } else { h.x = 10; h.z = 38 }
        }
        if (h.visible) { h.tx = d.x; h.tz = d.z; h.hideOnArrive = !!d.hide }
      }
      if (!h.visible) continue
      const dx = h.tx - h.x, dz = h.tz - h.z
      const dist = Math.hypot(dx, dz)
      let walking = false
      if (dist > 0.15) {
        walking = true
        const sp = h.speed * (c.patience < 0.4 && ['requested', 'retrieving'].includes(j.status) ? 1.4 : 1)
        h.x += (dx / dist) * sp * dt; h.z += (dz / dist) * sp * dt
        h.g.rotation.y = lerpAngle(h.g.rotation.y, Math.atan2(dx, dz), Math.min(1, dt * 8))
        h.phase += dt * 6 * sp
      } else if (h.hideOnArrive) { h.visible = false; h.g.visible = false; continue } else {
        // yüzünü oyuncuya veya araca çevir
        const tx = Math.hypot(this.px - h.x, this.pz - h.z) < 7 ? this.px : car ? car.x : h.x
        const tz = Math.hypot(this.px - h.x, this.pz - h.z) < 7 ? this.pz : car ? car.z : h.z + 1
        h.g.rotation.y = lerpAngle(h.g.rotation.y, Math.atan2(tx - h.x, tz - h.z), Math.min(1, dt * 3))
      }
      const impatient = ['requested', 'retrieving', 'waiting'].includes(j.status) && c.patience < 0.6
      this.animHuman(h, dt, walking, impatient)
      h.g.position.set(h.x, 0, h.z)
    }
  }
  animHuman(h: Human, dt: number, walking: boolean, impatient: boolean) {
    const sw = walking ? Math.sin(h.phase) * 0.7 : 0
    h.legs[0].rotation.x = sw; h.legs[1].rotation.x = -sw
    h.arms[0].rotation.x = -sw * 0.8; h.arms[1].rotation.x = sw * 0.8
    if (!walking) {
      h.watch -= dt
      if (h.watch < -(impatient ? 4 : 11) - h.seed) h.watch = 2.2
      if (h.watch > 0) { h.arms[1].rotation.x = -1.6; h.arms[1].rotation.z = 0.2 } else { h.arms[1].rotation.z = 0; h.arms[0].rotation.x = Math.sin(performance.now() / 1300 + h.seed) * 0.05 }
    } else { h.arms[1].rotation.z = 0 }
    h.g.position.y = walking ? Math.abs(Math.sin(h.phase)) * 0.02 : 0
  }
  updateAmbient(dt: number) {
    for (const h of this.ambient) {
      if (h.x > 58) h.x = -58
      h.x += h.speed * dt * (h.seed % 2 ? -1 : 1)
      if (h.x < -58) h.x = 58
      h.phase += dt * 5
      h.g.rotation.y = h.seed % 2 ? -PI / 2 : PI / 2
      h.g.position.set(h.x, 0, h.z)
      this.animHuman(h, dt, true, false)
    }
  }

  // ---------- Yürüme ----------
  updateWalk(dt: number, enabled: boolean) {
    const k = (c: string) => enabled && this.keys.has(c)
    const fw = (k('KeyW') || k('ArrowUp') ? 1 : 0) - (k('KeyS') || k('ArrowDown') ? 1 : 0)
    const sd = (k('KeyD') ? 1 : 0) - (k('KeyA') ? 1 : 0)
    if (enabled && (k('ArrowLeft') || k('ArrowRight'))) this.yaw += ((k('ArrowLeft') ? 1 : 0) - (k('ArrowRight') ? 1 : 0)) * dt * 1.8
    const sp = k('ShiftLeft') ? 6.2 : 3.8
    const f = [-Math.sin(this.yaw), -Math.cos(this.yaw)], r = [Math.cos(this.yaw), -Math.sin(this.yaw)]
    let mx = (f[0] * fw + r[0] * sd), mz = (f[1] * fw + r[1] * sd)
    const l = Math.hypot(mx, mz)
    if (l > 0) { mx = (mx / l) * sp * dt; mz = (mz / l) * sp * dt; this.bob += dt * sp * 1.8 } else this.bob *= 0.9
    this.px = clamp(this.px + mx, -64, 64); this.pz = clamp(this.pz + mz, -22, 37.5)
    for (const o of this.obstaclesFor(null)) {
      const p = pushCircle(this.px, this.pz, 0.4, o)
      if (p) { this.px += p[0]; this.pz += p[1] }
    }
    for (const h of this.humans.values()) {
      if (!h.visible) continue
      const d = Math.hypot(this.px - h.x, this.pz - h.z)
      if (d < 0.7 && d > 0.001) { this.px = h.x + ((this.px - h.x) / d) * 0.7; this.pz = h.z + ((this.pz - h.z) / d) * 0.7 }
    }
    this.hud.kmh = 0
  }
  updateTarget(st: ReturnType<typeof useGame.getState>) {
    // etkileşim adayları
    if (this.mode !== 'walk') { this.cand = null; st.setPrompt(null); this.updateBeacon(st); return }
    const cands: { d: number; text: string; act: () => void }[] = []
    for (const j of activeJobs(st)) {
      const c = CUSTOMER_BY_ID[j.cid]
      const hum = this.humans.get(j.id)
      const car = this.cars.get(j.id)
      if (hum?.visible) {
        const d = Math.hypot(this.px - hum.x, this.pz - hum.z)
        if (['waiting', 'checkin'].includes(j.status) && d < 3.6) cands.push({ d, text: `Müşteriyi Karşıla — ${c.name}`, act: () => { st.patchJob(j.id, { status: 'checkin' }); st.setPanel('checkin', j.id); this.unlock() } })
        if (['ready', 'payment'].includes(j.status) && d < 3.8) cands.push({ d, text: `Ödemeyi Tamamla — ${c.name}`, act: () => { st.patchJob(j.id, { status: 'payment' }); st.setPanel('payment', j.id); this.unlock() } })
        if (['parked', 'requested', 'retrieving'].includes(j.status) && d < 3.2) cands.push({ d, text: `Müşteriyi Bilgilendir — ${c.name}`, act: () => st.informCustomer(j.id) })
      }
      if (car && j.key === 'player' && car.mode === 'static') {
        const d = Math.hypot(this.px - car.x, this.pz - car.z)
        if (d < car.spec.length / 2 + 2.2) cands.push({ d: d - 1.5, text: `Araca Bin — ${car.spec.name} (${c.plate})`, act: () => this.enterCar(car) })
      }
    }
    const dc = Math.hypot(this.px + 23, this.pz - 4.4)
    if (dc < 2.4) cands.push({ d: dc, text: 'Bilgisayarı Kullan', act: () => { st.setPanel('computer'); this.unlock() } })
    const dk = Math.hypot(this.px + 25.6, this.pz - 6)
    if (dk < 2.4) cands.push({ d: dk, text: 'Anahtar Duvarı', act: () => { st.setPanel('keywall'); this.unlock() } })
    const dl = Math.hypot(this.px + 24.5, this.pz - 8.6)
    if (dl < 2.0) cands.push({ d: dl, text: 'Kayıp Eşya Dolabı', act: () => { st.setTab('Kayıp Eşyalar'); st.setPanel('computer'); this.unlock() } })
    cands.sort((a, b) => a.d - b.d)
    this.cand = cands[0] ?? null
    st.setPrompt(this.cand ? this.cand.text : null)
    this.updateBeacon(st)
  }
  updateBeacon(st: ReturnType<typeof useGame.getState>) {
    const jobs = activeJobs(st)
    const park = jobs.find((j) => j.status === 'parking' && j.spaceNo)
    const retr = jobs.find((j) => j.status === 'retrieving')
    this.beacon.visible = false; this.bayHi.visible = false
    if (park) {
      const p = this.baySpot(park.spaceNo!)
      this.beacon.position.set(p.x, 0, p.z); this.beacon.visible = true
      this.beaconMat.color.set('#ffb020')
      this.bayHi.position.set(p.x, 0.05, p.z)
      this.bayHi.visible = st.settings.assistLines
      ;(this.bayHi.material as THREE.MeshBasicMaterial).opacity = 0.25 + Math.sin(this.blink * 4) * 0.1
    } else if (retr) {
      this.beacon.position.set(HANDOVER.x, 0, HANDOVER.z); this.beacon.visible = true
      this.beaconMat.color.set('#46d17a')
    }
  }

  // ---------- Kamera ----------
  updateCamera(dt: number, fov: number) {
    const cam = this.camera
    if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix() }
    this.shake = Math.max(0, this.shake - dt)
    const sh = this.shake > 0 ? (Math.random() - 0.5) * this.shake * 0.25 : 0
    if (this.mode === 'walk') {
      cam.position.set(this.px, 1.7 + Math.sin(this.bob) * 0.03 * (useGame.getState().settings.calmCam ? 0 : 1), this.pz)
      cam.rotation.set(this.pitch + sh, this.yaw, 0)
      this.hud.rects = null
      this.headSpot.intensity = 0
      return
    }
    const car = this.driving!
    const job = useGame.getState().jobs[car.id]
    const f = [Math.sin(car.h), Math.cos(car.h)], l = [Math.cos(car.h), -Math.sin(car.h)]
    if (this.view === 'fp') {
      const e = car.eye
      const ez = e.z + (job?.seat ?? 0) * 0.05
      cam.position.set(car.x + l[0] * e.x + f[0] * ez, e.y, car.z + l[1] * e.x + f[1] * ez)
      cam.rotation.set(this.pitch + sh, car.h + PI + this.lookYaw, 0)
      car.interior.visible = true
    } else {
      const a = car.h + this.lookYaw
      const dist = car.spec.length / 2 + 5.2
      cam.position.set(car.x - Math.sin(a) * dist, 3 + this.pitch * -3, car.z - Math.cos(a) * dist)
      cam.lookAt(car.x, 1.0, car.z)
      car.interior.visible = false
    }
    // far
    const night = this.nightF
    this.headSpot.intensity = night > 0.3 ? 40 * night : 0
    this.headSpot.position.set(car.x + f[0] * 2, 0.8, car.z + f[1] * 2)
    this.headSpot.target.position.set(car.x + f[0] * 12, 0, car.z + f[1] * 12)
    // ayna kameraları
    const mir = (job?.mirror ?? 0) * 0.05
    const place = (c: THREE.PerspectiveCamera, p: THREE.Vector3, yawOff: number) => {
      c.position.set(car.x + l[0] * p.x + f[0] * p.z, p.y, car.z + l[1] * p.x + f[1] * p.z)
      c.rotation.set(-0.03, car.h + yawOff, 0)
    }
    place(this.mcams.rear, car.mirrorPos.c, mir * 0.5)
    place(this.mcams.left, car.mirrorPos.l, 0.22 + mir)
    place(this.mcams.right, car.mirrorPos.r, -0.22 + mir)
    const rp = new THREE.Vector3(0, 0.9, -car.spec.length / 2 - 0.05)
    this.mcams.cam.position.set(car.x + f[0] * rp.z, rp.y, car.z + f[1] * rp.z)
    this.mcams.cam.rotation.set(-0.5, car.h, 0)
    const W = this.container.clientWidth, H = this.container.clientHeight
    const rw = Math.min(460, W * 0.36), lw = Math.min(250, W * 0.2), cw = Math.min(360, W * 0.3)
    this.hud.rects = {
      rear: { x: (W - rw) / 2, y: 8, w: rw, h: rw * 0.22 },
      left: { x: 10, y: H - 128 - lw * 0.56, w: lw, h: lw * 0.56 },
      right: { x: W - lw - 10, y: H - 128 - lw * 0.56, w: lw, h: lw * 0.56 },
      cam: { x: (W - cw) / 2, y: H - 150 - cw * 0.6, w: cw, h: cw * 0.6 },
    }
  }
  menuCamera() {
    const a = this.menuT * 0.12
    this.camera.position.set(Math.sin(a) * 38, 12 + Math.sin(this.menuT * 0.2) * 2, 6 + Math.cos(a) * 38)
    this.camera.lookAt(0, 1.5, -2)
    this.hud.rects = null
    this.headSpot.intensity = 0
  }

  // ---------- Çevre ----------
  updateEnv(min: number, weather: string, t: number) {
    const h = (min / 60) % 24
    const elev = Math.sin((PI * (h - 6)) / 12)
    const day = THREE.MathUtils.smoothstep(elev, -0.08, 0.35)
    const dusk = clamp(1 - Math.abs(elev - 0.05) * 4, 0, 1) * 0.6
    const sky = new THREE.Color('#0a1024').lerp(new THREE.Color('#8fc4ef'), day).lerp(new THREE.Color('#f08a4b'), dusk)
    const wx = weather === 'rain' ? 0.55 : weather === 'fog' ? 0.65 : 0
    sky.lerp(new THREE.Color(day > 0.3 ? '#8d98a4' : '#1a2030'), wx)
    ;(this.scene.background as THREE.Color).copy(sky)
    const fog = this.scene.fog as THREE.Fog
    fog.color.copy(sky)
    fog.near = weather === 'fog' ? 8 : weather === 'rain' ? 30 : 70
    fog.far = weather === 'fog' ? 70 : weather === 'rain' ? 140 : 260
    this.hemi.intensity = 0.45 + 0.85 * day
    this.hemi.color.set('#cfe6ff').lerp(new THREE.Color('#5a6aa0'), 1 - day)
    this.sun.intensity = (0.1 + 2.2 * day) * (1 - wx * 0.55)
    this.sun.color.set('#fff3dd').lerp(new THREE.Color('#ff9a55'), dusk)
    const az = (h - 12) * 0.26
    const ex = (this.mode === 'drive' && this.driving ? this.driving.x : this.px)
    const ez = (this.mode === 'drive' && this.driving ? this.driving.z : this.pz)
    this.sun.position.set(ex + Math.sin(az) * 60, 25 + 45 * Math.max(elev, 0.15), ez + 30)
    this.sun.target.position.set(ex, 0, ez)
    this.renderer.shadowMap.needsUpdate = true
    const night = 1 - day
    this.nightF = night
    this.lamps.forEach((l) => (l.intensity = night * 60))
    this.lampMats.forEach((m) => (m.emissiveIntensity = night * 3))
    this.winMats.forEach((m) => (m.emissiveIntensity = night * 1.4))
    void t
  }

  // ---------- Çizim ----------
  drawRT(rt: THREE.WebGLRenderTarget, r: R, flip: boolean) {
    const H = this.container.clientHeight
    this.quadMat.map = rt.texture
    this.quadMat.needsUpdate = true
    this.quad.scale.x = flip ? -1 : 1
    this.renderer.setViewport(r.x, H - r.y - r.h, r.w, r.h)
    this.renderer.setScissor(r.x, H - r.y - r.h, r.w, r.h)
    this.renderer.setScissorTest(true)
    this.renderer.clearDepth()
    this.renderer.render(this.uiScene, this.uiCam)
  }
  render() {
    const r = this.renderer
    const W = this.container.clientWidth, H = this.container.clientHeight
    r.setRenderTarget(null)
    r.setScissorTest(false)
    r.setViewport(0, 0, W, H)
    r.render(this.scene, this.camera)
    const rects = this.hud.rects
    if (this.mode === 'drive' && this.driving && this.view === 'fp' && rects) {
      const car = this.driving
      const wasVis = car.interior.visible
      car.interior.visible = false
      const list: [keyof typeof this.rts, boolean, boolean][] = [['rear', true, true], ['left', true, true], ['right', true, true]]
      if (this.hud.rearCam) list.push(['cam', true, false])
      for (const [k] of list) {
        r.setRenderTarget(this.rts[k])
        r.render(this.scene, this.mcams[k])
      }
      car.interior.visible = wasVis
      r.setRenderTarget(null)
      r.autoClear = false
      this.drawRT(this.rts.rear, rects.rear, true)
      this.drawRT(this.rts.left, rects.left, true)
      this.drawRT(this.rts.right, rects.right, true)
      if (this.hud.rearCam) this.drawRT(this.rts.cam, rects.cam, false)
      r.setScissorTest(false)
      r.setViewport(0, 0, W, H)
      r.autoClear = true
    }
  }
}

function lerpAngle(a: number, b: number, t: number) {
  let d = b - a
  while (d > PI) d -= PI * 2
  while (d < -PI) d += PI * 2
  return a + d * t
}
void lerp
