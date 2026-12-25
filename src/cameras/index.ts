import type { CameraProfile, Family } from '../engine/types'
import { AESTHETIC } from './aesthetic'
import { NEGATIVE } from './color-negative'
import { DIGITAL, EXPERIMENTAL, VIDEO } from './digital-video'
import { CINEMA, INSTANT } from './instant-cinema'
import { MONO, SLIDE } from './mono-slide'
import { POCKET } from './pocket'
import { RECIPES } from './recipes'

export const CAMERAS: CameraProfile[] = [...AESTHETIC, ...NEGATIVE, ...POCKET, ...DIGITAL, ...INSTANT, ...CINEMA, ...MONO, ...SLIDE, ...VIDEO, ...EXPERIMENTAL]

export const FAMILIES: { id: Family; name: string; blurb: string }[] = [
  { id: 'aesthetic', name: 'Aesthetic', blurb: 'Known by mood, not by film' },
  { id: '35mm', name: 'Classic 35mm', blurb: 'Colour negative in a metal can' },
  { id: 'disposable', name: 'Disposable', blurb: 'One roll, plastic lens, no settings' },
  { id: 'digital', name: 'Vintage digital', blurb: 'CCD sensors and memory cards' },
  { id: 'instant', name: 'Instant', blurb: 'Prints that develop in your hand' },
  { id: 'cinema', name: 'Cinema', blurb: 'Motion-picture stocks and lab processes' },
  { id: 'mono', name: 'Black and white', blurb: 'Silver, from smooth to coarse' },
  { id: 'slide', name: 'Slide and medium format', blurb: 'Bigger film, denser colour' },
  { id: 'video', name: 'Tape and small gauge', blurb: 'Moving pictures at home' },
  { id: 'experimental', name: 'Experimental', blurb: 'Wrong chemistry, odd lenses' },
  { id: 'recipe', name: 'House recipes', blurb: 'Familiar stocks, altered on purpose' },
]

export { RECIPES }
/** Everything that ships with the app. */
export const LIBRARY = [...CAMERAS, ...RECIPES]

const byId = new Map(LIBRARY.map((c) => [c.id, c]))
export const builtin = (id: string) => byId.get(id)
export const DEFAULT_CAMERA = 'porto400'

/** Shown first everywhere, one for each kind of picture people take most, then the three disposables. The rest wait behind More. */
export const BEST = ['porto400', 'overdue400', 'festa27', 'weekender', 'regent35', 'titan2', 'pico', 'snowday', 'rosewater', 'afterdark', 'neon800', 'minuet', 'press400', 'vhs'].map((id) => byId.get(id)!)
