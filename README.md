# Grain

A film camera for iPhone that runs in the browser and installs to the Home Screen. 62 original cameras, photo and video, a studio, a gallery, and a camera builder. No account, no server, no purchases. Pictures never leave the device: the site's security policy blocks connections to anywhere else.

## Run

Needs Node 20 or later.

```bash
npm install
npm run dev
```

`npm run build` writes a static site to `dist`. `npm test` runs the unit tests. For the browser tests, run `npx playwright install chromium webkit` once, then `npm run test:e2e`. Ports 5199 and 4198 must be free.

## Deploy to Vercel

The Hobby tier is enough. `vercel.json` holds the build settings, caching and security headers.

- From a Git repository: import it at vercel.com/new and accept the defaults.
- From this folder: `npx vercel --prod`.

The camera only works over HTTPS (or on localhost), which Vercel provides.

## Install on iPhone

1. Open the site in Safari.
2. Tap Share. On iOS 27 it is behind the page menu beside the address.
3. Tap View More, then Add to Home Screen. Leave "Open as Web App" on.
4. Open Grain once while online and allow the camera. After that it works offline.

Install before you start taking pictures: those taken in Safari stay in Safari. Updates download in the background and wait for you to tap Restart.

## How it works

- `src/engine`: WebGL 2 passes in order: lens, glow, film (a 33³ colour table), tape, border and stamp. Grain and dust come from a stored seed, so a picture always develops the same way.
- `src/cameras`: every camera is data. Add one by adding an entry; `tests/unit/cameras.test.ts` rejects it if it is out of range or too close to another.
- `src/media`: camera, recording, import, export. The viewfinder has its own engine; everything else shares one "darkroom" that takes one job at a time to limit memory.
- `src/db`: originals and recipes in IndexedDB. Originals are never changed.

There is no worker or OffscreenCanvas. The work is on the GPU, and a second code path was not worth it.

`node scripts/icon.mjs` redraws the icons. After an intended change to the looks, refresh the references with `UPDATE_LOOKS=1 npm run test:e2e`.

## What has been checked

| | Unit tests | Chromium and WebKit on a Mac | iOS 27 Simulator | iPhone |
| --- | --- | --- | --- | --- |
| Cameras, colour, LUTs, recipes, storage | Yes | Yes | | |
| Photo capture, gallery, export to Photos | | Yes | Yes | No |
| Double, half, burst, timer, interruptions | | Chromium | | No |
| Video recording | | Chromium | Without sound | No |
| Imported video export | | Yes | Yes | No |
| HEIC import | | WebKit | Yes | No |
| Install, update, offline start and capture | | Offline | Yes | No |
| Landscape layout | | Yes | No | No |

Speed on an M4 Mac, **not an iPhone**:

| | Chromium | iOS 27 Simulator |
| --- | --- | --- |
| Develop 12 megapixels | 76 ms | 144 ms |
| Switch camera, uncached | 14 ms | 35 ms |
| App ready | 100 ms | 187 ms |
| Viewfinder | 28 fps | 30 fps |

Nothing has been run on a physical iPhone yet. [The checklist](docs/iphone-checklist.md) covers what to try. [Feature parity](docs/feature-parity.md) lists what a web app cannot do.

## Credits

Sample pictures: Pagoda by Daniel Buechele and Dahlia by vultilion, both CC BY 2.0, resized. Portrait by NASA and Night launch by SpaceX, public domain. Coffee by Rachel Michetti and Cat by Stefan van der Walt, CC0. Typefaces: National Park and VT323, SIL Open Font License. Film and camera names mentioned as inspiration belong to their owners; Grain is not connected with them.
