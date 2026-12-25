import { expect, test, type Page } from '@playwright/test'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

// Runs the real modules in a real browser GPU.

test.beforeEach(async ({ page }) => {
  await page.goto('/tests/lab.html')
  await page.evaluate(async () => {
    const lab = await import(/* @vite-ignore */ '/tests/lab.ts' as any)
    const pic = async (n: string) => { const src = await lab.decode(await (await fetch(`/samples/${n}.jpg`)).blob()); return { src, w: src.width, h: src.height } }
    /** Mean colour of a grid of cells: stable across GPUs, sensitive to any change of look. */
    const grid = (c: CanvasImageSource, gx = 6, gy = 4) => { const k = document.createElement('canvas'); k.width = gx * 16; k.height = gy * 16; const x = k.getContext('2d', { willReadFrequently: true })!; x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, k.width, k.height); const out: number[] = []; for (let j = 0; j < gy; j++) for (let i = 0; i < gx; i++) { const d = x.getImageData(i * 16, j * 16, 16, 16).data; for (let ch = 0; ch < 3; ch++) { let s = 0; for (let p = ch; p < d.length; p += 4) s += d[p]; out.push(Math.round(s / 25.6) / 10) } } return out }
    const pixels = (c: HTMLCanvasElement) => { const k = document.createElement('canvas'); k.width = c.width; k.height = c.height; const x = k.getContext('2d', { willReadFrequently: true })!; x.drawImage(c, 0, 0); return x.getImageData(0, 0, k.width, k.height) }
    Object.assign(window, { L: { ...lab, pic, grid, pixels } })
  })
})
const run = <T,>(page: Page, f: (L: any) => Promise<T> | T) => page.evaluate(`(${f.toString()})(window.L)`) as Promise<T>

test('every shader compiles and every camera renders without a GL error', async ({ page }) => {
  const r = await run(page, async (L) => {
    const e = L.darkroomEngine()
    e.compileAll()
    const p = await L.pic('portrait')
    const bad: string[] = []
    for (const c of L.LIBRARY) {
      const g = L.grid(L.developNow(p, L.newRecipe({ camera: c.id, seed: 7, frame: c.frame ?? 'none', stamp: c.stamp ?? 'none' }), { maxSide: 640 }))
      const spread = Math.max(...g) - Math.min(...g)
      if (e.gl.getError() || spread < 40 || g.some((v: number) => !Number.isFinite(v))) bad.push(`${c.id} ${spread}`)
    }
    return { bad, n: L.LIBRARY.length }
  })
  expect(r.bad).toEqual([])
  expect(r.n).toBeGreaterThanOrEqual(60)
})

test('every camera matches its reference on daylight, portrait and night', async ({ page, browserName }) => {
  test.setTimeout(90_000)
  // Browsers decode and filter slightly differently, so each has its own reference.
  const GOLD = `tests/fixtures/looks-${browserName}.json`
  const now = await run(page, async (L) => {
    const out: Record<string, number[]> = {}
    for (const s of ['lake', 'portrait', 'night']) { const p = await L.pic(s); for (const c of L.LIBRARY) out[`${c.id}/${s}`] = L.grid(L.developNow(p, L.newRecipe({ camera: c.id, seed: 7 }), { maxSide: 600, bare: true }), 3, 2) }
    return out
  })
  if (process.env.UPDATE_LOOKS || !existsSync(GOLD)) { writeFileSync(GOLD, JSON.stringify(now).replace(/\],/g, '],\n')); return }
  const gold = JSON.parse(readFileSync(GOLD, 'utf8')) as Record<string, number[]>
  expect(Object.keys(now).sort()).toEqual(Object.keys(gold).sort())
  const off = Object.entries(now).map(([k, v]) => [k, Math.max(...v.map((x, i) => Math.abs(x - gold[k][i])))] as const).filter(([, d]) => d > 3)
  expect(off).toEqual([])
})

test('no two cameras give nearly the same picture', async ({ page }) => {
  test.setTimeout(90_000)
  // Average colour difference (CIE Lab) between finished pictures. Below about 2 is hard to see; 5 is plain side by side.
  const close = await run(page, async (L) => {
    const lin = (v: number) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
    const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116)
    const looks: number[][] = L.LIBRARY.map(() => [])
    for (const n of ['garden', 'portrait', 'lake', 'street', 'night', 'picnic']) {
      const p = await L.pic(n)
      L.LIBRARY.forEach((c: any, i: number) => {
        const g = L.grid(L.developNow(p, L.newRecipe({ camera: c.id, seed: 7 }), { maxSide: 480 }), 12, 15)
        for (let k = 0; k < g.length; k += 3) {
          const [r, gr, b] = [lin(g[k]), lin(g[k + 1]), lin(g[k + 2])]
          const x = f((0.4124 * r + 0.3576 * gr + 0.1805 * b) / 0.95047), y = f(0.2126 * r + 0.7152 * gr + 0.0722 * b), z = f((0.0193 * r + 0.1192 * gr + 0.9505 * b) / 1.08883)
          looks[i].push(116 * y - 16, 500 * (x - y), 200 * (y - z))
        }
      })
    }
    const pairs: string[] = []
    for (let i = 0; i < looks.length; i++) for (let j = 0; j < i; j++) {
      let s = 0
      for (let k = 0; k < looks[i].length; k += 3) s += Math.hypot(looks[i][k] - looks[j][k], looks[i][k + 1] - looks[j][k + 1], looks[i][k + 2] - looks[j][k + 2])
      const d = s / (looks[i].length / 3)
      if (!(d >= 5)) pairs.push(`${L.LIBRARY[i].name} / ${L.LIBRARY[j].name}: ${d.toFixed(1)}`)
    }
    return pairs
  })
  expect(close).toEqual([])
})

test('the same seed gives the same picture, another seed does not', async ({ page }) => {
  const r = await run(page, async (L) => {
    const p = await L.pic('diner')
    const shot = (seed: number) => L.pixels(L.developNow(p, L.newRecipe({ camera: 'weekender', seed, adjust: { leak: 1, dust: 1, grain: 0.5 } }), { maxSide: 800 })).data
    const diff = (a: Uint8ClampedArray, b: Uint8ClampedArray) => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length }
    const a = shot(5), b = shot(5), c = shot(6)
    return [diff(a, b), diff(a, c)]
  })
  expect(r[0]).toBe(0)
  expect(r[1]).toBeGreaterThan(1.5)
})

test('preview and full-size export show the same picture', async ({ page }) => {
  const r = await run(page, async (L) => {
    const s = await L.pic('lake')
    const big = document.createElement('canvas'); big.width = 3840; big.height = Math.round((3840 * s.h) / s.w)
    big.getContext('2d')!.drawImage(s.src, 0, 0, big.width, big.height)
    const p = { src: big, w: big.width, h: big.height }
    const out: Record<string, number> = {}
    for (const id of ['porto400', 'neon800', 'weekender', 'pico', 'square600', L.CAMERAS.find((c: any) => c.tape).id]) {
      const r = L.newRecipe({ camera: id, seed: 21, adjust: { leak: 0.6, vignette: 0.3 }, gear: { diffusion: 0.4 }, frame: L.cameraById(id).frame ?? 'none' })
      const a = L.grid(L.developNow(p, r, { maxSide: 900 }), 12, 8), b = L.grid(L.developNow(p, r, { maxSide: 3840 }), 12, 8)
      out[id] = Math.max(...a.map((v: number, i: number) => Math.abs(v - b[i])))
    }
    return out
  })
  for (const [id, d] of Object.entries(r)) expect(d, id).toBeLessThan(9)
})

test('small lights glow as much in a small preview as in an export', async ({ page }) => {
  // Averaging the picture down before the glow pass once hid street lamps from the halation threshold.
  const r = await run(page, async (L) => {
    const p = await L.pic('night'), out: Record<string, number> = {}
    for (const id of ['neon800', 'stage500', 'porto400']) {
      const f = (maxSide: number) => L.grid(L.developNow(p, L.newRecipe({ camera: id, seed: 7 }), { maxSide, bare: true }), 12, 8)
      const a = f(560), b = f(1200)
      out[id] = Math.abs(a.reduce((s: number, v: number, i: number) => s + v - b[i], 0) / a.length)
    }
    return out
  })
  for (const [id, d] of Object.entries(r)) expect(d, id).toBeLessThan(2.5)
})

test('EXIF orientation, rotation and flip land the right way up', async ({ page }) => {
  const r = await run(page, async (L) => {
    // Red top-left, green top-right, blue bottom-left, white bottom-right.
    const c = document.createElement('canvas'); c.width = 320; c.height = 240
    const x = c.getContext('2d')!
    ;[['#f00', 0, 0], ['#0f0', 160, 0], ['#00f', 0, 120], ['#fff', 160, 120]].forEach(([f, a, b]) => { x.fillStyle = f as string; x.fillRect(a as number, b as number, 160, 120) })
    const name = (d: Uint8ClampedArray | number[]) => (d[0] > 150 && d[1] > 150 ? 'W' : d[0] > d[1] && d[0] > d[2] ? 'R' : d[1] > d[2] ? 'G' : 'B')
    const corners = (k: HTMLCanvasElement) => { const i = L.pixels(k); return [[0.2, 0.2], [0.8, 0.2], [0.2, 0.8], [0.8, 0.8]].map(([u, v]) => { const o = (Math.floor(v * i.height) * i.width + Math.floor(u * i.width)) * 4; return name(i.data.subarray(o, o + 4)) }).join('') }
    const go = (p: any, crop = {}) => corners(L.developNow(p, { ...L.newRecipe({ camera: 'plain', seed: 1, profile: L.PLAIN, intensity: 0 }), crop: { ...L.NO_CROP, ...crop } }, { maxSide: 320, bare: true }))
    const p = { src: c, w: 320, h: 240 }
    // A JPEG tagged "rotate 90 clockwise to view", as iPhones write portrait photos.
    const jpg = await L.toBlob(c, 'image/jpeg', 1)
    const seg = L.exifSegment(0, 'x', 320, 240)
    const v = new DataView(seg.buffer)
    for (let i = 0; i < 6; i++) { const o = 20 + i * 12; if (v.getUint16(o) === 0x0112) v.setUint16(o + 8, 6) }
    const d = await L.decode(new Blob([jpg.slice(0, 2), seg, jpg.slice(2)], { type: 'image/jpeg' }))
    return { plain: go(p), rot1: go(p, { rot: 1 }), rot2: go(p, { rot: 2 }), rot3: go(p, { rot: 3 }), flip: go(p, { flip: true }), exif: go({ src: d, w: d.width, h: d.height }), size: [d.width, d.height] }
  })
  expect(r).toEqual({ plain: 'RGBW', rot1: 'BRWG', rot2: 'WBGR', rot3: 'GWRB', flip: 'GRWB', exif: 'BRWG', size: [240, 320] })
})

test('a neutral recipe gives back the original colours', async ({ page }) => {
  const d = await run(page, async (L) => {
    const p = await L.pic('lake')
    const a = L.pixels(L.developNow(p, L.plainRecipe(L.newRecipe({ camera: 'x', seed: 1 })), { maxSide: 640 }))
    const k = document.createElement('canvas'); k.width = a.width; k.height = a.height; k.getContext('2d')!.drawImage(p.src, 0, 0, a.width, a.height)
    const b = L.pixels(k)
    let s = 0; for (let i = 0; i < a.data.length; i++) s += Math.abs(a.data[i] - b.data[i])
    return s / a.data.length
  })
  expect(d).toBeLessThan(2.5)
})

test('a wide-gamut iPhone photo keeps its colours on the way to the film', async ({ page }) => {
  const url = 'data:image/png;base64,' + readFileSync('tests/fixtures/p3.png', 'base64')
  await page.evaluate((u) => { (window as any).P3 = u }, url)
  const got = await run(page, async (L) => {
    const src = await L.decode(await (await fetch((window as any).P3)).blob())
    const c = L.developNow({ src, w: src.width, h: src.height }, L.newRecipe({ camera: 'plain', profile: L.PLAIN, intensity: 0, seed: 1 }), { maxSide: 192 })
    const d = L.pixels(c)
    return [0, 1, 2, 3, 4, 5].map((i) => { const o = (16 * d.width + i * 32 + 16) * 4; return [...d.data.slice(o, o + 3)] })
  })
  const want = [[200, 80, 60], [60, 140, 70], [50, 90, 180], [214, 172, 140], [120, 82, 60], [128, 128, 128]]
  got.forEach((c, i) => c.forEach((v: number, k: number) => expect(Math.abs(v - want[i][k]), `patch ${i}`).toBeLessThanOrEqual(4)))
})

test('an imported LUT is applied, and an identity LUT changes nothing', async ({ page }) => {
  const r = await run(page, async (L) => {
    const cube = (f: (r: number, g: number, b: number) => number[]) => { const o = ['LUT_3D_SIZE 9']; for (let b = 0; b < 9; b++) for (let g = 0; g < 9; g++) for (let r = 0; r < 9; r++) o.push(f(r / 8, g / 8, b / 8).join(' ')); return L.parseCube(o.join('\n')) }
    L.rememberLut('same', cube((r, g, b) => [r, g, b])); L.rememberLut('swap', cube((r, g, b) => [b, g, r]))
    const p = await L.pic('diner')
    const base = structuredClone(L.cameraById('porto400'))
    const g = (lutId?: string) => L.grid(L.developNow(p, L.newRecipe({ camera: 'c', seed: 3, profile: { ...base, id: 'c', lutId } }), { maxSide: 500, bare: true }))
    const a = g(), b = g('same'), c = g('swap')
    const mean = (v: number[], k: number) => v.filter((_, i) => i % 3 === k).reduce((s, x) => s + x, 0)
    return { same: Math.max(...a.map((v: number, i: number) => Math.abs(v - b[i]))), before: mean(a, 0) > mean(a, 2), after: mean(c, 0) < mean(c, 2) }
  })
  expect(r.same).toBeLessThan(1.5)
  expect(r).toMatchObject({ before: true, after: true })
})

test('the engine recovers after the GPU context is lost', async ({ page }) => {
  const r = await run(page, async (L) => {
    const p = await L.pic('garden')
    const e = new L.Engine(document.createElement('canvas'), { preserve: true })
    const rec = L.newRecipe({ camera: 'porto400', seed: 3 })
    const a = L.grid(L.developNow(p, rec, { maxSide: 400 }, e))
    const x = e.gl.getExtension('WEBGL_lose_context')
    if (!x) return null
    const lost = new Promise((ok) => { e.onLost = ok }), back = new Promise((ok) => { e.onRestored = ok })
    x.loseContext(); await lost
    let refused = false
    try { L.developNow(p, rec, { maxSide: 400 }, e) } catch { refused = true }
    await new Promise((r) => setTimeout(r, 50))
    x.restoreContext(); await back
    const b = L.grid(L.developNow(p, rec, { maxSide: 400 }, e))
    return { refused, diff: Math.max(...a.map((v: number, i: number) => Math.abs(v - b[i]))) }
  })
  test.skip(r === null, 'no lose_context extension')
  expect(r!.refused).toBe(true)
  expect(r!.diff).toBeLessThan(0.2)
})
