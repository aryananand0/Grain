import type { CameraProfile, RGB, StampStyle } from './types'

export const ADJUST_KEYS = [
  'exposure', 'contrast', 'highlights', 'shadows', 'whites', 'blacks', 'temperature', 'tint', 'saturation', 'vibrance',
  'fade', 'sharpness', 'grain', 'halation', 'bloom', 'vignette', 'leak', 'dust',
] as const
export type AdjustKey = (typeof ADJUST_KEYS)[number]
/** Every slider runs -1..1; 0 leaves the camera's own character alone. */
export type Adjust = Partial<Record<AdjustKey, number>>

export const GEAR_IDS = [
  'flash', 'fisheye', 'prism', 'star', 'diffusion', 'softfocus', 'anamorphic', 'vintage', 'fringe', 'gel', 'leak', 'dream',
] as const
export type GearId = (typeof GEAR_IDS)[number]
export type Gear = Partial<Record<GearId, number>>

export interface Crop {
  /** 'original' or 'w:h' */
  aspect: string
  /** Pan within the spare area, -1..1. */
  x: number
  y: number
  zoom: number
  /** Quarter turns clockwise. */
  rot: number
  /** Straighten, degrees. */
  angle: number
  flip: boolean
}

export interface Recipe {
  v: 1
  camera: string
  /** Snapshot for user-made cameras, so later edits or deletion never change finished photos. */
  profile?: CameraProfile
  /** Which of the camera's films is loaded. Absent = its first. */
  film?: string
  /** Chance of a light leak, 0..1. Absent = the camera's own. */
  leaks?: number
  intensity: number
  adjust: Adjust
  gear: Gear
  gel: number
  crop: Crop
  frame: string
  stamp: StampStyle
  /** Moment printed by the date stamp. */
  stampAt: number
  seed: number
}

export const NO_CROP: Crop = { aspect: 'original', x: 0, y: 0, zoom: 1, rot: 0, angle: 0, flip: false }

export const newRecipe = (p: Partial<Recipe> & { camera: string; seed: number }): Recipe => ({
  v: 1, intensity: 1, adjust: {}, gear: {}, gel: 0, crop: { ...NO_CROP }, frame: 'none', stamp: 'none', stampAt: Date.now(), ...p,
})

export const GELS: { name: string; a: RGB; b: RGB }[] = [
  { name: 'Red and blue', a: [1.5, 0.22, 0.2], b: [0.25, 0.4, 1.7] },
  { name: 'Amber and teal', a: [1.5, 0.75, 0.25], b: [0.3, 0.95, 1.15] },
  { name: 'Magenta and cyan', a: [1.45, 0.3, 1.2], b: [0.25, 1.05, 1.3] },
  { name: 'Rose', a: [1.4, 0.55, 0.75], b: [1.25, 0.7, 0.95] },
  { name: 'Green and violet', a: [0.45, 1.25, 0.4], b: [0.85, 0.4, 1.5] },
]

/** Everything the shaders need, as plain numbers. */
export interface Look {
  lutKey: string
  intensity: number
  gain: RGB
  hl: number; sh: number; contrast: number; whites: number; blacks: number; fade: number; sat: number; vib: number
  soft: number; softEdge: number; sharp: number; radius: number
  ca: number; distort: number; fisheye: number; prism: number; vignette: number; flash: number
  bloom: number; diffuse: number; hal: number; halTint: RGB
  star: number; ana: number; smear: number
  leak: number; leakOdds: number; leakHue: number; dust: number; scratch: number
  grain: number; grainSize: number; grainCol: number; grainResp: RGB
  chroma: number; bits: number
  gel: number; gelA: RGB; gelB: RGB
  weave: number; flicker: number
  tape: CameraProfile['tape'] | null
}

const keys = new WeakMap<CameraProfile, string>()
/** Always derived from the colour model itself, so no imported camera can alias another camera's cached LUT. */
export const lutKey = (p: CameraProfile) => {
  let k = keys.get(p)
  if (!k) keys.set(p, (k = JSON.stringify([p.color, p.lutId ?? null, p.lutId ? p.lutMix ?? 1 : 0])))
  return k
}

/** How often a camera leaks when nobody has set it. */
export const leakOdds = (p: CameraProfile) => (p.fx?.leak ? p.fx.leakOdds ?? 0.4 : 0)

export function resolveLook(p: CameraProfile, r: Pick<Recipe, 'intensity' | 'adjust' | 'gear' | 'gel' | 'leaks'>): Look {
  const a = r.adjust
  const g = (k: GearId) => r.gear[k] ?? 0
  const o = p.optics ?? {}
  const f = p.fx ?? {}
  /** Positive slider adds toward `range`; negative fades the camera's own effect out. */
  const add = (base: number, v = 0, range = 1) => (v >= 0 ? base + v * range : base * (1 + v))
  const t = a.temperature ?? 0
  const ti = a.tint ?? 0
  const ev = 2 ** ((a.exposure ?? 0) * 2.5)
  const sharp = a.sharpness ?? 0
  const gel = GELS[r.gel] ?? GELS[0]
  const v = g('vintage')
  const hasOwnGrain = p.grain.amount > 0.01
  return {
    lutKey: lutKey(p),
    intensity: r.intensity,
    gain: [ev * 2 ** (0.45 * t + 0.1 * ti), ev * 2 ** (-0.28 * ti), ev * 2 ** (-0.6 * t + 0.1 * ti)],
    hl: a.highlights ?? 0, sh: a.shadows ?? 0,
    contrast: (a.contrast ?? 0) - g('diffusion') * 0.12, whites: a.whites ?? 0, blacks: a.blacks ?? 0,
    fade: Math.max(a.fade ?? 0, -0.35), sat: a.saturation ?? 0, vib: a.vibrance ?? 0,
    soft: Math.min((o.soft ?? 0) + g('softfocus') * 0.75 + Math.max(-sharp, 0) * 0.8, 1),
    softEdge: Math.min((o.softEdge ?? 0) + v * 0.8, 1),
    sharp: Math.max((o.sharp ?? 0) * (1 + Math.min(sharp, 0)) + Math.max(sharp, 0) * 0.9, 0),
    radius: Math.max(o.radius ?? 0.0011, g('softfocus') * 0.0052, v * 0.0022),
    ca: (o.ca ?? 0) + g('fringe') * 1.7 + v * 0.45,
    distort: (o.distort ?? 0) + v * 0.24 + g('anamorphic') * 0.05,
    fisheye: Math.min((o.fisheye ?? 0) + g('fisheye'), 1),
    prism: g('prism'),
    vignette: (a.vignette ?? 0) >= 0 ? add(o.vignette ?? 0, a.vignette, 1) + v * 0.35 : (o.vignette ?? 0) + (a.vignette ?? 0) * (0.35 + (o.vignette ?? 0)) + v * 0.35,
    flash: Math.min((o.flash ?? 0) + g('flash') * 0.9, 1),
    bloom: add(f.bloom ?? 0, a.bloom, 1) + g('dream') * 1.1 + g('star') * 0.12,
    diffuse: Math.min((f.diffuse ?? 0) + g('diffusion') * 0.8 + g('softfocus') * 0.3 + g('dream') * 0.5, 1.4),
    hal: add(f.halation ?? 0, a.halation, 1.2) + g('dream') * 0.15,
    halTint: f.halationTint ?? (p.color.mono ? [0.8, 0.8, 0.8] : [1, 0.24, 0.06]),
    star: g('star'), ana: g('anamorphic'), smear: f.smear ?? 0,
    // A camera with tight seals still leaks when you ask it to.
    leak: add(f.leak || (r.leaks ? 0.45 : 0), a.leak, 1) + g('leak'),
    // A leak you asked for always shows. A camera's own appears now and then, as it does with a real one.
    leakOdds: (a.leak ?? 0) > 0 || g('leak') > 0 ? 1 : r.leaks ?? leakOdds(p), leakHue: f.leakHue ?? 0,
    dust: add(f.dust ?? 0, a.dust, 1), scratch: (f.scratch ?? 0) * (1 + Math.min(a.dust ?? 0, 0)) + Math.max(a.dust ?? 0, 0) * 0.35,
    grain: add(p.grain.amount, a.grain, 0.6),
    grainSize: hasOwnGrain ? p.grain.size : 1, grainCol: p.color.mono ? 0 : p.grain.color,
    grainResp: hasOwnGrain ? p.grain.response : [0.8, 1, 0.45],
    chroma: f.chromaNoise ?? 0, bits: f.bits ?? 8,
    gel: g('gel'), gelA: gel.a, gelB: gel.b,
    weave: f.weave ?? 0, flicker: f.flicker ?? 0,
    tape: p.tape ?? null,
  }
}
