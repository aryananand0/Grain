import { db } from '../db/db'
import { bakeSlices } from '../engine/color'
import type { Engine } from '../engine/engine'
import { lutKey, type Recipe } from '../engine/recipe'
import type { CameraProfile, Film, Lut3D } from '../engine/types'
import { builtin, DEFAULT_CAMERA, LIBRARY } from './index'

const custom = new Map<string, CameraProfile>()
const luts = new Map<string, Lut3D>()
const baked = new Map<string, Float32Array<ArrayBuffer>>()

/** Loads user cameras and LUTs into memory so rendering never waits on the database. */
export async function loadRegistry() {
  const [c, l] = await Promise.all([db.cameras.toArray(), db.luts.toArray()])
  custom.clear()
  c.forEach((x) => custom.set(x.id, x))
  l.forEach((x) => luts.set(x.id, { size: x.size, min: x.min, max: x.max, data: new Float32Array(x.data), title: x.name }))
}

export const rememberCamera = (c: CameraProfile) => custom.set(c.id, c)
export const forgetCamera = (id: string) => custom.delete(id)
export const rememberLut = (id: string, l: Lut3D) => luts.set(id, l)
export const lutById = (id?: string) => (id ? luts.get(id) : undefined)

export const cameraById = (id: string): CameraProfile => builtin(id) ?? custom.get(id) ?? builtin(DEFAULT_CAMERA)!
const loaded = new WeakMap<Film, CameraProfile>()
/** The camera with one of its films in it. The same film always gives the same object, so baked tables are found again. */
export function withFilm(c: CameraProfile, id?: string): CameraProfile {
  const f = c.films?.find((x) => x.id === id)
  if (!f || f === c.films![0]) return c
  let p = loaded.get(f)
  if (!p) loaded.set(f, (p = { ...c, color: f.color, grain: { ...c.grain, ...f.grain }, fx: { ...c.fx, ...f.fx }, film: f.id }))
  return p
}
export const cameraFor = (r: Pick<Recipe, 'camera' | 'profile' | 'film'>): CameraProfile => r.profile ?? withFilm(cameraById(r.camera), r.film)

type Bake = ReturnType<typeof bakeSlices>
/** Tables begun while idle. A camera chosen halfway through picks its own up where it was left. */
const begun = new Map<string, Bake>()

/** Works on a camera's table until `until`, or to the end. Returns nothing while it is unfinished. */
function lutData(p: CameraProfile, until = Infinity) {
  const key = lutKey(p)
  const have = baked.get(key)
  if (have) return have
  let b = begun.get(key)
  if (!b) {
    const l = lutById(p.lutId)
    begun.set(key, (b = bakeSlices(p.color, l ? { lut: l, mix: p.lutMix ?? 1 } : null)))
  }
  do {
    const s = b.next()
    if (!s.done) continue
    begun.delete(key)
    if (baked.size > 32) baked.delete(baked.keys().next().value!)
    baked.set(key, s.value)
    return s.value
  } while (performance.now() < until)
}

export function ensureLut(e: Engine, p: CameraProfile) {
  const k = lutKey(p)
  if (!e.hasLut(k)) e.setLut(k, lutData(p)!)
}

let waiting: CameraProfile[] = []
let running = false
/** Bakes neighbours a few milliseconds at a time, so swiping between cameras never waits on a bake and nothing stutters meanwhile. */
export function prebake(cams: CameraProfile[]) {
  waiting = cams
  if (running) return
  running = true
  const rest = (f: () => void) => { setTimeout(f, 24) } // Safari has no requestIdleCallback
  const next = () => {
    if (!waiting.length) { running = false; return }
    if (lutData(waiting[0], performance.now() + 5)) waiting = waiting.slice(1)
    rest(next)
  }
  rest(next)
}

/** Shipped cameras plus the user's own, newest first. */
export const allCameras = (): CameraProfile[] => [...[...custom.values()].reverse(), ...LIBRARY]

/** No character of its own. With intensity 0 it renders the untouched original through the normal path. */
export const PLAIN: CameraProfile = {
  id: 'plain', name: 'Original', family: 'custom', inspired: '', note: '', color: {}, grain: { amount: 0, size: 1, color: 0, response: [1, 1, 1] },
  body: { shape: 'compact', shell: '#3a3836', grip: '#201e1d', accent: '#c8a07a' }, suits: { light: 0.5, contrast: 0.5, color: 0.5, warmth: 0 },
}
/** The recipe's framing with nothing else applied: what "before" means everywhere. */
export const plainRecipe = (r: Recipe): Recipe => ({ ...r, camera: 'plain', profile: PLAIN, leaks: undefined, intensity: 0, adjust: {}, gear: {}, frame: 'none', stamp: 'none' })
