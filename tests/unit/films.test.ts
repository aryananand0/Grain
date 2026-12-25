import { describe, expect, it } from 'vitest'
import { builtin, LIBRARY } from '../../src/cameras'
import { cameraFor, withFilm } from '../../src/cameras/registry'
import { validateCamera } from '../../src/cameras/validate'
import { lutKey, newRecipe, resolveLook } from '../../src/engine/recipe'
import { exifSegment, takenOn } from '../../src/media/exif'

const d = builtin('overdue400')!
describe('films', () => {
  it('gives the expired camera three, warm one first', () => expect(d.films!.map((f) => f.id)).toEqual(['ember400', 'dune100', 'moss400']))
  it('starts every camera on its first film, and each film is a valid look of its own', () => {
    for (const c of LIBRARY.filter((x) => x.films)) {
      expect(lutKey(c), c.name).toBe(lutKey({ ...c, color: c.films![0].color }))
      const keys = c.films!.map((f) => lutKey(withFilm(c, f.id)))
      expect(new Set(keys).size, c.name).toBe(c.films!.length)
      for (const f of c.films!) expect(validateCamera(withFilm(c, f.id)), f.name).toEqual([])
    }
  })
  it('develops a recipe on its own film, and falls back when the film is unknown', () => {
    const r = newRecipe({ camera: 'overdue400', seed: 1, film: 'dune100' })
    expect(cameraFor(r).film).toBe('dune100')
    expect(cameraFor(r)).toBe(cameraFor({ ...r }))
    expect(cameraFor({ ...r, film: 'gone' })).toBe(d)
    expect(cameraFor({ ...r, camera: 'porto400' })).toBe(builtin('porto400'))
  })
})
describe('light leaks', () => {
  const look = (camera: string, p = {}) => { const r = newRecipe({ camera, seed: 1, ...p }); return resolveLook(cameraFor(r), r) }
  it('come up one time in ten on the expired camera', () => expect(look('overdue400').leakOdds).toBe(0.1))
  it('follow the chance that was set, on any camera', () => {
    expect(look('overdue400', { leaks: 0 }).leakOdds).toBe(0)
    expect(look('porto400').leak).toBe(0)
    expect(look('porto400', { leaks: 0.5 })).toMatchObject({ leakOdds: 0.5, leak: 0.45 })
  })
  it('always show when the accessory is on', () => expect(look('overdue400', { leaks: 0, gear: { leak: 0.5 } }).leakOdds).toBe(1))
})
describe('the day a photo was taken', () => {
  it('is read from its EXIF', async () => {
    const at = new Date(2022, 1, 25, 18, 30, 5).getTime()
    expect(await takenOn(new Blob([new Uint8Array([255, 216]), exifSegment(at, 'x', 10, 10) as BlobPart]))).toBe(at)
  })
  it('is unknown without one, or in a damaged file', async () => {
    expect(await takenOn(new Blob([new Uint8Array(500)]))).toBeUndefined()
    expect(await takenOn(new Blob(['..Exif\0\0MM\0*\xff\xff\xff\xff', new Uint8Array(40)]))).toBeUndefined()
  })
})
it('Dazz users find what they are used to', () => {
  const find = (w: string) => LIBRARY.filter((c) => c.finds?.includes(w)).map((c) => c.id)
  expect(find('d exp')).toEqual(['overdue400'])
  expect(find('fqs')).toEqual(['festa27'])
  for (const [w, id] of Object.entries({ 'fqs r': 'festa27', ofm: 'feature35', paf: 'peel100', kv80: 'vesna80', srx: 'ribbon35', dam: 'cine709', fxn2: 'pocket5', 'fx3-3': 'pico' })) expect(find(w), w).toContain(id)
  expect(find('disposable camera')).toEqual(expect.arrayContaining(['weekender', 'festa27', 'dash24']))
})
