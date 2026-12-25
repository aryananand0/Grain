import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { card, count, nav, open, rows, watch } from './helpers'

const sample = (n: string) => `public/samples/${n}.jpg`
async function bring(page: Page, files: string[]) {
  const before = (await rows(page).catch(() => [])).length
  await nav(page, 'Gallery')
  await page.getByRole('region', { name: 'Gallery' }).getByTestId('import').setInputFiles(files)
  await count(page, before + files.length, 20_000)
  // A single picture opens in the studio straight away.
  if (files.length === 1) await page.getByRole('button', { name: 'Close without saving' }).click()
}
test.beforeEach(({ page }) => open(page))

test('without a camera the reason is clear and importing still works', async ({ page, browserName }) => {
  test.skip(browserName === 'chromium', 'this project always has a camera')
  await expect(page.getByRole('alert')).toContainText(/Grain cannot see|No camera found|no camera access/)
  await expect(page.getByRole('button', { name: 'Take picture' })).toBeDisabled()
  await page.getByRole('button', { name: 'Import a photo' }).click()
  await expect(page.getByText('No pictures yet')).toBeVisible()
})

test('the first run explains the camera before asking, and only once', async ({ browser }) => {
  const c = await browser.newContext({ viewport: { width: 393, height: 793 } })
  const page = await c.newPage()
  await page.addInitScript(() => { navigator.permissions.query = async () => ({ state: 'prompt' }) as PermissionStatus; const md = navigator.mediaDevices; if (md) { const get = md.getUserMedia?.bind(md); md.getUserMedia = async (x) => { (window as any).asked = true; return get(x) } } })
  await page.goto('http://localhost:4198/')
  const w = page.getByRole('dialog', { name: 'Welcome' })
  await expect(w).toBeVisible()
  expect(await page.evaluate(() => (window as any).asked)).toBeUndefined()
  await w.getByRole('button', { name: 'Start with a photo I have' }).click()
  await expect(page.getByText('No pictures yet')).toBeVisible()
  await page.reload()
  await expect(page.getByRole('region', { name: 'Camera', exact: true })).toBeVisible()
  await expect(w).toHaveCount(0)
  await c.close()
})

test('the collection opens on the best cameras and keeps the rest behind More', async ({ page }) => {
  await page.getByRole('button', { name: /Change camera$/ }).click()
  await expect(page.getByRole('group', { name: 'Cameras within reach' }).getByRole('button')).toHaveCount(14)
  await page.getByRole('button', { name: 'Open gallery' }).click()
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Cameras', exact: true }).click()
  const tiles = page.locator('.tile')
  await expect(tiles).toHaveCount(14)
  await page.getByRole('button', { name: 'More cameras' }).click()
  await expect(tiles).toHaveCount(95)
  // one fetched from the full list joins the row beside the shutter, and stays when another is picked
  await page.getByRole('button', { name: /^Karaoke/ }).click()
  await page.getByRole('button', { name: 'Load this camera' }).click()
  await page.getByRole('button', { name: /Change camera$/ }).click()
  const row = page.getByRole('group', { name: 'Cameras within reach' }).getByRole('button')
  await expect(row).toHaveCount(15)
  await row.filter({ hasText: 'Porto 400' }).click()
  await expect(row).toHaveCount(15)
})

test('every camera has a portrait, and a made one is painted in its own colours', async ({ page }) => {
  await nav(page, 'Collection')
  await expect(page.locator('.tile')).toHaveCount(95)
  await page.getByRole('button', { name: 'Make a camera' }).click()
  const sheet = page.getByRole('dialog', { name: 'Make a camera' })
  await sheet.getByLabel('Shell colour').fill('#1f7a3a')
  await expect.poll(() => sheet.locator('img.art').getAttribute('src')).toMatch(/^blob:/)
  const [r, g, b] = await sheet.locator('img.art').evaluate((i: HTMLImageElement) => { const c = document.createElement('canvas'); c.width = 600; c.height = 480; const x = c.getContext('2d')!; x.drawImage(i, 0, 0, 600, 480); const d = x.getImageData(0, 0, 600, 480).data; const s = [0, 0, 0]; for (let k = 0; k < d.length; k += 4) if (d[k + 3] > 200) for (let q = 0; q < 3; q++) s[q] += d[k + q]; return s })
  expect(g).toBeGreaterThan(r * 1.05)
  expect(g).toBeGreaterThan(b * 1.02)
})

test('import, edit, undo, save, and find the edit after a reload', async ({ page }) => {
  const errors = watch(page)
  await bring(page, [sample('diner')])
  await card(page).first().click()
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  const studio = page.getByRole('region', { name: 'Studio editor' })
  await studio.getByRole('button', { name: 'More cameras' }).click()
  const all = page.getByRole('dialog', { name: 'One picture, every camera' })
  await all.getByRole('radio', { name: 'Black and white' }).click()
  await all.getByRole('button', { name: 'Press 400' }).click()
  await expect(studio.locator('.looks [aria-pressed=true]')).toHaveText('Press 400')
  const undo = studio.getByRole('button', { name: 'Undo' })
  await expect(undo).toBeEnabled()
  await studio.getByRole('tab', { name: 'Light' }).click()
  await studio.getByRole('slider', { name: 'Exposure' }).focus()
  for (let i = 0; i < 10; i++) await page.keyboard.press('ArrowRight')
  await undo.click()
  await studio.getByRole('button', { name: 'Redo' }).click()
  await studio.getByRole('tab', { name: 'Crop' }).click()
  await studio.getByRole('radio', { name: '1:1' }).click()
  await studio.getByRole('button', { name: 'Done' }).click()
  // Reloading mid-decode would abort it and log an error, so wait for the full picture rather than its thumbnail.
  await expect.poll(() => page.getByAltText('Developed picture').evaluate((i: HTMLImageElement) => i.naturalWidth).catch(() => 0)).toBeGreaterThan(700)
  await page.reload()
  await expect(page.getByRole('region', { name: 'Camera', exact: true })).toBeVisible()
  const [i] = await rows(page)
  expect(i.recipe.camera).not.toBe('porto400')
  expect(i.recipe.adjust.exposure).toBeCloseTo(0.2, 1)
  expect(i.recipe.crop.aspect).toBe('1:1')
  expect((await rows(page, 'blobs')).length).toBe(1) // original untouched, nothing extra stored
  expect(errors.filter((e) => !/getUserMedia|NotAllowed|permission/i.test(e))).toEqual([])
})

test('export is full size, dated and really developed', async ({ page }) => {
  await page.evaluate(() => { Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true }) })
  await bring(page, [sample('lake')])
  await card(page).first().click()
  const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save', exact: true }).click()])
  expect(d.suggestedFilename()).toMatch(/^grain-\d{8}-\d{6}-porto-400\.jpg$/)
  const f = readFileSync((await d.path())!)
  expect(f.subarray(0, 4).toString('hex')).toBe('ffd8ffe1')
  expect(f.subarray(0, 400).toString('latin1')).toContain('Porto 400')
  const [o] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Original', exact: true }).last().click()])
  expect(readFileSync((await o.path())!).equals(readFileSync(sample('lake')))).toBe(true)
})

test('a slow develop asks for one more tap instead of failing to share', async ({ page }) => {
  await page.evaluate(() => {
    let n = 0
    Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true })
    Object.defineProperty(navigator, 'share', { value: async (d: any) => { if (!n++) throw new DOMException('late', 'NotAllowedError'); (window as any).shared = d.files.map((f: File) => [f.name, f.type, f.size]) }, configurable: true })
  })
  await bring(page, [sample('garden')])
  await card(page).first().click()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await page.getByRole('button', { name: 'Open share sheet' }).click()
  await expect.poll(() => page.evaluate(() => (window as any).shared?.[0]?.[1])).toBe('image/jpeg')
  await expect(page.getByRole('alertdialog')).toHaveCount(0)
})

test('select, favourite, edit together and delete', async ({ page }) => {
  await bring(page, [sample('garden'), sample('diner'), sample('street')])
  await page.getByRole('button', { name: 'Select', exact: true }).click()
  await card(page).nth(0).click(); await card(page).nth(1).click()
  await page.getByRole('toolbar').getByRole('button', { name: 'Favourite' }).click()
  await expect.poll(async () => (await rows(page)).filter((i) => i.favorite).length).toBe(2)
  await page.getByRole('radio', { name: 'Favourites' }).click()
  await expect(card(page)).toHaveCount(2)
  await page.getByRole('radio', { name: 'All', exact: true }).click()

  await page.getByRole('button', { name: 'Select', exact: true }).click()
  await page.getByRole('button', { name: 'All', exact: true }).click()
  await page.getByRole('toolbar').getByRole('button', { name: 'Edit together' }).click()
  const studio = page.getByRole('region', { name: 'Studio editor' })
  await studio.getByRole('tab', { name: 'Frame' }).click()
  await studio.getByRole('radio', { name: 'Instant', exact: true }).click()
  await studio.getByRole('button', { name: 'Apply to 3' }).click()
  await expect.poll(async () => (await rows(page)).filter((i) => i.recipe.frame === 'instant').length).toBe(3)

  await page.getByRole('button', { name: 'Select', exact: true }).click()
  await card(page).nth(0).click()
  const del = page.getByRole('toolbar').getByRole('button', { name: 'Delete' })
  await del.click()
  expect((await rows(page)).length).toBe(3) // asks first
  await page.getByRole('toolbar').getByRole('button', { name: 'Tap to confirm' }).click()
  await count(page, 2)
  expect((await rows(page, 'blobs')).length).toBe(2)
})

test('make a camera with a LUT, use it, share it, and import it back', async ({ page }) => {
  await page.evaluate(() => { Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true }) })
  await nav(page, 'Collection')
  await page.getByRole('button', { name: 'Make a camera' }).click()
  const sheet = page.getByRole('dialog', { name: 'Make a camera' })
  await sheet.getByLabel('Camera name').fill('Evening walk')
  const rowsOf = ['LUT_3D_SIZE 2']; for (const b of [0, 1]) for (const g of [0, 1]) for (const r of [0, 1]) rowsOf.push(`${b} ${g} ${r}`)
  await sheet.getByTestId('cube').setInputFiles({ name: 'swap.cube', mimeType: 'text/plain', buffer: Buffer.from(rowsOf.join('\n')) })
  await expect(sheet.getByRole('radio', { name: 'swap' })).toBeChecked()
  await sheet.getByRole('slider', { name: 'Halation' }).fill('0.9')
  await sheet.getByRole('button', { name: 'Save camera' }).click()
  const detail = page.getByRole('dialog').filter({ hasText: 'How it answers light' })
  await expect(detail.getByRole('heading', { name: 'Evening walk' })).toBeVisible()
  const [c] = await rows(page, 'cameras')
  expect(c.fx.halation).toBeCloseTo(0.9, 1)
  expect(c.lutId).toBeTruthy()
  const [d] = await Promise.all([page.waitForEvent('download'), detail.getByRole('button', { name: 'Send file' }).click()])
  const file = await d.path()
  await detail.getByRole('button', { name: 'Shoot with this camera' }).click()
  await nav(page, 'Collection')
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Import a camera file' }).click()
  await (await chooser).setFiles(file!)
  await expect.poll(async () => (await rows(page, 'cameras')).length).toBe(2)
  expect((await rows(page, 'luts')).length).toBe(2)
})

test('bad files get a clear explanation and nothing is stored', async ({ page }) => {
  await nav(page, 'Gallery')
  await page.getByRole('region', { name: 'Gallery' }).getByTestId('import').setInputFiles({ name: 'x.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('not a picture') })
  await expect(page.getByRole('alert').filter({ hasText: 'could not be read' })).toBeVisible()
  expect(await rows(page)).toEqual([])
})

test('HEIC either opens or says what to do', async ({ page, browserName }) => {
  await nav(page, 'Gallery')
  await page.getByRole('region', { name: 'Gallery' }).getByTestId('import').setInputFiles('tests/fixtures/cat.heic')
  if (browserName === 'webkit') await count(page, 1)
  else await expect(page.getByRole('alert').filter({ hasText: 'cannot read HEIC' })).toBeVisible()
})

test('an imported video plays through the film look and exports with it', async ({ page, browserName }) => {
  await page.evaluate(() => { Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true }) })
  await bring(page, ['tests/fixtures/clip.mp4'])
  await card(page).first().click()
  await expect(page.getByRole('dialog', { name: 'Picture' }).getByLabel('Video')).toBeVisible()
  const can = await page.evaluate(() => typeof MediaRecorder !== 'undefined' && 'captureStream' in HTMLCanvasElement.prototype && ['video/mp4', 'video/webm'].some((t) => MediaRecorder.isTypeSupported(t)))
  test.skip(!can, `${browserName} here cannot record`)
  const [d] = await Promise.all([page.waitForEvent('download', { timeout: 25_000 }), page.getByRole('button', { name: 'Save', exact: true }).click()])
  expect(d.suggestedFilename()).toMatch(/\.(mp4|webm)$/)
  const file = readFileSync((await d.path())!)
  expect(file.length).toBeGreaterThan(50_000)
  await d.saveAs(`test-results/export-${browserName}.${d.suggestedFilename().split('.').pop()}`)
  if (!d.suggestedFilename().endsWith('mp4')) return // recorded WebM carries no length
  const secs = await page.evaluate((b64) => new Promise<number>((ok, no) => {
    const v = document.createElement('video')
    v.onloadedmetadata = () => ok(v.duration); v.onerror = () => no(new Error('The exported clip does not open'))
    v.src = URL.createObjectURL(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type: 'video/mp4' }))
  }), file.toString('base64'))
  expect(Math.abs(secs - 2)).toBeLessThan(0.3) // the source runs two seconds
})

test('is installable: manifest, icons, viewport and touch icon', async ({ page, request }) => {
  const href = await page.locator('link[rel=manifest]').getAttribute('href')
  const m = await (await request.get(href!)).json()
  expect(m).toMatchObject({ name: 'Grain', display: 'standalone', start_url: '/' })
  for (const i of m.icons) expect((await request.get(i.src)).headers()['content-type']).toBe('image/png')
  expect((await request.get('/icons/apple-touch-icon.png')).ok()).toBe(true)
  expect(await page.locator('meta[name=viewport]').getAttribute('content')).toContain('viewport-fit=cover')
  // Deprecated by Apple: on iOS 26 and later it blurs the header and shortens the page.
  expect(await page.locator('meta[content=black-translucent]').count()).toBe(0)
})

test('the deployed security policy blocks any upload to another address', async ({ page }) => {
  expect(await page.evaluate(() => fetch('https://example.com/', { method: 'POST', body: 'x' }).then(() => 'sent', () => 'blocked'))).toBe('blocked')
  const csp = (await page.request.get('/')).headers()['content-security-policy']
  expect(csp).toContain("connect-src 'self' blob: data:;")
})

test('sends nothing anywhere: every request stays on this site', async ({ page }) => {
  const out: string[] = []
  page.on('request', (r) => { if (!/^(blob|data):/.test(r.url()) && (new URL(r.url()).host !== 'localhost:4198' || r.method() !== 'GET')) out.push(r.method() + ' ' + r.url()) })
  await page.reload()
  await bring(page, [sample('garden')])
  await nav(page, 'Collection')
  await page.waitForTimeout(800)
  expect(out).toEqual([])
})

test('on its side, the studio still shows a usable picture and every tool', async ({ page }) => {
  await page.setViewportSize({ width: 812, height: 402 })
  await bring(page, [sample('portrait')])
  await card(page).first().click()
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  const studio = page.getByRole('region', { name: 'Studio editor' })
  await expect.poll(async () => (await studio.getByLabel('Picture being edited').boundingBox())?.height ?? 0).toBeGreaterThan(220)
  for (const t of ['Light', 'Effects', 'Lens', 'Frame', 'Crop', 'Film']) await studio.getByRole('tab', { name: t }).click()
  await expect(studio.getByRole('button', { name: 'Done' })).toBeInViewport()
})

test('controls have names and are large enough to touch', async ({ page }) => {
  await bring(page, [sample('garden')])
  const bad: string[] = []
  for (const s of ['Gallery', 'Camera', 'Collection', 'Studio'] as const) {
    if (s === 'Studio') { await nav(page, 'Gallery'); await card(page).first().click(); await page.getByRole('button', { name: 'Edit', exact: true }).click() }
    else if (s !== 'Gallery') await nav(page, s)
    await page.waitForTimeout(300)
    bad.push(...await page.evaluate((s) => [...document.querySelectorAll<HTMLElement>('button')].filter((b) => b.offsetParent && !b.closest('[inert]')).flatMap((b) => {
      const r = b.getBoundingClientRect()
      const name = b.getAttribute('aria-label') || b.textContent?.trim()
      return [...(name ? [] : [`${s}: unnamed ${b.outerHTML.slice(0, 80)}`]), ...(r.height < 35.5 || r.width < 35.5 ? [`${s}: ${name} is ${Math.round(r.width)}×${Math.round(r.height)}`] : [])]
    }), s))
  }
  expect(bad).toEqual([])
})

test('five films fit in one row without touching, and the chosen one is in view', async ({ page }) => {
  await nav(page, 'Collection')
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  await page.getByRole('searchbox').fill('Feature 35')
  await page.locator('.tile').first().click()
  const row = page.getByRole('radiogroup', { name: 'Film' }), films = row.getByRole('radio')
  await expect(films).toHaveCount(5)
  const boxes = await films.evaluateAll((l) => l.map((b) => ({ left: b.getBoundingClientRect().left, right: b.querySelector('span')!.getBoundingClientRect().right })))
  for (let i = 1; i < boxes.length; i++) expect(boxes[i].left).toBeGreaterThan(boxes[i - 1].right)
  await films.last().click()
  await expect(films.last()).toHaveAttribute('aria-checked', 'true')
  await expect(films.last()).toBeInViewport({ ratio: 0.99 })
})
