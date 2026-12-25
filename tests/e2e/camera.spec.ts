import { expect, test } from '@playwright/test'
import { count, look, nav, rows, watch } from './helpers'

const shutter = 'Take picture'
test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('button', { name: shutter })).toBeEnabled({ timeout: 15_000 })
})

test('opens straight into a live, filtered viewfinder', async ({ page }) => {
  const errors = watch(page)
  const finder = page.getByLabel('Viewfinder')
  const a = await finder.screenshot()
  await page.waitForTimeout(400)
  expect(a.equals(await finder.screenshot())).toBe(false) // it moves
  await expect(page.locator('.finder').getByRole('button', { name: '2 times zoom, digital' })).toBeVisible() // honest label
  expect(errors).toEqual([])
})

test('takes a picture, keeps the original and shows it in the gallery', async ({ page }) => {
  await page.getByRole('button', { name: shutter }).click()
  await count(page, 1)
  const [i] = await rows(page)
  expect(i).toMatchObject({ kind: 'photo', w: 720, h: 960, source: 'camera', recipe: { camera: 'porto400', crop: { aspect: '3:4' } } })
  const o = await look(page, i.orig)
  expect([o.w, o.h, o.type]).toEqual([720, 960, 'image/jpeg'])
  await page.getByRole('button', { name: 'Open gallery' }).click()
  await expect(page.getByText('Today')).toBeVisible()
})

test('hold for a burst, and the timer can be cancelled', async ({ page }) => {
  const b = (await page.getByRole('button', { name: shutter }).boundingBox())!
  await page.mouse.move(b.x + 30, b.y + 30)
  await page.mouse.down(); await page.waitForTimeout(1300); await page.mouse.up()
  await expect.poll(async () => (await rows(page)).length, { timeout: 15_000 }).toBeGreaterThan(1)
  const r = await rows(page)
  expect(new Set(r.map((x) => x.group)).size).toBe(1)
  await expect(page.getByText(/Saved a burst/)).toBeVisible()
  const n = (await rows(page)).length
  await page.getByRole('button', { name: 'Timer off' }).click()
  await page.getByRole('button', { name: shutter }).click()
  await expect(page.locator('.count')).toHaveText('3')
  await page.getByRole('button', { name: shutter }).click()
  await page.waitForTimeout(3600)
  expect((await rows(page)).length).toBe(n)
})

test('double exposure stores both pictures; half-frame makes one sheet', async ({ page }) => {
  await page.getByRole('button', { name: 'Double', exact: true }).click()
  await page.getByRole('button', { name: shutter }).click()
  await expect(page.getByLabel('1 of 2 taken')).toBeVisible()
  await page.getByRole('button', { name: shutter }).click()
  await count(page, 1)
  expect((await rows(page))[0].orig2).toBeTruthy()
  await page.getByRole('button', { name: 'Half', exact: true }).click()
  await page.getByRole('button', { name: shutter }).click()
  await expect(page.getByLabel('1 of 2 taken')).toBeVisible()
  await page.getByRole('button', { name: shutter }).click()
  await count(page, 2)
  const h = (await rows(page)).find((x) => x.mode === 'half')
  expect(h.w).toBeGreaterThan(h.h)
})

test('the recording contains the film look and sound, not the raw camera', async ({ page }) => {
  // A black and white film on a colour scene: any colour left in the file would mean the raw feed was recorded.
  await page.evaluate(() => { const s = JSON.parse(localStorage['grain-settings']); s.state.camera = 'silver400'; s.state.stamp = 'none'; localStorage['grain-settings'] = JSON.stringify(s) }).catch(() => {})
  await nav(page, 'Collection')
  await page.getByLabel('Search cameras').fill('Tri-X')
  await page.locator('.unit').first().click()
  await page.getByRole('button', { name: 'Load this camera' }).click()
  await page.getByRole('button', { name: 'Video', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Record' })).toBeEnabled({ timeout: 10_000 })
  await page.waitForTimeout(500)
  await page.getByRole('button', { name: 'Record' }).click()
  await expect(page.getByRole('timer')).toHaveText('0:02', { timeout: 8000 })
  await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Gallery' })).toBeDisabled()
  await page.getByRole('button', { name: 'Stop recording' }).click()
  await count(page, 1)
  const [v] = await rows(page)
  expect(v).toMatchObject({ kind: 'video', baked: true })
  expect(v.duration).toBeGreaterThan(1.5)
  const f = await look(page, v.orig)
  expect(Math.min(f.w, f.h)).toBe(1080)
  expect(f.audio).toBe(true)
  expect(f.sat).toBeLessThan(6)
  expect(f.light).toBeGreaterThan(20)
  const [t] = await rows(page, 'thumbs')
  expect(t).toBeTruthy()
})

test('leaving the app mid-recording saves the clip', async ({ page }) => {
  await page.getByRole('button', { name: 'Video', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Record' })).toBeEnabled({ timeout: 10_000 })
  await page.getByRole('button', { name: 'Record' }).click()
  await expect(page.getByRole('timer')).toHaveText('0:01', { timeout: 8000 })
  await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')) })
  await count(page, 1)
})

test('a camera taken away by another app offers a way back', async ({ page }) => {
  await page.evaluate(() => {
    // The only stream belongs to a detached <video>, so catch the next one as it is handed out.
    const md = navigator.mediaDevices, get = md.getUserMedia.bind(md)
    md.getUserMedia = async (c) => { const s = await get(c); (window as any).lastTrack = s.getVideoTracks()[0]; return s }
  })
  await page.getByRole('button', { name: 'Switch between front and back camera' }).click()
  await expect.poll(() => page.evaluate(() => !!(window as any).lastTrack)).toBe(true)
  await expect(page.getByRole('button', { name: shutter })).toBeEnabled({ timeout: 10_000 })
  await page.evaluate(() => (window as any).lastTrack.dispatchEvent(new Event('ended')))
  await expect(page.getByText('The camera paused')).toBeVisible()
  await page.getByRole('button', { name: 'Resume' }).click()
  await expect(page.getByRole('button', { name: shutter })).toBeEnabled({ timeout: 10_000 })
})

test('works with no network after the first visit, including taking a picture', async ({ page, context }) => {
  await page.evaluate(() => navigator.serviceWorker.ready)
  await expect.poll(() => page.evaluate(async () => (await Promise.all((await caches.keys()).map(async (k) => (await (await caches.open(k)).keys()).length))).reduce((a, b) => a + b, 0))).toBeGreaterThan(15)
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('button', { name: shutter })).toBeEnabled({ timeout: 15_000 })
  await page.getByRole('button', { name: shutter }).click()
  await count(page, 1)
  await nav(page, 'Collection')
  await expect(page.locator('.unit img.print').first()).toBeVisible()
})

test('the chosen camera stays in the middle of the strip, upright and on its side', async ({ page }) => {
  for (const [width, height] of [[402, 812], [812, 402]]) {
    await page.setViewportSize({ width, height })
    await page.reload()
    const off = () => page.getByRole('group', { name: 'Cameras' }).evaluate((s) => {
      const a = s.getBoundingClientRect(), b = s.querySelector('[aria-pressed=true]')!.getBoundingClientRect()
      return Math.abs(a.left + a.width / 2 - b.left - b.width / 2)
    })
    await expect.poll(off).toBeLessThan(6)
  }
})
