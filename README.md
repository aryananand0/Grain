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
2. Tap Share. On iOS 26 with the compact address bar it is behind the "…" button; on iOS 27 it is in the page menu beside the address.
3. Tap Add to Home Screen, behind View More if you do not see it. Leave "Open as Web App" on.
4. Open Grain once while online and allow the camera. After that it works offline.

Install before you start taking pictures: those taken in Safari stay in Safari. Updates download in the background and wait for you to tap Restart.

## How it works

- `src/engine`: WebGL 2 passes in order: lens, glow, film (a 33³ colour table), tape, border and stamp. Grain and dust come from a stored seed, so a picture always develops the same way.
- `src/cameras`: every camera is data. Add one by adding an entry; `tests/unit/cameras.test.ts` rejects it if it is out of range or too close to another.
- `src/media`: camera, recording, import, export. The viewfinder has its own engine; everything else shares one "darkroom" that takes one job at a time to limit memory.
- `src/db`: originals and recipes in IndexedDB. Originals are never changed.

There is no worker or OffscreenCanvas. The work is on the GPU, and a second code path was not worth it.

`node scripts/icon.mjs` redraws the icons and `node scripts/launch.mjs` the black launch pictures. The camera portraits in `public/cameras` are original 3D models: `scripts/art` builds and path-traces them (its header lists the three packages it needs; the app itself does not use them), and `scripts/art/pack.sh` shrinks the result. `scripts/shots.mjs` photographs every screen. After an intended change to the looks, refresh the references with `UPDATE_LOOKS=1 npm run test:e2e`.

## Design

Grey is neutral and photographs own the colour. The one accent, the orange of a developed negative, marks a value you changed. There is no tab bar: gallery, shutter and loaded camera stay in the same three places on every main screen. [Before and after](docs/screens/before-after.jpg), [all screens](docs/screens/screens.jpg), [all cameras](docs/screens/cameras.jpg).

## What has been checked

| | Unit tests | Chromium and WebKit on a Mac | iOS Simulator | iPhone |
| --- | --- | --- | --- | --- |
| Cameras, colour, LUTs, recipes, storage | Yes | Yes | | No |
| Layout at iPhone 15 Pro size, 393 × 793 | | Chromium | 18.2 in Safari | No |
| First run, camera permission, live finder, photo | | Yes | 27.0 | No |
| Install, offline start, update notice | | Offline | 27.0 | No |
| Double, half, burst, timer, interruptions | | Chromium | | No |
| Video recording | | Chromium | 27.0, older build, without sound | No |
| Imported video export, export to Photos | | Yes | 27.0, older build | No |
| HEIC import | | WebKit | 27.0, older build | No |
| Landscape layout | | Chromium | No | No |

No iOS 26 simulator was available, and nothing has been run on a physical iPhone. [The checklist](docs/iphone-checklist.md) covers what to try on an iPhone 15 Pro. [Feature parity](docs/feature-parity.md) lists what a web app cannot do.

Speed on an M4 Mac in Chromium, **not an iPhone**, median of three to five runs of the first version and this one:

| | First version | Now |
| --- | --- | --- |
| Develop 12 megapixels | 76 ms | 74 ms |
| Switch camera, uncached | 14 ms | 16 ms |
| Viewfinder | 30 fps | 30 fps |
| First live picture | 161 ms | 145 ms |
| First live picture, processor slowed 4 times | 387 ms | 329 ms |
| Main thread blocked in the first 2.5 s, slowed 4 times | 110 to 212 ms | about 270 ms |
| Time lost to slow frames, 3 s of scrolling the cameras | 313 ms | 240 ms |
| Memory held by scripts | 28 MB | 25 MB |

The first visit now downloads about 5 MB in the background for offline use, mostly camera portraits and sample photographs.

## Credits

Sample photographs, all CC0, from Wikimedia Commons: "Stockholm man with headphones" by Yingchou Han, "Girl with Afro 2" by William Stitt, "Woman eating at counter" by Guillaume Bolduc, "Kimono-clad woman with flowers in hair" by Alexandre Chambon, "Vintage Havanna" by David Braud, "Kayaks on a mountain lake" by Matheus Bandoch, "Storefronts at night" by Mac Glassford, "Taxi car in an urban area of Tsim Sha Tsui" by Dan Riñon, "Facade view of buildings" by Marius Badstuber, "Beach Picnic" by Scott Webb. Typefaces: Archivo and VT323, SIL Open Font License. Film and camera names mentioned as inspiration belong to their owners; Grain is not connected with them.
