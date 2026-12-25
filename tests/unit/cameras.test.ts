import { describe, expect, it } from 'vitest'
import { BEST, CAMERAS, FAMILIES, LIBRARY, RECIPES, builtin, DEFAULT_CAMERA } from '../../src/cameras'
import { parseCameraFile, serializeCamera } from '../../src/cameras/exchange'
import { sanitizeCamera, validateCamera } from '../../src/cameras/validate'
import { filmTransform, linToOklab, toLinear } from '../../src/engine/color'
import { FRAMES } from '../../src/engine/frames'
import { lutKey } from '../../src/engine/recipe'
import type { CameraProfile } from '../../src/engine/types'

const BRANDS = /kodak|fuji|polaroid|leica|portra|velvia|cinestill|ilford|agfa|canon|sony|nikon|lomo|dazz|contax|olympus|instax|tri-x/i

describe('camera collection', () => {
  it('ships at least 50 cameras in every requested family', () => {
    expect(CAMERAS.length).toBeGreaterThanOrEqual(50)
    for (const f of FAMILIES) expect(LIBRARY.filter((c) => c.family === f.id).length, f.name).toBeGreaterThanOrEqual(3)
    expect(RECIPES.length).toBeGreaterThanOrEqual(8)
  })
  it.each(LIBRARY.map((c) => [c.name, c] as const))('%s is valid', (_n, c) => {
    expect(validateCamera(c)).toEqual([])
    expect(c.name).not.toMatch(BRANDS)
    expect(c.id).toMatch(/^[a-z0-9-]+$/)
    expect(c.note.length).toBeGreaterThan(20)
    if (c.frame) expect(FRAMES.map((f) => f.id)).toContain(c.frame)
  })
  it('has unique ids and names, and a default that exists', () => {
    expect(new Set(LIBRARY.map((c) => c.id)).size).toBe(LIBRARY.length)
    expect(new Set(LIBRARY.map((c) => c.name)).size).toBe(LIBRARY.length)
    expect(builtin(DEFAULT_CAMERA)).toBeTruthy()
  })
  it('leads with a short set of different cameras, the default first and the disposables in it', () => {
    expect(BEST.every(Boolean)).toBe(true)
    expect(new Set(BEST).size).toBe(13)
    expect(BEST.map((c) => c.id)).toEqual(expect.arrayContaining(['weekender', 'festa27', 'overdue400', 'afterdark']))
    expect(BEST[0].id).toBe(DEFAULT_CAMERA)
    expect(new Set(BEST.map((c) => c.family)).size).toBeGreaterThanOrEqual(8)
  })
  it('contains no two cameras that look alike', () => {
    // Colour response on 14 test patches, plus texture, compared pairwise in OKLab.
    const patches = [[.03, .03, .03], [.12, .12, .12], [.22, .22, .22], [.45, .45, .45], [.8, .8, .8], [.55, .3, .2], [.2, .09, .05], [.1, .2, .5], [.35, .5, .7], [.12, .25, .07], [.5, .04, .04], [.7, .5, .05], [.05, .3, .3], [.4, .1, .35]]
    const sig = CAMERAS.map((c) => {
      const f = filmTransform(c.color)
      const o = [0, 0, 0]
      const col = patches.flatMap(([r, g, b]) => { f(r, g, b, o); return linToOklab(toLinear(o[0]), toLinear(o[1]), toLinear(o[2])) })
      const x = c.fx ?? {}, p = c.optics ?? {}
      return { c, v: [...col, c.grain.amount * .25, c.grain.size * .05, (x.halation ?? 0) * .2, (x.bloom ?? 0) * .2, (x.diffuse ?? 0) * .2, (x.leak ?? 0) * .2, (x.smear ?? 0) * .2, (p.vignette ?? 0) * .15, (p.soft ?? 0) * .15, (p.fisheye ?? 0) * .3, (x.bits ?? 8) * .03, c.tape ? .3 + c.tape.noise * .2 + c.tape.luma / 2000 : 0] }
    })
    const close: string[] = []
    for (let i = 0; i < sig.length; i++) for (let j = 0; j < i; j++) {
      const d = Math.sqrt(sig[i].v.reduce((s, v, k) => s + (v - sig[j].v[k]) ** 2, 0))
      if (d < 0.05) close.push(`${sig[i].c.name} / ${sig[j].c.name}: ${d.toFixed(3)}`)
    }
    expect(close).toEqual([])
  })
})

describe('untrusted cameras', () => {
  const good = structuredClone(builtin('neon800')!) as CameraProfile
  it('rejects broken files with a readable reason', () => {
    expect(() => parseCameraFile('hello')).toThrow('not a Grain camera')
    expect(() => parseCameraFile('{"grain":2}')).toThrow('not a Grain camera')
    expect(() => sanitizeCamera({ ...good, grain: { amount: NaN } })).toThrow('cannot be used')
    expect(() => sanitizeCamera({ ...good, body: { ...good.body, shell: 'url(x)' } })).toThrow('hex')
    expect(() => sanitizeCamera(null)).toThrow()
  })
  it('keeps only known fields and can never take a built-in id', () => {
    const c = sanitizeCamera({ ...good, evil: 1, color: { ...good.color, evil: 2 } }) as any
    expect(c.id).toBe('custom:neon800')
    expect(c.evil).toBeUndefined()
    expect(c.color.evil).toBeUndefined()
    expect(c.family).toBe('custom')
  })
  it('round-trips through a file with its LUT inside', () => {
    const lut = { size: 2, min: [0, 0, 0] as any, max: [1, 1, 1] as any, title: 'Mine', data: Float32Array.from({ length: 24 }, (_, i) => i / 23) }
    const back = parseCameraFile(serializeCamera({ ...sanitizeCamera(good), lutId: 'x', lutMix: 0.4 }, lut))
    expect(back.camera.lutMix).toBe(0.4)
    expect(back.lut!.title).toBe('Mine')
    back.lut!.data.forEach((v, i) => expect(v).toBeCloseTo(i / 23, 4))
    expect(back.camera.color).toEqual(good.color)
  })
  it('drops a LUT reference when the file has no LUT', () => {
    expect(parseCameraFile(serializeCamera({ ...sanitizeCamera(good), lutId: 'gone' })).camera.lutId).toBeUndefined()
  })
  it('derives the LUT cache key from the colour, not from the id', () => {
    const a = sanitizeCamera(good), b = sanitizeCamera({ ...good, color: { ...good.color, ev: 1 } })
    expect(a.id).toBe(b.id)
    expect(lutKey(a)).not.toBe(lutKey(b))
  })
})
