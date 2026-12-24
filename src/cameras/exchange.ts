import { db, saveLut, uid } from '../db/db'
import { parseCube, shrinkLut } from '../engine/cube'
import type { CameraProfile, Lut3D } from '../engine/types'
import { useApp } from '../state/app'
import { lutById, rememberCamera, rememberLut } from './registry'
import { sanitizeCamera } from './validate'

const b64 = (d: Float32Array) => { const u = new Uint16Array(d.length); d.forEach((v, i) => { u[i] = Math.round(Math.min(Math.max(v, 0), 1) * 65535) }); const b = new Uint8Array(u.buffer); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s) }
const unb64 = (s: string) => { const raw = atob(s); const b = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) b[i] = raw.charCodeAt(i); return Float32Array.from(new Uint16Array(b.buffer), (v) => v / 65535) }

interface CameraFile { grain: 1; camera: CameraProfile; lut?: { name: string; size: number; min: number[]; max: number[]; data: string } }

/** A self-contained file: an imported LUT travels inside it. */
export function serializeCamera(c: CameraProfile, lut?: Lut3D): string {
  const f: CameraFile = { grain: 1, camera: c }
  if (lut) f.lut = { name: lut.title ?? 'LUT', size: lut.size, min: lut.min, max: lut.max, data: b64(lut.data) }
  return JSON.stringify(f)
}

export function parseCameraFile(text: string): { camera: CameraProfile; lut?: Lut3D } {
  let x: any
  try { x = JSON.parse(text) } catch { throw new Error('This is not a Grain camera file.') }
  if (x?.grain !== 1 || !x.camera) throw new Error('This is not a Grain camera file.')
  const camera = sanitizeCamera(x.camera)
  if (!x.lut) { delete camera.lutId; return { camera } }
  const { size, data, min, max, name } = x.lut
  if (!Number.isInteger(size) || size < 2 || size > 65 || typeof data !== 'string') throw new Error('The LUT inside this camera file is damaged.')
  const d = unb64(data)
  const triple = (v: unknown, z: number): [number, number, number] => (Array.isArray(v) && v.length === 3 && v.every(Number.isFinite) ? (v as [number, number, number]) : [z, z, z])
  if (d.length !== size ** 3 * 3) throw new Error('The LUT inside this camera file is damaged.')
  return { camera, lut: { size, data: d, min: triple(min, 0), max: triple(max, 1), title: String(name ?? 'LUT').slice(0, 60) } }
}

export const exportCamera = (c: CameraProfile) =>
  new File([serializeCamera(c, lutById(c.lutId))], `${c.name.replace(/[^\w-]+/g, '-').toLowerCase() || 'camera'}.grain.json`, { type: 'application/json' })

export async function saveCamera(c: CameraProfile): Promise<CameraProfile> {
  const clean = sanitizeCamera(c)
  const old = await db.cameras.get(clean.id)
  await db.cameras.put({ ...clean, createdAt: old?.createdAt ?? Date.now() })
  rememberCamera(clean)
  useApp.setState((s) => ({ camerasRev: s.camerasRev + 1 }))
  return clean
}

export const newCameraId = () => `custom:${uid()}`

export async function importCameraFile(text: string): Promise<CameraProfile> {
  const { camera, lut } = parseCameraFile(text)
  camera.id = newCameraId()
  if (lut) camera.lutId = await addLut(lut.title ?? 'LUT', lut)
  return saveCamera(camera)
}

export async function addLut(name: string, l: Lut3D) {
  const small = shrinkLut(l)
  const row = await saveLut(name, small)
  rememberLut(row.id, { ...small, title: name })
  return row.id
}

export const importCube = (name: string, text: string) => addLut(name.replace(/\.cube$/i, '').slice(0, 60), parseCube(text))
