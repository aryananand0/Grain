// Renders every camera portrait to public/cameras/<id>.webp.
//   npm i --no-save three@0.170.0 three-mesh-bvh@0.7.8 three-gpu-pathtracer@0.0.23
//   node scripts/art/render.mjs [--ids a,b] [--samples 160] [--out dir] [--size 600] [--pages 3]
// The renderer is a build-time tool only: nothing from here ships with the app.
import { chromium } from '@playwright/test'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const args = process.argv.slice(2)
const opt = (n, d) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1] }
const root = fileURLToPath(new URL('../..', import.meta.url))
const lib = opt('lib', root + 'node_modules')
const out = opt('out', root + 'public/cameras')
mkdirSync(out, { recursive: true })
const alias = ['three-gpu-pathtracer', 'three-mesh-bvh', 'three/examples/jsm', 'three'].map((n) => ({ find: new RegExp(`^${n}(?=/|$)`), replacement: `${lib}/${n}${{ three: '/build/three.module.js', 'three-gpu-pathtracer': '/build/index.module.js', 'three-mesh-bvh': '/build/index.module.js' }[n] ?? ''}` }))
const server = await createServer({ root, configFile: false, logLevel: 'error', server: { port: 0, fs: { strict: false }, watch: null }, resolve: { alias, dedupe: ['three'] }, optimizeDeps: { noDiscovery: true, include: [] } })
await server.listen()
const base = `http://localhost:${server.httpServer.address().port}`
const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
const font = readFileSync(root + 'node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2', 'base64')
const open = async () => {
  const p = await browser.newPage()
  p.on('pageerror', (e) => { console.log('error', e.message); process.exit(1) }); p.on('console', (m) => m.type() === 'error' && console.log(m.text()))
  await p.route('**/art.html', (r) => r.fulfill({ contentType: 'text/html', body: `<style>@font-face{font-family:Archivo;src:url(data:font/woff2;base64,${font});font-weight:100 900;font-stretch:62% 125%}</style><script type="module" src="/scripts/art/page.js"></script>` }))
  await p.goto(base + '/art.html'); await p.waitForFunction(() => window.shoot, null, { timeout: 20000 })
  return p
}
const probe = await open()
let list = await probe.evaluate(async () => (await import('/src/cameras/index.ts')).LIBRARY.map(({ id, name, body }) => ({ id, name, body })))
const ids = opt('ids')?.split(',')
if (args.includes('--blank')) {
  // Neutral bodies plus a map of their painted parts, for cameras made in the app.
  const body = { shell: '#666666', grip: '#656565', accent: '#676767' }
  list = ['slr', 'rangefinder', 'compact', 'disposable', 'digicam', 'folding', 'instant', 'cine', 'super8', 'camcorder', 'tlr', 'toy', 'diver', 'medium', 'phone'].flatMap((shape) => [{ id: `blank/${shape}`, name: '', body: { shape, ...body } }, { id: `blank/${shape}-parts`, seed: `blank/${shape}`, parts: true, name: '', body: { shape, ...body } }])
  mkdirSync(`${out}/blank`, { recursive: true })
}
if (ids) list = list.filter((c) => ids.includes(c.id))
const pages = [probe, ...(await Promise.all(Array.from({ length: Math.min(Number(opt('pages', 2)), list.length) - 1 }, open)))]
const t0 = Date.now()
const queue = [...list]
await Promise.all(pages.map(async (p) => {
  for (let c; (c = queue.shift()); ) {
    try {
      const url = await p.evaluate((o) => window.shoot(o), { ...c, id: c.seed ?? c.id, samples: Number(opt('samples', 160)), out: Number(opt('size', 600)) })
      writeFileSync(`${out}/${c.id}.webp`, Buffer.from(url.split(',')[1], 'base64'))
    } catch (e) { console.log(c.id, e.message.split('\n')[0]) }
  }
}))
console.log(`${list.length} portraits in ${((Date.now() - t0) / 1000).toFixed(1)} s`)
await browser.close(); await server.close(); process.exit(0)
