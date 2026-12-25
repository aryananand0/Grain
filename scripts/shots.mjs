// Photographs every main screen at iPhone 15 Pro size, for looking at, not for asserting on.
// node scripts/shots.mjs <outDir> [baseUrl] [--land] [--only camera,studio]
import { chromium } from '@playwright/test'
import { resolve } from "node:path"
import { mkdirSync, existsSync } from 'node:fs'

const [out = 'test-results/shots', base = 'http://localhost:4196/'] = process.argv.slice(2).filter((a) => !a.startsWith('--') )
const land = process.argv.includes('--land')
mkdirSync(out, { recursive: true })
const feed = process.env.FEED ?? 'tests/fixtures/feed.mjpeg'
const b = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-video-capture=${resolve(feed)}`] })
// The installed app starts under the status bar (59 pt on this phone), so the page is 852 - 59 tall.
const c = await b.newContext({ storageState: { cookies: [], origins: [{ origin: new URL(base).origin, localStorage: [{ name: 'grain-settings', value: JSON.stringify({ state: { welcomed: true, seenInstall: true, recent: ['porto400', 'candid100', 'weekender', 'fold70', 'stage500'] }, version: 1 }) }] }] }, viewport: land ? { width: 734, height: 393 } : { width: 393, height: 793 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, permissions: ['camera', 'microphone'] })
const p = await c.newPage()
p.setDefaultTimeout(4000)
p.on('pageerror', (e) => console.log('page error:', e.message))
p.on('console', (m) => m.type() === 'error' && console.log('console:', m.text()))
const cdp = await c.newCDPSession(p)
await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: land ? { bottom: 21, left: 0, right: 0, top: 0 } : { top: 0, bottom: 34, left: 0, right: 0 } })
const snap = async (n, ms = 700) => { await p.waitForTimeout(ms); await p.screenshot({ path: `${out}/${n}.png` }) }
const step = async (n, f) => { try { await f() } catch (e) { console.log(`${n}: ${String(e.message).split('\n')[0]}`) } }
export { p, snap, step, b, out, base }
const flow = existsSync(process.env.FLOW ?? '') ? process.env.FLOW : new URL('./shots.flow.mjs', import.meta.url).pathname
await p.goto(base)
await (await import(flow)).default({ p, snap, step })
await b.close()
