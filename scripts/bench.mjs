// Develops a folder of photographs through the production engine, one JPEG per camera and photo.
// node scripts/bench.mjs <photos> <out> --ids a,b [--root checkout] [--variants file.json] [--only x,y] [--side 900]
// An id may name a film: overdue400:dune100.
// A variant is { "name": { "fx": { "leak": 0 } } }, merged over each camera. "plain" renders the untouched photo.
import { chromium } from '@playwright/test'
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'vite'

const [photos, out, ...rest] = process.argv.slice(2)
const opt = (n, d) => { const i = rest.indexOf('--' + n); return i < 0 ? d : rest[i + 1] }
const only = opt('only')?.split(',')
const variants = opt('variants') ? JSON.parse(readFileSync(opt('variants'), 'utf8')) : { '': {} }
const names = readdirSync(photos).filter((f) => /\.jpe?g$/i.test(f)).map((f) => f.replace(/\.\w+$/, '')).filter((n) => !only || only.includes(n))
mkdirSync(out, { recursive: true })
const root = opt('root', process.cwd())
const server = await createServer({ root, configFile: `${root}/vite.config.ts`, server: { port: 0, fs: { strict: false } }, logLevel: 'error' })
await server.listen()
const browser = await chromium.launch()
const page = await browser.newPage()
page.on('pageerror', (e) => console.log(e.message))
await page.goto(`http://localhost:${server.httpServer.address().port}/tests/lab.html`)
await page.evaluate(async () => { window.G = await import('/tests/lab.ts') })
let n = 0
for (const name of names) {
  const src = 'data:image/jpeg;base64,' + readFileSync(`${photos}/${name}.jpg`, 'base64')
  const res = await page.evaluate(async ({ src, ids, variants, side }) => {
    const { G } = window
    const pic = await G.decode(await (await fetch(src)).blob())
    const all = [...G.LIBRARY, G.PLAIN]
    const list = []
    for (const id of ids) for (const [v, patch] of Object.entries(variants)) {
      const [cam, film] = id.split(':')
      const base = all.find((c) => c.id === cam), roll = base?.films?.find((f) => f.id === film)
      if (!base || (film && !roll)) { list.push([id, null]); continue }
      const p = { ...structuredClone(base), ...(roll && { color: roll.color, grain: { ...base.grain, ...roll.grain }, fx: { ...base.fx, ...roll.fx } }) }
      for (const [k, val] of Object.entries(patch)) p[k] = val && typeof val === 'object' && !Array.isArray(val) ? { ...p[k], ...val } : val
      const r = G.newRecipe({ camera: cam, seed: 4207, profile: p, intensity: id === 'plain' ? 0 : 1 })
      const c = G.developNow({ src: pic, w: pic.width, h: pic.height }, r, { maxSide: side, bare: true })
      list.push([(v ? `${id}@${v}` : id).replace(':', '-'), c.toDataURL('image/jpeg', 0.93)])
    }
    return list
  }, { src, ids: opt('ids').split(','), variants, side: Number(opt('side', 900)) })
  for (const [k, url] of res) if (url) { writeFileSync(`${out}/${name}.${k}.jpg`, Buffer.from(url.split(',')[1], 'base64')); n++ } else console.log('no such camera or film', k)
}
console.log(n, 'pictures')
await browser.close()
await server.close()
process.exit(0)
