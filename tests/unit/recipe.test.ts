import { describe, expect, it } from 'vitest'
import { builtin } from '../../src/cameras'
import { ADJUST_KEYS, GEAR_IDS, newRecipe, NO_CROP, resolveLook } from '../../src/engine/recipe'
import { cropAspect, fitOutput, sourceMatrix } from '../../src/engine/geometry'
import { frameLayout, FRAMES, stampText } from '../../src/engine/frames'
import { rng } from '../../src/engine/rng'

const cam = builtin('porto400')!

describe('recipes', () => {
  it('every slider and accessory changes the look', () => {
    const base = JSON.stringify(resolveLook(cam, newRecipe({ camera: 'porto400', seed: 1 })))
    for (const k of ADJUST_KEYS) expect(JSON.stringify(resolveLook(cam, newRecipe({ camera: 'porto400', seed: 1, adjust: { [k]: 0.5 } }))), k).not.toBe(base)
    for (const k of GEAR_IDS) expect(JSON.stringify(resolveLook(cam, newRecipe({ camera: 'porto400', seed: 1, gear: { [k]: 0.5 } }))), k).not.toBe(base)
  })
  it('accessories combine independently', () => {
    const l = resolveLook(cam, newRecipe({ camera: 'porto400', seed: 1, gear: { prism: 0.5, star: 0.4, fisheye: 0.3, gel: 0.7 } }))
    expect([l.prism, l.star, l.fisheye, l.gel]).toEqual([0.5, 0.4, 0.3, 0.7])
  })
})

describe('geometry', () => {
  const at = (m: Float32Array, u: number, v: number) => [m[0] * u + m[3] * v + m[6], m[1] * u + m[4] * v + m[7]]
  it('never shows an empty corner, whatever the crop', () => {
    const r = rng(5)
    for (let i = 0; i < 800; i++) {
      const c = { x: r() * 2 - 1, y: r() * 2 - 1, zoom: 1 + r() * 4, rot: Math.floor(r() * 4), angle: r() * 90 - 45, flip: r() > 0.5 }
      const m = sourceMatrix(400 + r() * 4000, 400 + r() * 4000, 0.4 + r() * 2, c)
      for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) for (const x of at(m, u, v)) { expect(x).toBeGreaterThan(-1e-4); expect(x).toBeLessThan(1 + 1e-4) }
    }
  })
  it('turns quarter turns clockwise', () => {
    // After one clockwise turn the top-left corner shows what was bottom-left.
    const m = sourceMatrix(100, 200, 2, { ...NO_CROP, rot: 1 })
    const [x, y] = at(m, 0, 0)
    expect(x).toBeCloseTo(0, 5)
    expect(y).toBeCloseTo(1, 5)
    expect(cropAspect({ ...NO_CROP, rot: 1 }, 100, 200)).toBe(2)
  })
  it('fits output to limits with even sides', () => {
    const [w, h] = fitOutput(3 / 4, 3024, 4096, 16e6)
    expect(Math.max(w, h)).toBeLessThanOrEqual(4096)
    expect(w % 2 + h % 2).toBe(0)
    expect(w * h).toBeLessThanOrEqual(16.01e6)
    expect(w / h).toBeCloseTo(0.75, 2)
  })
  it('keeps the picture shape inside every border', () => {
    for (const f of FRAMES) for (const a of [0.75, 1, 1.5]) {
      const l = frameLayout(f.id, a)
      const [x, y, w, h] = l.win
      expect(x >= 0 && y >= 0 && x + w <= 1.0001 && y + h <= 1.0001, f.id).toBe(true)
      if (f.id === 'none') expect(l.aspect).toBeCloseTo(a, 5)
    }
  })
})

describe('deterministic details', () => {
  it('random numbers repeat for a seed', () => {
    const a = rng(1234), b = rng(1234), c = rng(1235)
    const x = Array.from({ length: 5 }, a), y = Array.from({ length: 5 }, b), z = Array.from({ length: 5 }, c)
    expect(x).toEqual(y)
    expect(x).not.toEqual(z)
  })
  it('stamps print the capture time', () => {
    const t = new Date(2026, 11, 4, 9, 5).getTime()
    const all = (['led', 'digicam', 'camcorder'] as const).map((s) => JSON.stringify(stampText(s, t)))
    expect(all[0]).toMatch(/26/)
    expect(all[1]).toMatch(/2026.12.04.*0?9:05/)
    expect(all[2]).toMatch(/2026/)
    expect(stampText('led', t)).toEqual(["'26 12  4"])
    expect(stampText('led-mdy', t)).toEqual(["12  4 '26"])
  })
})
