import { useEffect, useState } from 'react'
import { ensureLut } from '../cameras/registry'
import { lutKey, newRecipe, type Recipe } from '../engine/recipe'
import type { CameraProfile, Family } from '../engine/types'
import { decode, toBlob } from '../media/decode'
import { darkroomEngine, developNow, enqueue, type Pic } from '../media/darkroom'

/** Every photograph is CC0. The credit is shown in Settings all the same. */
export const SCENES = [
  { id: 'garden', name: 'Portrait outdoors', by: 'William Stitt' },
  { id: 'portrait', name: 'Portrait indoors', by: 'Yingchou Han' },
  { id: 'diner', name: 'Diner by the window', by: 'Guillaume Bolduc' },
  { id: 'street', name: 'Street in the sun', by: 'David Braud' },
  { id: 'lake', name: 'Mountain lake', by: 'Matheus Bandoch' },
  { id: 'night', name: 'Shops at night', by: 'Mac Glassford' },
  { id: 'flash', name: 'Direct flash', by: 'Alexandre Chambon' },
  { id: 'city', name: 'City taxi', by: 'Dan Riñon' },
  { id: 'square', name: 'Facades', by: 'Marius Badstuber' },
  { id: 'picnic', name: 'Beach picnic', by: 'Scott Webb' },
]

const BY_FAMILY: Record<Family, string> = { aesthetic: 'garden', '35mm': 'garden', disposable: 'flash', digital: 'city', instant: 'picnic', cinema: 'night', mono: 'portrait', slide: 'lake', video: 'street', experimental: 'square', recipe: 'diner', custom: 'garden' }
/** These sit side by side at the top of the featured cameras: each shows what it is best at. */
const BY_ID: Record<string, string> = { festa27: 'street', overdue400: 'garden', regent35: 'portrait', titan2: 'flash', pico: 'square', quadrat6: 'lake', sprocket35: 'city', vesna88: 'city', vesna80: 'portrait', ribbon35: 'city', feature35: 'diner' }
/** One photograph per family, so neighbours can be compared and each shelf still looks like itself. */
export const sceneFor = (c: Pick<CameraProfile, 'id' | 'family'>) => BY_ID[c.id] ?? BY_FAMILY[c.family] ?? 'garden'

const sources = new Map<string, Promise<Pic>>()
let own: { id: string; pic: Pic } | null = null

/** Lets the collection preview every camera on the user's own photo. Held in memory only. */
export async function setOwnSample(blob: Blob) {
  const src = await decode(blob, 1200)
  own = { id: `own${Date.now()}`, pic: { src, w: src.width, h: src.height } }
  return own.id
}

export const sampleSource = (scene: string): Promise<Pic> => {
  if (own && scene === own.id) return Promise.resolve(own.pic)
  let p = sources.get(scene)
  if (!p) {
    p = fetch(`/samples/${scene}.jpg`).then((r) => { if (!r.ok) throw new Error('Sample missing'); return r.blob() }).then((b) => decode(b)).then((src) => ({ src, w: src.width, h: src.height }))
    p.catch(() => sources.delete(scene))
    sources.set(scene, p)
  }
  return p
}

const cache = new Map<string, string>()

/** `wanted` is asked right before the work starts, so tiles that scrolled past cost nothing. */
export async function renderSample(profile: CameraProfile, scene: string, size: number, aspect: string, extra: Partial<Recipe> = {}, wanted = () => true): Promise<string | undefined> {
  const key = [lutKey(profile), JSON.stringify([profile.optics, profile.fx, profile.grain, profile.tape]), scene, size, aspect, JSON.stringify(extra)].join('|')
  const hit = cache.get(key)
  if (hit) return hit
  const pic = await sampleSource(scene)
  const url = await enqueue(async () => {
    if (!wanted()) return undefined
    // Two short turns instead of one long one, so the screen can draw in between while a list scrolls.
    const e = darkroomEngine()
    if (!e.hasLut(lutKey(profile))) { ensureLut(e, profile); await new Promise((r) => setTimeout(r)) }
    const r = newRecipe({ camera: profile.id, seed: 4207, profile, crop: { aspect, x: 0, y: 0, zoom: 1, rot: 0, angle: 0, flip: false }, ...extra })
    return URL.createObjectURL(await toBlob(developNow(pic, r, { maxSide: size, bare: true }), 'image/jpeg', 0.86))
  })
  if (!url) return undefined
  if (cache.size > 260) { const [k, u] = cache.entries().next().value!; URL.revokeObjectURL(u); cache.delete(k) }
  cache.set(key, url)
  return url
}

export function useSample(profile: CameraProfile | undefined, scene: string, size: number, aspect = '4:5', on = true) {
  const [url, setUrl] = useState<string>()
  const key = profile ? lutKey(profile) + JSON.stringify([profile.optics, profile.fx, profile.grain, profile.tape]) : ''
  useEffect(() => {
    if (!profile || !on) return
    let live = true
    renderSample(profile, scene, size, aspect, {}, () => live).then((u) => { if (live && u) setUrl(u) }, () => {})
    return () => { live = false }
  }, [key, scene, size, aspect, on]) // eslint-disable-line
  return url
}
