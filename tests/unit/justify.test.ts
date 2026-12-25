import { expect, test } from 'vitest'
import { justify } from '../../src/ui/justify'

const lay = (r: number[], w = 393) => justify(r, (x) => x, w, 172, 2)

test('full rows span the width exactly and keep every shape', () => {
  const rows = lay([0.75, 0.75, 1.5, 0.75, 1, 1.78, 0.56, 0.75])
  for (const r of rows.slice(0, -1)) {
    expect(r.widths.reduce((a, b) => a + b, 0) + 2 * (r.items.length - 1)).toBeCloseTo(393, 5)
    r.widths.forEach((w, i) => expect(Math.abs(w / r.height - r.items[i])).toBeLessThan(0.02))
  }
  expect(rows.flatMap((r) => r.items)).toHaveLength(8)
})
test('a lone picture is not blown up, and a panorama fits', () => {
  expect(lay([0.75])[0].height).toBe(172)
  const [wide] = lay([2.39])
  expect(wide.widths[0]).toBeLessThanOrEqual(393.01)
  expect(lay([])).toEqual([])
})
