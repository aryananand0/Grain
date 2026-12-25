// Makes every picture in the README from the real app and engine, so none of them is a mock-up.
//   npm run build && npx vite preview --port 4196      (in another terminal)
//   node scripts/shots.mjs test-results/shots
//   node scripts/readme.mjs [--shots test-results/shots] [--only stills|demo] [--url http://localhost:4196/]
// The demo also needs img2webp (brew install webp).
import { chromium } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createServer } from 'vite'

const args = process.argv.slice(2)
const opt = (n, d) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1] }
const OUT = 'docs/images', SHOTS = opt('shots', 'test-results/shots'), only = opt('only', 'stills,demo')
mkdirSync(OUT, { recursive: true })
const data = (f, type) => `data:image/${type};base64,${readFileSync(f, 'base64')}`
const font = `@font-face{font-family:Archivo;src:url(data:font/woff2;base64,${readFileSync('node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2', 'base64')});font-weight:100 900;font-stretch:62% 125%}`
const base = `<style>${font}*{box-sizing:border-box;margin:0}body{background:#7a7a7a;color:#f4f4f4;font:500 26px/1.35 Archivo}img{display:block}</style>`

async function stills() {
  const b = await chromium.launch({ args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] })
  const page = async (name, w, html, quality = 86) => {
    const p = await b.newPage({ viewport: { width: w, height: 400 } })
    await p.setContent(base + html); await p.evaluate(() => document.fonts.ready)
    await p.locator('main').screenshot({ path: `${OUT}/${name}.jpg`, type: 'jpeg', quality }); await p.close()
  }
  const shot = (n) => data(`${SHOTS}/${n}.png`, 'png')

  // Pictures developed by the engine itself.
  const server = await createServer({ server: { port: 0 }, logLevel: 'error' }); await server.listen()
  const lab = await b.newPage(); await lab.goto(`http://localhost:${server.httpServer.address().port}/tests/lab.html`)
  const made = await lab.evaluate(async (photos) => {
    const [{ Engine }, { bakeLut }, R, { sourceMatrix }, { LIBRARY }] = await Promise.all([
      import('/src/engine/engine.ts'), import('/src/engine/color.ts'), import('/src/engine/recipe.ts'), import('/src/engine/geometry.ts'), import('/src/cameras/index.ts')])
    const e = new Engine(document.createElement('canvas'), { preserve: true })
    const pic = {}
    for (const [k, v] of Object.entries(photos)) pic[k] = await createImageBitmap(await (await fetch(v)).blob())
    const draw = (id, photo, w, h, change = (l) => l, crop = {}) => {
      const p = LIBRARY.find((c) => c.id === id), look = change(R.resolveLook(p, { intensity: 1, adjust: {}, gear: {}, gel: 0 })), im = pic[photo]
      if (!e.hasLut(look.lutKey)) e.setLut(look.lutKey, bakeLut(p.color))
      e.setSource(im, 0, im.width / w > 1.4)
      e.render(look, { w, h, mat: sourceMatrix(im.width, im.height, w / h, { ...R.NO_CROP, ...crop }), seed: 11, frame: 50, taps: 2 })
      const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(e.canvas, 0, 0); return c
    }
    const url = (c) => c.toDataURL('image/jpeg', 0.95)
    // One detail of a photograph, four times. Each copy runs one more pass than the copy before it.
    const W = 400, H = 640
    const noGrain = { grain: 0, chroma: 0, dust: 0, scratch: 0 }, noGlow = { hal: 0, bloom: 0, diffuse: 0, star: 0, ana: 0, smear: 0 }
    const steps = [{ ...noGlow, ...noGrain, intensity: 0, ca: 0, distort: 0, soft: 0, softEdge: 0, sharp: 0, vignette: 0 }, { ...noGrain, intensity: 0 }, noGrain, {}]
    const stages = steps.map((s) => url(draw('neon800', 'night', W * 2, H * 2, (l) => ({ ...l, ...s }), { zoom: 2.1, x: 0.12, y: -0.12 })))
    const looks = [['porto400', 'garden'], ['neon800', 'night'], ['weekender', 'flash'], ['square600', 'picnic'], ['delta32', 'portrait'], ['aero', 'lake'], ['kodiak64', 'street'], ['vhs', 'city']]
    return { stages, looks: looks.map(([id, ph]) => ({ name: LIBRARY.find((k) => k.id === id).name, note: LIBRARY.find((k) => k.id === id).inspired, url: url(draw(id, ph, 640, 800)) })), all: LIBRARY.map((k) => [k.id, k.name]) }
  }, Object.fromEntries(['garden', 'night', 'flash', 'picnic', 'portrait', 'lake', 'street', 'city'].map((n) => [n, data(`public/samples/${n}.jpg`, 'jpeg')])))
  await server.close()

  const art = (id) => data(`public/cameras/${id}.webp`, 'webp')
  await page('hero', 1800, `<main style="width:1800px;height:920px;position:relative;overflow:hidden">
    <div style="position:absolute;left:96px;top:84px;font:600 180px/.9 Archivo;font-stretch:125%;letter-spacing:-.035em">Grain</div>
    <div style="position:absolute;left:104px;top:276px;width:560px;font-size:37px;line-height:1.3">A film camera for iPhone that runs in the browser and keeps every picture on the phone.</div>
    <img src="${art('porto400')}" style="position:absolute;left:78px;bottom:14px;width:520px">
    ${[['01-camera', 700, 160], ['12-collection-disposable', 1052, 84], ['22-studio', 1404, 160]].map(([n, x, y]) => `<img src="${shot(n)}" style="position:absolute;left:${x}px;top:${y}px;width:328px;border-radius:30px;box-shadow:0 26px 50px #0005">`).join('')}</main>`)
  await page('stages', 1720, `<main style="width:1720px;padding:36px;background:#1a1a1a;display:grid;grid-template-columns:repeat(4,1fr);gap:16px;font:600 36px Archivo">${['Original', 'Lens and glow', 'Film colour', 'Grain'].map((t, i) => `<div><img src="${made.stages[i]}" style="width:100%;margin-bottom:14px">${t}</div>`).join('')}</main>`, 88)
  await page('looks', 1800, `<main style="width:1800px;padding:36px;background:#1a1a1a;display:grid;grid-template-columns:repeat(4,1fr);gap:34px 24px">${made.looks.map((l) => `<div><img src="${l.url}" style="width:100%"><div style="font:600 31px Archivo;margin-top:14px">${l.name}</div></div>`).join('')}</main>`)
  await page('cameras', 1800, `<main style="width:1800px;padding:30px;display:grid;grid-template-columns:repeat(9,1fr);gap:14px 6px">${made.all.map(([id, n]) => `<div style="text-align:center;font-size:20px"><img src="${art(id)}" style="width:100%">${n}</div>`).join('')}</main>`)
  for (const [n, out] of [['01-camera', 'camera'], ['02-camera-light', 'light'], ['06-camera-video', 'video'], ['10-collection', 'collection'], ['13-detail', 'detail'], ['20-gallery', 'gallery'], ['22-studio', 'studio'], ['24-compare', 'compare'], ['16-creator', 'creator']])
    await page(out, 590, `<main style="width:590px"><img src="${shot(n)}" width="590"></main>`)
  await b.close()
}

/** Records the app being used, one screencast frame at a time, into an animated WebP. */
async function demo() {
  const feed = resolve(process.env.FEED ?? 'tests/fixtures/feed.mjpeg'), url = opt('url', 'http://localhost:4196/')
  const b = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-video-capture=${feed}`] })
  const c = await b.newContext({ viewport: { width: 393, height: 793 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, permissions: ['camera', 'microphone'],
    storageState: { cookies: [], origins: [{ origin: new URL(url).origin, localStorage: [{ name: 'grain-settings', value: JSON.stringify({ state: { welcomed: true, seenInstall: true, recent: ['porto400', 'neon800', 'square600', 'delta32', 'kodiak64'] }, version: 1 }) }] }] } })
  const p = await c.newPage(); p.setDefaultTimeout(5000)
  await p.goto(url); await p.waitForTimeout(2500)
  const cdp = await c.newCDPSession(p), dir = mkdtempSync(join(tmpdir(), 'grain-demo-')), seen = []
  cdp.on('Page.screencastFrame', ({ data: d, sessionId, metadata }) => { seen.push([metadata.timestamp * 1000, Buffer.from(d, 'base64')]); cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {}) })
  await cdp.send('Page.startScreencast', { format: 'png' })
  const tap = (name) => p.getByRole('button', { name }).first().click(), rest = (ms) => p.waitForTimeout(ms)
  await rest(900); await tap(/Change camera/); await rest(900)
  for (const n of ['Neon 800', 'Midnight 3200', 'Square 600']) { await p.getByRole('button', { name: n, exact: true }).click(); await rest(1000) }
  await tap(/Change camera/); await rest(500); await tap(/^(Take|Shutter)/); await rest(1500)
  await tap('Open gallery'); await rest(900); await p.locator('.cell').first().click(); await rest(1000); await tap('Edit'); await rest(1700)
  await cdp.send('Page.stopScreencast'); await b.close()
  // Keep at most eight frames a second; each is shown until the next one arrived.
  const keep = seen.filter((f, i, all) => { const last = all.slice(0, i).findLast((x) => x.keep); return (f.keep = !last || f[0] - last[0] >= 125) })
  const list = keep.flatMap(([t, png], i) => { const f = join(dir, `${String(i).padStart(4, '0')}.png`); writeFileSync(f, png); return ['-d', String(Math.max(Math.round((keep[i + 1]?.[0] ?? t + 1800) - t), 20)), f] })
  execFileSync('img2webp', ['-loop', '0', '-lossy', '-q', opt('q', '62'), '-m', '4', ...list, '-o', `${OUT}/demo.webp`], { stdio: 'pipe' })
  console.log(`demo: ${readdirSync(dir).length} frames`)
}
await Promise.all([only.includes('stills') && stills(), only.includes('demo') && demo()])
process.exit(0)
