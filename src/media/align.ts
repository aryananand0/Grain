type Gray = { w: number; h: number; d: Float32Array }

export function toGray(src: CanvasImageSource & { width: number; height: number }, w = 96): Gray {
  const h = Math.round((w * src.height) / src.width)
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const x = c.getContext('2d', { willReadFrequently: true })!
  x.drawImage(src, 0, 0, w, h)
  const p = x.getImageData(0, 0, w, h).data
  const d = new Float32Array(w * h)
  for (let i = 0; i < d.length; i++) d[i] = (p[i * 4] * 0.3 + p[i * 4 + 1] * 0.59 + p[i * 4 + 2] * 0.11) / 255
  return { w, h, d }
}

/**
 * Finds how far the subject in the middle moved between two frames, as fractions of the frame.
 * Pinning it makes the background swing around it, which is what sells the wiggle depth effect.
 */
export function shiftBetween(a: Gray, b: Gray, reach = 0.16): [number, number] {
  const { w, h } = a
  const rx = Math.round(w * reach), ry = Math.round(h * reach * 0.6)
  const x0 = Math.round(w * 0.32), x1 = Math.round(w * 0.68), y0 = Math.round(h * 0.3), y1 = Math.round(h * 0.7)
  const cost = (dx: number, dy: number) => {
    let s = 0, n = 0
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const X = x + dx, Y = y + dy
      if (X < 0 || Y < 0 || X >= w || Y >= h) continue
      s += Math.abs(a.d[y * w + x] - b.d[Y * w + X])
      n++
    }
    return n ? s / n : Infinity
  }
  let best = Infinity, bx = 0, by = 0
  for (let dy = -ry; dy <= ry; dy++) for (let dx = -rx; dx <= rx; dx++) {
    const c = cost(dx, dy) + Math.hypot(dx, dy) * 1e-5
    if (c < best) { best = c; bx = dx; by = dy }
  }
  const sub = (l: number, m: number, r: number) => { const d = l - 2 * m + r; return d > 1e-9 ? Math.min(Math.max((l - r) / (2 * d), -0.5), 0.5) : 0 }
  const m = cost(bx, by)
  return [(bx + sub(cost(bx - 1, by), m, cost(bx + 1, by))) / w, (by + sub(cost(bx, by - 1), m, cost(bx, by + 1))) / h]
}
