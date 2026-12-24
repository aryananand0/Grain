import type { CameraProfile, Suits } from '../engine/types'

export interface Analysis extends Suits { faces?: number }

/** Reads mood from a tiny copy of the picture. Runs entirely on the device; no model, no network. */
export function analysePixels(d: Uint8ClampedArray): Analysis {
  const n = d.length / 4
  const L = new Float32Array(n)
  let sum = 0, sat = 0, warm = 0
  for (let i = 0; i < n; i++) {
    const r = d[i * 4] / 255, g = d[i * 4 + 1] / 255, b = d[i * 4 + 2] / 255
    const l = r * 0.3 + g * 0.59 + b * 0.11
    L[i] = l
    sum += l
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b)
    sat += mx > 0.05 ? (mx - mn) / mx * Math.min(mx * 1.6, 1) : 0
    warm += r - b
  }
  const s = L.slice().sort()
  const at = (p: number) => s[Math.min(Math.floor(p * n), n - 1)]
  const clamp = (v: number, a = 0) => Math.min(Math.max(v, a), 1)
  return { light: clamp((sum / n) * 1.25), contrast: clamp(at(0.95) - at(0.05)), color: clamp((sat / n) * 1.5), warmth: clamp((warm / n) * 3.2, -1) }
}

export function analyse(src: CanvasImageSource): Analysis {
  const c = document.createElement('canvas')
  c.width = c.height = 48
  const x = c.getContext('2d', { willReadFrequently: true })!
  x.drawImage(src, 0, 0, 48, 48)
  return analysePixels(x.getImageData(0, 0, 48, 48).data)
}

const dist = (a: Suits, b: Suits) =>
  1.5 * (a.light - b.light) ** 2 + 0.8 * (a.contrast - b.contrast) ** 2 + 1.2 * (a.color - b.color) ** 2 + 0.45 * (a.warmth - b.warmth) ** 2

/** Closest cameras first, at most two per family so the row stays varied. */
export function suggest(a: Analysis, cams: CameraProfile[], count = 6): CameraProfile[] {
  const per = new Map<string, number>()
  return cams
    .map((c) => ({ c, d: dist(a, c.suits) }))
    .sort((x, y) => x.d - y.d || x.c.id.localeCompare(y.c.id))
    .filter(({ c }) => { const k = per.get(c.family) ?? 0; per.set(c.family, k + 1); return k < 2 })
    .slice(0, count)
    .map((x) => x.c)
}

export function reason(a: Analysis): string {
  const light = a.light < 0.3 ? 'dark' : a.light > 0.68 ? 'bright' : 'evenly lit'
  const colour = a.color < 0.25 ? 'muted' : a.color > 0.6 ? 'vivid' : 'natural'
  const temp = a.warmth > 0.25 ? 'warm' : a.warmth < -0.2 ? 'cool' : 'neutral'
  return `This picture is ${light}, with ${colour}, ${temp} colour.`
}
