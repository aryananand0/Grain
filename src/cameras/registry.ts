import { db } from '../db/db'
import { bakeLut } from '../engine/color'
import type { Engine } from '../engine/engine'
import { lutKey, type Recipe } from '../engine/recipe'
import type { CameraProfile, Lut3D } from '../engine/types'
import { builtin, CAMERAS, DEFAULT_CAMERA } from './index'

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
export const cameraFor = (r: Pick<Recipe, 'camera' | 'profile'>): CameraProfile => r.profile ?? cameraById(r.camera)

function lutData(p: CameraProfile) {
  const key = lutKey(p)
  let d = baked.get(key)
  if (!d) {
    const l = lutById(p.lutId)
    d = bakeLut(p.color, l ? { lut: l, mix: p.lutMix ?? 1 } : null)
    if (baked.size > 80) baked.delete(baked.keys().next().value!)
    baked.set(key, d)
  }
  return d
}

export function ensureLut(e: Engine, p: CameraProfile) {
  const k = lutKey(p)
  if (!e.hasLut(k)) e.setLut(k, lutData(p))
}

/** Bakes neighbours while idle so swiping between cameras never waits on the 10-30 ms bake. */
export function prebake(ids: string[]) {
  const idle: (f: () => void) => void = (window as any).requestIdleCallback ?? ((f: () => void) => setTimeout(f, 60))
  const next = () => {
    const id = ids.shift()
    if (!id) return
    lutData(cameraById(id))
    idle(next)
  }
  idle(next)
}

export const allBuiltin = CAMERAS
