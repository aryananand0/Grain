import Dexie, { type Table } from 'dexie'
import type { Recipe } from '../engine/recipe'
import type { CameraProfile, Lut3D } from '../engine/types'

export interface Item {
  id: string
  kind: 'photo' | 'video'
  /** Picture time: capture moment or the import's file date. */
  takenAt: number
  w: number
  h: number
  recipe: Recipe
  favorite: 0 | 1
  source: 'camera' | 'import'
  /** Blob ids. Originals are never modified. */
  orig: string
  orig2?: string
  /** Source frames of a wiggle; `orig` then holds the finished clip. */
  frames?: string[]
  /** The stored video already contains the look (recorded in Grain). */
  baked?: boolean
  mode?: 'single' | 'burst' | 'double' | 'half' | 'action' | 'booth' | 'wiggle' | 'video'
  group?: string
  duration?: number
  mime: string
  bytes: number
  /** Bumped after each edit so thumbnails refresh. */
  rev: number
}

export interface StoredLut { id: string; name: string; size: number; min: [number, number, number]; max: [number, number, number]; data: ArrayBuffer }

/** Files are kept as Blobs where the browser allows it, otherwise as raw bytes. */
export interface Packed { id: string; blob?: Blob; bytes?: ArrayBuffer; type?: string }

class GrainDB extends Dexie {
  items!: Table<Item, string>
  blobs!: Table<Packed, string>
  thumbs!: Table<Packed & { rev: number; look?: number }, string>
  cameras!: Table<CameraProfile & { createdAt: number }, string>
  luts!: Table<StoredLut, string>
  constructor() {
    super('grain')
    this.version(1).stores({ items: 'id, takenAt, favorite, kind, group', blobs: 'id', thumbs: 'id', cameras: 'id, createdAt', luts: 'id' })
  }
}

export const db = new GrainDB()
/** Raise when cameras or the engine change how a finished picture looks: older thumbnails are then drawn again. */
export const LOOK = 2
export const uid = () => crypto.randomUUID()

export class StorageFullError extends Error {
  constructor() { super('This device has no room left for Grain. Export and delete some pictures, then try again.') }
}

export const guard = async <T>(f: () => Promise<T>) => {
  try { return await f() } catch (e) {
    const n = (e as any)?.name + ' ' + (e as any)?.inner?.name
    if (n.includes('QuotaExceeded')) throw new StorageFullError()
    console.error(e)
    throw new Error('Grain could not save to this browser’s storage. Close other tabs, or reopen Grain, and try again.')
  }
}

let blobsWork: Promise<boolean> | null = null
/** Safari refuses Blobs in IndexedDB during Private Browsing, so this is tried once per session. */
const canStoreBlobs = () => (blobsWork ??= db.blobs.put({ id: 'probe', blob: new Blob(['x']) }).then(() => db.blobs.delete('probe')).then(() => true, () => false))

export async function pack(id: string, blob: Blob): Promise<Packed> {
  return (await canStoreBlobs()) ? { id, blob } : { id, bytes: await blob.arrayBuffer(), type: blob.type }
}
export const unpack = (p: Packed) => p.blob ?? new Blob([p.bytes!], { type: p.type })

export async function saveThumb(id: string, blob: Blob, rev: number) {
  const row = { ...(await pack(id, blob)), rev, look: LOOK }
  await guard(() => db.thumbs.put(row))
}

type NewItem = Omit<Item, 'id' | 'orig' | 'orig2' | 'frames' | 'bytes' | 'rev' | 'favorite'> & { id?: string }

/** Writes originals and metadata in one transaction, so a crash can never leave half a picture. */
export async function addItem(meta: NewItem, blob: Blob, extra: { second?: Blob; frames?: Blob[]; thumb?: Blob } = {}): Promise<Item> {
  const item: Item = { ...meta, id: meta.id ?? uid(), orig: uid(), bytes: blob.size, rev: 0, favorite: 0 }
  const rows = [{ id: item.orig, blob }]
  if (extra.second) { item.orig2 = uid(); rows.push({ id: item.orig2, blob: extra.second }); item.bytes += extra.second.size }
  if (extra.frames) { item.frames = extra.frames.map((b) => { const id = uid(); rows.push({ id, blob: b }); item.bytes += b.size; return id }) }
  const packed = await Promise.all(rows.map((r) => pack(r.id, r.blob)))
  const thumb = extra.thumb && { ...(await pack(item.id, extra.thumb)), rev: 0, look: LOOK }
  await guard(() => db.transaction('rw', db.items, db.blobs, db.thumbs, async () => {
    await db.blobs.bulkAdd(packed)
    await db.items.add(item)
    if (thumb) await db.thumbs.put(thumb)
  }))
  return item
}

export async function getBlob(id: string) {
  const r = await db.blobs.get(id)
  if (!r) throw new Error('The original file is missing. The browser may have cleared some of its storage.')
  return unpack(r)
}

export const blobIds = (i: Item) => [i.orig, ...(i.orig2 ? [i.orig2] : []), ...(i.frames ?? [])]

export async function deleteItems(ids: string[]) {
  await db.transaction('rw', db.items, db.blobs, db.thumbs, async () => {
    const items = (await db.items.bulkGet(ids)).filter((x): x is Item => !!x)
    await db.blobs.bulkDelete(items.flatMap(blobIds))
    await db.thumbs.bulkDelete(ids)
    await db.items.bulkDelete(ids)
  })
}

export async function saveRecipe(id: string, recipe: Recipe) {
  await guard(() => db.transaction('rw', db.items, async () => {
    const it = await db.items.get(id)
    if (it) await db.items.put({ ...it, recipe, rev: it.rev + 1 })
  }))
}

export async function setFavorite(ids: string[], on: boolean) {
  await db.items.where('id').anyOf(ids).modify({ favorite: on ? 1 : 0 })
}

export async function saveLut(name: string, l: Lut3D): Promise<StoredLut> {
  const row: StoredLut = { id: uid(), name, size: l.size, min: l.min, max: l.max, data: l.data.slice().buffer as ArrayBuffer }
  await guard(() => db.luts.add(row))
  return row
}

export interface StorageInfo { used: number; quota: number; persisted: boolean | null; items: number }
export async function storageInfo(): Promise<StorageInfo> {
  const est = (await navigator.storage?.estimate?.().catch(() => null)) ?? null
  const persisted = navigator.storage?.persisted ? await navigator.storage.persisted().catch(() => null) : null
  // Safari's estimate can lag far behind what was just saved, so never report less than the originals add up to.
  let originals = 0, items = 0
  await db.items.each((i) => { originals += i.bytes; items++ })
  return { used: Math.max(est?.usage ?? 0, originals), quota: est?.quota ?? 0, persisted, items }
}
