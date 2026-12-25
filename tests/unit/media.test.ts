import { describe, expect, it } from 'vitest'
import { LIBRARY } from '../../src/cameras'
import { shiftBetween } from '../../src/media/align'
import { classify, lensList } from '../../src/media/camera'
import { pickVideoType, videoExt } from '../../src/media/capabilities'
import { exifSegment, withExif } from '../../src/media/exif'
import { analysePixels, suggest } from '../../src/media/suggest'

describe('recording support', () => {
  const rec = (ok: (t: string) => boolean) => ({ isTypeSupported: ok })
  it('prefers MP4, falls back to WebM, and reports nothing honestly', () => {
    expect(pickVideoType(rec(() => true))).toMatch(/^video\/mp4/)
    expect(pickVideoType(rec((t) => t.includes('webm')))).toMatch(/^video\/webm/)
    expect(pickVideoType(rec(() => false))).toBeNull()
    expect(pickVideoType(undefined)).toBeNull()
  })
  it('names files by container', () => {
    expect([videoExt('video/mp4'), videoExt('video/quicktime'), videoExt('video/webm;codecs=vp9')]).toEqual(['mp4', 'mov', 'webm'])
  })
})

describe('camera permission and lenses', () => {
  it('maps browser errors to a cause people can act on', () => {
    const e = (name: string) => classify({ name })
    expect([e('NotAllowedError'), e('NotFoundError'), e('OverconstrainedError'), e('NotReadableError'), e('Weird')]).toEqual(['denied', 'missing', 'missing', 'busy', 'failed'])
  })
  const d = (label: string) => ({ deviceId: label, label, kind: 'videoinput' })
  it('lists only separate physical lenses', () => {
    const l = lensList([d('Front Camera'), d('Back Triple Camera'), d('Back Telephoto Camera'), d('Back Ultra Wide Camera'), d('Back Camera'), d('Back Dual Wide Camera')], 'environment')
    expect(l.map((x) => x.label)).toEqual(['Ultra wide', 'Wide', 'Tele'])
  })
  it('offers nothing when there is no choice or no labels', () => {
    expect(lensList([d('Back Camera')], 'environment')).toEqual([])
    expect(lensList([d(''), d('')], 'environment')).toEqual([])
    expect(lensList([d('Front Camera'), d('Back Camera')], 'user')).toEqual([])
  })
})

describe('EXIF', () => {
  it('writes a readable date and camera name', () => {
    const at = new Date(2026, 4, 6, 7, 8, 9).getTime()
    const s = exifSegment(at, 'Porto 400', 4032, 3024)
    const v = new DataView(s.buffer)
    expect(v.getUint16(0)).toBe(0xffe1)
    expect(v.getUint16(2)).toBe(s.length - 2)
    const text = String.fromCharCode(...s)
    expect(text.match(/2026:05:06 07:08:09/g)!.length).toBe(3)
    expect(text).toContain('Porto 400')
  })
  it('goes right after the JPEG header and leaves other files alone', async () => {
    const out = new Uint8Array(await (await withExif(new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2])]), 0, 'X', 1, 1)).arrayBuffer())
    expect([...out.slice(0, 4)]).toEqual([0xff, 0xd8, 0xff, 0xe1])
    expect([...out.slice(-4)]).toEqual([0xff, 0xe0, 1, 2])
    const png = new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])])
    expect(await withExif(png, 0, 'X', 1, 1)).toBe(png)
  })
})

describe('local analysis', () => {
  const flat = (r: number, g: number, b: number) => new Uint8ClampedArray(Array.from({ length: 256 }, () => [r, g, b, 255]).flat())
  it('reads brightness and warmth', () => {
    expect(analysePixels(flat(10, 10, 16)).light).toBeLessThan(0.1)
    expect(analysePixels(flat(240, 240, 240)).light).toBeGreaterThan(0.9)
    expect(analysePixels(flat(220, 160, 90)).warmth).toBeGreaterThan(0.5)
    expect(analysePixels(flat(90, 140, 220)).warmth).toBeLessThan(-0.5)
  })
  it('suggests low-light cameras for the dark, varied and repeatable', () => {
    const a = suggest({ light: 0.12, contrast: 0.7, color: 0.5, warmth: 0.2 }, LIBRARY, 6)
    expect(a).toHaveLength(6)
    expect(a.reduce((s, c) => s + c.suits.light, 0) / 6).toBeLessThan(0.45)
    expect(a.map((c) => c.id)).toEqual(suggest({ light: 0.12, contrast: 0.7, color: 0.5, warmth: 0.2 }, LIBRARY, 6).map((c) => c.id))
    expect(new Set(a.map((c) => c.family)).size).toBeGreaterThanOrEqual(3)
  })
})

describe('wiggle alignment', () => {
  it('finds how far the subject moved', () => {
    const w = 96, h = 72
    const make = (dx: number, dy: number) => { const d = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d[y * w + x] = Math.sin((x - dx) * 0.31) * Math.cos((y - dy) * 0.23) * 0.5 + 0.5; return { w, h, d } }
    const [x, y] = shiftBetween(make(0, 0), make(5, -2))
    expect(x * w).toBeCloseTo(5, 0)
    expect(y * h).toBeCloseTo(-2, 0)
  })
})

describe('recording bitrate', () => {
  it('asks for less once the encoder is known to overshoot, and settles', async () => {
    const { learnOvershoot } = await import('../../src/media/recorder')
    let k = 1
    for (let i = 0; i < 4; i++) k = learnOvershoot(k, 16e6 / k, (16e6 / k) * 2.7)
    expect(k).toBeCloseTo(2.7)
    expect((16e6 / k) * 2.7).toBeCloseTo(16e6)
  })
  it('never asks for more than the setting, however simple the picture was', async () => {
    const { learnOvershoot } = await import('../../src/media/recorder')
    expect(learnOvershoot(1, 16e6, 2e6)).toBe(1)
    expect(learnOvershoot(1, 1e6, 90e6)).toBe(6)
  })
})
