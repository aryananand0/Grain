import { expect, test } from '@playwright/test'
import { count, look, nav, open, rows, watch } from './helpers'

const shutter = 'Take picture'
test.beforeEach(async ({ page }) => {
  await open(page)
  await expect(page.getByRole('button', { name: shutter })).toBeEnabled({ timeout: 15_000 })
})

test('opens straight into a live, filtered viewfinder', async ({ page }) => {
  const errors = watch(page)
  const finder = page.getByLabel('Viewfinder')
  const a = await finder.screenshot()
  await page.waitForTimeout(400)
  expect(a.equals(await finder.screenshot())).toBe(false) // it moves
  await expect(page.getByRole('button', { name: '2 times zoom, digital' })).toBeVisible() // honest label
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

test('action takes four quick pictures onto one frame', async ({ page }) => {
  await page.getByRole('button', { name: 'Action', exact: true }).click()
  await page.getByRole('button', { name: shutter }).click()
  await count(page, 1)
  const [a] = await rows(page)
  expect(a.mode).toBe('action')
  expect(a.w / a.h).toBeCloseTo(0.75, 1)
})

test('a film, a leak chance and a date style chosen for a camera go into its pictures and are remembered', async ({ page }) => {
  await page.getByRole('button', { name: /Change camera$/ }).click()
  await page.getByRole('group', { name: 'Cameras within reach' }).getByRole('button', { name: 'Overdue 400' }).click()
  await page.getByRole('button', { name: shutter }).click()
  await count(page, 1)
  await page.getByRole('button', { name: 'Camera options' }).click()
  const sheet = page.getByRole('dialog', { name: 'Camera options' })
  await expect(sheet.getByRole('radio', { name: 'Ember 400' })).toBeChecked()
  await expect(sheet.getByRole('slider', { name: 'Chance of a light leak' })).toHaveValue('10')
  await sheet.getByRole('radio', { name: 'Dune 100' }).click()
  await sheet.getByRole('slider', { name: 'Chance of a light leak' }).fill('25')
  await sheet.getByRole('radio', { name: 'Dots' }).click()
  await page.keyboard.press('Escape')
  await expect(sheet).toHaveCount(0)
  await page.getByRole('button', { name: shutter }).click()
  await count(page, 2)
  const [first, second] = (await rows(page)).sort((x, y) => x.takenAt - y.takenAt)
  expect(first.recipe).toMatchObject({ camera: 'overdue400', stamp: 'led-mdy' })
  expect(second.recipe).toMatchObject({ camera: 'overdue400', film: 'dune100', leaks: 0.25, stamp: 'dots' })
  await page.reload()
  await page.getByRole('button', { name: 'Camera options' }).click()
  await expect(sheet.getByRole('radio', { name: 'Dune 100' })).toBeChecked()
})

test('the recording contains the film look and sound, not the raw camera', async ({ page }) => {
  // A black and white film on a colour scene: any colour left in the file would mean the raw feed was recorded.
  await page.evaluate(() => { const s = JSON.parse(localStorage['grain-settings']); s.state.camera = 'silver400'; s.state.stamp = 'none'; localStorage['grain-settings'] = JSON.stringify(s) }).catch(() => {})
  await nav(page, 'Collection')
  await page.getByRole('button', { name: 'Search' }).click()
  await page.getByLabel('Search cameras').fill('Tri-X')
  await page.locator('.tile').first().click()
  await page.getByRole('button', { name: 'Load this camera' }).click()
  await page.getByRole('button', { name: 'Video', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Record' })).toBeEnabled({ timeout: 10_000 })
  await page.waitForTimeout(500)
  await page.getByRole('button', { name: 'Record' }).click()
  await expect(page.getByRole('timer')).toHaveText('0:02', { timeout: 8000 })
  await expect(page.getByRole('button', { name: 'Open gallery' })).toBeHidden() // nothing leads away from a recording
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
  await expect.poll(() => page.evaluate(async () => (await Promise.all((await caches.keys()).map(async (k) => (await (await caches.open(k)).keys()).length))).reduce((a, b) => a + b, 0))).toBeGreaterThan(100)
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('button', { name: shutter })).toBeEnabled({ timeout: 15_000 })
  await page.getByRole('button', { name: shutter }).click()
  await count(page, 1)
  await nav(page, 'Collection')
  await expect(page.locator('.tile img.photo').first()).toBeVisible()
})

test('the picker keeps the chosen camera in view, and swiping the finder changes it', async ({ page }) => {
  await page.getByRole('button', { name: /Change camera$/ }).click()
  const shelf = page.getByRole('group', { name: 'Cameras within reach' })
  await shelf.getByRole('button', { name: 'Minuet' }).click()
  await expect(page.getByRole('button', { name: 'About Minuet' })).toBeVisible()
  await expect(shelf.locator('[aria-pressed=true]')).toBeInViewport()
  const f = (await page.locator('.finder').boundingBox())!
  await page.mouse.move(f.x + f.width * 0.3, f.y + 200); await page.mouse.down(); await page.mouse.move(f.x + f.width * 0.8, f.y + 200, { steps: 4 }); await page.mouse.up()
  await expect(page.getByRole('button', { name: 'About Neon 800' })).toBeVisible()
})

test('the finder fills an iPhone 15 Pro and never moves when controls open', async ({ page }) => {
  // Installed on that phone the page is 393 × 793; the home indicator takes another 34.
  await page.setViewportSize({ width: 393, height: 793 })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, bottom: 34, left: 0, right: 0 } } as any)
  const box = async () => { const b = (await page.locator('.finder').boundingBox())!; return [b.x, b.y, b.width, b.height].map(Math.round) }
  await expect.poll(box).toEqual([0, 44, 393, 524])
  for (const open of ['Light and colour', 'Accessories']) {
    await page.getByRole('button', { name: open }).click()
    expect(await box()).toEqual([0, 44, 393, 524])
    await page.getByRole('button', { name: 'Close controls' }).click()
  }
  await page.getByRole('button', { name: /Change camera$/ }).click()
  expect(await box()).toEqual([0, 44, 393, 524])
  const s = (await page.getByRole('button', { name: shutter }).boundingBox())!
  expect(s.y + s.height).toBeLessThan(793 - 34)
})
