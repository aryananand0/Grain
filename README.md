<img src="docs/images/hero.jpg" alt="Grain: the camera, the collection and the studio">

# Grain

Grain is a film camera for iPhone that runs in the browser and installs to the Home Screen. It has 85 cameras, from portrait film and disposables to instant prints, cinema stock and worn VHS tape, plus 10 house recipes built on them. You see the look live in the viewfinder, and you can change your mind afterwards, because the original is always kept.

There is no account, no server and no purchase. Every picture and video is processed on the phone and stays there.

**Status:** built for iPhone and tested on a Mac and in the iOS Simulator. It has not been tested on a physical iPhone yet. [What has been checked](docs/testing.md)

## See it work

<img src="docs/images/demo.webp" width="300" alt="Switching between four cameras, taking a picture, then opening it in the gallery and the studio">

A recording of the app in Chromium, with a sample photograph standing in for the camera.

## What it does

### Shoot

Photo, video, double exposure, half frame, four-picture action, photo booth, 3D wiggle, burst and timer. Some cameras take more than one film, and each remembers its film and how often light leaks in. Controls open under the viewfinder, so the picture never moves.

<table>
  <tr>
    <td width="33%" valign="top"><img src="docs/images/camera.jpg" alt="Viewfinder with the Porto 400 loaded"><br>Live viewfinder</td>
    <td width="33%" valign="top"><img src="docs/images/light.jpg" alt="Exposure dial under the viewfinder"><br>Exposure, warmth and tint</td>
    <td width="33%" valign="top"><img src="docs/images/video.jpg" alt="Video mode"><br>Video with the look recorded in</td>
  </tr>
</table>

### Choose or build a camera

The best cameras come first, disposables among them, and More opens all 95. Every camera shows a real photograph developed by it, next to its own portrait. Build your own from any of them, or import a `.cube` colour table.

<table>
  <tr>
    <td width="33%" valign="top"><img src="docs/images/collection.jpg" alt="The best cameras"><br>The best cameras</td>
    <td width="33%" valign="top"><img src="docs/images/detail.jpg" alt="One camera, with before and after"><br>Before and after</td>
    <td width="33%" valign="top"><img src="docs/images/creator.jpg" alt="Making a camera"><br>Your own camera</td>
  </tr>
</table>

### Edit

Swap the camera, light, effects, lens, frame or crop at any time. You can also try one picture on every camera, edit several at once, and share a look as a file.

<table>
  <tr>
    <td width="33%" valign="top"><img src="docs/images/gallery.jpg" alt="The gallery"><br>Gallery</td>
    <td width="33%" valign="top"><img src="docs/images/studio.jpg" alt="Editing a picture in the studio"><br>Studio</td>
    <td width="33%" valign="top"><img src="docs/images/compare.jpg" alt="One picture through many cameras"><br>One picture, every camera</td>
  </tr>
</table>

## The looks

<img src="docs/images/looks.jpg" alt="Eight photographs developed by eight different cameras">

Coming from Dazz Cam? Search for the camera you know, such as D Exp or FQS. [How each one compares](docs/feature-parity.md)

<details>
<summary>All 95 cameras and recipes</summary>
<br>
<img src="docs/images/cameras.jpg" alt="Portraits of all 95 cameras and recipes with their names">
</details>

The camera portraits are original 3D models, built and rendered by code in [`scripts/art`](scripts/art).

## How it works

A camera is not a filter laid over a photo. It is a short description of a lens, a film and its flaws, and the graphics processor works through it in the order light would:

<img src="docs/images/stages.jpg" alt="The same detail as the original, then with lens and glow, then film colour, then grain">

```mermaid
flowchart LR
  A[Camera or imported picture] --> B[Lens]
  B --> C[Glow around lights]
  C --> D[Film colour and grain]
  D --> E[Tape, for video cameras]
  E --> F[Border and date stamp]
  F --> G[Viewfinder, photo or video]
```

- **One engine for everything.** The viewfinder, thumbnails, exports and video all use the same WebGL 2 shaders, so the picture you save matches the one you saw.
- **Film as numbers.** Each film is a set of tone curves, layer sensitivities and hue shifts, worked out once into a 33 × 33 × 33 colour table. Some were tuned until they matched before and after photographs that people had published, and the [comparison](docs/feature-parity.md) says how close each one came. No code, colour table or artwork was taken from another app.
- **Nothing is destroyed.** The gallery stores your original and a small recipe. Grain and dust come from a stored seed, so a picture develops the same way every time.
- **Private by construction.** The site's [security policy](vercel.json) blocks connections to any other server. Pictures live in the browser's storage on the phone.
- **Honest controls.** Safari does not give web pages ISO, shutter speed or focus, so Grain does not show them. [What a web app cannot do](docs/feature-parity.md)

## Install on iPhone

1. Open the site in Safari.
2. Tap Share. On iOS 26 with the compact address bar it is behind the "…" button; on iOS 27 it is in the page menu beside the address.
3. Tap Add to Home Screen, behind View More if you do not see it. Leave "Open as Web App" on.
4. Open Grain once while online and allow the camera. After that it works offline.

Install before you start taking pictures, because pictures taken in Safari do not move to the installed app. The phone's storage is not a backup, so save the pictures that matter to Photos.

## Run it yourself

You need Node 22.12 or later.

```bash
npm install
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts a development server |
| `npm run build` | Checks types and writes the static site to `dist` |
| `npm run preview` | Serves the built site |
| `npm test` | Runs the unit tests |
| `npm run test:e2e` | Runs the browser tests, see [testing](docs/testing.md) |

The camera needs HTTPS or localhost. To host it on Vercel, import the repository at [vercel.com/new](https://vercel.com/new) and accept the defaults. The free tier is enough, and `vercel.json` holds the settings.

### Where things are

| Folder | What is in it |
| --- | --- |
| `src/engine` | Shaders, film model, colour tables and recipes |
| `src/cameras` | Every camera, as data. Add an entry to add a camera |
| `src/media` | Camera access, recording, import and export |
| `src/db` | Originals and recipes in IndexedDB |
| `src/screens`, `src/ui` | The interface |
| `scripts` | Makes the icons, portraits, screenshots and the pictures on this page |

Built with React, TypeScript, Vite, WebGL 2, Zustand, Dexie and Motion.

## Credits

**Photographs.** All CC0, from Wikimedia Commons: "Stockholm man with headphones" by Yingchou Han, "Girl with Afro 2" by William Stitt, "Woman eating at counter" by Guillaume Bolduc, "Kimono-clad woman with flowers in hair" by Alexandre Chambon, "Vintage Havanna" by David Braud, "Kayaks on a mountain lake" by Matheus Bandoch, "Storefronts at night" by Mac Glassford, "Taxi car in an urban area of Tsim Sha Tsui" by Dan Riñon, "Facade view of buildings" by Marius Badstuber, and "Beach Picnic" by Scott Webb. The comparison sheets use more CC0 photographs, credited [beside them](docs/feature-parity.md#sources). The tests also use a cat by Stefan van der Walt (CC0) and a portrait by NASA (public domain).

**Typefaces.** Archivo and VT323, SIL Open Font License.

**Names.** Film and camera names mentioned as inspiration belong to their owners. Grain is not connected with or endorsed by them.

## Licence

[MIT](LICENSE). The photographs and typefaces listed under Credits keep their own licences.
