# Testing

```bash
npm test                                  # unit tests
npx playwright install chromium webkit    # once
npm run test:e2e                          # browser tests, needs ports 5199 and 4198
```

The browser tests drive the production build with a fake camera, and compare every camera's colours with stored references in Chromium and WebKit. The references were made on a Mac with Metal graphics, so another graphics driver may differ. After an intended change to the looks, refresh them with `UPDATE_LOOKS=1 npm run test:e2e`.

Known behaviour: in Chromium with Bluetooth headphones connected, an exported clip can run about 0.4 seconds longer than its source. WebKit, which iPhone uses, exported the right length with the same headphones. The tests run Chromium without a sound device so the result does not depend on the computer.

GitHub Actions runs the type check, unit tests and build. It does not run the browser tests.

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

No iOS 26 simulator was available, and nothing has been run on a physical iPhone. [The checklist](iphone-checklist.md) covers what to try on an iPhone 15 Pro. [Feature parity](feature-parity.md) lists what a web app cannot do.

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
