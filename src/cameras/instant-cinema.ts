import type { CameraProfile } from '../engine/types'

export const INSTANT: CameraProfile[] = [
  {
    id: 'square600', name: 'Square 600', family: 'instant', inspired: 'Polaroid 600 film',
    note: 'Creamy whites, blue-green shadows and colours that settle a little short of real.',
    color: { ev: 0.2, contrast: [0.98, 0.92, 0.84], shift: [0.02, 0.04, -0.06], toe: 1.35, shoulder: 1.6, sat: 0.8, satHigh: 0.86, density: 0.14, black: [0.062, 0.095, 0.112], white: [0.985, 0.965, 0.895],
      hues: { r: [6, 1.08, 0], y: [-6, 0.92, 0], g: [10, 0.7, 0], c: [-6, 0.92, 0], b: [-8, 0.95, 0.01] }, shadowTint: [200, 0.042], highTint: [88, 0.014] },
    grain: { amount: 0.18, size: 1.6, color: 0.35, response: [1, 1, 0.5] }, optics: { vignette: 0.24, soft: 0.22, softEdge: 0.25, radius: 0.0019 }, fx: { bloom: 0.18, diffuse: 0.1 },
    frame: 'instant', aspect: '1:1', body: { shape: 'instant', shell: '#e9e4d8', grip: '#2d2b2a', accent: '#d8503a' }, suits: { light: 0.62, contrast: 0.4, color: 0.4, warmth: 0.1 },
  },
  {
    id: 'fold70', name: 'Fold 70', family: 'instant', inspired: 'Polaroid SX-70 Time-Zero',
    note: 'Painterly seventies chemistry. Yellowed lights, rusty reds and low, velvety contrast.',
    color: { ev: 0.1, contrast: [0.92, 0.84, 0.72], shift: [0.14, 0.03, -0.14], toe: 1.3, shoulder: 1.4, sat: 0.92, satHigh: 0.96, density: 0.26, black: [0.105, 0.085, 0.07], white: [0.965, 0.93, 0.82],
      hues: { r: [10, 1.14, -0.01], o: [4, 1.05, 0], y: [-8, 1.08, 0], g: [-30, 0.78, -0.01], c: [-14, 0.95, 0], b: [-14, 0.95, 0] }, shadowTint: [50, 0.018], midTint: [80, 0.014], highTint: [88, 0.015] },
    grain: { amount: 0.16, size: 1.8, color: 0.3, response: [1, 1, 0.6] }, optics: { vignette: 0.32, soft: 0.3, softEdge: 0.3, radius: 0.0021 }, fx: { bloom: 0.14, diffuse: 0.16 },
    frame: 'instant', aspect: '1:1', body: { shape: 'folding', shell: '#b8b1a4', grip: '#8a5a37', accent: '#3b2a20' }, suits: { light: 0.6, contrast: 0.35, color: 0.5, warmth: 0.5 },
  },
  {
    id: 'minuet', name: 'Minuet', family: 'instant', inspired: 'Fujifilm Instax Mini', finds: 'inst c instax mini',
    note: 'Party-sized prints. Quiet colour, blue-green shade and skin that goes pale in bright light.',
    color: { ev: 0.4, contrast: [1.844, 1.468, 1.42], shift: [-0.259, 0, 0.204], toe: 1.951, shoulder: 3.785, purity: 0.75, sat: 0.808, satHigh: 0.711, satShadow: 1.094, density: 0.247, skin: 0.7, black: [0.084, 0.04, 0.011], white: [0.916, 0.938, 0.946], midTint: [247, 0.004], highTint: [60, 0.005], hues: { r: [-0.5, 0.88, 0.009], o: [-1, 0.72, 0.02], g: [-6.3, 0.92, -0.009], c: [0.6, 0.95, 0.004], b: [-5.5, 1.23, -0.027], p: [1, 0.91, -0.002] } },
    grain: { amount: 0.1, size: 1.4, color: 0.3, response: [1, 1, 0.3] }, optics: { vignette: 0.26, flash: 0.22, soft: 0.14, radius: 0.0017 }, fx: { bloom: 0.2 },
    frame: 'mini', aspect: '3:4', body: { shape: 'instant', shell: '#c9dfe4', grip: '#eef2f1', accent: '#f19cab' }, suits: { light: 0.5, contrast: 0.5, color: 0.45, warmth: -0.1 },
  },
  {
    id: 'peel100', name: 'Peel 100', family: 'instant', inspired: 'Fujifilm FP-100C pack film',
    note: 'Peel-apart studio proofs. Clean, saturated and glossy with cyan-rich blacks.',
    color: { ev: 0.02, contrast: [1.28, 1.22, 1.14], shift: [-0.12, 0.03, 0.08], toe: 1.7, shoulder: 1.8, sat: 1.14, satHigh: 0.96, density: 0.36, black: [0.012, 0.064, 0.082], white: [0.985, 0.985, 0.965],
      hues: { r: [-6, 1.12, -0.01], o: [-4, 1, 0], g: [10, 0.95, -0.01], c: [4, 1.1, 0], b: [4, 1.1, -0.01] }, shadowTint: [200, 0.036] },
    grain: { amount: 0.08, size: 1, color: 0.4, response: [1, 0.8, 0.3] }, optics: { vignette: 0.12 }, fx: { bloom: 0.05 },
    frame: 'rebate', aspect: '4:5', body: { shape: 'folding', shell: '#8d9296', grip: '#1d1f21', accent: '#4c8fa0' }, suits: { light: 0.5, contrast: 0.5, color: 0.6, warmth: 0 },
  },
  {
    id: 'lapsed600', name: 'Lapsed 600', family: 'instant', inspired: 'expired Polaroid film',
    note: 'Chemistry gives up unevenly. Milky blacks, sepia-pink fade, streaks of failed developer.',
    color: { ev: 0.18, contrast: [0.7, 0.66, 0.58], shift: [0.2, -0.06, -0.12], toe: 1.1, shoulder: 1.5, sat: 0.62, density: 0.04, black: [0.24, 0.185, 0.175], white: [0.965, 0.905, 0.8],
      hues: { g: [-40, 0.5, 0], b: [-10, 0.6, 0] }, shadowTint: [20, 0.022], highTint: [80, 0.026] },
    grain: { amount: 0.26, size: 2.1, color: 0.4, response: [1.2, 1, 0.7] }, optics: { vignette: 0.34, soft: 0.34, softEdge: 0.4, radius: 0.0024 }, fx: { bloom: 0.2, diffuse: 0.2, leak: 0.42, leakHue: 0.25, dust: 0.45 },
    frame: 'instant', aspect: '1:1', body: { shape: 'instant', shell: '#4a4642', grip: '#25211f', accent: '#b98d6e' }, suits: { light: 0.6, contrast: 0.4, color: 0.3, warmth: 0.3 },
  },
]

export const CINEMA: CameraProfile[] = [
  {
    id: 'neon800', name: 'Neon 800', family: 'cinema', inspired: 'CineStill 800T',
    note: 'Movie film with its anti-halation layer removed. Teal nights and red halos around every lamp.',
    color: { ev: 0.24, balance: [0.8, 1, 1.32], contrast: [1.02, 1.0, 0.94], shift: [0.02, 0.02, 0.05], toe: 1.6, shoulder: 1.45, sat: 1.06, satHigh: 0.93, density: 0.2, black: [0.03, 0.045, 0.07], white: [1, 0.985, 0.955],
      hues: { r: [4, 1.22, 0], o: [2, 1.08, 0], y: [-6, 0.95, 0], g: [18, 0.85, 0], c: [2, 1.12, 0], b: [-16, 1.0, 0] }, shadowTint: [215, 0.022], highTint: [60, 0.01] },
    grain: { amount: 0.44, size: 1.25, color: 0.65, response: [1.2, 1, 0.4] }, optics: { vignette: 0.14 }, fx: { halation: 1.25, halationTint: [1, 0.16, 0.05], bloom: 0.26 },
    body: { shape: 'slr', shell: '#1c2126', grip: '#101214', accent: '#e23d2e' }, suits: { light: 0.15, contrast: 0.7, color: 0.5, warmth: 0.3 },
  },
  {
    id: 'stage500', name: 'Stage 500', family: 'cinema', inspired: 'Kodak Vision3 500T',
    note: 'The modern night-interior negative. Wide latitude, soft contrast, clean cyan shadows.',
    color: { ev: 0.16, balance: [0.86, 1, 1.18], contrast: [0.84, 0.86, 0.86], toe: 1.45, shoulder: 1.3, sat: 0.8, satHigh: 0.89, density: 0.22, black: [0.046, 0.066, 0.082], white: [0.975, 0.965, 0.94],
      hues: { r: [4, 1.05, 0], o: [4, 1.05, 0.01], g: [6, 0.76, 0], b: [-12, 0.85, 0] }, shadowTint: [215, 0.032], highTint: [68, 0.02] },
    grain: { amount: 0.3, size: 1.05, color: 0.6, response: [1.1, 1, 0.35] }, optics: { vignette: 0.1 }, fx: { halation: 0.28, bloom: 0.16 }, fps: 24,
    aspect: '9:16', body: { shape: 'cine', shell: '#3a3d40', grip: '#191a1b', accent: '#d7a03c' }, suits: { light: 0.28, contrast: 0.55, color: 0.4, warmth: 0.4 },
  },
  {
    id: 'matinee250', name: 'Matinee 250', family: 'cinema', inspired: 'Kodak Vision3 250D with a print-film finish',
    note: 'Daylight negative printed for projection. Warm skin over teal shade, rich but never loud.',
    color: { ev: 0, contrast: [1.2, 1.12, 1.02], shift: [0.05, 0.01, 0], toe: 1.8, shoulder: 1.45, sat: 1.04, satHigh: 0.9, density: 0.38, black: [0.022, 0.03, 0.036], white: [0.985, 0.965, 0.915],
      hues: { r: [6, 1.12, 0], o: [2, 1.1, 0.01], y: [-10, 0.9, 0], g: [-10, 0.68, -0.015], c: [-4, 1.0, -0.01], b: [-10, 1, -0.01] }, shadowTint: [195, 0.036], midTint: [55, 0.008], highTint: [72, 0.018] },
    grain: { amount: 0.2, size: 0.95, color: 0.55, response: [1, 1, 0.35] }, optics: { vignette: 0.12 }, fx: { halation: 0.2, bloom: 0.14 }, fps: 24,
    aspect: '9:16', body: { shape: 'cine', shell: '#5c5a4c', grip: '#22211d', accent: '#c7683d' }, suits: { light: 0.65, contrast: 0.6, color: 0.55, warmth: 0.2 },
  },
  {
    id: 'tungsten', name: 'Tungsten', family: 'cinema', inspired: 'tungsten film shot in daylight',
    note: 'Indoor film taken outside without a filter. Deliberately blue, like day-for-night scenes.',
    color: { ev: -0.16, balance: [0.6, 0.94, 1.62], contrast: [1.06, 1.04, 0.98], toe: 1.8, shoulder: 1.5, sat: 0.88, satHigh: 0.91, density: 0.26, black: [0.012, 0.026, 0.055], white: [0.94, 0.975, 1],
      hues: { r: [2, 1.1, 0], o: [0, 1.0, 0], g: [20, 0.7, 0], b: [-8, 0.92, 0] }, shadowTint: [245, 0.026] },
    grain: { amount: 0.3, size: 1.1, color: 0.6, response: [1.1, 1, 0.35] }, optics: { vignette: 0.2 }, fx: { halation: 0.35, bloom: 0.2 }, fps: 24,
    aspect: '9:16', body: { shape: 'cine', shell: '#27364a', grip: '#12161c', accent: '#9db9d6' }, suits: { light: 0.4, contrast: 0.55, color: 0.35, warmth: 0.6 },
  },
  {
    id: 'scope', name: 'Scope', family: 'cinema', inspired: 'anamorphic 35mm cinema',
    note: 'A wide frame with horizontal blue flares, gentle barrel edges and a low-contrast print.',
    color: { ev: 0.08, contrast: [1.0, 0.98, 0.95], toe: 1.7, shoulder: 1.35, sat: 0.96, satHigh: 0.89, density: 0.3, black: [0.026, 0.034, 0.05], white: [0.98, 0.975, 0.94],
      hues: { r: [6, 1.08, 0], o: [6, 1.12, 0], y: [-12, 0.86, 0], g: [14, 0.6, -0.01], c: [6, 1.04, 0], b: [-14, 0.98, 0] }, shadowTint: [225, 0.024], highTint: [70, 0.014] },
    grain: { amount: 0.22, size: 0.95, color: 0.55, response: [1, 1, 0.35] }, optics: { vignette: 0.24, distort: 0.07, ca: 0.4, softEdge: 0.35, radius: 0.0014 }, fx: { halation: 0.24, bloom: 0.24, diffuse: 0.08 }, fps: 24,
    aspect: '2.39:1', body: { shape: 'cine', shell: '#6d7074', grip: '#1b1c1e', accent: '#3f7fd0' }, suits: { light: 0.35, contrast: 0.65, color: 0.4, warmth: 0.1 },
  },
  {
    id: 'silver', name: 'Bypass', family: 'cinema', inspired: 'bleach-bypass processing',
    note: 'The bleach bath is skipped, so silver stays in the print. Harsh, metallic and drained of colour.',
    color: { ev: -0.02, contrast: [1.5, 1.48, 1.44], toe: 2.3, shoulder: 1.8, sat: 0.42, satShadow: 0.6, satHigh: 0.86, density: 0.5, black: [0.012, 0.014, 0.016], white: [0.985, 0.985, 0.955],
      hues: { r: [4, 1.2, 0], o: [0, 1.1, 0], g: [-10, 0.7, 0], b: [-10, 0.9, 0] }, shadowTint: [220, 0.006], highTint: [95, 0.008] },
    grain: { amount: 0.44, size: 1.2, color: 0.15, response: [0.8, 1.1, 0.6] }, optics: { vignette: 0.2, sharp: 0.15 }, fx: { halation: 0.1, bloom: 0.08 }, fps: 24,
    body: { shape: 'cine', shell: '#8f9294', grip: '#3b3d3e', accent: '#e6e6e2' }, suits: { light: 0.5, contrast: 0.75, color: 0.25, warmth: 0 },
  },
]
