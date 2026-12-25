export type RGB = [number, number, number]
export type HueBand = 'r' | 'o' | 'y' | 'g' | 'c' | 'b' | 'p' | 'm'

/** Parametric film model. Baked into a 3D LUT, so none of it costs GPU time. */
export interface ColorModel {
  /** Exposure bias in stops applied before the curves. */
  ev?: number
  /** Linear channel gains: the light the stock is balanced for. */
  balance?: RGB
  /** Row-major 3x3 layer crosstalk. Rows should sum to about 1. */
  mix?: number[]
  /** Mid-tone slope per layer, 1 = neutral. */
  contrast?: number | RGB
  /** Per-layer speed offset in stops; unequal values cause colour crossover. */
  shift?: RGB
  /** Roll-off hardness. Low is long and gentle, high clips abruptly. */
  toe?: number
  shoulder?: number
  /** Display value of the deepest black and brightest white (paper base). */
  black?: RGB
  white?: RGB
  sat?: number
  satShadow?: number
  satHigh?: number
  /** How well bright and deep colours keep their hue through the curves. 0 = three independent layers. */
  purity?: number
  /** 0..1: keeps skin of every depth inside a natural range of hue and colour, whatever the cast does to the rest. */
  skin?: number
  /** Subtractive colour: how much saturated colours darken. */
  density?: number
  /** Per hue: [shift in degrees, saturation multiplier, lightness offset]. */
  hues?: Partial<Record<HueBand, [number, number, number]>>
  /** Split tone: [hue in degrees, strength]. */
  shadowTint?: [number, number]
  midTint?: [number, number]
  highTint?: [number, number]
  /** Spectral sensitivity. Present = monochrome stock. */
  mono?: RGB
  /** Infrared style channel swap amount, 0..1: foliage (green-dominant) maps toward red. */
  infrared?: number
}

export interface Grain {
  amount: number
  /** 1 = 35mm ISO 400. Bigger is coarser. */
  size: number
  /** 0 = monochrome silver, 1 = independent dye clouds. */
  color: number
  /** Relative strength in shadows, mid-tones and highlights. */
  response: RGB
}

export interface Tape {
  /** Horizontal luma resolution in TV lines. */
  luma: number
  chroma: number
  bleed: number
  jitter: number
  tracking: number
  noise: number
  headSwitch: number
  dropout: number
  scanline: number
  ring: number
  /** Vertical raster lines. */
  lines: number
}

export interface Optics {
  distort?: number
  fisheye?: number
  ca?: number
  soft?: number
  softEdge?: number
  sharp?: number
  /** Radius of the softness/sharpening kernel as a fraction of the short side. */
  radius?: number
  vignette?: number
  flash?: number
}

export interface Fx {
  halation?: number
  halationTint?: RGB
  bloom?: number
  diffuse?: number
  leak?: number
  /** Share of frames that get the camera's own leak, 0..1. 1 = every frame. */
  leakOdds?: number
  leakHue?: number
  dust?: number
  scratch?: number
  /** CCD vertical smear from clipped highlights. */
  smear?: number
  /** Dark-weighted sensor chroma noise. */
  chromaNoise?: number
  /** Bits per channel; 8 = off. */
  bits?: number
  weave?: number
  flicker?: number
}

export type Family =
  | 'aesthetic' | '35mm' | 'disposable' | 'digital' | 'instant' | 'cinema' | 'mono' | 'slide' | 'video' | 'experimental' | 'recipe' | 'custom'

export type BodyShape =
  | 'compact' | 'slr' | 'rangefinder' | 'disposable' | 'digicam' | 'folding' | 'instant' | 'cine' | 'super8'
  | 'camcorder' | 'tlr' | 'toy' | 'diver' | 'medium' | 'phone'

export interface Body {
  shape: BodyShape
  shell: string
  grip: string
  accent: string
}

/** Rough description of the scenes a camera flatters; used by local suggestions. */
export interface Suits {
  /** 0 dark .. 1 bright */
  light: number
  /** 0 flat .. 1 harsh */
  contrast: number
  /** 0 muted .. 1 vivid */
  color: number
  /** -1 cool .. 1 warm */
  warmth: number
}

/** One of several films a camera can hold. The first is what it ships loaded with; anything left out follows the camera. */
export interface Film {
  id: string
  name: string
  note: string
  /** Colours of the can. */
  can: [string, string]
  color: ColorModel
  grain?: Partial<Grain>
  fx?: Fx
}

export interface CameraProfile {
  id: string
  name: string
  family: Family
  /** What real material it is modelled on. */
  inspired: string
  note: string
  color: ColorModel
  grain: Grain
  optics?: Optics
  fx?: Fx
  tape?: Tape
  /** Simulated frame rate for video. */
  fps?: number
  frame?: string
  aspect?: string
  stamp?: StampStyle
  body: Body
  suits: Suits
  /** Imported LUT baked after the film model. */
  lutId?: string
  lutMix?: number
  custom?: boolean
  films?: Film[]
  /** Set on a profile that has another film than its first loaded. */
  film?: string
  /** Other words people search for. Never shown. */
  finds?: string
}

export type StampStyle = 'none' | 'led' | 'led-mdy' | 'dots' | 'print' | 'digicam' | 'camcorder'
export const STAMPS: { id: StampStyle; name: string }[] = [
  { id: 'led-mdy', name: 'Segments' }, { id: 'dots', name: 'Dots' }, { id: 'print', name: 'Rounded' }, { id: 'led', name: 'Segments, year first' }, { id: 'digicam', name: 'Digicam' }, { id: 'camcorder', name: 'Camcorder' },
]

export interface Lut3D {
  size: number
  /** RGB triples, red fastest. */
  data: Float32Array
  min: RGB
  max: RGB
  title?: string
}
