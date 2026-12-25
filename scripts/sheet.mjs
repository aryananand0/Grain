// Renders contact sheets of cameras x sample photos through the real engine.
// node scripts/sheet.mjs out.png [--family mono] [--ids a,b] [--photos portrait,lake] [--dir public/samples] [--size 260] [--zoom 4 --x 0 --y -0.5] [--browser webkit] [--gear star=1] [--adjust shadows=1]
import { chromium, webkit } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'vite'

const args = process.argv.slice(2)
const opt = (n, d) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1] }
const kv = (s) => Object.fromEntries((s ?? '').split(',').filter(Boolean).map((p) => p.split('=')).map(([k, v]) => [k, Number(v)]))
const server = await createServer({ server: { port: 0 }, logLevel: 'error' })
await server.listen()
const url = `http://localhost:${server.httpServer.address().port}/tests/lab.html`
const browser = await (opt('browser', 'webkit') === 'webkit' ? webkit : chromium).launch()
const page = await browser.newPage()
page.on('console', (m) => m.type() === 'error' && console.log(m.text()))
await page.goto(url)
const res = await page.evaluate(async (o) => {
  const [{ Engine }, { bakeLut }, R, { sourceMatrix }, { LIBRARY: CAMERAS }] = await Promise.all([
    import('/src/engine/engine.ts'), import('/src/engine/color.ts'), import('/src/engine/recipe.ts'), import('/src/engine/geometry.ts'), import('/src/cameras/index.ts')])
  const cams = CAMERAS.filter((c) => (!o.family || c.family === o.family) && (!o.ids || o.ids.includes(c.id)))
  const imgs = await Promise.all(o.photos.map(async (p) => createImageBitmap(await (await fetch(p)).blob())))
  const e = new Engine(document.createElement('canvas'), { preserve: true })
  const S = o.size, H = Math.round(S * 1.25), label = 16
  const perRow = o.wrap
  const out = document.createElement('canvas')
  const rows = Math.ceil((cams.length + 1) / perRow)
  out.width = S * imgs.length * perRow; out.height = (H + label) * rows
  const c = out.getContext('2d'); c.fillStyle = '#111'; c.fillRect(0, 0, out.width, out.height); c.font = '12px sans-serif'; c.imageSmoothingQuality = 'high'
  const t0 = performance.now(); let bake = 0
  const list = [null, ...cams]
  for (let i = 0; i < list.length; i++) {
    const p = list[i], X = (i % perRow) * S * imgs.length, Y = Math.floor(i / perRow) * (H + label)
    c.fillStyle = '#ddd'; c.fillText(p ? `${p.name} — ${p.inspired}` : 'Source', X + 4, Y + 12)
    imgs.forEach((im, k) => {
      if (!p) { const h = Math.min(im.height, im.width * 1.25), w = h / 1.25; c.drawImage(im, (im.width - w) / 2, (im.height - h) / 2, w, h, X + k * S, Y + label, S, H); return }
      const look = R.resolveLook(p, { intensity: 1, adjust: o.adjust, gear: o.gear, gel: o.gel })
      if (!e.hasLut(look.lutKey)) { const t = performance.now(); e.setLut(look.lutKey, bakeLut(p.color)); bake += performance.now() - t }
      const sc = o.scale
      e.setSource(im, 0, im.width / (S * sc) > 1.4)
      e.render(look, { w: S * sc, h: H * sc, mat: sourceMatrix(im.width, im.height, S / H, { ...R.NO_CROP, ...o.zoom }), seed: 7 + i, frame: 50 + i, taps: 2 })
      c.drawImage(e.canvas, X + k * S, Y + label, S, H)
    })
  }
  const ms = performance.now() - t0
  return { url: out.toDataURL('image/png'), ms, bake: bake / cams.length, n: cams.length, half: e.half, gpu: (() => { const x = e.gl.getExtension('WEBGL_debug_renderer_info'); return x ? e.gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : '' })() }
}, {
  family: opt('family'), ids: opt('ids')?.split(','), photos: opt('photos', 'portrait,garden,diner,flash,street,lake,night,square').split(',').map((n) => 'data:image/jpeg;base64,' + readFileSync(`${opt('dir', 'public/samples')}/${n}.jpg`, 'base64')), size: Number(opt('size', 200)), scale: Number(opt('scale', 2)),
  wrap: Number(opt('wrap', 2)), zoom: { zoom: Number(opt('zoom', 1)), x: Number(opt('x', 0)), y: Number(opt('y', 0)) }, gear: kv(opt('gear')), adjust: kv(opt('adjust')), gel: Number(opt('gel', 0)),
})
writeFileSync(args[0], Buffer.from(res.url.split(',')[1], 'base64'))
console.log(`${res.n} cameras, ${Math.round(res.ms)} ms total, ${res.bake.toFixed(1)} ms per LUT, half-float ${res.half}, ${res.gpu}`)
await browser.close()
await server.close()
process.exit(0)
