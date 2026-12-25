import type { CameraProfile } from '../engine/types'

/** Looks people know by mood rather than by film stock. Each is built from scratch on the same film model as the rest. */
export const AESTHETIC: CameraProfile[] = [
  {
    id: 'rosewater', name: 'Rosewater', family: 'aesthetic', inspired: 'the rosy, faded phone photos of 2016',
    note: 'The old feed, before everything got sharp. Pink light, soft blacks and dusty blue shade.',
    color: { ev: 0.24, balance: [1.03, 0.985, 1.015], contrast: [0.94, 0.9, 0.86], shift: [0.08, -0.05, 0.04], toe: 1.4, shoulder: 1.6, sat: 0.9, satHigh: 0.95, density: 0.04, black: [0.12, 0.085, 0.125], white: [1, 0.968, 0.968],
      hues: { r: [-8, 1.12, 0.01], o: [-10, 1, 0.02], y: [-14, 0.8, 0.01], g: [0, 0.74, 0], c: [6, 0.8, 0.01], b: [10, 0.85, 0.01] }, shadowTint: [285, 0.02], midTint: [8, 0.008], highTint: [12, 0.014] },
    grain: { amount: 0.1, size: 0.9, color: 0.3, response: [1, 0.9, 0.3] }, optics: { vignette: 0.05 }, fx: { bloom: 0.16, diffuse: 0.08 },
    aspect: '1:1', body: { shape: 'phone', shell: '#e8b9b4', grip: '#f6eeec', accent: '#b9787c' }, suits: { light: 0.66, contrast: 0.4, color: 0.4, warmth: 0.1 },
  },
  {
    id: 'snowday', name: 'Snow Day', family: 'aesthetic', inspired: 'bright, airy Seoul studio portraits',
    note: 'Clean window light on a cold morning. Milky blacks, clear skin and a breath of blue.',
    color: { ev: 0.56, balance: [0.96, 1, 1.06], contrast: [0.92, 0.92, 0.9], shift: [-0.03, 0, 0.07], toe: 1.3, shoulder: 1.7, sat: 0.78, satHigh: 0.8, density: 0, black: [0.075, 0.09, 0.12], white: [0.985, 0.995, 1],
      hues: { r: [-2, 1.16, 0.02], o: [-4, 1.12, 0.035], y: [4, 0.55, 0.02], g: [14, 0.55, 0.02], c: [10, 0.85, 0.01], b: [4, 0.95, 0.01] }, shadowTint: [245, 0.02], highTint: [240, 0.012] },
    grain: { amount: 0.06, size: 0.8, color: 0.3, response: [1, 0.9, 0.2] }, optics: { vignette: 0 }, fx: { bloom: 0.22, diffuse: 0.16 },
    aspect: '3:4', body: { shape: 'compact', shell: '#eef2f5', grip: '#c9d6e0', accent: '#7fa3c4' }, suits: { light: 0.74, contrast: 0.3, color: 0.3, warmth: -0.2 },
  },
  {
    id: 'oatmilk', name: 'Oat Milk', family: 'aesthetic', inspired: 'the beige café look, also called milk tea',
    note: 'Everything steeped in cream. Beige walls, brown shade and colour that keeps its voice down.',
    color: { ev: 0.12, balance: [1.03, 0.995, 0.955], contrast: [0.88, 0.86, 0.84], shift: [0.05, 0, -0.04], toe: 1.4, shoulder: 1.5, sat: 0.7, satHigh: 0.85, density: 0.06, black: [0.12, 0.09, 0.066], white: [0.985, 0.958, 0.918],
      hues: { r: [16, 1, 0.01], o: [4, 1.25, 0.02], y: [-16, 0.95, 0.01], g: [-30, 0.5, 0], c: [-20, 0.45, 0], b: [-10, 0.45, 0] }, shadowTint: [40, 0.018], midTint: [55, 0.02], highTint: [68, 0.01] },
    grain: { amount: 0.16, size: 0.9, color: 0.2, response: [1, 1, 0.35] }, optics: { vignette: 0.05 }, fx: { bloom: 0.14, diffuse: 0.1 },
    aspect: '4:5', body: { shape: 'rangefinder', shell: '#dcc9ae', grip: '#a98660', accent: '#6f4e37' }, suits: { light: 0.6, contrast: 0.3, color: 0.25, warmth: 0.4 },
  },
  {
    id: 'sherbet', name: 'Sherbet', family: 'aesthetic', inspired: 'pastel seaside and candy-shop pictures',
    note: 'Colour whipped with white. Peach walls, mint shade and a sky like bubble gum.',
    color: { ev: 0.5, contrast: [0.84, 0.82, 0.8], shift: [0.08, 0.02, 0.06], toe: 1.2, shoulder: 1.4, sat: 1.12, satHigh: 1.1, density: -0.2, black: [0.15, 0.16, 0.18], white: [1, 0.975, 0.95],
      hues: { r: [12, 0.95, 0.05], o: [-6, 1.05, 0.04], y: [-6, 0.95, 0.03], g: [26, 0.8, 0.05], c: [-10, 1.15, 0.04], b: [-22, 1.05, 0.06], p: [10, 1.1, 0.04] }, shadowTint: [185, 0.022], highTint: [45, 0.022] },
    grain: { amount: 0.08, size: 0.9, color: 0.4, response: [1, 0.9, 0.3] }, optics: { vignette: 0 }, fx: { bloom: 0.2, diffuse: 0.12 },
    aspect: '1:1', body: { shape: 'toy', shell: '#f7b79c', grip: '#a9dccb', accent: '#f5e08a' }, suits: { light: 0.76, contrast: 0.45, color: 0.6, warmth: 0.1 },
  },
  {
    id: 'summer16', name: "Summer '16", family: 'aesthetic', inspired: 'the bold, oversaturated filters of 2016',
    note: 'Every post was a holiday. Loud colour, yellow sun, navy shadows and dark corners.',
    color: { ev: 0.04, balance: [1.05, 1, 0.92], contrast: [1.32, 1.26, 1.14], shift: [0.08, 0.04, -0.02], toe: 1.9, shoulder: 2.2, sat: 1.36, satHigh: 1.15, density: 0.12, black: [0.03, 0.035, 0.12], white: [1, 0.985, 0.91],
      hues: { r: [4, 1.05, 0], o: [2, 0.95, 0.02], y: [-4, 1.15, 0.01], g: [-10, 1.05, 0], c: [10, 1.25, 0], b: [-4, 1.3, 0] }, shadowTint: [265, 0.03], highTint: [85, 0.014] },
    grain: { amount: 0.05, size: 0.9, color: 0.3, response: [1, 0.9, 0.3] }, optics: { vignette: 0.42, sharp: 0.2 }, fx: { bloom: 0.08 },
    aspect: '1:1', body: { shape: 'phone', shell: '#f2c230', grip: '#1f2f6b', accent: '#f0603a' }, suits: { light: 0.7, contrast: 0.55, color: 0.8, warmth: 0.3 },
  },
  {
    id: 'deepend', name: 'Deep End', family: 'aesthetic', inspired: 'moody teal-and-amber grading',
    note: 'The whole street goes under water. Teal shade, amber skin and very little else.',
    color: { ev: -0.04, balance: [0.98, 1.01, 1.02], contrast: [1.24, 1.12, 1.02], shift: [-0.04, 0, 0], toe: 1.9, shoulder: 1.6, sat: 0.84, satHigh: 0.9, density: 0.3, black: [0.01, 0.05, 0.065], white: [0.97, 0.95, 0.885],
      hues: { r: [10, 1.2, 0.01], o: [0, 1.32, 0.03], y: [-22, 0.8, 0], g: [44, 0.6, -0.03], c: [-6, 1.2, -0.02], b: [-34, 0.95, -0.03], p: [-40, 0.5, 0] }, shadowTint: [208, 0.048], midTint: [200, 0.012], highTint: [70, 0.026] },
    grain: { amount: 0.16, size: 0.95, color: 0.3, response: [1, 1, 0.35] }, optics: { vignette: 0.26 }, fx: { bloom: 0.12, halation: 0.08 }, fps: 24,
    aspect: '4:5', body: { shape: 'slr', shell: '#1f4b52', grip: '#10272b', accent: '#d98a3d' }, suits: { light: 0.42, contrast: 0.55, color: 0.45, warmth: 0 },
  },
  {
    id: 'readingroom', name: 'Reading Room', family: 'aesthetic', inspired: 'dark academia: old libraries and lamplight',
    note: 'Wool, oak and rain on the window. Low light, brown shadows and paper-coloured whites.',
    color: { ev: -0.24, balance: [1.04, 1, 0.93], contrast: [1.12, 1.1, 1.06], shift: [0.02, 0, -0.05], toe: 1.6, shoulder: 1.4, sat: 0.82, satHigh: 0.8, density: 0.34, black: [0.05, 0.036, 0.024], white: [0.92, 0.87, 0.79],
      hues: { r: [12, 1.15, -0.01], o: [2, 1.22, 0.02], y: [-16, 0.95, 0], g: [-10, 0.72, -0.03], c: [-10, 0.6, -0.02], b: [-20, 0.5, -0.03] }, shadowTint: [50, 0.03], midTint: [60, 0.008], highTint: [82, 0.018] },
    grain: { amount: 0.3, size: 1.05, color: 0.25, response: [1.1, 1, 0.4] }, optics: { vignette: 0.34, soft: 0.05 }, fx: { bloom: 0.16, halation: 0.1 },
    aspect: '4:5', body: { shape: 'folding', shell: '#4a3324', grip: '#2a1c13', accent: '#b08d57' }, suits: { light: 0.32, contrast: 0.45, color: 0.3, warmth: 0.5 },
  },
  {
    id: 'karaoke', name: 'Karaoke', family: 'aesthetic', inspired: 'neon city nights in violet and pink',
    note: 'Room four, one more song. Violet dark, hot pink lamps and signs that hum.',
    color: { ev: 0.02, balance: [1.03, 0.92, 1.11], contrast: [1.28, 1.22, 1.16], shift: [0.03, -0.06, 0.08], toe: 2, shoulder: 2, sat: 1.18, satHigh: 1.1, density: 0.16, black: [0.035, 0.015, 0.085], white: [1, 0.955, 0.99],
      hues: { r: [-18, 1.15, 0.01], o: [-26, 0.95, 0.02], y: [-44, 0.8, 0], g: [50, 0.7, -0.01], c: [30, 1.2, 0], b: [22, 1.25, 0], p: [10, 1.25, 0], m: [0, 1.25, 0] }, shadowTint: [292, 0.062], midTint: [325, 0.01], highTint: [345, 0.014] },
    grain: { amount: 0.18, size: 1, color: 0.5, response: [1.2, 0.9, 0.3] }, optics: { vignette: 0.2, ca: 0.12 }, fx: { bloom: 0.42, diffuse: 0.1, halation: 0.35, halationTint: [1, 0.2, 0.7] },
    aspect: '9:16', body: { shape: 'digicam', shell: '#2b1a4a', grip: '#140c26', accent: '#ff4fa3' }, suits: { light: 0.16, contrast: 0.6, color: 0.6, warmth: 0 },
  },
]
