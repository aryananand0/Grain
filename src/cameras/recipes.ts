import type { CameraProfile } from '../engine/types'
import { NEGATIVE } from './color-negative'
import { DIGITAL, EXPERIMENTAL, VIDEO } from './digital-video'
import { CINEMA, INSTANT } from './instant-cinema'
import { MONO, SLIDE } from './mono-slide'

const all = [...NEGATIVE, ...DIGITAL, ...INSTANT, ...CINEMA, ...MONO, ...SLIDE, ...VIDEO, ...EXPERIMENTAL]
type Patch = Omit<Partial<CameraProfile>, 'color' | 'grain'> & { color?: Partial<CameraProfile['color']>; grain?: Partial<CameraProfile['grain']> }

/** House recipes: a stock loaded into an unlikely camera. Built with the same fields the camera maker exposes. */
const make = (id: string, name: string, base: string, note: string, p: Patch): CameraProfile => {
  const b = all.find((c) => c.id === base)!
  return { ...b, ...p, id, name, note, family: 'recipe', inspired: `${b.name}, modified`,
    color: { ...b.color, ...p.color }, grain: { ...b.grain, ...p.grain }, optics: { ...b.optics, ...p.optics }, fx: { ...b.fx, ...p.fx }, body: { ...b.body, ...p.body }, suits: { ...b.suits, ...p.suits } }
}

export const RECIPES: CameraProfile[] = [
  make('r-lastlight', 'Last Light', 'auric200', 'Auric 200 pushed at sunset: heavier gold, a slow leak and lights that bloom.', { color: { ev: 0.02, contrast: [1.16, 1.06, 0.92] }, fx: { bloom: 0.36, halation: 0.4, leak: 0.3 }, body: { shape: 'compact', shell: '#b5652c', grip: '#2a1d16', accent: '#f2c25b' }, suits: { light: 0.45, contrast: 0.55, color: 0.55, warmth: 0.75 } }),
  make('r-rainstreet', 'Rain Street', 'neon800', 'Neon 800 one stop under, softer and wider in the shadows. For wet tarmac.', { color: { ev: -0.12, toe: 1.35 }, fx: { halation: 1.0, bloom: 0.44, diffuse: 0.24 }, optics: { vignette: 0.3 }, aspect: '9:16', body: { shape: 'rangefinder', shell: '#2a3640', grip: '#12171b', accent: '#36b3c4' }, suits: { light: 0.1, contrast: 0.7, color: 0.5, warmth: 0 } }),
  make('r-corridor', 'Corridor', 'stage500', 'Fluorescent green, flat blacks and a wide frame. Something is about to happen.', { color: { balance: [0.86, 1.1, 0.98], black: [0.036, 0.055, 0.048], shadowTint: [165, 0.022], sat: 0.8 }, optics: { vignette: 0.34 }, aspect: '2.39:1', body: { shape: 'cine', shell: '#475348', grip: '#1c221d', accent: '#a9c46c' }, suits: { light: 0.35, contrast: 0.4, color: 0.25, warmth: -0.2 } }),
  make('r-firstcommunion', 'Sunday Best', 'fold70', 'Fold 70 printed lighter with a white border. Soft, formal, slightly faded.', { color: { ev: 0.34, black: [0.13, 0.115, 0.105] }, fx: { bloom: 0.26, diffuse: 0.22 }, frame: 'print', aspect: '4:5', body: { shape: 'folding', shell: '#d5cbb9', grip: '#6d7f86', accent: '#a5694a' }, suits: { light: 0.7, contrast: 0.3, color: 0.3, warmth: 0.3 } }),
  make('r-basement', 'Basement Show', 'delta32', 'Direct flash on Midnight 3200. Sweat, motion and a wall of grain.', { color: { contrast: 1.4, ev: 0.3, black: [0.02, 0.02, 0.022] }, optics: { flash: 0.7, vignette: 0.3 }, fx: { halation: 0.5 }, body: { shape: 'compact', shell: '#232325', grip: '#101011', accent: '#e6e3dc' }, suits: { light: 0.12, contrast: 0.7, color: 0.2, warmth: 0 } }),
  make('r-lido', 'Lido', 'boardwalk', 'Boardwalk without the plastic lens. Cleaner, bluer, still overexposed.', { color: { shadowTint: [220, 0.012], sat: 1.28 }, grain: { amount: 0.2, size: 1 }, optics: { softEdge: 0, vignette: 0.05, ca: 0 }, fx: { leak: 0, bloom: 0.24 }, stamp: 'none', body: { shape: 'slr', shell: '#58b7c4', grip: '#f0e9da', accent: '#ef7f4d' }, suits: { light: 0.85, contrast: 0.4, color: 0.6, warmth: 0 } }),
  make('r-almanac', 'Almanac', 'kodiak64', 'Kodiak 64 as printed in a 1962 yearbook: matte blacks, cream paper, thin ink.', { color: { black: [0.1, 0.085, 0.075], white: [0.965, 0.935, 0.86], sat: 0.88 }, grain: { amount: 0.3, size: 1.5 }, frame: 'print', aspect: '2:3', body: { shape: 'tlr', shell: '#4a3a2c', grip: '#241b14', accent: '#c93327' }, suits: { light: 0.6, contrast: 0.45, color: 0.5, warmth: 0.2 } }),
  make('r-arcade', 'Arcade', 'gloss', 'Gloss Y2K under blacklight. Violet shadows, smeared neon and lots of sensor noise.', { color: { ev: 0.1, shadowTint: [310, 0.05], black: [0.06, 0.02, 0.12] }, optics: { flash: 0.15, ca: 0.6 }, fx: { smear: 0.7, chromaNoise: 0.45, bloom: 0.5 }, body: { shape: 'digicam', shell: '#3b2d6b', grip: '#1c1538', accent: '#ff5cc6' }, suits: { light: 0.15, contrast: 0.7, color: 0.7, warmth: -0.2 } }),
  make('r-herbarium', 'Herbarium', 'verdant400', 'Verdant 400, desaturated until only the greens speak. For gardens after rain.', { color: { sat: 0.82, ev: -0.05, hues: { r: [0, 0.75, 0], o: [0, 0.8, 0], g: [10, 1.4, -0.01], y: [14, 1.05, 0], b: [0, 0.6, 0] } }, fx: { diffuse: 0.14 }, aspect: '4:5', body: { shape: 'medium', shell: '#4d6247', grip: '#23301f', accent: '#dccf9d' }, suits: { light: 0.5, contrast: 0.35, color: 0.4, warmth: -0.1 } }),
  make('r-dailies', 'Dailies', 'reel16', 'Reel 16 straight from the lab: flat, clean and waiting for a grade.', { color: { contrast: [0.8, 0.8, 0.78], sat: 0.8, black: [0.09, 0.092, 0.095] }, grain: { amount: 0.36 }, fx: { dust: 0, scratch: 0, weave: 0.25, flicker: 0.1 }, body: { shape: 'cine', shell: '#8a8f86', grip: '#2b2e2a', accent: '#e0632f' }, suits: { light: 0.55, contrast: 0.4, color: 0.35, warmth: 0 } }),
]
