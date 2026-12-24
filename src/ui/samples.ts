import { useEffect, useState } from 'react'
import { lutKey, newRecipe, type Recipe } from '../engine/recipe'
import type { CameraProfile } from '../engine/types'
import { decode, toBlob } from '../media/decode'
import { developNow, enqueue, type Pic } from '../media/darkroom'

export const SCENES = [
  { id: 'pagoda', name: 'Landscape in daylight' },
  { id: 'portrait', name: 'Studio portrait' },
  { id: 'coffee', name: 'Warm interior' },
  { id: 'night', name: 'Night lights' },
  { id: 'dahlia', name: 'Close-up in shade' },
  { id: 'cat', name: 'Fur and texture' },
]
export type SceneId = string

/** Which bundled scene shows a camera at its best. */
export const sceneFor = (c: CameraProfile) =>
  c.suits.light < 0.36 ? 'night'
    : c.id === 'aero' || c.id === 'orchid' ? 'dahlia'
    : c.family === 'instant' || c.id === 'editorial' || c.id === 'porto160' ? 'portrait'
    : c.family === 'disposable' ? 'cat'
    : c.family === 'mono' ? ['portrait', 'pagoda', 'cat'][c.id.length % 3]
    : c.suits.warmth > 0.35 ? 'coffee'
    : c.suits.color > 0.52 ? 'pagoda' : ['pagoda', 'dahlia', 'coffee'][c.id.length % 3]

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

export async function renderSample(profile: CameraProfile, scene: string, size: number, aspect: string, extra: Partial<Recipe> = {}): Promise<string> {
  const key = [lutKey(profile), JSON.stringify([profile.optics, profile.fx, profile.grain, profile.tape]), scene, size, aspect, JSON.stringify(extra)].join('|')
  const hit = cache.get(key)
  if (hit) return hit
  const pic = await sampleSource(scene)
  const url = await enqueue(async () => {
    const r = newRecipe({ camera: profile.id, seed: 4207, profile, crop: { aspect, x: 0, y: 0, zoom: 1, rot: 0, angle: 0, flip: false }, ...extra })
    return URL.createObjectURL(await toBlob(developNow(pic, r, { maxSide: size, bare: true }), 'image/jpeg', 0.86))
  })
  if (cache.size > 260) { const [k, u] = cache.entries().next().value!; URL.revokeObjectURL(u); cache.delete(k) }
  cache.set(key, url)
  return url
}

export function useSample(profile: CameraProfile | undefined, scene: string, size: number, aspect = '4:3', on = true) {
  const [url, setUrl] = useState<string>()
  const key = profile ? lutKey(profile) + JSON.stringify([profile.optics, profile.fx, profile.grain, profile.tape]) : ''
  useEffect(() => {
    if (!profile || !on) return
    let live = true
    renderSample(profile, scene, size, aspect).then((u) => { if (live) setUrl(u) }, () => {})
    return () => { live = false }
  }, [key, scene, size, aspect, on]) // eslint-disable-line
  return url
}
