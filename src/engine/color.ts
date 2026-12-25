import type { ColorModel, HueBand, Lut3D, RGB } from './types'

export const LUT_SIZE = 33
/** Scene-linear value that maps to the top of the LUT. */
const SHAPER_K = 48
const SHAPER_MAX = 12
const SHAPER_D = Math.log2(SHAPER_K * SHAPER_MAX + 1)

export const shaper = (x: number) => Math.log2(SHAPER_K * Math.max(x, 0) + 1) / SHAPER_D
export const unshaper = (u: number) => (2 ** (u * SHAPER_D) - 1) / SHAPER_K

export const toLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
export const toSrgb = (v: number) => (v <= 0.0031308 ? Math.max(v, 0) * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)

/** Phone images are already tone-mapped; expand() puts headroom back above mid-tones. Mirrors GLSL. */
export const expand = (m: number) => m / (1 - 0.6 * m * m)
export const compress = (x: number) => (x < 1e-4 ? x : (Math.sqrt(1 + 2.4 * x * x) - 1) / (1.2 * x))

const MID = 0.46
const SLOPE = 0.16
const L_WHITE = Math.log2(expand(1) / 0.18)
const L_BLACK = 7.6

const knee = (t: number, p: number) => t / (1 + t ** p) ** (1 / p)

/** Finds the input scale that gives the half-curve the wanted slope at mid-grey while still reaching its end point. */
function solveScale(slope: number, span: number, reach: number, p: number) {
  let lo = 1e-4
  let hi = 6
  for (let i = 0; i < 40; i++) {
    const a = (lo + hi) / 2
    if ((a * reach) / knee(a * span, p) < slope) lo = a
    else hi = a
  }
  return (lo + hi) / 2
}

/** Characteristic (H&D) curve for one layer: stops from mid-grey in, display value 0..1 out. */
export function filmCurve(contrast: number, toe: number, shoulder: number) {
  const s = SLOPE * contrast
  const aUp = solveScale(s, L_WHITE, 1 - MID, shoulder)
  const aDn = solveScale(s, L_BLACK, MID, toe)
  const nUp = (1 - MID) / knee(aUp * L_WHITE, shoulder)
  const nDn = MID / knee(aDn * L_BLACK, toe)
  return (stops: number) =>
    stops >= 0
      ? Math.min(MID + nUp * knee(aUp * stops, shoulder), 1)
      : Math.max(MID - nDn * knee(-aDn * stops, toe), 0)
}

const BANDS: [HueBand, number][] = [
  ['r', 25], ['o', 58], ['y', 105], ['g', 142], ['c', 200], ['b', 260], ['p', 305], ['m', 345],
]

/** Per-degree hue table: [shift, saturation, lightness]. */
function hueTable(h: ColorModel['hues']) {
  const t = new Float32Array(361 * 3)
  for (let d = 0; d <= 360; d++) {
    let i = BANDS.findIndex(([, c]) => c > d)
    if (i < 0) i = 0
    const [bn, bc] = BANDS[i]
    const [an, ac] = BANDS[(i + 7) % 8]
    const span = (bc - ac + 360) % 360
    const f = ((d - ac + 360) % 360) / span
    const w = f * f * (3 - 2 * f)
    const a = h?.[an] ?? [0, 1, 0]
    const b = h?.[bn] ?? [0, 1, 0]
    for (let k = 0; k < 3; k++) t[d * 3 + k] = a[k] * (1 - w) + b[k] * w
  }
  return t
}

export function linToOklab(r: number, g: number, b: number): RGB {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

export function oklabToLin(L: number, a: number, b: number): RGB {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
}

const fits = (r: number, g: number, b: number) => r >= -0.0005 && g >= -0.0005 && b >= -0.0005 && r <= 1.0005 && g <= 1.0005 && b <= 1.0005

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1)
  return t * t * (3 - 2 * t)
}

const triple = (v: number | RGB | undefined, d: number): RGB => (v === undefined ? [d, d, d] : typeof v === 'number' ? [v, v, v] : v)

/** Returns a function mapping scene-linear RGB (writes display-encoded RGB into out). */
export function filmTransform(c: ColorModel): (r: number, g: number, b: number, out: Float32Array | number[]) => void {
  const ev = 2 ** (c.ev ?? 0)
  const bal = (c.balance ?? [1, 1, 1]).map((v) => v * ev)
  const mix = c.mix ?? [1, 0, 0, 0, 1, 0, 0, 0, 1]
  const con = triple(c.contrast, 1)
  const shift = c.shift ?? [0, 0, 0]
  // 1D tables over the shaper domain, already in linear light, keep the per-node cost flat.
  const N = 1024
  const tables = con.map((k, ch) => {
    const f = filmCurve(k, c.toe ?? 1.8, c.shoulder ?? 2)
    const t = new Float32Array(N + 1)
    for (let i = 0; i <= N; i++) t[i] = toLinear(f(Math.log2(Math.max(unshaper(i / N), 1e-6) / 0.18) + shift[ch]))
    return t
  })
  const curve = (ch: number, x: number) => {
    const u = Math.min(shaper(x), 1) * N
    const i = Math.min(u | 0, N - 1)
    const t = tables[ch]
    return t[i] + (t[i + 1] - t[i]) * (u - i)
  }
  const hues = hueTable(c.hues)
  const black = c.black ?? [0, 0, 0]
  const white = c.white ?? [1, 1, 1]
  const { sat = 1, satShadow = 1, satHigh = 1, density = 0, purity = 0.72, skin = 0, mono, infrared = 0 } = c
  const tint = (t?: [number, number]) =>
    t ? [Math.cos((t[0] * Math.PI) / 180) * t[1], Math.sin((t[0] * Math.PI) / 180) * t[1]] : null
  const ts = tint(c.shadowTint)
  const tm = tint(c.midTint)
  const th = tint(c.highTint)

  return (r0, g0, b0, out) => {
    let r = r0 * bal[0]
    let g = g0 * bal[1]
    let b = b0 * bal[2]
    if (infrared) {
      // False-colour infrared, estimated: only leaves reflect much of it, so only leaves turn. Skin, brick and sand keep their hue.
      const leaf = Math.min(Math.max((1.1 - r / Math.max(g, 1e-6)) * 3.2, 0), 1) * Math.min(Math.max((g - b) / Math.max(g, 1e-6) * 1.7, 0), 1) * infrared
      const nr = r + (g * 1.7 - r) * leaf
      const ng = g + (r * 0.42 - g) * leaf
      const nb = b + (g * 0.42 + b * 0.2 - b) * leaf
      r = nr; g = ng; b = nb
    }
    if (mono) {
      // Weigh the colours before highlight headroom is added, or every blue sky would count as pure white.
      const top = Math.max(r, g, b, 1e-6)
      const over = Math.max(top / 2.5, 1)
      const k = compress(top / over) / top
      r = g = b = expand(Math.min(Math.max((r * mono[0] + g * mono[1] + b * mono[2]) * k, 0), 1)) * over
    }
    const mr = Math.max(mix[0] * r + mix[1] * g + mix[2] * b, 0)
    const mg = Math.max(mix[3] * r + mix[4] * g + mix[5] * b, 0)
    const mb = Math.max(mix[6] * r + mix[7] * g + mix[8] * b, 0)
    let fr = curve(0, mr), fg = curve(1, mg), fb = curve(2, mb)
    // The same light with the stock's colour balance taken out again, so greys keep the tint the layers give them.
    const ur = mr / bal[0], ug = mg / bal[1], ub = mb / bal[2]
    const m = Math.max(ur, ug, ub)
    if (purity && !mono && m > 1e-5) {
      // Three separate curves alone bleach bright colours and grey out deep ones. Real stocks hold both, because
      // their couplers work against that: develop this exposure as a grey, then give it the scene's own ratios.
      fr += ((curve(0, m * bal[0]) * ur) / m - fr) * purity
      fg += ((curve(1, m * bal[1]) * ug) / m - fg) * purity
      fb += ((curve(2, m * bal[2]) * ub) / m - fb) * purity
    }
    let [L, A, B] = linToOklab(fr, fg, fb)
    const C = Math.hypot(A, B)
    // How much this light looks like skin of any depth, judged before the film changes it.
    let face = 0
    let faceHue = 0
    if (skin && !mono) {
      const top = Math.max(r0, g0, b0, 1e-6)
      const [l0, a0, b1] = linToOklab(r0 / top, g0 / top, b0 / top)
      faceHue = (Math.atan2(b1, a0) * 180) / Math.PI
      const c0 = Math.hypot(a0, b1) / l0
      face = skin * Math.exp(-(((faceHue - 50) / 17) ** 2)) * smooth(0.035, 0.075, c0) * (1 - smooth(0.17, 0.25, c0))
    }
    if (C > 1e-5 && !mono) {
      let h = (Math.atan2(B, A) * 180) / Math.PI
      if (h < 0) h += 360
      const i = Math.min(h | 0, 359)
      const f = h - i
      const at = (k: number) => hues[i * 3 + k] * (1 - f) + hues[(i + 1) * 3 + k] * f
      const k = Math.min(C / 0.12, 1)
      const zone = satShadow + (1 - satShadow) * smooth(0.12, 0.5, L) + (satHigh - 1) * smooth(0.8, 1, L)
      const nc = C * sat * at(1) * zone
      const nh = ((h + at(0)) * Math.PI) / 180
      L += at(2) * k - density * nc * 0.55 * smooth(0.1, 0.5, L)
      A = Math.cos(nh) * nc
      B = Math.sin(nh) * nc
    }
    // A cast shows in greys and pale colours. Added in full to a deep colour it would turn navy violet and skin green.
    const pale = 1 / (1 + (A * A + B * B) / 0.0036)
    if (ts) { const w = (1 - smooth(0.08, 0.62, L)) * pale; A += ts[0] * w; B += ts[1] * w }
    if (tm) { const w = Math.max(1 - Math.abs(L - 0.6) / 0.35, 0) * pale; A += tm[0] * w; B += tm[1] * w }
    if (th) { const w = smooth(0.62, 1, L) * pale; A += th[0] * w; B += th[1] * w }
    if (face > 0.001) {
      // Keep the stock's cast on faces, but never let it pass from warm into red, green or grey.
      const nc = Math.hypot(A, B)
      const at = (Math.atan2(B, A) * 180) / Math.PI
      const safe = Math.min(Math.max(at, 44), 66)
      const to = safe + (Math.min(Math.max(faceHue, 40), 62) - safe) * 0.35
      const cc = Math.min(Math.max(nc, 0.036 * smooth(0.12, 0.45, L)), 0.085 + 0.045 * smooth(0.3, 0.7, L))
      const x = Math.cos((to * Math.PI) / 180) * cc
      const y = Math.sin((to * Math.PI) / 180) * cc
      A += (x - A) * face
      B += (y - B) * face
    }
    let rgb = oklabToLin(L, A, B)
    if (!fits(rgb[0], rgb[1], rgb[2])) {
      // Pull out-of-gamut colours toward grey, exactly to the edge: clipping a channel would twist the hue, and fixed steps would band.
      L = Math.min(Math.max(L, 0), 1)
      const l1 = 0.3963377774 * A + 0.2158037573 * B, m1 = -0.1055613458 * A - 0.0638541728 * B, s1 = -0.0894841775 * A - 1.291485548 * B
      let lo = 0, hi = 1
      for (let n = 0; n < 12; n++) {
        // oklabToLin written out: this runs for a third of the table and must not allocate.
        const k = (lo + hi) / 2
        const x = L + l1 * k, y = L + m1 * k, z = L + s1 * k
        const l3 = x * x * x, m3 = y * y * y, s3 = z * z * z
        if (fits(4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3, -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3, -0.0041960863 * l3 - 0.7034186147 * m3 + 1.707614701 * s3)) lo = k
        else hi = k
      }
      rgb = oklabToLin(L, A * lo, B * lo)
    }
    for (let k = 0; k < 3; k++) {
      const v = Math.min(Math.max(toSrgb(rgb[k]), 0), 1)
      out[k] = black[k] + (white[k] - black[k]) * v
    }
  }
}

/** Trilinear sample of an imported LUT with a display-encoded input. */
export function sampleLut(l: Lut3D, r: number, g: number, b: number): RGB {
  const n = l.size
  const p = [r, g, b].map((v, i) => Math.min(Math.max((v - l.min[i]) / (l.max[i] - l.min[i]), 0), 1) * (n - 1))
  const i0 = p.map((v) => Math.min(Math.floor(v), n - 2))
  const f = p.map((v, i) => v - i0[i])
  const o: RGB = [0, 0, 0]
  for (let c = 0; c < 8; c++) {
    const x = c & 1, y = (c >> 1) & 1, z = c >> 2
    const w = (x ? f[0] : 1 - f[0]) * (y ? f[1] : 1 - f[1]) * (z ? f[2] : 1 - f[2])
    const j = ((i0[2] + z) * n * n + (i0[1] + y) * n + i0[0] + x) * 3
    for (let k = 0; k < 3; k++) o[k] += l.data[j + k] * w
  }
  return o
}

/** Bakes film model + optional imported LUT into one RGBA float cube (red fastest). */
export function bakeLut(c: ColorModel | null, extra?: { lut: Lut3D; mix: number } | null, size = LUT_SIZE): Float32Array<ArrayBuffer> {
  const b = bakeSlices(c, extra, size)
  for (;;) { const s = b.next(); if (s.done) return s.value }
}

/** The same work in short pieces, one slice of the cube at a time, so it can be done between frames. */
export function* bakeSlices(c: ColorModel | null, extra?: { lut: Lut3D; mix: number } | null, size = LUT_SIZE): Generator<void, Float32Array<ArrayBuffer>> {
  const out = new Float32Array(size ** 3 * 4)
  const f = c && filmTransform(c)
  const px = [0, 0, 0]
  const axis = Array.from({ length: size }, (_, i) => unshaper(i / (size - 1)))
  let o = 0
  for (let bi = 0; bi < size; bi++) {
    for (let gi = 0; gi < size; gi++)
      for (let ri = 0; ri < size; ri++, o += 4) {
        const r = axis[ri], g = axis[gi], b = axis[bi]
        if (f) f(r, g, b, px)
        else {
          // Neutral: exact inverse of expand(), so "no film" is a true pass-through.
          const m = Math.max(r, g, b)
          const k = m > 1e-6 ? compress(m) / m : 1
          px[0] = toSrgb(r * k); px[1] = toSrgb(g * k); px[2] = toSrgb(b * k)
        }
        if (extra) {
          const e = sampleLut(extra.lut, px[0], px[1], px[2])
          for (let k = 0; k < 3; k++) px[k] += (e[k] - px[k]) * extra.mix
        }
        out[o] = px[0]; out[o + 1] = px[1]; out[o + 2] = px[2]; out[o + 3] = 1
      }
    yield
  }
  return out
}
