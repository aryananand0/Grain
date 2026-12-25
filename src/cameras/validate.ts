import { STAMPS, type BodyShape, type CameraProfile } from '../engine/types'

/** Structural check for built-in and imported cameras. Returns human-readable problems. */
export function validateCamera(p: unknown): string[] {
  const e: string[] = []
  if (!p || typeof p !== 'object') return ['Not a camera.']
  const c = p as CameraProfile
  const str = (k: 'id' | 'name' | 'family' | 'note' | 'inspired') => { if (typeof c[k] !== 'string') e.push(`${k} is missing.`) }
  ;(['id', 'name', 'family', 'note', 'inspired'] as const).forEach(str)
  if (typeof c.name === 'string' && (c.name.length < 1 || c.name.length > 40)) e.push('The name must be 1 to 40 characters.')
  const walk = (v: unknown, path: string) => {
    if (typeof v === 'number') { if (!Number.isFinite(v) || Math.abs(v) > 1000) e.push(`${path} is out of range.`) }
    else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`))
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, `${path}.${k}`)
  }
  if (!c.color || typeof c.color !== 'object') e.push('color is missing.')
  else {
    walk(c.color, 'color')
    for (const k of ['toe', 'shoulder'] as const) if (c.color[k] !== undefined && !(c.color[k]! >= 0.8 && c.color[k]! <= 8)) e.push(`color.${k} must be between 0.8 and 8.`)
    const con = [c.color.contrast ?? 1].flat()
    if (con.some((v) => !(v >= 0.3 && v <= 2.5))) e.push('color.contrast must be between 0.3 and 2.5.')
    if (c.color.mix && c.color.mix.length !== 9) e.push('color.mix needs nine numbers.')
    for (const k of ['balance', 'shift', 'black', 'white', 'mono'] as const) if (c.color[k] && c.color[k]!.length !== 3) e.push(`color.${k} needs three numbers.`)
  }
  if (!c.grain || typeof c.grain.amount !== 'number' || typeof c.grain.size !== 'number' || c.grain.response?.length !== 3) e.push('grain is incomplete.')
  else if (c.grain.amount < 0 || c.grain.amount > 1.5 || c.grain.size < 0.3 || c.grain.size > 4) e.push('grain is out of range.')
  if (c.optics) walk(c.optics, 'optics')
  if (c.fx) walk(c.fx, 'fx')
  if (c.tape) walk(c.tape, 'tape')
  if (!c.body || !['shell', 'grip', 'accent'].every((k) => /^#[0-9a-f]{6}$/i.test((c.body as any)[k]))) e.push('body colours must be hex values.')
  if (!c.suits) e.push('suits is missing.')
  return e
}

const COLOR = ['ev', 'balance', 'mix', 'contrast', 'shift', 'toe', 'shoulder', 'black', 'white', 'sat', 'satShadow', 'satHigh', 'purity', 'skin', 'density', 'hues', 'shadowTint', 'midTint', 'highTint', 'mono', 'infrared']
const OPTICS = ['distort', 'fisheye', 'ca', 'soft', 'softEdge', 'sharp', 'radius', 'vignette', 'flash']
const FX = ['halation', 'halationTint', 'bloom', 'diffuse', 'leak', 'leakOdds', 'leakHue', 'dust', 'scratch', 'smear', 'chromaNoise', 'bits', 'weave', 'flicker']
const TAPE = ['luma', 'chroma', 'bleed', 'jitter', 'tracking', 'noise', 'headSwitch', 'dropout', 'scanline', 'ring', 'lines']
export const SHAPES: BodyShape[] = ['compact', 'slr', 'rangefinder', 'disposable', 'digicam', 'folding', 'instant', 'cine', 'super8', 'camcorder', 'tlr', 'toy', 'diver', 'medium', 'phone']

const pick = (src: any, keys: string[]) => Object.fromEntries(keys.filter((k) => src?.[k] !== undefined && src[k] !== null).map((k) => [k, structuredClone(src[k])]))
const inRange = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(Math.max(v, lo), hi) : d)

/** Rebuilds an untrusted camera from known fields only. Throws if it is not usable. */
export function sanitizeCamera(x: unknown): CameraProfile {
  const problems = validateCamera(x)
  if (problems.length) throw new Error(`This camera cannot be used. ${problems[0]}`)
  const c = x as CameraProfile
  const s = c.suits
  const out: CameraProfile = {
    id: c.id.startsWith('custom:') ? c.id.slice(0, 80) : `custom:${c.id.slice(0, 72)}`,
    name: c.name, family: 'custom', inspired: c.inspired.slice(0, 200), note: c.note.slice(0, 400), custom: true,
    color: pick(c.color, COLOR),
    grain: { amount: c.grain.amount, size: c.grain.size, color: inRange(c.grain.color, 0, 1, 0.5), response: [0, 1, 2].map((i) => inRange(c.grain.response[i], 0, 3, 1)) as [number, number, number] },
    optics: pick(c.optics, OPTICS), fx: pick(c.fx, FX),
    ...(c.tape ? { tape: { luma: 330, chroma: 60, bleed: 0, jitter: 0, tracking: 0, noise: 0, headSwitch: 0, dropout: 0, scanline: 0, ring: 0, lines: 480, ...pick(c.tape, TAPE) } } : {}),
    ...(typeof c.fps === 'number' ? { fps: inRange(c.fps, 6, 60, 24) } : {}),
    ...(typeof c.frame === 'string' ? { frame: c.frame.slice(0, 40) } : {}),
    ...(typeof c.aspect === 'string' && /^\d+(\.\d+)?:\d+(\.\d+)?$/.test(c.aspect) ? { aspect: c.aspect } : {}),
    ...((c.stamp === 'none' || STAMPS.some((s) => s.id === c.stamp)) ? { stamp: c.stamp } : {}),
    body: { shape: SHAPES.includes(c.body.shape) ? c.body.shape : 'compact', shell: c.body.shell, grip: c.body.grip, accent: c.body.accent },
    suits: { light: inRange(s.light, 0, 1, 0.5), contrast: inRange(s.contrast, 0, 1, 0.5), color: inRange(s.color, 0, 1, 0.5), warmth: inRange(s.warmth, -1, 1, 0) },
    ...(typeof c.lutId === 'string' ? { lutId: c.lutId.slice(0, 80), lutMix: inRange(c.lutMix, 0, 1, 1) } : {}),
  }
  return out
}
