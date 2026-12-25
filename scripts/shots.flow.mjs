/** Walks the whole app. PART=a|b|c takes one third, so three can run side by side. */
export default async ({ p, snap, step }) => {
  const part = process.env.PART ?? 'abc'
  const go = (n) => p.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: n, exact: true }).click()
  const S = ['garden', 'lake', 'diner', 'street', 'night', 'portrait', 'square', 'city', 'picnic', 'flash'].map((s) => `public/samples/${s}.jpg`)
  const tap = (name, exact = true) => p.getByRole('button', { name, exact }).click()
  if (part.includes('a')) {
    await p.evaluate(() => { localStorage.clear() })
    await step('welcome', async () => { await p.context().clearPermissions(); await p.reload(); await snap('00-welcome', 1800); await p.context().grantPermissions(['camera', 'microphone']); await tap('Turn on the camera') })
    await snap('01-camera', 2500)
    await step('light', async () => { await tap('Light and colour'); const d = p.getByRole('slider', { name: /Exposure/ }); await d.focus(); for (let i = 0; i < 12; i++) await p.keyboard.press('ArrowRight'); await snap('02-camera-light'); for (let i = 0; i < 1; i++) await p.keyboard.press('0'); await tap('Close controls') })
    await step('gear', async () => { await tap('Accessories'); await p.getByRole('button', { name: /Mist/ }).click(); await snap('03-camera-gear'); await p.getByRole('button', { name: /Mist/ }).click(); await tap('Close controls') })
    await step('picker', async () => { await p.getByRole('button', { name: /Change camera/ }).click(); await snap('04-camera-picker') ; await p.getByRole('button', { name: /Change camera/ }).click() })
    await step('options', async () => { await tap('Camera options'); await snap('05-camera-options'); await tap('Close') })
    await step('video', async () => { await tap('Video'); await snap('06-camera-video', 1200); await tap('Photo') })
    await step('settings', async () => { await tap('Open gallery'); await snap('07-gallery-empty') })
  }
  if (part.includes('b')) {
    await step('coll', async () => { await p.getByRole('button', { name: /Change camera/ }).click(); await tap('More cameras'); await p.getByRole('radio', { name: 'Best' }).click(); await snap('10-collection', 2500); await tap('More cameras') })
    await step('scroll', async () => { await p.getByRole('radio', { name: 'Instant' }).click(); await snap('11-collection-instant', 1800); await p.getByRole('radio', { name: 'Disposable' }).click(); await snap('12-collection-disposable', 1800) })
    await step('detail', async () => { await p.locator('.tile').nth(1).click(); await snap('13-detail', 1800); await p.locator('.sheet .scroll').evaluate((e) => e.scrollTo(0, 660)); await snap('14-detail-2', 900); await p.locator('.sheet .scroll').evaluate((e) => e.scrollTo(0, 1500)); await snap('15-detail-3', 1200); await tap('Close') ; await p.waitForTimeout(500) })
    await step('creator', async () => { await tap('Make a camera'); await snap('16-creator', 1800); await p.locator('.sheet .scroll').evaluate((e) => e.scrollTo(0, 99999)); await snap('17-creator-2', 1500); await tap('Close') })
  }
  if (part.includes('c')) {
    await step('gallery', async () => { await tap('Open gallery'); await p.getByRole('region', { name: 'Gallery' }).getByTestId('import').setInputFiles(S); await snap('20-gallery', 5000) })
    await step('viewer', async () => { await p.locator('.cell').nth(1).click(); await p.waitForTimeout(500); await tap('Favourite'); await snap('21-viewer', 1500) })
    await step('edit', async () => { await tap('Edit'); await snap('22-studio', 2500) })
    await step('tabs', async () => { for (const t of ['Light', 'Effects', 'Lens', 'Frame', 'Crop']) { await p.getByRole('tab', { name: t }).click(); await snap('23-studio-' + t.toLowerCase()) } })
    await step('compare', async () => { await p.getByRole('tab', { name: 'Film' }).click(); await tap('More cameras'); await snap('24-compare', 2500); await tap('Close') })
    await step('select', async () => { await tap('Close without saving'); await p.waitForTimeout(400); await tap('Back to gallery').catch(() => {}); await tap('Select'); await p.locator('.cell').nth(0).click(); await p.locator('.cell').nth(3).click(); await snap('25-select'); await tap('Stop selecting') })
    await step('settings', async () => { await tap('Settings'); await snap('26-settings'); await tap('Add to Home Screen'); await snap('27-install', 900); await tap('Close') })
  }
}
