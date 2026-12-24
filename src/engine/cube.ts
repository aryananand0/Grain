import { sampleLut } from './color'
import type { Lut3D, RGB } from './types'

export class CubeError extends Error {}

/** Parses Adobe/Resolve .cube text. 1D LUTs are promoted to a 3D cube. */
export function parseCube(text: string): Lut3D {
  let size3 = 0
  let size1 = 0
  let min: RGB = [0, 0, 0]
  let max: RGB = [1, 1, 1]
  let title: string | undefined
  const vals: number[] = []
  const lines = text.split(/\r\n|\r|\n/)
  for (let n = 0; n < lines.length; n++) {
    const line = lines[n].replace(/#.*/, '').trim()
    if (!line) continue
    const parts = line.split(/\s+/)
    const nums = (from: number) => {
      const v = parts.slice(from).map(Number)
      if (v.length < 3 || v.slice(0, 3).some((x) => !Number.isFinite(x))) throw new CubeError(`Line ${n + 1} is not a valid colour value.`)
      return v.slice(0, 3) as RGB
    }
    switch (parts[0].toUpperCase()) {
      case 'TITLE': title = line.slice(5).trim().replace(/^"|"$/g, ''); break
      case 'LUT_3D_SIZE': size3 = Number(parts[1]); break
      case 'LUT_1D_SIZE': size1 = Number(parts[1]); break
      case 'DOMAIN_MIN': min = nums(1); break
      case 'DOMAIN_MAX': max = nums(1); break
      case 'LUT_3D_INPUT_RANGE': case 'LUT_1D_INPUT_RANGE': {
        const a = Number(parts[1]), b = Number(parts[2])
        min = [a, a, a]; max = [b, b, b]
        break
      }
      default:
        if (/^[A-Z_]/i.test(parts[0]) && !Number.isFinite(Number(parts[0]))) break // unknown keyword
        vals.push(...nums(0))
    }
  }
  if (min.some((v, i) => !(max[i] > v))) throw new CubeError('The LUT has an empty input range.')
  if (size3) {
    if (!Number.isInteger(size3) || size3 < 2 || size3 > 129) throw new CubeError(`Unsupported LUT size: ${size3}.`)
    if (vals.length !== size3 ** 3 * 3) throw new CubeError(`Expected ${size3 ** 3} colours, found ${vals.length / 3}.`)
    return { size: size3, data: Float32Array.from(vals), min, max, title }
  }
  if (size1) {
    if (size1 < 2 || vals.length !== size1 * 3) throw new CubeError(`Expected ${size1} colours, found ${vals.length / 3}.`)
    const size = 33
    const data = new Float32Array(size ** 3 * 3)
    const at = (v: number, k: number) => {
      const p = v * (size1 - 1)
      const i = Math.min(Math.floor(p), size1 - 2)
      return vals[i * 3 + k] * (1 - p + i) + vals[(i + 1) * 3 + k] * (p - i)
    }
    let o = 0
    for (let b = 0; b < size; b++) for (let g = 0; g < size; g++) for (let r = 0; r < size; r++) {
      data[o++] = at(r / (size - 1), 0); data[o++] = at(g / (size - 1), 1); data[o++] = at(b / (size - 1), 2)
    }
    return { size, data, min, max, title }
  }
  throw new CubeError('This file has no LUT_3D_SIZE or LUT_1D_SIZE line, so it is not a .cube LUT.')
}

/** Resamples to 33 points or fewer so imported LUTs stay small in storage. */
export function shrinkLut(l: Lut3D, size = 33): Lut3D {
  if (l.size <= size) return l
  const data = new Float32Array(size ** 3 * 3)
  const at = (i: number, k: number) => l.min[k] + ((l.max[k] - l.min[k]) * i) / (size - 1)
  let o = 0
  for (let b = 0; b < size; b++) for (let g = 0; g < size; g++) for (let r = 0; r < size; r++) {
    data.set(sampleLut(l, at(r, 0), at(g, 1), at(b, 2)), o)
    o += 3
  }
  return { ...l, size, data }
}
