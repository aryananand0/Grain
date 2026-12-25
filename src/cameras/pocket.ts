import type { CameraProfile } from '../engine/types'
import { CITRUS } from './color-negative'

/** Pocket and studio cameras calibrated on measured colour: the same subject before and after, or known subjects such as cloud, sky and asphalt. */
export const POCKET: CameraProfile[] = [
  {
    id: 'regent35', name: 'Regent 35', family: '35mm', inspired: 'fixed-lens rangefinders of the 1970s', finds: 'd classic retro',
    note: 'The everyday classic. Bright and gentle, with olive greens, golden skin and paper-soft whites.',
    color: { ev: 0.623, contrast: [1.198, 1.109, 1.083], shift: [-0.12, 0, 0.08], toe: 2.999, shoulder: 2.069, purity: 0.75, sat: 0.915, satHigh: 0.797, satShadow: 1.119, density: 0.216, skin: 0.7, black: [0.039, 0.059, 0.032], white: [0.934, 0.934, 0.935], shadowTint: [300, 0.002], midTint: [108, 0.003], highTint: [2, 0.005], hues: { r: [0.9, 0.91, 0], o: [10.3, 0.95, -0.003], y: [1.3, 1.17, -0.01], c: [7.9, 1.02, 0.004], b: [1, 0.94, 0.005], p: [0.9, 1.02, -0.001] } },
    grain: { amount: 0.3, size: 1.05, color: 0.55, response: [1.1, 1, 0.5] }, optics: { vignette: 0.14, softEdge: 0.25, ca: 0.15, radius: 0.0012 }, fx: { halation: 0.1, bloom: 0.1, leak: 0.45, leakOdds: 0.05 },
    stamp: 'led-mdy', body: { shape: 'rangefinder', shell: '#d3d0c8', grip: '#1c1b1a', accent: '#c9a15a' }, suits: { light: 0.6, contrast: 0.45, color: 0.45, warmth: 0.2 },
  },
  {
    id: 'titan2', name: 'Titan 2', family: '35mm', inspired: 'titanium premium compacts of the 1990s', finds: 'ct2f contax t2',
    note: 'The fashion compact. Punchy flash contrast, muted colour and highlights that turn lilac.',
    color: { ev: 0.9, contrast: [1.536, 1.528, 1.39], shift: [0.123, 0, -0.051], toe: 2.378, shoulder: 2.06, purity: 0.75, sat: 0.791, satHigh: 0.973, satShadow: 1.007, density: 0.097, skin: 0.7, black: [0.073, 0.074, 0.059], white: [0.891, 0.892, 0.978], highTint: [324, 0.004], hues: { r: [4.1, 0.97, 0.003], o: [7.7, 0.82, 0.032], y: [-1.6, 1.01, -0.007], b: [1.7, 1, 0.007] } },
    grain: { amount: 0.46, size: 1.15, color: 0.6, response: [1.1, 1, 0.5] }, optics: { vignette: 0.14, sharp: 0.18, radius: 0.0011 }, fx: { halation: 0.08, bloom: 0.08, leak: 0.4, leakOdds: 0.05 },
    stamp: 'led-mdy', body: { shape: 'compact', shell: '#c9b697', grip: '#a08d70', accent: '#e2d7c1' }, suits: { light: 0.45, contrast: 0.6, color: 0.35, warmth: -0.1 },
  },
  {
    id: 'micro16', name: 'Micro 16', family: '35mm', inspired: 'subminiature cameras on 16 mm film', finds: 'nt16 spy minox',
    note: 'A camera the size of a lighter. Two films: one dense and green for daylight, one clean and pale for flash.',
    films: [
      { id: 'meadow', name: 'Meadow 100', note: 'For daylight. Deep, slide-like greens and blues with solid blacks.', can: ['#2f7d4a', '#e8e2d2'],
        color: { ev: -0.554, contrast: [1.103, 1.003, 1.205], shift: [-0.006, 0, 0.172], toe: 2.996, shoulder: 2.272, purity: 0.75, sat: 1.165, satHigh: 1.017, satShadow: 0.965, density: 0.267, skin: 0.7, black: [0.037, 0.036, 0.039], white: [0.986, 0.967, 0.897], hues: { r: [0.4, 1.04, 0.026], o: [-0.2, 0.99, 0.006], y: [-5.1, 1.04, -0.016], g: [-0.6, 1.02, 0.003], b: [2, 1.06, -0.031], p: [-6.3, 1.06, 0] } } },
      { id: 'soiree', name: 'Soirée 400', note: 'For flash and evenings. Clean black, pale porcelain skin and quiet colour.', can: ['#e8e2d2', '#7a3b8f'],
        color: { ev: 0.161, contrast: [1.38, 1.154, 1.082], shift: [0.011, 0, 0.108], toe: 2.329, shoulder: 2.174, purity: 0.75, sat: 0.79, satHigh: 0.962, satShadow: 1.089, density: 0.068, skin: 0.7, black: [0.034, 0.031, 0.027], white: [0.952, 0.947, 0.957], midTint: [241, 0.002], highTint: [33, 0.003], hues: { r: [-0.5, 0.75, 0.035], o: [-0.2, 0.89, 0.006], b: [1.7, 1.14, 0.004], p: [-1.2, 0.98, -0.003], m: [1.3, 0.94, -0.002] } }, grain: { amount: 0.24 } },
    ],
    color: { ev: -0.554, contrast: [1.103, 1.003, 1.205], shift: [-0.006, 0, 0.172], toe: 2.996, shoulder: 2.272, purity: 0.75, sat: 1.165, satHigh: 1.017, satShadow: 0.965, density: 0.267, skin: 0.7, black: [0.037, 0.036, 0.039], white: [0.986, 0.967, 0.897], hues: { r: [0.4, 1.04, 0.026], o: [-0.2, 0.99, 0.006], y: [-5.1, 1.04, -0.016], g: [-0.6, 1.02, 0.003], b: [2, 1.06, -0.031], p: [-6.3, 1.06, 0] } },
    grain: { amount: 0.4, size: 1.35, color: 0.55, response: [1.1, 1, 0.5] }, optics: { vignette: 0.36, softEdge: 0.4, ca: 0.25, radius: 0.0014 }, fx: { halation: 0.1, bloom: 0.08 },
    stamp: 'led-mdy', body: { shape: 'compact', shell: '#2b2d30', grip: '#15161a', accent: '#c8ccd0' }, suits: { light: 0.6, contrast: 0.55, color: 0.6, warmth: 0.1 },
  },
  {
    id: 'union400', name: 'Union 400', family: '35mm', inspired: 'understated consumer film of the early 2000s', finds: 'classic u',
    note: 'Holds back. Cool, slightly dusty colour and even contrast, for travel and overcast days.',
    color: { ev: -0.344, contrast: [1.08, 1.09, 1.04], shift: [-0.062, 0, -0.093], toe: 2.822, shoulder: 2.36, purity: 0.75, sat: 1.086, satHigh: 1.01, satShadow: 1.089, density: 0.276, skin: 0.7, black: [0.052, 0.065, 0.083], white: [0.961, 0.96, 0.99], hues: { r: [0.6, 0.83, 0.006], o: [1.2, 1.1, 0.005], y: [-1.5, 1.22, 0.009], g: [-5.8, 0.81, 0.012], c: [3.1, 1.07, -0.006], b: [3.3, 0.97, -0.04] } },
    grain: { amount: 0.34, size: 1.1, color: 0.5, response: [1.1, 1, 0.5] }, optics: { vignette: 0.2, softEdge: 0.25, radius: 0.0012 }, fx: { halation: 0.08, bloom: 0.06, leak: 0.4, leakOdds: 0.05 },
    stamp: 'led-mdy', body: { shape: 'compact', shell: '#4e5a66', grip: '#2a3037', accent: '#b9c2c9' }, suits: { light: 0.55, contrast: 0.4, color: 0.35, warmth: -0.2 },
  },
  {
    id: 'bluebell35', name: 'Bluebell 35', family: '35mm', inspired: 'plastic point-and-shoots of the 1990s', finds: 'cpm35 pale blue',
    note: 'Pale and airy. Shadows open into blue, asphalt turns silver and skies go powder.',
    color: { ev: 0.303, contrast: [1.335, 1.399, 1.427], shift: [-0.09, 0, -0.139], toe: 3.25, shoulder: 1.695, purity: 0.75, sat: 1.125, satHigh: 1.017, satShadow: 1.126, density: 0.276, skin: 0.7, black: [0.048, 0.09, 0.152], white: [0.971, 0.974, 0.971], midTint: [63, 0.004], hues: { r: [2.5, 0.82, -0.005], o: [0.5, 1.12, -0.025], y: [0.1, 0.91, 0.01], g: [-5.3, 1.17, 0.024], c: [4.5, 0.99, 0.003], b: [4.5, 1, -0.026] } },
    grain: { amount: 0.36, size: 1.2, color: 0.6, response: [1.1, 1, 0.5] }, optics: { vignette: 0.12, soft: 0.08, softEdge: 0.4, ca: 0.25, radius: 0.0014 }, fx: { halation: 0.08, bloom: 0.16, leak: 0.45, leakOdds: 0.08 },
    stamp: 'dots', body: { shape: 'compact', shell: '#a9c6dc', grip: '#e9eef1', accent: '#f0c14b' }, suits: { light: 0.7, contrast: 0.35, color: 0.4, warmth: -0.4 },
  },
  {
    id: 'dash24', name: 'Dash 24', family: 'disposable', inspired: 'late single-use cameras with 400-speed film', finds: 'dqs disposable camera',
    note: 'The newer kind of disposable. Hard contrast, clean black, bold reds and whites with a trace of pink.',
    color: { ev: -0.31, contrast: [1.123, 1.065, 1.176], shift: [0.004, 0, 0.042], toe: 2.159, shoulder: 3.346, purity: 0.75, sat: 1.138, satHigh: 1.013, satShadow: 0.968, density: 0.046, skin: 0.7, black: [0, 0.011, 0.019], white: [1, 0.955, 0.968], shadowTint: [75, 0.002], midTint: [185, 0.003], highTint: [7, 0.003], hues: { r: [-3.4, 1.1, 0.025], o: [-0.5, 1.05, 0.005], y: [1.1, 0.99, 0.002], g: [6, 0.93, 0.012], b: [-1, 0.96, -0.03], p: [0.4, 1.04, 0.006] } },
    grain: { amount: 0.4, size: 1.2, color: 0.6, response: [1.25, 1, 0.5] }, optics: { vignette: 0.3, softEdge: 0.45, ca: 0.35, distort: 0.05, radius: 0.0014 }, fx: { halation: 0.12, bloom: 0.08, leak: 0.5, leakOdds: 0.08 },
    stamp: 'led-mdy', body: { shape: 'disposable', shell: '#d63a34', grip: '#1c1c1e', accent: '#f4f0e6' }, suits: { light: 0.55, contrast: 0.6, color: 0.6, warmth: 0.1 },
  },
  {
    id: 'vesna88', name: 'Vesna 88', family: 'slide', inspired: 'Soviet medium-format cameras', finds: 'kv88 kiev 88',
    note: 'Cold and cinematic. Every blue leans to cyan, against black that stays black.',
    color: { ev: -0.272, contrast: [0.938, 0.979, 0.943], shift: [-0.22, 0, 0.088], toe: 2.464, shoulder: 2.64, purity: 0.75, sat: 1.116, satHigh: 0.988, satShadow: 0.968, density: 0.461, skin: 0.7, black: [0.009, 0.029, 0.048], white: [1, 0.995, 0.942], shadowTint: [55, 0.003], midTint: [204, 0.005], highTint: [298, 0.006], hues: { r: [-1.8, 0.89, 0.032], o: [-0.4, 1.06, 0.018], y: [0.9, 0.97, 0.003], g: [5.5, 0.84, 0.012], c: [-7.1, 1.32, -0.007], b: [-2.9, 0.88, -0.05] } },
    grain: { amount: 0.26, size: 1, color: 0.5, response: [1.1, 1, 0.5] }, optics: { vignette: 0.24, softEdge: 0.2, radius: 0.0012 }, fx: { halation: 0.1, bloom: 0.08 },
    frame: 'sprockets', aspect: '1:1', body: { shape: 'medium', shell: '#3a4a4c', grip: '#1b2122', accent: '#5fc3cf' }, suits: { light: 0.6, contrast: 0.6, color: 0.5, warmth: -0.6 },
  },
  {
    id: 'quadrat6', name: 'Quadrat 6', family: 'slide', inspired: '6×6 studio cameras', finds: 's classic hasselblad square',
    note: 'Square, deep and exact. Petrol skies, warm whites and almost no grain, inside a black border.',
    color: { ev: -0.611, contrast: [1.197, 1.045, 1.069], shift: [0.079, 0, 0.224], toe: 1.734, shoulder: 2.753, purity: 0.75, sat: 1.068, satHigh: 1.015, satShadow: 1.082, density: 0.7, skin: 0.7, black: [0.033, 0.028, 0.03], white: [1, 0.976, 0.883], shadowTint: [139, 0.003], midTint: [174, 0.002], highTint: [248, 0.007], hues: { r: [-0, 0.89, 0.04], o: [0, 0.78, -0.001], y: [1.1, 0.99, 0.006], g: [2.9, 1.02, 0.018], b: [-10.5, 1.43, -0.05], p: [-1.2, 0.99, 0], m: [-4.5, 0.97, 0.006] } },
    grain: { amount: 0.12, size: 0.7, color: 0.5, response: [1.1, 1, 0.5] }, optics: { vignette: 0.1, sharp: 0.2, radius: 0.001 }, fx: { halation: 0.06, bloom: 0.06 },
    frame: 'roll', aspect: '1:1', body: { shape: 'medium', shell: '#b9b6ae', grip: '#1f1e1d', accent: '#d8d4ca' }, suits: { light: 0.6, contrast: 0.6, color: 0.55, warmth: 0.1 },
  },
  {
    id: 'sprocket35', name: 'Sprocket 35', family: 'experimental', inspired: 'panoramas exposed over the sprocket holes', finds: '135 sr sprocket rocket',
    note: 'A wide strip that runs right over the holes. Teal skies, mustard clouds and heavy corners.',
    color: { ev: -0.9, contrast: [1.183, 1.039, 1.271], shift: [-0.029, 0, 0.242], toe: 1.246, shoulder: 2.746, purity: 0.75, sat: 1.26, satHigh: 0.997, satShadow: 1.072, density: 0.695, skin: 0.7, black: [0.064, 0.068, 0.073], white: [0.995, 0.981, 0.8], shadowTint: [50, 0.002], midTint: [266, 0.004], highTint: [224, 0.005], hues: { r: [3.9, 0.76, 0.04], o: [-1, 0.99, 0.017], y: [0, 0.97, 0], g: [1.1, 0.87, 0.005], b: [-5.3, 1.35, -0.05], p: [-0.3, 1.1, -0.004] } },
    grain: { amount: 0.44, size: 1.3, color: 0.6, response: [1.1, 1, 0.5] }, optics: { vignette: 0.5, softEdge: 0.7, ca: 0.5, distort: 0.1, radius: 0.002 }, fx: { halation: 0.16, bloom: 0.12, leak: 0.6, leakOdds: 0.2 },
    frame: 'sprockets', aspect: '5:2', body: { shape: 'toy', shell: '#2d6f78', grip: '#1b1b1d', accent: '#f0b43c' }, suits: { light: 0.65, contrast: 0.55, color: 0.5, warmth: -0.2 },
  },
  {
    id: 'vesna80', name: 'Vesna 80', family: 'slide', inspired: 'medium-format cameras with an 80 mm portrait lens', finds: 'kv80 kiev 80 c400',
    note: 'The gentle sister of Vesna 88. The same cool air with soft contrast, open aqua shadows and powder-blue skies.',
    films: [
      { id: 'volga', name: 'Volga 160', note: 'The house film. Cool, soft and quiet.', can: ['#5fa7ad', '#e9e2d0'], color: { ev: 0.28, contrast: [0.85, 0.88, 0.88], shift: [-0.2, 0.02, 0.08], toe: 1.5, shoulder: 1.7, sat: 0.92, satHigh: 0.9, density: 0.26, skin: 0.7, black: [0.04, 0.078, 0.096], white: [0.95, 0.985, 0.988], hues: { r: [0, 0.96, 0.015], o: [2, 1.02, 0.01], y: [-2, 0.92, 0], g: [12, 0.78, 0.01], c: [-5, 1.12, 0], b: [-9, 0.9, -0.015] }, shadowTint: [205, 0.018], midTint: [208, 0.011], highTint: [60, 0.004] } },
      CITRUS,
    ],
    color: { ev: 0.28, contrast: [0.85, 0.88, 0.88], shift: [-0.2, 0.02, 0.08], toe: 1.5, shoulder: 1.7, sat: 0.92, satHigh: 0.9, density: 0.26, skin: 0.7, black: [0.04, 0.078, 0.096], white: [0.95, 0.985, 0.988], hues: { r: [0, 0.96, 0.015], o: [2, 1.02, 0.01], y: [-2, 0.92, 0], g: [12, 0.78, 0.01], c: [-5, 1.12, 0], b: [-9, 0.9, -0.015] }, shadowTint: [205, 0.018], midTint: [208, 0.011], highTint: [60, 0.004] },
    grain: { amount: 0.14, size: 0.8, color: 0.5, response: [1.1, 1, 0.5] }, optics: { vignette: 0.16, softEdge: 0.35, radius: 0.0014 }, fx: { halation: 0.12, bloom: 0.2, diffuse: 0.06 },
    frame: 'roll', aspect: '3:4', body: { shape: 'medium', shell: '#7d8f86', grip: '#23211f', accent: '#e4ddcb' }, suits: { light: 0.55, contrast: 0.45, color: 0.4, warmth: -0.3 },
  },
  {
    id: 'ribbon35', name: 'Ribbon 35', family: 'experimental', inspired: 'wide-gate panoramas exposed over the sprocket holes', finds: 'srx 135 sr c400 panorama',
    note: 'The refined panorama. The strip still runs over the holes, with a sharper lens, truer colour and calmer corners.',
    films: [
      { id: 'traverse', name: 'Traverse 200', note: 'The house film. Rich and true, with deep blue skies.', can: ['#c8472f', '#1f2a44'], color: { ev: -0.12, contrast: [1.12, 1.06, 1.08], shift: [0, 0, 0.06], toe: 1.6, shoulder: 2, sat: 1.06, satHigh: 0.95, density: 0.38, skin: 0.7, black: [0.034, 0.04, 0.052], white: [0.99, 0.98, 0.925], hues: { r: [2, 1.02, 0.01], o: [0, 1.06, 0.01], y: [-2, 1, 0], g: [2, 0.86, 0], c: [-3, 1.06, 0], b: [-4, 1.08, -0.03] }, shadowTint: [230, 0.01], highTint: [75, 0.01] } },
      CITRUS,
    ],
    color: { ev: -0.12, contrast: [1.12, 1.06, 1.08], shift: [0, 0, 0.06], toe: 1.6, shoulder: 2, sat: 1.06, satHigh: 0.95, density: 0.38, skin: 0.7, black: [0.034, 0.04, 0.052], white: [0.99, 0.98, 0.925], hues: { r: [2, 1.02, 0.01], o: [0, 1.06, 0.01], y: [-2, 1, 0], g: [2, 0.86, 0], c: [-3, 1.06, 0], b: [-4, 1.08, -0.03] }, shadowTint: [230, 0.01], highTint: [75, 0.01] },
    grain: { amount: 0.26, size: 1, color: 0.55, response: [1.1, 1, 0.5] }, optics: { vignette: 0.24, softEdge: 0.3, ca: 0.15, radius: 0.0013 }, fx: { halation: 0.12, bloom: 0.08, leak: 0.5, leakOdds: 0.08 },
    frame: 'sprockets', aspect: '5:2', body: { shape: 'toy', shell: '#26282c', grip: '#111214', accent: '#d8543a' }, suits: { light: 0.6, contrast: 0.55, color: 0.55, warmth: 0 },
  },
]
