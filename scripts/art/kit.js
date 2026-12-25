// Materials, primitives and light for the camera portraits. Everything here is modelled from scratch.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

export { THREE }
const { Vector2: V2 } = THREE

export const hsl = (hex) => { const c = new THREE.Color(hex), o = {}; c.getHSL(o); return o }
export const mixc = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()
/** Pale, colourless bodies are bare metal; the rest are painted. */
export const isMetal = (hex) => { const { s, l } = hsl(hex); return s < 0.2 && l > 0.42 }

export function rand(seed) {
  let a = [...seed].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

// ---------- surface textures ----------
const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }
function normalMap(n, height, strength, repeat) {
  const c = canvas(n), x = c.getContext('2d'), d = x.createImageData(n, n)
  const H = new Float32Array(n * n)
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) H[j * n + i] = height(i / n, j / n)
  const at = (i, j) => H[((j + n) % n) * n + ((i + n) % n)]
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const v = new THREE.Vector3((at(i - 1, j) - at(i + 1, j)) * strength, (at(i, j + 1) - at(i, j - 1)) * strength, 1).normalize()
    d.data.set([v.x * 127 + 128, v.y * 127 + 128, v.z * 127 + 128, 255], (j * n + i) * 4)
  }
  x.putImageData(d, 0, 0)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(repeat, repeat)
  return t
}
const worley = (cells, seed) => {
  const r = rand(seed), P = Array.from({ length: cells * cells }, () => [r(), r(), r()])
  return (u, v) => {
    const x = u * cells, y = v * cells, i = Math.floor(x), j = Math.floor(y)
    let a = 9, b = 9
    for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) {
      const [px, py] = P[((j + q + cells) % cells) * cells + ((i + p + cells) % cells)]
      const d = Math.hypot(i + p + px - x, j + q + py - y)
      if (d < a) { b = a; a = d } else if (d < b) b = d
    }
    return Math.min((b - a) * 2.2, 1)
  }
}
let leatherMap, crinkleMap
const leatherN = () => (leatherMap ??= normalMap(512, worley(30, 'hide'), 2.6, 0.42))
const crinkleN = () => (crinkleMap ??= normalMap(512, worley(90, 'paint'), 0.8, 0.5))

// ---------- materials ----------
const phys = (o) => new THREE.MeshStandardMaterial(o) // no clear coat: the path tracer's version of it is unreliable
// anti-reflection coatings as they look at an angle; one per lens, in a fixed order after each reset
const COATS = ['#3b2c68', '#21484c', '#5a3524', '#26386e', '#4a2550', '#2f4a30']
let coat = 0
export const setCoat = (n) => { coat = n % COATS.length }
export const M = {
  chrome: (c = '#c9c7c2') => phys({ color: c, metalness: 1, roughness: 0.27 }),
  satin: (c = '#b4b2ad') => phys({ color: c, metalness: 1, roughness: 0.4 }),
  dark: (c = '#3a3b3d') => phys({ color: c, metalness: 1, roughness: 0.42 }),
  paint: (c) => phys({ color: c, roughness: 0.36, normalMap: crinkleN(), normalScale: new V2(0.12, 0.12) }),
  gloss: (c) => phys({ color: c, roughness: 0.16 }),
  plastic: (c) => phys({ color: c, roughness: 0.34 }),
  matte: (c) => phys({ color: c, roughness: 0.82 }),
  rubber: (c = '#141414') => phys({ color: c, roughness: 0.68 }),
  leather: (c) => phys({ color: c, roughness: 0.62, normalMap: leatherN(), normalScale: new V2(0.9, 0.9) }),
  black: () => phys({ color: '#0f0f10', roughness: 0.3 }),
  void: () => phys({ color: '#030303', roughness: 0.9 }),
  /** Coated front element: a faint coloured mirror over black. */
  glass: (tint = COATS[(coat = (coat + 1) % COATS.length)]) => phys({ color: tint, roughness: 0.02, metalness: 1 }),
  window: (tint = '#28323c') => phys({ color: tint, roughness: 0.03, metalness: 1 }),
  lamp: () => phys({ color: '#e9ecec', roughness: 0.22 }),
  /** Outer shell: metal or paint depending on the colour. */
  shell: (c) => (isMetal(c) ? M.satin(mixc(c, '#ffffff', 0.12)) : M.paint(c)),
}

// ---------- shapes (y up, front of the camera faces +z) ----------
export const mesh = (g, m, x = 0, y = 0, z = 0) => {
  if (m.normalMap && !g.attributes.tangent) { if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); g.computeTangents() }
  const o = new THREE.Mesh(g, m); o.position.set(x, y, z); return o }
export const group = (...c) => { const g = new THREE.Group(); if (c.length) g.add(...c.flat(9).filter(Boolean)); return g }
export const at = (o, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o }

/** Box centred on x and z, standing on y. */
export const box = (w, h, d, m, x = 0, y = 0, z = 0, r = 0.08) => {
  const g = new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv
  // textures at one real-world scale, whichever way a face points
  for (let i = 0; i < p.count; i++) { const a = Math.abs(n.getX(i)), b = Math.abs(n.getY(i)), c = Math.abs(n.getZ(i)); a > b && a > c ? u.setXY(i, p.getZ(i), p.getY(i)) : b > c ? u.setXY(i, p.getX(i), p.getZ(i)) : u.setXY(i, p.getX(i), p.getY(i)) }
  return mesh(g, m, x, y + h / 2, z)
}

export const outline = (pts) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s }
/** Rounded polygon: every corner is [x, y, radius]. */
export function soft(pts) {
  const s = new THREE.Shape(), n = pts.length
  pts.forEach(([x, y, r = 0.05], i) => {
    const [px, py] = pts[(i + n - 1) % n], [nx, ny] = pts[(i + 1) % n]
    const a = Math.hypot(px - x, py - y), b = Math.hypot(nx - x, ny - y), q = Math.min(r, a / 2.01, b / 2.01)
    const s0 = [x + ((px - x) / a) * q, y + ((py - y) / a) * q], s1 = [x + ((nx - x) / b) * q, y + ((ny - y) / b) * q]
    i ? s.lineTo(...s0) : s.moveTo(...s0)
    s.quadraticCurveTo(x, y, ...s1)
  })
  s.closePath()
  return s
}
export const rrect = (w, h, r, x = 0, y = 0) => soft([[x - w / 2, y, r], [x + w / 2, y, r], [x + w / 2, y + h, r], [x - w / 2, y + h, r]])
/** Extrudes an outline drawn on the front (xy) through the body's depth, with a machined edge. */
export const slab = (shape, d, m, z = 0, bevel = 0.05) => {
  const b = Math.min(bevel, d / 2.2)
  return mesh(new THREE.ExtrudeGeometry(shape, { depth: d - 2 * b, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 5, curveSegments: 20 }), m, 0, 0, z - d / 2 + b)
}
/** Outline seen from above (x, z), extruded upward from y: used for bodies with rounded ends. */
export const plan = (shape, h, m, y = 0, bevel = 0.05) => { const o = slab(shape, h, m, 0, bevel); o.rotation.x = -Math.PI / 2; o.position.set(0, y + Math.min(bevel, h / 2.2), 0); return o }
export const pill = (w, d, r = d / 2) => soft([[-w / 2, -d / 2, r], [w / 2, -d / 2, r], [w / 2, d / 2, r], [-w / 2, d / 2, r]])

export const lathe = (pts, m, seg = 96) => mesh(new THREE.LatheGeometry(pts.map((p) => new V2(...p)), seg), m)
/** Solid of revolution standing on y with softened rims. */
export const cyl = (r, h, m, b = 0.03, seg = 96) => { b = Math.min(b, r / 2, h / 2.2); return lathe([[0, 0], [r - b, 0], [r - b * 0.3, b * 0.3], [r, b], [r, h - b], [r - b * 0.3, h - b * 0.3], [r - b, h], [0, h]], m, seg) }
/** Knurled ring or dial. */
export function ribbed(r, h, m, n = 60, cut = 0.035, b = 0.025) {
  const s = new THREE.Shape(), k = 6
  for (let i = 0; i <= n * k; i++) {
    const a = (i / (n * k)) * Math.PI * 2, q = r - cut * (0.5 - 0.5 * Math.cos((i / k) * Math.PI * 2)) ** 2
    i ? s.lineTo(Math.cos(a) * q, Math.sin(a) * q) : s.moveTo(q, 0)
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: h - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2, curveSegments: 1 })
  g.rotateX(-Math.PI / 2)
  return mesh(g, m, 0, b, 0)
}
/** Turns something standing on y so that it points out of the front. */
export const front = (o, x, y, z) => { const g = group(o); g.rotation.x = Math.PI / 2; g.position.set(x, y, z); return g }

// ---------- lettering ----------
export function label(text, h, color, { font = 'Archivo', weight = 600, width = 112, m, spacing = 0.02 } = {}) {
  const c = canvas(1024, 160), x = c.getContext('2d')
  x.font = `${weight} 104px ${font}`
  x.fontStretch = 'expanded'
  x.letterSpacing = `${spacing * 104}px`
  const w = Math.min(Math.ceil(x.measureText(text).width) + 16, 1016)
  c.width = w
  x.font = `${weight} 104px ${font}`; x.fontStretch = 'expanded'; x.letterSpacing = `${spacing * 104}px`
  x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.fillText(text, 8, 84)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  const mat = m ?? phys({ color, roughness: 0.5 })
  mat.map = t; mat.transparent = true; mat.side = THREE.DoubleSide
  const o = mesh(new THREE.PlaneGeometry((h * w) / 160, h), mat)
  o.userData.w = (h * w) / 160
  return o
}
/** Lettering round the front of a lens. */
function lensRing(r0, r1, text, color) {
  const n = 1024, c = canvas(n), x = c.getContext('2d')
  x.fillStyle = '#0b0b0c'; x.fillRect(0, 0, n, n)
  x.translate(n / 2, n / 2)
  const px = ((r0 + r1) / 2 / r1) * (n / 2), size = ((r1 - r0) / r1) * (n / 2) * 0.56
  x.font = `600 ${size}px Archivo`; x.fontStretch = 'expanded'; x.fillStyle = color; x.textAlign = 'center'; x.textBaseline = 'middle'
  const put = (t, mid) => { const step = (size * 0.8) / px; [...t].forEach((ch, i) => { x.save(); x.rotate(mid + (i - (t.length - 1) / 2) * step); x.fillText(ch, 0, -px); x.restore() }) }
  put(text, 0)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return mesh(new THREE.RingGeometry(r0, r1, 96, 1), phys({ map: t, roughness: 0.55 }))
}

// ---------- lenses ----------
const barrel = (r0, r1, h, m) => lathe([[0, 0], [r0, 0], [r0, h * 0.02], [r1, h], [0, h]], m)
/**
 * o: r radius, len, glass radius (0..1 of r), accent, text, metal (silver barrel), grip 'rib'|'scallop'|'none', tint
 */
export function lens({ r, len, glass = 0.56, accent = '#d0843c', text = 'GRAIN 50mm 1:1.8', metal = false, grip = 'rib', tint, hood = 0, rings = 1 }) {
  const g = new THREE.Group()
  const skin = metal ? M.satin('#bdbab4') : M.black()
  const add = (o, y) => { o.position.y += y; g.add(o) }
  let y = 0
  add(cyl(r * 1.06, len * 0.1, metal ? M.chrome() : M.satin('#8d8c89'), 0.02), y); y += len * 0.1
  add(cyl(r * 0.98, len * 0.16, skin, 0.02), y); y += len * 0.16
  for (let i = 0; i < rings; i++) {
    const h = (len * 0.4) / rings
    if (grip === 'none') add(cyl(r, h, skin, 0.03), y)
    else add(ribbed(r * (1.03 - i * 0.04), h * 0.86, metal ? M.satin('#cbc8c2') : M.rubber('#17171a'), grip === 'scallop' ? 18 : Math.round(58 - i * 8), grip === 'scallop' ? 0.09 : 0.045), y)
    y += h * 0.86
    add(cyl(r * (0.965 - i * 0.03), h * 0.14, skin, 0.01), y); y += h * 0.14
  }
  add(cyl(r * 0.965, len * 0.05, M.gloss(accent), 0.01), y); y += len * 0.05
  // front rim with a real recess behind it
  const R = r * 0.97, top = len * 0.2, gr = r * glass
  add(lathe([[R, 0], [R, top - 0.03], [R - 0.03, top], [R - 0.07, top], [R - 0.09, top - 0.03], [R - 0.09, top * 0.45]], metal ? M.chrome() : M.black()), y)
  const ring = lensRing(gr * 1.08, R - 0.085, text, '#e8e4dc'); ring.rotation.x = -Math.PI / 2; add(ring, y + top * 0.5)
  add(lathe([[gr * 1.09, top * 0.5], [gr * 1.02, top * 0.35], [gr * 0.99, 0.0]], M.dark('#55565a')), y)
  const cap = new THREE.SphereGeometry(gr * 1.9, 64, 24, 0, Math.PI * 2, 0, Math.asin(1 / 1.9))
  add(mesh(cap, M.glass(tint)), y + top * 0.02 - gr * 1.9 * Math.cos(Math.asin(1 / 1.9)) + 0.02)
  if (hood) add(lathe([[R, 0], [R * 1.12, hood], [R * 1.07, hood], [R * 0.95, 0]], M.black()), y + top)
  return g
}
/** A small fixed-focus lens on a flat plate, for cheap cameras. */
export function eye({ r, len = 0.25, accent = '#222', body = '#141415', tint }) {
  const g = new THREE.Group(), gr = r * 0.42
  const add = (o, y = 0) => { o.position.y += y; g.add(o) }
  add(cyl(r, len, M.plastic(body), 0.05))
  add(lathe([[r * 0.9, len], [r * 0.86, len + 0.015], [r * 0.8, len + 0.015], [r * 0.78, len]], M.gloss(accent)))
  add(lathe([[r * 0.76, len + 0.004], [gr * 1.15, len - r * 0.12], [gr, len - r * 0.2]], M.dark('#2a2a2c')))
  const cap = new THREE.SphereGeometry(gr * 1.5, 48, 20, 0, Math.PI * 2, 0, Math.asin(1 / 1.5))
  add(mesh(cap, M.glass(tint)), len - r * 0.2 - gr * 1.5 * Math.cos(Math.asin(1 / 1.5)) + 0.03)
  // hide the closed top of the barrel
  g.children[0].geometry = new THREE.LatheGeometry([[0, 0], [r - 0.05, 0], [r, 0.05], [r, len - 0.05], [r - 0.05, len], [r * 0.76, len], [gr, len - r * 0.2], [0, len - r * 0.2]].map((p) => new V2(...p)), 96)
  return g
}

// ---------- small parts ----------
export const viewfinder = (w, h, x, y, z, frame = '#101011', tint) => group(slab(rrect(w + 0.14, h + 0.14, 0.07, x, y - 0.07), 0.08, M.black(frame), z + 0.02, 0.02), slab(rrect(w, h, 0.04, x, y), 0.04, M.window(tint), z + 0.055, 0.01))
export function flash(w, h, x, y, z, frame = '#1a1a1b') {
  const g = group(slab(rrect(w + 0.16, h + 0.16, 0.08, x, y - 0.08), 0.1, M.plastic(frame), z + 0.02, 0.03))
  const n = Math.round(w / 0.07)
  for (let i = 0; i < n; i++) { const c = new THREE.CylinderGeometry(0.036, 0.036, h, 10); g.add(mesh(c, M.lamp(), x - w / 2 + ((i + 0.5) * w) / n, y + h / 2, z + 0.055)) }
  return g
}
export const dial = (r, h, m, x, y, z, n = 40) => { const g = group(ribbed(r, h, m, n, 0.035)); g.add(at(cyl(r * 0.8, 0.02, m, 0.008), 0, h - 0.005, 0)); g.position.set(x, y, z); return g }
export const button = (r, h, m, x, y, z) => at(cyl(r, h, m, Math.min(0.04, h * 0.4)), x, y, z)
export const lug = (x, y, z) => { const t = mesh(new THREE.TorusGeometry(0.13, 0.03, 12, 32), M.chrome(), x, y, z); t.rotation.y = 0.5; return t }
export const screw = (x, y, z, r = 0.06) => front(cyl(r, 0.02, M.chrome('#9a9894'), 0.01, 32), x, y, z)

// ---------- light ----------
/** A product table: broad softbox overhead, tall strips either side, a little fill from the front. */
export function studio() {
  const w = 1024, h = 512, d = new Float32Array(w * h * 4)
  const sm = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t) }
  const pane = (u, v, cu, cv, du, dv, s = 0.012) => { let x = Math.abs(u - cu); x = Math.min(x, 1 - x); return (1 - sm(du - s, du + s, x)) * (1 - sm(dv - s * 2, dv + s * 2, Math.abs(v - cv))) }
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const u = i / w, v = j / h // v = 0 straight up; u = 0.75 is towards the viewer
    let L = 0.16 + 0.22 * (1 - v)
    L += 7.5 * pane(u, v, 0.86, 0.2, 0.11, 0.13)   // key, high front left
    L += 5 * pane(u, v, 0.44, 0.46, 0.03, 0.26)    // rim strip, right
    L += 3.4 * pane(u, v, 0.05, 0.42, 0.028, 0.26) // strip, left
    L += 1.0 * pane(u, v, 0.67, 0.45, 0.07, 0.2, 0.05) // fill
    L += 2.4 * (1 - sm(0.02, 0.12, v))             // overhead
    d.set([L, L * 0.985, L * 0.965, 1], (j * w + i) * 4)
  }
  const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat, THREE.FloatType)
  t.mapping = THREE.EquirectangularReflectionMapping
  t.minFilter = t.magFilter = THREE.LinearFilter
  t.flipY = false
  // DataTexture rows run bottom-up for equirect lookups
  const f = new Float32Array(d.length)
  for (let j = 0; j < h; j++) f.set(d.subarray((h - 1 - j) * w * 4, (h - j) * w * 4), j * w * 4)
  t.image.data = f
  t.needsUpdate = true
  return t
}

/** Lettering placed by its left (align -1) or right (1) edge and kept within a width. */
export function line(text, h, color, x, y, z, { max = 9, align = -1, ...o } = {}) {
  const t = label(text, h, color, o), k = Math.min(1, max / t.userData.w)
  t.scale.setScalar(k)
  t.position.set(x - (align * t.userData.w * k) / 2, y, z)
  return t
}
