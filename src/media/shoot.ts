import { cameraFor } from '../cameras/registry'
import { addItem, uid, type Item } from '../db/db'
import { newSeed } from '../engine/rng'
import type { Recipe } from '../engine/recipe'
import { liveRecipe, useSettings } from '../state/settings'
import { busy } from '../state/app'
import { camera } from './camera'
import { decode, release, toBlob } from './decode'
import { renderWiggle } from './video'

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** `seed` is what the viewfinder is already showing, so leaks and dust land where they were previewed. */
export interface ShotContext { exposure: number; digitalZoom: number; seed: number }

/** The recipe for a still, matching what the viewfinder showed even if the sensor picture has another shape. */
function stillRecipe(c: ShotContext, w: number, h: number, extra: Partial<Recipe> = {}): Recipe {
  const s = useSettings.getState()
  const r = liveRecipe(s, { seed: c.seed, ...extra }, c.exposure)
  const cam = camera().state
  let zoom = c.digitalZoom
  const [aw, ah] = r.crop.aspect.split(':').map(Number)
  let a = aw / ah
  if (w > h && a < 1) { a = 1 / a; r.crop.aspect = `${ah}:${aw}` }
  if (cam.w && Math.abs(cam.w / cam.h - w / h) > 0.03) {
    // The preview is a centred crop of the sensor: zoom the still so its framing matches.
    const sa = cam.w / cam.h
    const regionH = Math.min(h, w / sa)
    const live = Math.min(cam.h, cam.w / a) / cam.h
    zoom *= Math.min(h, w / a) / (live * regionH)
  }
  r.crop.zoom = Math.max(zoom, 1)
  r.crop.flip = s.facing === 'user' && s.mirror
  return r
}

export async function shootSingle(c: ShotContext): Promise<Item> {
  return busy(async () => {
    const s = useSettings.getState()
    const still = await camera().still(s.sensorStills)
    const { width: w, height: h } = still.bitmap
    release(still.bitmap)
    return addItem({ kind: 'photo', takenAt: Date.now(), w, h, recipe: stillRecipe(c, w, h), source: 'camera', mode: 'single', mime: still.blob.type }, still.blob)
  })
}

export async function shootDoubleFirst() {
  const s = useSettings.getState()
  return camera().still(s.sensorStills)
}

export async function shootDoubleSecond(first: Blob, c: ShotContext): Promise<Item> {
  return busy(async () => {
    const s = useSettings.getState()
    const still = await camera().still(s.sensorStills)
    const { width: w, height: h } = still.bitmap
    release(still.bitmap)
    return addItem({ kind: 'photo', takenAt: Date.now(), w, h, recipe: stillRecipe(c, w, h), source: 'camera', mode: 'double', mime: still.blob.type }, first, { second: still.blob })
  })
}

/** Keeps shooting preview frames while the shutter is held. Each frame is stored as its own picture. */
export async function shootBurst(c: ShotContext, held: () => boolean, onShot: (n: number) => void): Promise<Item[]> {
  return busy(async () => {
    const group = uid()
    const items: Promise<Item>[] = []
    for (let n = 0; n < 20 && (held() || n < 2); n++) {
      const t = performance.now()
      const f = camera().grab()
      const { width: w, height: h } = f
      onShot(n + 1)
      items.push(toBlob(f, 'image/jpeg', 0.93).then((b) => {
        release(f)
        return addItem({ kind: 'photo', takenAt: Date.now(), w, h, recipe: { ...stillRecipe(c, w, h), seed: (c.seed + n) & 0xffffff }, source: 'camera', mode: 'burst', group, mime: 'image/jpeg' }, b)
      }))
      // Never hold more than three uncompressed frames at once.
      if (items.length >= 3) await items[items.length - 3]
      await wait(Math.max(120 - (performance.now() - t), 0))
    }
    return Promise.all(items)
  })
}

/** Crops each shot to its cell and lays them out on one sheet, which then goes through the film as a single original. */
export async function composeSheet(shots: Blob[], layout: 'half' | 'booth', zoom: number, flip: boolean): Promise<{ blob: Blob; w: number; h: number }> {
  const aspect = layout === 'half' ? 3 / 4 : 1
  const pics = await Promise.all(shots.map((b) => decode(b, 2400)))
  const ch = layout === 'half' ? 1920 : 1000
  const cw = Math.round(ch * aspect)
  const gap = Math.round(cw * (layout === 'half' ? 0.035 : 0.05))
  const c = document.createElement('canvas')
  if (layout === 'half') { c.width = cw * pics.length + gap * (pics.length - 1); c.height = ch }
  else { c.width = cw + gap * 2; c.height = ch * pics.length + gap * (pics.length + 2) }
  const x = c.getContext('2d')!
  x.fillStyle = layout === 'half' ? '#000' : '#fff'
  x.fillRect(0, 0, c.width, c.height)
  x.imageSmoothingQuality = 'high'
  pics.forEach((p, i) => {
    const h = Math.min(p.height, p.width / aspect) / zoom
    const w = h * aspect
    const dx = layout === 'half' ? i * (cw + gap) : gap
    const dy = layout === 'half' ? 0 : gap + i * (ch + gap)
    x.save()
    x.translate(dx + (flip ? cw : 0), dy)
    if (flip) x.scale(-1, 1)
    x.drawImage(p, (p.width - w) / 2, (p.height - h) / 2, w, h, 0, 0, cw, ch)
    x.restore()
    release(p)
  })
  const { width: w, height: h } = c
  const blob = await toBlob(c, 'image/jpeg', 0.95)
  release(c)
  return { blob, w, h }
}

export async function saveSheet(shots: Blob[], layout: 'half' | 'booth', c: ShotContext): Promise<Item> {
  return busy(async () => {
    const s = useSettings.getState()
    const { blob, w, h } = await composeSheet(shots, layout, Math.max(c.digitalZoom, 1), s.facing === 'user' && s.mirror)
    const r = liveRecipe(s, { seed: c.seed }, c.exposure)
    r.crop = { ...r.crop, aspect: 'original', zoom: 1, flip: false }
    // Corner darkening would span the whole strip instead of each frame, so cancel it exactly.
    const v = cameraFor(r).optics?.vignette ?? 0
    if (layout === 'booth' && v > 0) r.adjust = { ...r.adjust, vignette: -v / (0.35 + v) }
    return addItem({ kind: 'photo', takenAt: Date.now(), w, h, recipe: r, source: 'camera', mode: layout, mime: 'image/jpeg' }, blob)
  })
}

export const WIGGLE_FRAMES = 5
export async function shootWiggle(onShot: (n: number) => void): Promise<Blob[]> {
  const out: Promise<Blob>[] = []
  for (let n = 0; n < WIGGLE_FRAMES; n++) {
    const t = performance.now()
    const f = camera().grab(1920)
    onShot(n + 1)
    out.push(toBlob(f, 'image/jpeg', 0.93).finally(() => release(f)))
    if (n < WIGGLE_FRAMES - 1) await wait(Math.max(260 - (performance.now() - t), 0))
  }
  return Promise.all(out)
}

export async function saveWiggle(frames: Blob[], c: ShotContext): Promise<Item> {
  return busy(async () => {
    const s = useSettings.getState()
    const { w: cw, h: ch } = camera().state
    const recipe = stillRecipe(c, cw || 3, ch || 4)
    const { clip, poster, w, h } = await renderWiggle(frames, recipe, s.bitrate)
    return addItem({ kind: 'video', takenAt: Date.now(), w, h, recipe, source: 'camera', mode: 'wiggle', baked: true, duration: clip.duration, mime: clip.mime }, clip.blob, { frames, thumb: poster })
  })
}

export async function importPhoto(file: File, recipe?: Partial<Recipe>): Promise<Item> {
  const pic = await decode(file)
  const { width: w, height: h } = pic
  release(pic)
  const s = useSettings.getState()
  const r = liveRecipe(s, { seed: newSeed(), stampAt: file.lastModified || Date.now() })
  r.crop = { ...r.crop, aspect: 'original' }
  // Imports keep the shape and light they came with: only the camera itself carries over from the viewfinder.
  r.adjust = {}
  r.gear = {}
  return addItem({ kind: 'photo', takenAt: file.lastModified || Date.now(), w, h, recipe: { ...r, ...recipe }, source: 'import', mode: 'single', mime: file.type || 'image/jpeg' }, file)
}
