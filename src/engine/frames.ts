import { rng } from './rng'
import type { StampStyle } from './types'

type Ctx = CanvasRenderingContext2D
interface Box { x: number; y: number; w: number; h: number; s: number }

export interface FrameDef {
  id: string
  name: string
  /** Border widths (top, right, bottom, left) relative to the picture's short side. */
  pad: (aspect: number) => [number, number, number, number]
  radius?: number
  draw: (c: Ctx, W: number, H: number, b: Box, rand: () => number) => void
  /** Drawn last, on top of the picture. */
  over?: (c: Ctx, W: number, H: number, b: Box) => void
}

const paper = (c: Ctx, W: number, H: number, color: string, rand: () => number, grain = 0.05) => {
  c.fillStyle = color
  c.fillRect(0, 0, W, H)
  const n = 96
  const t = document.createElement('canvas')
  t.width = t.height = n
  const x = t.getContext('2d')!
  const d = x.createImageData(n, n)
  for (let i = 0; i < n * n; i++) {
    const v = rand() > 0.5 ? 255 : 0
    d.data.set([v, v, v, rand() * 255 * grain], i * 4)
  }
  x.putImageData(d, 0, 0)
  c.fillStyle = c.createPattern(t, 'repeat')!
  c.fillRect(0, 0, W, H)
}

const instant = (color: string, dark: boolean): FrameDef['draw'] => (c, W, H, b, r) => {
  paper(c, W, H, color, r)
  // The picture sits under the frame, so its lip casts a faint inner line.
  c.strokeStyle = dark ? 'rgba(255,255,255,.08)' : 'rgba(60,50,35,.22)'
  c.lineWidth = Math.max(b.s * 0.004, 1)
  c.strokeRect(b.x, b.y, b.w, b.h)
}

const amber = 'rgba(255,176,72,.92)'
const edgeText = (c: Ctx, t: string, x: number, y: number, size: number, rot = 0) => {
  c.save()
  c.translate(x, y)
  c.rotate(rot)
  c.fillStyle = amber
  c.shadowColor = 'rgba(255,130,30,.7)'
  c.shadowBlur = size * 0.35
  c.font = `600 ${size}px Archivo, sans-serif`
  c.textBaseline = 'middle'
  c.fillText(t, 0, 0)
  c.restore()
}

export const FRAMES: FrameDef[] = [
  { id: 'none', name: 'None', pad: () => [0, 0, 0, 0], draw: () => {} },
  { id: 'instant', name: 'Instant', pad: () => [0.075, 0.057, 0.27, 0.057], draw: instant('#f1eee6', false) },
  { id: 'instant-black', name: 'Instant black', pad: () => [0.075, 0.057, 0.27, 0.057], draw: instant('#171614', true) },
  { id: 'mini', name: 'Mini instant', pad: () => [0.13, 0.087, 0.35, 0.087], draw: instant('#f7f7f5', false) },
  { id: 'print', name: 'White print', pad: () => [0.05, 0.05, 0.05, 0.05], draw: (c, W, H, _b, r) => paper(c, W, H, '#f3f0e9', r) },
  { id: 'mat', name: 'Gallery mat', pad: () => [0.2, 0.2, 0.24, 0.2], draw: (c, W, H, b, r) => {
    paper(c, W, H, '#efece5', r, 0.04)
    c.lineWidth = b.s * 0.008
    c.strokeStyle = '#ffffff'
    c.strokeRect(b.x - c.lineWidth / 2, b.y - c.lineWidth / 2, b.w + c.lineWidth, b.h + c.lineWidth)
    c.lineWidth = Math.max(b.s * 0.002, 1)
    c.strokeStyle = 'rgba(0,0,0,.25)'
    c.strokeRect(b.x - b.s * 0.008, b.y - b.s * 0.008, b.w + b.s * 0.016, b.h + b.s * 0.016)
  } },
  { id: 'album', name: 'Deckled album', pad: () => [0.065, 0.065, 0.065, 0.065], draw: (c, W, H, b, r) => {
    paper(c, W, H, '#1b1917', r, 0.04)
    c.beginPath()
    const m = b.s * 0.012
    const step = b.s * 0.022
    const side = (n: number, f: (i: number, j: number) => void) => { for (let i = 0; i <= n; i++) f(i / n, r() * m) }
    side(Math.round(W / step), (t, j) => c.lineTo(m + t * (W - 2 * m), m + j))
    side(Math.round(H / step), (t, j) => c.lineTo(W - m - j, m + t * (H - 2 * m)))
    side(Math.round(W / step), (t, j) => c.lineTo(W - m - t * (W - 2 * m), H - m - j))
    side(Math.round(H / step), (t, j) => c.lineTo(m + j, H - m - t * (H - 2 * m)))
    c.closePath()
    c.fillStyle = '#e9dfc8'
    c.fill()
  } },
  { id: 'rebate', name: 'Filed negative', pad: () => [0.045, 0.045, 0.045, 0.045], draw: (c, W, H, b, r) => {
    paper(c, W, H, '#f2efe8', r, 0.03)
    c.fillStyle = '#080706'
    c.beginPath()
    const o = b.s * 0.026
    const wob = () => (r() - 0.5) * b.s * 0.007
    const n = 40
    for (let i = 0; i <= n; i++) c.lineTo(b.x - o + ((b.w + 2 * o) * i) / n, b.y - o + wob())
    for (let i = 0; i <= n; i++) c.lineTo(b.x + b.w + o + wob(), b.y - o + ((b.h + 2 * o) * i) / n)
    for (let i = 0; i <= n; i++) c.lineTo(b.x + b.w + o - ((b.w + 2 * o) * i) / n, b.y + b.h + o + wob())
    for (let i = 0; i <= n; i++) c.lineTo(b.x - o + wob(), b.y + b.h + o - ((b.h + 2 * o) * i) / n)
    c.fill()
  } },
  { id: 'peel', name: 'Peel-apart', pad: (a) => (a >= 1 ? [0.09, 0.075, 0.09, 0.075] : [0.075, 0.09, 0.075, 0.09]), draw: (c, W, H, _b, r) => paper(c, W, H, '#f3f4f6', r, 0.04),
    // The paper mask never cuts clean: the border bites into the picture a little, most of all at the ends.
    over: (c, _W, _H, b) => {
      const r = rng(709), n = 140
      c.fillStyle = '#f3f4f6'
      const edge = (x0: number, y0: number, x1: number, y1: number, nx: number, ny: number, deep: number) => {
        c.beginPath()
        c.moveTo(x0 - nx, y0 - ny)
        for (let i = 0; i <= n; i++) {
          const t = i / n, d = b.s * deep * (0.2 + 0.8 * r() ** 5)
          c.lineTo(x0 + (x1 - x0) * t + nx * d, y0 + (y1 - y0) * t + ny * d)
        }
        c.lineTo(x1 - nx, y1 - ny)
        c.fill()
      }
      const R = b.x + b.w, B = b.y + b.h, ends = b.w < b.h
      edge(b.x, b.y, R, b.y, 0, 1, ends ? 0.004 : 0.0015)
      edge(b.x, B, R, B, 0, -1, ends ? 0.007 : 0.0015)
      edge(b.x, b.y, b.x, B, 1, 0, ends ? 0.0015 : 0.004)
      edge(R, b.y, R, B, -1, 0, ends ? 0.0015 : 0.007)
    } },
  { id: 'strip', name: '35mm strip', pad: (a) => (a >= 1 ? [0.2, 0.035, 0.2, 0.035] : [0.035, 0.2, 0.035, 0.2]), radius: 0.008, draw: (c, W, H, b) => {
    c.fillStyle = '#120c08'
    c.fillRect(0, 0, W, H)
    const wide = b.w >= b.h
    const len = wide ? W : H
    const n = 8
    const pitch = len / n
    const hw = pitch * 0.42, hh = b.s * 0.078
    c.fillStyle = '#efe9dc'
    for (const near of [true, false]) for (let i = 0; i < n; i++) {
      const u = pitch * (i + 0.5) - hw / 2
      const v = near ? b.s * 0.068 : (wide ? H : W) - b.s * 0.068 - hh
      c.beginPath()
      if (wide) c.roundRect(u, v, hw, hh, b.s * 0.018)
      else c.roundRect(v, u, hh, hw, b.s * 0.018)
      c.fill()
    }
    const size = b.s * 0.034
    if (wide) { edgeText(c, 'GRAIN 5219', W * 0.08, b.s * 0.036, size); edgeText(c, '12', W * 0.48, b.s * 0.036, size); edgeText(c, '12A', W * 0.72, H - b.s * 0.032, size) }
    else { edgeText(c, 'GRAIN 5219', W - b.s * 0.036, H * 0.08, size, Math.PI / 2); edgeText(c, '12', W - b.s * 0.036, H * 0.5, size, Math.PI / 2); edgeText(c, '12A', b.s * 0.032, H * 0.72, size, Math.PI / 2) }
  } },
  { id: 'sprockets', name: 'Over the sprockets', pad: () => [0, 0, 0, 0], draw: () => {}, over: (c, W, H, b) => {
    const wide = W >= H * 0.95, L = wide ? W : H, M = wide ? H : W
    c.save()
    if (!wide) { c.translate(W, 0); c.rotate(Math.PI / 2) }
    const hh = b.s * 0.062, hw = hh * 1.35, n = Math.round(L / (hw * 1.75)), pitch = L / n
    c.fillStyle = 'rgba(8,6,5,.42)'
    c.fillRect(0, 0, L, hh * 1.75)
    c.fillRect(0, M - hh * 1.75, L, hh * 1.75)
    c.fillStyle = '#050404'
    for (const y of [hh * 0.62, M - hh * 1.62]) for (let i = 0; i < n; i++) { c.beginPath(); c.roundRect(pitch * (i + 0.5) - hw / 2, y, hw, hh, hh * 0.22); c.fill() }
    edgeText(c, 'GRAIN 400', L * 0.1, hh * 0.32, hh * 0.44)
    edgeText(c, '17', L * 0.56, hh * 0.32, hh * 0.44)
    edgeText(c, '17A', L * 0.8, M - hh * 0.28, hh * 0.44)
    c.restore()
  } },
  { id: 'roll', name: '120 roll', pad: () => [0.065, 0.03, 0.065, 0.03], draw: (c, W, H, b) => {
    c.fillStyle = '#0c0907'
    c.fillRect(0, 0, W, H)
    const size = b.s * 0.032
    edgeText(c, 'GRAIN SAFETY FILM', b.s * 0.08, b.s * 0.033, size)
    edgeText(c, '7', W * 0.78, b.s * 0.033, size * 1.15)
    edgeText(c, '7A', W * 0.3, H - b.s * 0.032, size * 1.15)
  } },
  { id: 'slide', name: 'Slide mount', pad: (a) => (a >= 1 ? [0.36, 0.17, 0.36, 0.17] : [0.17, 0.36, 0.17, 0.36]), radius: 0.03, draw: (c, W, H, b, r) => {
    paper(c, W, H, '#e8e4da', r, 0.07)
    c.fillStyle = '#7b4a2c'
    c.font = `650 ${b.s * 0.062}px Archivo, sans-serif`
    c.textBaseline = 'middle'
    c.textAlign = 'center'
    const wide = b.w >= b.h
    c.save()
    if (!wide) { c.translate(W, 0); c.rotate(Math.PI / 2) }
    const L = wide ? W : H
    const M = wide ? H : W
    c.fillText('Grain colour slide', L / 2, b.s * 0.17)
    c.fillStyle = 'rgba(40,36,30,.55)'
    c.font = `500 ${b.s * 0.036}px Archivo, sans-serif`
    c.fillText('View from this side', L / 2, M - b.s * 0.18)
    c.restore()
    c.strokeStyle = 'rgba(40,30,20,.35)'
    c.lineWidth = b.s * 0.006
    c.beginPath()
    c.roundRect(b.x, b.y, b.w, b.h, b.s * 0.03)
    c.stroke()
  } },
  { id: 'gate', name: 'Super 8 gate', pad: () => [0.05, 0.05, 0.05, 0.22], radius: 0.06, draw: (c, W, H, b) => {
    c.fillStyle = '#070504'
    c.fillRect(0, 0, W, H)
    c.fillStyle = '#f3ead8'
    c.shadowColor = 'rgba(255,220,170,.6)'
    c.shadowBlur = b.s * 0.03
    c.beginPath()
    c.roundRect(b.s * 0.045, H / 2 - b.s * 0.13, b.s * 0.11, b.s * 0.26, b.s * 0.025)
    c.fill()
    c.shadowBlur = 0
  } },
]

export const frameById = (id?: string) => FRAMES.find((f) => f.id === id) ?? FRAMES[0]

/** Total aspect plus the picture window for a given frame. */
export function frameLayout(id: string | undefined, aspect: number) {
  const [t, r, b, l] = frameById(id).pad(aspect)
  const w = Math.max(aspect, 1), h = Math.max(1 / aspect, 1)
  const W = w + l + r, H = h + t + b
  return { aspect: W / H, win: [l / W, t / H, w / W, h / H] as [number, number, number, number], short: Math.min(w, h) / Math.min(W, H) }
}

const SEG: Record<string, string> = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' }

function sevenSegment(c: Ctx, text: string, right: number, bottom: number, h: number) {
  const w = h * 0.54, t = h * 0.145, gap = h * 0.24, slant = 0.1
  const widthOf = (ch: string) => (ch === ' ' ? h * 0.42 : ch === "'" ? h * 0.2 : w)
  let x = right - [...text].reduce((s, ch) => s + widthOf(ch) + gap, -gap)
  const seg = (x0: number, y0: number, x1: number, y1: number) => {
    const sk = (y: number) => (bottom - y) * slant
    c.beginPath()
    c.moveTo(x0 + sk(y0), y0)
    c.lineTo(x1 + sk(y1), y1)
    c.stroke()
  }
  c.lineWidth = t
  c.lineCap = 'butt'
  for (const ch of text) {
    const top = bottom - h, mid = bottom - h / 2, g = t * 0.62
    if (ch === "'") seg(x + t, top, x + t, top + h * 0.2)
    for (const s of SEG[ch] ?? '') {
      if (s === 'a') seg(x + g, top, x + w - g, top)
      if (s === 'g') seg(x + g, mid, x + w - g, mid)
      if (s === 'd') seg(x + g, bottom, x + w - g, bottom)
      if (s === 'f') seg(x, top + g, x, mid - g)
      if (s === 'b') seg(x + w, top + g, x + w, mid - g)
      if (s === 'e') seg(x, mid + g, x, bottom - g)
      if (s === 'c') seg(x + w, mid + g, x + w, bottom - g)
    }
    x += widthOf(ch) + gap
  }
}

/** Five by seven, one bit per dot, top row first. */
const DOTS: Record<string, number[]> = { 0: [14, 17, 19, 21, 25, 17, 14], 1: [4, 12, 4, 4, 4, 4, 14], 2: [14, 17, 1, 6, 8, 16, 31], 3: [14, 17, 1, 6, 1, 17, 14], 4: [2, 6, 10, 18, 31, 2, 2], 5: [31, 16, 30, 1, 1, 17, 14], 6: [6, 8, 16, 30, 17, 17, 14], 7: [31, 1, 2, 4, 8, 8, 8], 8: [14, 17, 17, 14, 17, 17, 14], 9: [14, 17, 17, 15, 1, 2, 12], "'": [4, 4, 0, 0, 0, 0, 0] }
function dotMatrix(c: Ctx, text: string, right: number, bottom: number, h: number) {
  const d = h / 7
  let x = right - text.length * d * 6 + d
  for (const ch of text) {
    DOTS[ch]?.forEach((row, j) => { for (let i = 0; i < 5; i++) if (row & (16 >> i)) { c.beginPath(); c.arc(x + (i + 0.5) * d, bottom - (6.5 - j) * d, d * 0.43, 0, 7); c.fill() } })
    x += d * 6
  }
}

const p2 = (n: number) => String(n).padStart(2, '0')
const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']

export function stampText(style: StampStyle, at: number) {
  const d = new Date(at)
  if (style === 'led' || style === 'led-mdy' || style === 'dots' || style === 'print') {
    const year = `'${p2(d.getFullYear() % 100)}`, day = `${String(d.getMonth() + 1).padStart(2, ' ')} ${String(d.getDate()).padStart(2, ' ')}`
    return [style === 'led' ? `${year} ${day}` : `${day} ${year}`]
  }
  if (style === 'digicam') return [`${d.getFullYear()}/${p2(d.getMonth() + 1)}/${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}`]
  if (style === 'camcorder') return [`${d.getHours() < 12 ? 'AM' : 'PM'} ${d.getHours() % 12 || 12}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`, `${MON[d.getMonth()]}. ${d.getDate()} ${d.getFullYear()}`]
  return []
}

function drawStamp(c: Ctx, style: StampStyle, at: number, b: Box) {
  const [a, second] = stampText(style, at)
  c.save()
  if (style === 'dots' || style === 'print') {
    const h = b.s * 0.03, x = b.x + b.w - b.s * 0.085, y = b.y + b.h - b.s * 0.075
    c.font = `600 ${h * 1.36}px ui-rounded, "SF Pro Rounded", Archivo, sans-serif`
    c.textAlign = 'right'
    const put = () => (style === 'dots' ? dotMatrix(c, a, x, y, h) : c.fillText(a.trim(), x, y))
    c.fillStyle = 'rgba(255,72,38,.9)'
    c.shadowColor = 'rgba(255,50,10,.9)'
    c.shadowBlur = b.s * 0.012
    put()
    c.fillStyle = 'rgba(255,150,96,.55)'
    c.shadowBlur = 0
    put()
  } else if (style === 'led' || style === 'led-mdy') {
    const h = b.s * 0.03, x = b.x + b.w - b.s * 0.085, y = b.y + b.h - b.s * 0.075
    c.strokeStyle = 'rgba(255,70,30,.95)'
    c.shadowColor = 'rgba(255,50,10,.95)'
    c.shadowBlur = b.s * 0.018
    sevenSegment(c, a, x, y, h)
    c.strokeStyle = 'rgba(255,128,84,.9)'
    c.shadowBlur = b.s * 0.004
    c.globalAlpha = 0.6
    sevenSegment(c, a, x, y, h)
  } else {
    const size = b.s * (style === 'digicam' ? 0.058 : 0.074)
    c.font = `${size}px VT323, monospace`
    c.lineJoin = 'round'
    const put = (t: string, x: number, y: number, align: CanvasTextAlign, fill: string) => {
      c.textAlign = align
      c.lineWidth = size * 0.12
      c.strokeStyle = 'rgba(0,0,0,.55)'
      c.strokeText(t, x, y)
      c.fillStyle = fill
      c.fillText(t, x, y)
    }
    if (style === 'digicam') put(a, b.x + b.w - b.s * 0.05, b.y + b.h - b.s * 0.05, 'right', '#ffc23d')
    else {
      const m = b.s * 0.075
      put(a, b.x + m, b.y + b.h - m - size * 0.85, 'left', '#f4f4ee')
      put(second, b.x + m, b.y + b.h - m, 'left', '#f4f4ee')
      put('SP', b.x + b.w - m, b.y + m + size * 0.5, 'right', '#f4f4ee')
    }
  }
  c.restore()
}

export interface OverlaySpec { frame: string; stamp: StampStyle; at: number; seed: number; w: number; h: number; win: [number, number, number, number] }

/** Draws border and date stamp. Returns null when there is nothing to draw. Reuses the canvas when the content is unchanged. */
export function overlay(spec: OverlaySpec, reuse?: HTMLCanvasElement | null): HTMLCanvasElement | null {
  const def = frameById(spec.frame)
  if (def.id === 'none' && spec.stamp === 'none') return null
  const key = [def.id, spec.stamp, stampText(spec.stamp, spec.at).join(), spec.seed, spec.w, spec.h, spec.win].join('|')
  if (reuse?.dataset.key === key) return reuse
  const cv = reuse ?? document.createElement('canvas')
  cv.width = spec.w
  cv.height = spec.h
  const c = cv.getContext('2d')!
  const [x, y, w, h] = spec.win
  const b: Box = { x: Math.round(x * spec.w), y: Math.round(y * spec.h), w: Math.round(w * spec.w), h: Math.round(h * spec.h), s: 0 }
  b.s = Math.min(b.w, b.h)
  if (def.id !== 'none') {
    def.draw(c, spec.w, spec.h, b, rng(spec.seed))
    c.save()
    c.globalCompositeOperation = 'destination-out'
    c.fillStyle = '#000'
    c.beginPath()
    c.roundRect(b.x, b.y, b.w, b.h, b.s * (def.radius ?? 0))
    c.fill()
    c.restore()
  }
  if (def.over) { c.save(); def.over(c, spec.w, spec.h, b); c.restore() }
  if (spec.stamp !== 'none') drawStamp(c, spec.stamp, spec.at, b)
  cv.dataset.key = key
  cv.dataset.version = String(Number(cv.dataset.version ?? 0) + 1)
  return cv
}
