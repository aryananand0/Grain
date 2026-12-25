import { cameraFor, ensureLut } from '../cameras/registry'
import { db, getBlob, LOOK, saveThumb, unpack, type Item } from '../db/db'
import { Engine } from '../engine/engine'
import { frameLayout, overlay } from '../engine/frames'
import { cropAspect, fitOutput, sourceMatrix } from '../engine/geometry'
import { resolveLook, type Recipe } from '../engine/recipe'
import { decode, release, toBlob } from './decode'
import { withExif } from './exif'

/** One offscreen engine develops everything that is not the live viewfinder. */
let engine: Engine | null = null
export function darkroomEngine() {
  if (!engine || engine.lost || engine.gl.isContextLost()) {
    engine = new Engine(document.createElement('canvas'), { preserve: true })
    engine.onLost = () => { engine = null }
  }
  return engine
}

let tail: Promise<unknown> = Promise.resolve()
/** Serialises GPU jobs: two 12 MP exports at once would risk the memory limit. */
export function enqueue<T>(job: () => Promise<T> | T): Promise<T> {
  const run = tail.then(job, job)
  tail = run.catch(() => {})
  return run
}

export interface Pic { src: ImageBitmap | HTMLCanvasElement | HTMLVideoElement; w: number; h: number; second?: ImageBitmap | HTMLCanvasElement }

export interface DevelopOpts {
  /** Limits for the finished picture including its border. */
  maxSide: number
  maxPixels?: number
  frame?: number
  weave?: [number, number]
  /** Ignore border and stamp (used by thumbnails of looks). */
  bare?: boolean
}

let over: HTMLCanvasElement | null = null

/** Draws onto the darkroom canvas synchronously; copy it out before queueing anything else. */
export function developNow(pic: Pic, recipe: Recipe, o: DevelopOpts, e = darkroomEngine()) {
  const profile = cameraFor(recipe)
  ensureLut(e, profile)
  const aspect = cropAspect(recipe.crop, pic.w, pic.h)
  const lay = frameLayout(o.bare ? 'none' : recipe.frame, aspect)
  // Keep the picture area at its native resolution, then add the border around it.
  const odd = recipe.crop.rot % 2 === 1
  const RW = odd ? pic.h : pic.w, RH = odd ? pic.w : pic.h
  const nativeShort = Math.min(Math.min(RH, RW / aspect) * Math.min(aspect, 1), Math.min(RW, RH * aspect)) / Math.max(recipe.crop.zoom, 1)
  const short = Math.max(nativeShort, Math.min(o.maxSide, 1080)) / lay.short
  const [w, h] = fitOutput(lay.aspect, short, o.maxSide, o.maxPixels ?? 16_000_000)
  over = o.bare ? null : overlay({ frame: recipe.frame, stamp: recipe.stamp, at: recipe.stampAt, seed: recipe.seed, w, h, win: lay.win }, over)
  const visible = Math.min(RW, RH) / Math.max(recipe.crop.zoom, 1)
  const shrink = visible / Math.min(w, h) > 1.4
  e.setSource(pic.src, 0, shrink)
  if (pic.second) e.setSource(pic.second, 1, shrink)
  else e.clearSecond()
  const ok = e.render(resolveLook(profile, recipe), {
    w, h, win: lay.win, over, mat: sourceMatrix(pic.w, pic.h, aspect, recipe.crop, o.weave),
    double: pic.second ? 1 : 0, seed: recipe.seed, frame: o.frame ?? recipe.seed & 0xffff,
    taps: Math.min(Math.max(Math.ceil(visible / 960), 2), 5),
  })
  if (!ok) throw new Error('The graphics processor was reset. Try that again.')
  return e.canvas
}

export async function loadPic(item: Pick<Item, 'orig' | 'orig2'>, max?: number): Promise<Pic> {
  const src = await decode(await getBlob(item.orig), max)
  const second = item.orig2 ? await decode(await getBlob(item.orig2), max) : undefined
  return { src, w: src.width, h: src.height, second }
}
export const freePic = (p: Pic) => { release(p.src); release(p.second) }

export interface ExportSettings { maxSide: number; quality: number }
export const EXPORT_FULL: ExportSettings = { maxSide: 4096, quality: 0.95 }

/** Full-resolution JPEG with capture date. Retries smaller if the device runs out of memory. */
export async function exportPhoto(item: Item, s: ExportSettings = EXPORT_FULL, recipe = item.recipe): Promise<File> {
  const blob = await enqueue(async () => {
    const pic = await loadPic(item)
    try {
      for (const k of [1, 0.75, 0.5]) {
        try {
          const c = developNow(pic, recipe, { maxSide: Math.round(s.maxSide * k) })
          const { width, height } = c
          const jpeg = await toBlob(c, 'image/jpeg', s.quality)
          return await withExif(jpeg, item.takenAt, cameraFor(recipe).name, width, height)
        } catch (e) { if (k === 0.5) throw e }
      }
      throw new Error('unreachable')
    } finally {
      freePic(pic)
      engine?.trim()
      over = null
    }
  })
  return new File([blob], fileName(item, 'jpg'), { type: 'image/jpeg', lastModified: item.takenAt })
}

export const fileName = (item: Item, ext: string) => {
  const d = new Date(item.takenAt)
  const p = (n: number) => String(n).padStart(2, '0')
  const cam = cameraFor(item.recipe).name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  return `grain-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}-${cam}.${ext}`
}

export const THUMB = 480

export async function makeThumb(item: Item): Promise<Blob> {
  return enqueue(async () => {
    const pic = await loadPic(item, 1400)
    try {
      return await toBlob(developNow(pic, item.recipe, { maxSide: THUMB }), 'image/jpeg', 0.82)
    } finally { freePic(pic) }
  })
}

const pending = new Map<string, Promise<Blob | null>>()
/** Current thumbnail, re-rendered if the item was edited since it was made. */
export function thumbFor(item: Item): Promise<Blob | null> {
  const key = `${item.id}:${item.rev}`
  let p = pending.get(key)
  if (!p) {
    p = (async () => {
      const t = await db.thumbs.get(item.id)
      if (t && ((t.rev === item.rev && t.look === LOOK) || item.kind === 'video')) return unpack(t)
      if (item.kind === 'video') return null
      // Better an old thumbnail than an empty tile when the original cannot be read.
      const blob = await makeThumb(item).catch((e) => { if (t) return null; throw e })
      if (!blob) return unpack(t!)
      await saveThumb(item.id, blob, item.rev).catch(() => {})
      return blob
    })().finally(() => pending.delete(key))
    pending.set(key, p)
  }
  return p
}
