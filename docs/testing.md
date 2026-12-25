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
| Double, half, action, burst, timer, interruptions | | Chromium | | No |
| Video recording | | Chromium | 27.0, older build, without sound | No |
| Imported video export, export to Photos | | Yes | 27.0, older build | No |
| HEIC import | | WebKit | 27.0, older build | No |
| Landscape layout | | Chromium | No | No |

No iOS 26 simulator was available, and nothing has been run on a physical iPhone. [The checklist](iphone-checklist.md) covers what to try on an iPhone 15 Pro. [Feature parity](feature-parity.md) lists what a web app cannot do.

Speed on an M4 Mac in Chromium, **not an iPhone**, median of three runs of the previous version and this one:

| | Previous version | Now |
| --- | --- | --- |
| Develop 12 megapixels | 75 ms | 72 ms |
| Switch camera, uncached | 16 ms | 13 ms |
| Viewfinder | 30 fps | 30 fps |
| First live picture | 139 ms | 154 ms |
| First live picture, processor slowed 4 times | 373 ms | 360 ms |
| Main thread blocked in the first 2.5 s, slowed 4 times | 370 ms | 160 ms |
| Memory held by scripts | 20 MB | 21 MB |

The first visit downloads about 6 MB in the background for offline use, mostly camera portraits and sample photographs.

## Updates and stored pictures

Checked in Chromium by installing the previous production build, taking a picture, making a camera, and then putting this build in its place:

- The old version keeps running until Restart is pressed. If it was dismissed, the waiting version goes in the next time the app starts.
- The picture, its original, its recipe, the made camera, favourites and the chosen camera all survive unchanged.
- Thumbnails are drawn again with the new look, and the old version's files leave the cache.
- It then starts with no network.

A saved picture keeps its recipe, so one taken on a camera that was retuned develops with the new colours. The original is never altered, and files already saved to Photos do not change.

## Previews and exports

Thumbnail, finder-sized and full-size renders of six cameras were compared block by block in Chromium and WebKit. At 900 pixels and above they differ by at most 0.5 of 255. At 200 pixels the average difference is 1 to 2, from grain and sharpening that small pictures cannot hold. A Display P3 photograph and its sRGB copy develop alike in both.

## Judging the looks

```bash
node scripts/bench.mjs <folder of photographs> <output folder> --ids overdue400,overdue400:dune100,festa27
```

This develops each photograph through the real engine, for looking at. Results and references are in [the comparison with Dazz Cam](feature-parity.md).
