import { cameraFor, ensureLut } from '../cameras/registry'
import { addItem, db, getBlob, guard, pack, type Item } from '../db/db'
import { Engine } from '../engine/engine'
import type { Recipe } from '../engine/recipe'
import { toGray, shiftBetween } from './align'
import { decode, release, toBlob } from './decode'
import { darkroomEngine, developNow, enqueue, THUMB } from './darkroom'
import { CanvasRecorder, type Clip } from './recorder'
import { Viewfinder } from './viewfinder'

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

export async function openVideo(blob: Blob): Promise<{ video: HTMLVideoElement; close: () => void }> {
  const url = URL.createObjectURL(blob)
  const video = document.createElement('video')
  video.playsInline = true
  video.muted = true
  video.preload = 'auto'
  video.src = url
  const close = () => { video.pause(); video.removeAttribute('src'); video.load(); URL.revokeObjectURL(url) }
  try {
    await new Promise<void>((ok, no) => {
      video.onloadeddata = () => ok()
      video.onerror = () => no(new Error('This video uses a format the browser cannot play.'))
      setTimeout(() => (video.readyState >= 2 ? ok() : no(new Error('The video took too long to open.'))), 12000)
      video.load()
    })
  } catch (e) { close(); throw e }
  if (!Number.isFinite(video.duration)) {
    // MediaRecorder files may omit a duration until the end has been visited.
    video.currentTime = 1e7
    await Promise.race([new Promise((r) => video.addEventListener('durationchange', r, { once: true })), wait(1500)])
    video.currentTime = 0
    await Promise.race([new Promise((r) => video.addEventListener('seeked', r, { once: true })), wait(1500)])
  }
  return { video, close }
}

export async function importVideo(file: File, recipe: Recipe): Promise<Item> {
  const { video, close } = await openVideo(file)
  try {
    video.currentTime = Math.min(0.1, (video.duration || 1) / 2)
    await Promise.race([new Promise((r) => video.addEventListener('seeked', r, { once: true })), wait(1500)])
    const thumb = await enqueue(() => toBlob(developNow({ src: video, w: video.videoWidth, h: video.videoHeight }, recipe, { maxSide: THUMB }), 'image/jpeg', 0.82))
    return await addItem({ kind: 'video', takenAt: file.lastModified || Date.now(), w: video.videoWidth, h: video.videoHeight, recipe, source: 'import', mode: 'video',
      duration: Number.isFinite(video.duration) ? video.duration : undefined, mime: file.type || 'video/mp4' }, file, { thumb })
  } finally { close() }
}

/** How long a finished file really plays, or undefined where the browser cannot tell (recorded WebM). */
async function lengthOf(blob: Blob) {
  try { const { video, close } = await openVideo(blob); const d = video.duration; close(); return Number.isFinite(d) ? d : undefined } catch { return undefined }
}
export const cutShort = (made: number | undefined, wanted: number) => made !== undefined && Number.isFinite(wanted) && wanted - made > Math.max(0.6, wanted * 0.1)

type VideoOpts = { mbps: number; tapeSound: boolean; onProgress: (p: number) => void; signal: AbortSignal }

/** Encoding happens in real time, so a phone that is busy or hot can drop most of a clip. A short result is tried once more, never saved. */
export async function processVideo(item: Item, recipe: Recipe, o: VideoOpts): Promise<Clip> {
  for (let go = 0; go < 2; go++) {
    const clip = await playThrough(item, recipe, o)
    if (!cutShort(await lengthOf(clip.blob), item.duration ?? NaN)) return clip
  }
  throw new Error('The phone could not keep up, so parts of the video were missing and nothing was saved. Close other apps, let the phone cool, and try again.')
}

/** Plays the clip through the engine and records it. Takes as long as the clip, because browsers encode in real time. */
async function playThrough(item: Item, recipe: Recipe, o: VideoOpts): Promise<Clip> {
  const { video, close } = await openVideo(await getBlob(item.orig))
  const canvas = document.createElement('canvas')
  // Safari only composites canvases that are in the document.
  canvas.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:.01;pointer-events:none'
  document.body.append(canvas)
  const vf = new Viewfinder(canvas, video, recipe)
  vf.fixed = 1920
  const rec = new CanvasRecorder(canvas)
  try {
    vf.draw()
    video.muted = false
    video.currentTime = 0
    // Recording begins only once the source is moving, or the clip would open on a frozen frame.
    const roll = async () => {
      vf.start()
      try { await video.play() } catch { video.muted = true; await video.play() }
      // play() resolves, and Safari's clock moves, before the picture does. Wait for the first new frame.
      await Promise.race([wait(1500), new Promise<void>((ok) => {
        const seen = (_: number, m: VideoFrameCallbackMetadata) => { if (m.mediaTime > 0) ok(); else video.requestVideoFrameCallback(seen) }
        if ('requestVideoFrameCallback' in video) video.requestVideoFrameCallback(seen); else ok()
      })])
    }
    await rec.start({ fps: 30, mbps: o.mbps, media: video, profile: cameraFor(recipe), tapeSound: o.tapeSound, before: roll })
    while (!video.ended && !o.signal.aborted) {
      o.onProgress(video.duration ? video.currentTime / video.duration : 0)
      if (video.paused && !video.ended) await video.play().catch(() => {})
      await wait(40)
    }
    const clip = await rec.stop()
    if (o.signal.aborted) throw new DOMException('Cancelled', 'AbortError')
    return clip
  } finally {
    vf.dispose()
    canvas.remove()
    close()
  }
}

/** Renders wiggle frames through the look, ping-ponging for three seconds. */
export async function renderWiggle(frames: Blob[], recipe: Recipe, mbps: number): Promise<{ clip: Clip; poster: Blob; w: number; h: number }> {
  const pics = await Promise.all(frames.map((f) => decode(f, 1920)))
  const canvas = document.createElement('canvas')
  canvas.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:.01;pointer-events:none'
  document.body.append(canvas)
  const e = new Engine(canvas, { preserve: true })
  try {
    ensureLut(e, cameraFor(recipe))
    const gray = pics.map((p) => toGray(p))
    const mid = Math.floor(pics.length / 2)
    const shifts = gray.map((g, i) => (i === mid ? [0, 0] : shiftBetween(gray[mid], g)) as [number, number])
    const spread = Math.max(...shifts.map(([x, y]) => Math.max(Math.abs(x), Math.abs(y))))
    const r = { ...recipe, crop: { ...recipe.crop, zoom: Math.max(recipe.crop.zoom, 1 + spread * 2.2) } }
    const order = [...pics.keys(), ...[...pics.keys()].slice(1, -1).reverse()]
    const show = (i: number, n: number) => developNow({ src: pics[i], w: pics[i].width, h: pics[i].height }, r, { maxSide: 1440, frame: n, weave: shifts[i] }, e)
    show(mid, 0)
    const poster = await toBlob(canvas, 'image/jpeg', 0.85)
    const rec = new CanvasRecorder(canvas)
    await rec.start({ fps: 30, mbps, profile: cameraFor(recipe), tapeSound: false })
    const t0 = performance.now()
    for (let n = 0; performance.now() - t0 < 3000; n++) { show(order[n % order.length], n + 1); await wait(110) }
    return { clip: await rec.stop(), poster, w: canvas.width, h: canvas.height }
  } finally {
    e.dispose()
    canvas.remove()
    pics.forEach(release)
  }
}

/** Re-renders an existing wiggle after its look changed. */
export async function updateWiggle(item: Item, recipe: Recipe, mbps: number) {
  const frames = await Promise.all((item.frames ?? []).map(getBlob))
  const { clip, poster, w, h } = await renderWiggle(frames, recipe, mbps)
  const file = await pack(item.orig, clip.blob), thumb = await pack(item.id, poster)
  await guard(() => db.transaction('rw', db.items, db.blobs, db.thumbs, async () => {
    await db.blobs.put(file)
    await db.thumbs.put({ ...thumb, rev: item.rev + 1 })
    await db.items.put({ ...item, recipe, rev: item.rev + 1, w, h, mime: clip.mime, duration: clip.duration })
  }))
}

export const warmDarkroom = () => { try { darkroomEngine().compileAll() } catch { /* reported when first used */ } }
