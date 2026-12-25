import type { CameraProfile } from '../engine/types'

export const MONO: CameraProfile[] = [
  {
    id: 'press400', name: 'Press 400', family: 'mono', inspired: 'Kodak Tri-X 400',
    note: 'The reportage standard. Punchy mid-tones, deep blacks and tight, gritty grain.',
    color: { mono: [0.42, 0.42, 0.16], ev: 0.16, contrast: 1.36, toe: 1.7, shoulder: 1.5, black: [0.012, 0.012, 0.012], white: [0.985, 0.98, 0.965] },
    grain: { amount: 0.55, size: 1.15, color: 0, response: [0.75, 1.1, 0.6] }, optics: { vignette: 0.14, sharp: 0.12 }, fx: { halation: 0.16, bloom: 0.08 },
    body: { shape: 'rangefinder', shell: '#1b1a19', grip: '#0f0e0e', accent: '#c9c4b8' }, suits: { light: 0.45, contrast: 0.65, color: 0.15, warmth: 0 },
  },
  {
    id: 'parade5', name: 'Parade 5', family: 'mono', inspired: 'Ilford HP5 Plus',
    note: 'Forgiving greys. Lower contrast than Press 400, open shadows and a softer, rounder grain.',
    color: { mono: [0.3, 0.52, 0.18], ev: 0.16, contrast: 0.82, toe: 1.45, shoulder: 1.45, black: [0.085, 0.085, 0.087], white: [0.98, 0.98, 0.975] },
    grain: { amount: 0.46, size: 1.4, color: 0, response: [0.9, 1, 0.55] }, optics: { vignette: 0.1 }, fx: { halation: 0.1, bloom: 0.08 },
    body: { shape: 'slr', shell: '#a8a59e', grip: '#1b1a1a', accent: '#5a7d55' }, suits: { light: 0.5, contrast: 0.45, color: 0.2, warmth: 0 },
  },
  {
    id: 'delta32', name: 'Midnight 3200', family: 'mono', inspired: 'Ilford Delta 3200',
    note: 'For rooms with one lamp. Boulders of grain, glowing lights and milky low-end detail.',
    color: { mono: [0.42, 0.4, 0.18], ev: 0.62, contrast: 1.12, toe: 1.4, shoulder: 1.35, black: [0.07, 0.07, 0.072], white: [0.97, 0.97, 0.96] },
    grain: { amount: 0.72, size: 1.9, color: 0, response: [1.05, 1, 0.55] }, optics: { vignette: 0.2, soft: 0.1 }, fx: { halation: 0.4, bloom: 0.26 },
    body: { shape: 'slr', shell: '#1a1a1d', grip: '#0e0e10', accent: '#8f95a3' }, suits: { light: 0.12, contrast: 0.6, color: 0.2, warmth: 0 },
  },
  {
    id: 'acre100', name: 'Acre 100', family: 'mono', inspired: 'Fujifilm Neopan Acros 100',
    note: 'Smooth as stone. Reduced red response keeps lips and brick dark; tonality is long and clean.',
    color: { mono: [0.12, 0.58, 0.3], ev: 0.16, contrast: 1.12, toe: 1.6, shoulder: 1.7, black: [0.016, 0.017, 0.02], white: [0.975, 0.985, 0.995], shadowTint: [235, 0.016], midTint: [230, 0.01] },
    grain: { amount: 0.12, size: 0.7, color: 0, response: [0.8, 1, 0.5] }, optics: { vignette: 0.08, sharp: 0.25 }, fx: { bloom: 0.04 },
    body: { shape: 'medium', shell: '#2c2d2f', grip: '#141415', accent: '#b9bec4' }, suits: { light: 0.65, contrast: 0.5, color: 0.4, warmth: 0 },
  },
  {
    id: 'alibi', name: 'Alibi', family: 'mono', inspired: 'film-noir lighting with a red filter',
    note: 'Skies go black and faces go white. Crushed shadows, hot lamps, heavy vignette.',
    color: { mono: [1.2, 0.18, -0.38], ev: -0.12, contrast: 1.72, toe: 2.8, shoulder: 1.6, black: [0.004, 0.004, 0.006], white: [0.985, 0.98, 0.97] },
    grain: { amount: 0.42, size: 1.35, color: 0, response: [0.5, 1.1, 0.7] }, optics: { vignette: 0.75, softEdge: 0.2 }, fx: { halation: 0.42, bloom: 0.2, diffuse: 0.1 },
    body: { shape: 'folding', shell: '#0f0f10', grip: '#1c1a19', accent: '#a7a29a' }, suits: { light: 0.3, contrast: 0.8, color: 0.2, warmth: 0 },
  },
  {
    id: 'ortho', name: 'Plate 1912', family: 'mono', inspired: 'orthochromatic glass plates',
    note: 'Blind to red. Dark lips, freckled skin and blank skies on a warm-toned contact print.',
    color: { mono: [0.02, 0.42, 0.56], ev: 0.24, contrast: 1.14, toe: 1.4, shoulder: 1.9, black: [0.105, 0.08, 0.06], white: [0.95, 0.905, 0.81], shadowTint: [58, 0.012], midTint: [70, 0.022] },
    grain: { amount: 0.2, size: 1.7, color: 0, response: [1, 1, 0.7] }, optics: { vignette: 0.48, softEdge: 0.75, soft: 0.12, radius: 0.0022 }, fx: { bloom: 0.14, dust: 0.4 },
    frame: 'album', body: { shape: 'folding', shell: '#6b4327', grip: '#2a1a12', accent: '#c79a4b' }, suits: { light: 0.6, contrast: 0.4, color: 0.3, warmth: 0.1 },
  },
  {
    id: 'selene', name: 'Selene', family: 'mono', inspired: 'selenium-toned fibre prints',
    note: 'A darkroom finish. Aubergine shadows, neutral lights and a silky, exhibition-grade scale.',
    color: { mono: [0.32, 0.5, 0.18], ev: 0.06, contrast: 1.1, toe: 1.7, shoulder: 1.5, black: [0.042, 0.034, 0.045], white: [0.985, 0.975, 0.955], shadowTint: [330, 0.04], midTint: [340, 0.02], highTint: [75, 0.008] },
    grain: { amount: 0.24, size: 0.95, color: 0, response: [0.8, 1, 0.5] }, optics: { vignette: 0.16 }, fx: { bloom: 0.1, halation: 0.08 },
    body: { shape: 'tlr', shell: '#26232a', grip: '#151317', accent: '#a48aa6' }, suits: { light: 0.5, contrast: 0.5, color: 0.25, warmth: 0 },
  },
]

export const SLIDE: CameraProfile[] = [
  {
    id: 'velour50', name: 'Velour 50', family: 'slide', inspired: 'Fujifilm Velvia 50',
    note: 'Landscape slide film turned up past real. Violet-leaning blues, glowing greens, unforgiving contrast.',
    color: { ev: -0.12, contrast: [1.44, 1.42, 1.4], shift: [0.05, 0, 0.05], toe: 2.4, shoulder: 2.5, purity: 0.92, sat: 1.52, satHigh: 1.0, density: 0.42, black: [0.008, 0.008, 0.018], white: [1, 1, 0.995],
      hues: { r: [4, 1.22, -0.01], o: [6, 0.98, 0.015], y: [4, 1.14, 0.01], g: [4, 1.3, 0], c: [12, 1.1, -0.01], b: [10, 1.24, -0.02], p: [6, 1.2, 0] }, shadowTint: [280, 0.01] },
    grain: { amount: 0.07, size: 0.6, color: 0.5, response: [1, 0.8, 0.3] }, optics: { vignette: 0.1, sharp: 0.16 }, fx: { bloom: 0.03 },
    body: { shape: 'medium', shell: '#1e1c1b', grip: '#2f6040', accent: '#b43f7f' }, suits: { light: 0.62, contrast: 0.4, color: 0.8, warmth: 0 },
  },
  {
    id: 'blueslide', name: 'Clear 100', family: 'slide', inspired: 'Kodak Ektachrome E100',
    note: 'Cool, clean transparency. Neutral greys, true blues and whites like cold paper.',
    color: { ev: 0, contrast: [1.24, 1.24, 1.26], shift: [-0.05, 0, 0.09], toe: 2.1, shoulder: 2.3, sat: 1.14, satHigh: 0.98, density: 0.24, black: [0.01, 0.014, 0.028], white: [0.975, 0.99, 1],
      hues: { r: [-4, 1.05, 0], y: [6, 0.95, 0], g: [10, 0.95, 0], c: [4, 1.12, 0], b: [0, 1.16, 0] }, shadowTint: [250, 0.014], highTint: [230, 0.006] },
    grain: { amount: 0.09, size: 0.7, color: 0.5, response: [1, 0.9, 0.3] }, optics: { vignette: 0.08, sharp: 0.1 }, fx: { bloom: 0.04 },
    body: { shape: 'slr', shell: '#d3d5d6', grip: '#23272c', accent: '#3b6fae' }, suits: { light: 0.65, contrast: 0.45, color: 0.55, warmth: -0.2 },
  },
  {
    id: 'kodiak64', name: 'Cardinal 64', family: 'slide', inspired: 'Kodachrome 64',
    note: 'Mid-century magazine colour. Brick reds, dense shadows, slightly dry greens and cyan skies.',
    color: { ev: 0, purity: 0.92, contrast: [1.24, 1.22, 1.2], shift: [0.04, 0, -0.03], toe: 2.2, shoulder: 1.9, sat: 1.08, satHigh: 0.95, density: 0.52, black: [0.022, 0.016, 0.016], white: [1, 0.975, 0.92],
      mix: [1.06, -0.05, -0.01, -0.03, 1.02, 0.01, -0.01, -0.04, 1.05],
      hues: { r: [-2, 1.3, -0.01], o: [4, 0.96, 0.01], y: [-10, 1.06, 0], g: [-16, 0.74, -0.02], c: [4, 1.02, -0.01], b: [-2, 1.16, -0.03] }, shadowTint: [20, 0.008], highTint: [78, 0.007] },
    grain: { amount: 0.12, size: 0.75, color: 0.4, response: [1, 1, 0.4] }, optics: { vignette: 0.14, sharp: 0.18 }, fx: { bloom: 0.04, halation: 0.06 },
    body: { shape: 'rangefinder', shell: '#bdb8ad', grip: '#3b2418', accent: '#c93327' }, suits: { light: 0.65, contrast: 0.55, color: 0.65, warmth: 0.2 },
  },
  {
    id: 'carousel', name: 'Carousel', family: 'slide', inspired: 'faded 1960s family slides',
    note: 'Dye loss after sixty years in a tray. Cyan has gone; red-orange and dust remain.',
    color: { ev: 0.1, contrast: [1.02, 0.96, 0.9], shift: [0.3, 0, -0.14], toe: 1.5, shoulder: 1.9, sat: 0.86, density: 0.2, black: [0.13, 0.062, 0.055], white: [1, 0.95, 0.855],
      mix: [1.0, 0, 0, 0.12, 0.86, 0.02, 0.08, 0.14, 0.78], hues: { r: [4, 1.14, 0], g: [-34, 0.6, 0], c: [-40, 0.5, 0], b: [-20, 0.6, 0] }, shadowTint: [25, 0.024], highTint: [72, 0.02] },
    grain: { amount: 0.2, size: 1, color: 0.5, response: [1, 1, 0.5] }, optics: { vignette: 0.26, softEdge: 0.3 }, fx: { bloom: 0.12, dust: 0.45 },
    frame: 'slide', body: { shape: 'rangefinder', shell: '#8a7a63', grip: '#3a2d24', accent: '#e07a3f' }, suits: { light: 0.62, contrast: 0.5, color: 0.45, warmth: 0.5 },
  },
  {
    id: 'sixbyseven', name: 'Six by Seven', family: 'slide', inspired: 'medium-format colour negative', finds: 's 67 pentax 67',
    note: 'The big negative. Barely any grain, liquid transitions, deep quiet skies and true skin.',
    color: { ev: -0.046, contrast: [1.007, 0.903, 1.042], shift: [-0.021, 0, 0.002], toe: 2.298, shoulder: 2.07, purity: 0.75, sat: 0.95, satHigh: 0.979, satShadow: 0.927, density: 0.228, skin: 0.7, black: [0, 0, 0.024], white: [0.965, 0.962, 0.972], hues: { r: [0.7, 0.99, 0.002], o: [-4, 1.02, -0.008], y: [-5.1, 0.96, -0.02], g: [4.6, 0.93, 0.005], c: [0.6, 1.02, 0], m: [-0.1, 0.98, 0] } },
    grain: { amount: 0.09, size: 0.6, color: 0.5, response: [1, 1, 0.3] }, optics: { vignette: 0.12, sharp: 0.16, softEdge: 0.1 }, fx: { bloom: 0.1, halation: 0.05 },
    frame: 'roll', aspect: '6:7', body: { shape: 'medium', shell: '#232120', grip: '#4b2f20', accent: '#d6c3a0' }, suits: { light: 0.6, contrast: 0.4, color: 0.45, warmth: 0.1 },
  },
  {
    id: 'editorial', name: 'Editorial', family: 'slide', inspired: 'soft beauty lighting on 120 film',
    note: 'A silk-stocking print. Lifted shadows, glowing peach skin, everything else hushed.',
    color: { ev: 0.36, contrast: [0.84, 0.8, 0.78], shift: [0.08, 0, 0], toe: 1.25, shoulder: 1.3, sat: 0.86, satHigh: 0.84, density: 0.08, black: [0.09, 0.08, 0.084], white: [0.995, 0.98, 0.955],
      hues: { r: [8, 1.1, 0.015], o: [-2, 1.18, 0.02], y: [-14, 0.78, 0.01], g: [-12, 0.62, 0], c: [0, 0.85, 0], b: [0, 0.88, 0.01] }, highTint: [50, 0.004], shadowTint: [35, 0.006] },
    grain: { amount: 0.13, size: 0.8, color: 0.4, response: [1, 1, 0.3] }, optics: { vignette: 0.06, soft: 0.08 }, fx: { bloom: 0.28, diffuse: 0.34 },
    aspect: '4:5', body: { shape: 'tlr', shell: '#d6cbbd', grip: '#8b6f5c', accent: '#d9a18a' }, suits: { light: 0.68, contrast: 0.3, color: 0.35, warmth: 0.3 },
  },
]
