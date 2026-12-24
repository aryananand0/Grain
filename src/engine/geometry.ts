import type { Crop } from './recipe'

export const parseAspect = (a: string, original: number) => {
  if (a === 'original') return original
  const [w, h] = a.split(':').map(Number)
  return w / h
}

/** Aspect of the picture area for a source after quarter turns. */
export const cropAspect = (c: Crop, sw: number, sh: number) => parseAspect(c.aspect, c.rot % 2 ? sh / sw : sw / sh)

/**
 * Column-major mat3 mapping window uv (top-left origin) to source uv.
 * The crop is always kept inside the picture, so pan/zoom/straighten can never expose an empty corner.
 */
export function sourceMatrix(sw: number, sh: number, aspect: number, c: Pick<Crop, 'x' | 'y' | 'zoom' | 'rot' | 'angle' | 'flip'>, weave: [number, number] = [0, 0]) {
  const odd = c.rot % 2 === 1
  const RW = odd ? sh : sw
  const RH = odd ? sw : sh
  const t = (c.angle * Math.PI) / 180
  const cos = Math.cos(t)
  const sin = Math.sin(t)
  const ac = Math.abs(cos)
  const as = Math.abs(sin)
  const h = Math.min(RW / (aspect * ac + as), RH / (aspect * as + ac)) / Math.max(c.zoom, 1)
  const w = h * aspect
  const cx = RW / 2 + (c.x * (RW - (w * ac + h * as))) / 2 + weave[0] * h
  const cy = RH / 2 + (c.y * (RH - (w * as + h * ac))) / 2 + weave[1] * h
  // window uv -> rotated-source pixels
  let a = w * cos, b = -h * sin, d = w * sin, e = h * cos
  let tx = cx - (a + b) / 2
  let ty = cy - (d + e) / 2
  a /= RW; b /= RW; tx /= RW; d /= RH; e /= RH; ty /= RH
  if (c.flip) { a = -a; b = -b; tx = 1 - tx }
  // undo quarter turns (clockwise) to reach source uv
  const m =
    c.rot === 0 ? [a, b, tx, d, e, ty]
    : c.rot === 1 ? [d, e, ty, -a, -b, 1 - tx]
    : c.rot === 2 ? [-a, -b, 1 - tx, -d, -e, 1 - ty]
    : [-d, -e, 1 - ty, a, b, tx]
  return new Float32Array([m[0], m[3], 0, m[1], m[4], 0, m[2], m[5], 1])
}

/** Largest output that keeps the source resolution without exceeding the pixel and side limits. */
export function fitOutput(aspect: number, shortSide: number, maxSide: number, maxPixels: number) {
  let h = aspect >= 1 ? shortSide : shortSide / aspect
  let w = h * aspect
  const k = Math.min(1, maxSide / Math.max(w, h), Math.sqrt(maxPixels / (w * h)))
  w = Math.round(w * k)
  h = Math.round(h * k)
  // H.264 needs even dimensions; harmless for stills.
  return [w - (w % 2), h - (h % 2)] as const
}
