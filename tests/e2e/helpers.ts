import { expect, type Page } from '@playwright/test'

/** Opens the app past the first-run page, which has its own test. */
export async function open(p: Page) {
  await p.addInitScript(() => { localStorage['grain-settings'] ??= JSON.stringify({ state: { welcomed: true }, version: 1 }) })
  await p.goto('/')
  await expect(p.getByRole('region', { name: 'Camera', exact: true })).toBeVisible()
}
/** Moves around the way a person does: from the camera's own bottom row, or from the matching bar on the other two screens. */
export async function nav(p: Page, name: 'Camera' | 'Collection' | 'Gallery') {
  if (await p.getByRole('region', { name: 'Camera', exact: true }).isVisible()) {
    if (name === 'Gallery') await p.getByRole('button', { name: 'Open gallery' }).click()
    if (name === 'Collection') { await p.getByRole('button', { name: /Change camera$/ }).click(); await p.getByRole('button', { name: 'More cameras' }).click() }
    return
  }
  await p.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: name === 'Collection' ? 'Cameras' : name, exact: true }).click()
}

/** Reads the app's own database from outside, so tests check what was really stored. */
export const rows = (p: Page, store = 'items') => p.evaluate((s) => new Promise<any[]>((ok, no) => {
  const r = indexedDB.open('grain')
  r.onerror = () => no(r.error)
  r.onsuccess = () => { const q = r.result.transaction(s).objectStore(s).getAll(); q.onsuccess = () => { r.result.close(); ok(q.result) }; q.onerror = () => no(q.error) }
}), store)
export const count = async (p: Page, n: number, ms = 12_000) => { await expect.poll(async () => (await rows(p)).length, { timeout: ms }).toBe(n) }

/** Decodes a stored blob (picture or first good video frame) and returns simple colour statistics. */
export const look = (p: Page, id: string) => p.evaluate(async (id) => {
  const blob: Blob = await new Promise((ok) => { const r = indexedDB.open('grain'); r.onsuccess = () => { const q = r.result.transaction('blobs').objectStore('blobs').get(id); q.onsuccess = () => { r.result.close(); ok(q.result.blob ?? new Blob([q.result.bytes], { type: q.result.type })) } } })
  const c = document.createElement('canvas'); c.width = c.height = 64
  const x = c.getContext('2d', { willReadFrequently: true })!
  let w = 0, h = 0, audio = false
  if (blob.type.startsWith('video')) {
    const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.src = URL.createObjectURL(blob)
    await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = () => no(new Error('video does not play')) })
    v.currentTime = 0.8; await new Promise((ok) => { v.onseeked = ok })
    w = v.videoWidth; h = v.videoHeight; x.drawImage(v, 0, 0, 64, 64)
    const ctx = new OfflineAudioContext(1, 44100, 44100)
    audio = await ctx.decodeAudioData(await blob.arrayBuffer()).then((a) => a.duration > 0.3, () => false)
  } else { const b = await createImageBitmap(blob); w = b.width; h = b.height; x.drawImage(b, 0, 0, 64, 64) }
  const d = x.getImageData(0, 0, 64, 64).data
  let sat = 0, light = 0
  for (let i = 0; i < d.length; i += 4) { sat += Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]); light += d[i + 1] }
  return { w, h, audio, sat: sat / 4096, light: light / 4096, bytes: blob.size, type: blob.type }
}, id)

export function watch(p: Page) {
  const errors: string[] = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  return errors
}
export const card = (p: Page) => p.getByRole('region', { name: 'Gallery' }).locator('.cell')
