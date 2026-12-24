import { describe, expect, it } from 'vitest'
import { bakeLut, compress, expand, filmCurve, LUT_SIZE, linToOklab, oklabToLin, sampleLut, shaper, toLinear, toSrgb, unshaper } from '../../src/engine/color'
import { CubeError, parseCube, shrinkLut } from '../../src/engine/cube'

describe('colour space', () => {
  it('round-trips sRGB, highlights, the shaper and OKLab', () => {
    for (let i = 0; i <= 20; i++) {
      const v = i / 20
      expect(toSrgb(toLinear(v))).toBeCloseTo(v, 5)
      expect(compress(expand(v))).toBeCloseTo(v, 5)
      expect(unshaper(shaper(v * 12))).toBeCloseTo(v * 12, 4)
    }
    oklabToLin(...linToOklab(0.3, 0.5, 0.1)).forEach((v, i) => expect(v).toBeCloseTo([0.3, 0.5, 0.1][i], 3))
  })
  it('film curves rise monotonically and stay in range', () => {
    for (const [c, t, s] of [[0.9, 1.4, 1.4], [1.3, 2.2, 2], [1.8, 4, 4]]) {
      const f = filmCurve(c, t, s)
      let last = -1
      for (let x = -9; x <= 6; x += 0.1) { const y = f(x); expect(y).toBeGreaterThanOrEqual(last - 1e-9); expect(y).toBeGreaterThanOrEqual(0); expect(y).toBeLessThanOrEqual(1.0001); last = y }
    }
  })
  it('bakes the same LUT every time', () => {
    const c = { contrast: 1.1, sat: 1.2, hues: { r: [4, 1.1, 0] as any } }
    const a = bakeLut(c), b = bakeLut(c)
    expect(a.length).toBe(LUT_SIZE ** 3 * 4)
    expect(Buffer.from(a.buffer).equals(Buffer.from(b.buffer))).toBe(true)
    expect(a.every(Number.isFinite)).toBe(true)
  })
})

const identity = (n: number, extra = '') => {
  const rows: string[] = []
  for (let b = 0; b < n; b++) for (let g = 0; g < n; g++) for (let r = 0; r < n; r++) rows.push([r, g, b].map((v) => (v / (n - 1)).toFixed(6)).join(' '))
  return `# comment\nTITLE "Test look"\n${extra}LUT_3D_SIZE ${n}\n${rows.join('\n')}\n`
}
describe('.cube files', () => {
  it('reads an identity LUT with a title', () => {
    const l = parseCube(identity(4))
    expect(l.size).toBe(4)
    expect(l.title).toBe('Test look')
    sampleLut(l, 0.2, 0.5, 0.9).forEach((v, i) => expect(v).toBeCloseTo([0.2, 0.5, 0.9][i], 4))
  })
  it('handles Windows line endings, unknown keywords and domains', () => {
    const l = parseCube(identity(2, 'LUT_IN_VIDEO_RANGE\nDOMAIN_MIN 0 0 0\nDOMAIN_MAX 2 2 2\n').replace(/\n/g, '\r\n'))
    expect(l.max).toEqual([2, 2, 2])
    expect(sampleLut(l, 1, 1, 1)[0]).toBeCloseTo(0.5, 4)
  })
  it('promotes 1D LUTs', () => {
    const l = parseCube('LUT_1D_SIZE 3\n0 0 0\n0.25 0.5 0.75\n1 1 1\n')
    const v = sampleLut(l, 0.5, 0.5, 0.5)
    expect(v[0]).toBeCloseTo(0.25, 1)
    expect(v[2]).toBeCloseTo(0.75, 1)
  })
  it('explains broken files', () => {
    expect(() => parseCube('hello world')).toThrow(CubeError)
    expect(() => parseCube('LUT_3D_SIZE 4\n0 0 0\n')).toThrow(CubeError)
    expect(() => parseCube('LUT_3D_SIZE 2\n0 zero 0\n')).toThrow(/Line 2/)
    expect(() => parseCube(identity(2, 'DOMAIN_MIN 1 1 1\nDOMAIN_MAX 0 0 0\n'))).toThrow(/range/)
  })
  it('shrinks large LUTs without shifting colour', () => {
    const l = shrinkLut(parseCube(identity(40)))
    expect(l.size).toBeLessThanOrEqual(33)
    expect(sampleLut(l, 0.31, 0.62, 0.1)[1]).toBeCloseTo(0.62, 2)
  })
})
