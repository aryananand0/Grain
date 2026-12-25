import { defineConfig } from '@playwright/test'

const phone = { viewport: { width: 402, height: 874 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }
const gpu = ['--use-angle=metal', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader']
const camera = ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${import.meta.dirname}/tests/fixtures/feed.mjpeg`]
// Without a real output device the timing of exported video does not depend on this computer's headphones.
const sound = ['--disable-audio-output']
const chrome = { browserName: 'chromium' as const, launchOptions: { args: [...gpu, ...camera, ...sound] } }

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 45_000,
  fullyParallel: true,
  workers: 4,
  reporter: [['list']],
  // The engine is tested from source; the app is tested as the production build a phone would install.
  webServer: [
    { command: 'npx vite --port 5199 --strictPort', url: 'http://localhost:5199/tests/lab.html', reuseExistingServer: false },
    { command: 'npx vite build --outDir dist-test --logLevel error && npx vite preview --outDir dist-test --port 4198 --strictPort', url: 'http://localhost:4198/', reuseExistingServer: false, timeout: 90_000 },
  ],
  projects: [
    { name: 'engine-webkit', testMatch: 'engine.spec.ts', use: { browserName: 'webkit', baseURL: 'http://localhost:5199' } },
    { name: 'engine-chromium', testMatch: 'engine.spec.ts', use: { ...chrome, baseURL: 'http://localhost:5199' } },
    { name: 'camera-chromium', testMatch: 'camera.spec.ts', use: { ...chrome, ...phone, baseURL: 'http://localhost:4198' } },
    { name: 'app-chromium', testMatch: 'app.spec.ts', use: { ...chrome, ...phone, baseURL: 'http://localhost:4198' } },
    { name: 'app-webkit', testMatch: 'app.spec.ts', use: { browserName: 'webkit', ...phone, baseURL: 'http://localhost:4198' } },
  ],
})
