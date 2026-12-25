# Feature parity

What Dazz Cam documents on its [App Store page](https://apps.apple.com/us/app/id1422471180), and what a web app on iPhone can do about it. Grain copies none of its code, artwork, presets or names. Researched December 2026.

| Feature | In Grain | How, or why not |
| --- | --- | --- |
| Film, instant, disposable, toy, CCD, 8/16 mm and tape looks | Yes | 70 original cameras plus 10 house recipes, rendered in WebGL 2 |
| Live preview with the look applied | Yes | Same shaders for preview, photo and video |
| Keep the negative and develop it again | Yes | The original is always kept; edits are stored as a recipe |
| Double exposure, half frame, photo booth, burst, timer | Yes | |
| 3D wiggle | Alternative | Frames are taken in quick succession while you move the phone. A web app cannot fire two lenses at once |
| Video with the look baked in | Yes | Records the rendered canvas as MP4 in Safari |
| Import photos and videos | Yes | iOS photo picker. HEIC opens where the browser can decode it, which Safari does |
| Warmth, tint, grids, level, date stamps, borders, ratios | Yes | |
| Exposure | Alternative | Changed in processing and labelled that way |
| Star, prism, mist, fisheye, coloured flash | Simulated | Labelled as simulated. Fisheye bends the picture; it cannot widen the view |
| ND filter | No | It is a longer shutter in disguise, and Safari does not expose the shutter |
| Flash | Alternative | Torch where Safari offers it, screen flash for selfies |
| 2× and 3× | Alternative | Hardware zoom when offered, otherwise digital and labelled so. Separate lenses appear only if Safari lists them |
| ISO, shutter speed, manual focus | Not possible | Safari documents no control for these, so Grain shows none |
| Optical stabilisation switch | Not possible | iOS decides |
| Save to Photos automatically | Not possible | Use the share sheet, then Save Image. It needs a tap every time |
| Lock Screen control, widget, Camera Control button | Not possible | Native apps only |
| RAW, 48 MP, Portrait depth, Live Photos | Not possible | Not available to web pages |

Beyond parity: cameras you build yourself, `.cube` LUT import, comparing several cameras on one picture, batch editing, sharing recipes as files, and no purchases.

## iPhone browser limits that shaped the design

- **Camera permission can be asked again** at each launch, and route changes ask again in installed apps ([215884](https://bugs.webkit.org/show_bug.cgi?id=215884)). Grain is a single page for that reason.
- **A second camera stream silences the first** ([179363](https://bugs.webkit.org/show_bug.cgi?id=179363)). Grain keeps one 4:3 stream for every mode.
- **Storage can be cleared by the system** ([storage policy](https://webkit.org/blog/14403/updates-to-storage-policy/)). Grain asks for protected storage, and says plainly that it is not a backup.
- **The browser and the installed app have separate storage.** Pictures do not move across.
- **`black-translucent` status bars are deprecated by Apple** ([317153](https://bugs.webkit.org/show_bug.cgi?id=317153), as quoted in [this write-up](https://github.com/rexdotsh/ios-pwa-top-blur)). With it, iOS 27 blurred Grain's header and shortened the page.
- **Safari's encoder overshoots the requested bitrate**, 2.7 times in desktop WebKit here. Grain measures each clip and corrects the next one.
- **Video effects are applied in real time**, so exporting an imported clip takes as long as the clip.
