// Draws the app mark: a lens stippled from film grain, with one exposed grain. Run: node scripts/icon.mjs
import { writeFileSync } from 'node:fs'
import { chromium, webkit } from '@playwright/test'

const G = Math.PI * (3 - Math.sqrt(5))
const ink = (k) => `rgb(${[[21, 236], [20, 231], [18, 221]].map(([a, b]) => Math.round(a + (b - a) * k)).join(',')})`
function mark(size, scale, count) {
  const R = 256 * scale
  const dots = []
  for (let i = 1; i <= count; i++) {
    const t = Math.sqrt((i - 0.5) / count)
    const a = i * G
    const x = Math.cos(a) * t, y = Math.sin(a) * t
    // Lit like a glass sphere: light from the upper left, a dark iris, a thin rim light.
    const z = Math.sqrt(Math.max(1 - t * t, 0))
    const lam = Math.max(x * -0.52 + y * -0.6 + z * 0.6, 0)
    const iris = 1 - Math.exp(-((t / 0.34) ** 4))
    const rim = Math.exp(-(((t - 0.96) / 0.06) ** 2)) * Math.max(x * 0.6 + y * 0.7, 0) * 0.5
    const v = Math.min(lam ** 1.25 * iris + rim, 1)
    const r = R * (1.28 / Math.sqrt(count)) * (0.16 + 0.7 * Math.sqrt(v))
    dots.push({ x: 256 + x * R, y: 256 + y * R, r, v })
  }
  // The exposed grain sits inside the iris, off-centre toward the light.
  let hot = 0, best = 9
  dots.forEach((d, i) => { const e = Math.hypot((d.x - 256) / R + 0.1, (d.y - 256) / R + 0.13); if (e < best) { best = e; hot = i } })
  const c = dots.map((d, i) => i === hot
    ? `<circle cx="${d.x.toFixed(1)}" cy="${d.y.toFixed(1)}" r="${(R * (1.28 / Math.sqrt(count)) * 1.02).toFixed(2)}" fill="#f3b73b"/>`
    : `<circle cx="${d.x.toFixed(1)}" cy="${d.y.toFixed(1)}" r="${d.r.toFixed(2)}" fill="${ink(0.2 + 0.8 * d.v)}"/>`).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="${size}" height="${size}"><rect width="512" height="512" fill="#151412"/>${c}</svg>`
}
writeFileSync('public/icons/icon.svg', mark(512, 0.78, 150))
const b = await webkit.launch().catch(() => chromium.launch())
const p = await b.newPage()
for (const [file, size, scale, n] of [['icon-192.png', 192, 0.78, 190], ['icon-512.png', 512, 0.78, 260], ['icon-maskable-512.png', 512, 0.62, 260], ['apple-touch-icon.png', 180, 0.76, 190]]) {
  await p.setViewportSize({ width: size, height: size })
  await p.setContent(`<style>*{margin:0}svg{display:block}</style>${mark(size, scale, n)}`)
  await p.screenshot({ path: `public/icons/${file}` })
}
await b.close()
