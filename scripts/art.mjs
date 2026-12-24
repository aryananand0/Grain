// Renders every camera illustration to one PNG: node scripts/art.mjs out.png
import { webkit } from '@playwright/test'
import { createServer } from 'vite'
const server = await createServer({ server: { port: 0 }, logLevel: 'error' })
await server.listen()
const b = await webkit.launch()
const p = await b.newPage({ viewport: { width: 1500, height: 1500 } })
p.on('pageerror', (e) => console.log(String(e)))
await p.goto(`http://localhost:${server.httpServer.address().port}/tests/lab.html`)
await p.evaluate(async () => {
  const [{ createElement: h }, { createRoot }, { CameraArt }, { CAMERAS }] = await Promise.all([import('/tests/react.ts'), import('/tests/react.ts'), import('/src/ui/CameraArt.tsx'), import('/src/cameras/index.ts')])
  document.body.style.cssText = 'background:#1a1816;margin:0;display:grid;grid-template-columns:repeat(8,1fr);gap:8px;color:#ddd;font:12px sans-serif'
  createRoot(document.body).render(CAMERAS.map((c) => h('div', { key: c.id }, h(CameraArt, { body: c.body }), c.name)))
})
await p.waitForTimeout(600)
await p.screenshot({ path: process.argv[2], fullPage: true })
await b.close(); await server.close(); process.exit(0)
