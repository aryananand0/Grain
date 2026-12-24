import type { CameraProfile, Family } from '../engine/types'
import { NEGATIVE } from './color-negative'
import { DIGITAL, EXPERIMENTAL, VIDEO } from './digital-video'
import { CINEMA, INSTANT } from './instant-cinema'
import { MONO, SLIDE } from './mono-slide'

export const CAMERAS: CameraProfile[] = [...NEGATIVE, ...DIGITAL, ...INSTANT, ...CINEMA, ...MONO, ...SLIDE, ...VIDEO, ...EXPERIMENTAL]

export const FAMILIES: { id: Family; name: string; blurb: string }[] = [
  { id: '35mm', name: 'Classic 35mm', blurb: 'Colour negative in a metal can' },
  { id: 'disposable', name: 'Disposable', blurb: 'One roll, plastic lens, no settings' },
  { id: 'digital', name: 'Vintage digital', blurb: 'CCD sensors and memory cards' },
  { id: 'instant', name: 'Instant', blurb: 'Prints that develop in your hand' },
  { id: 'cinema', name: 'Cinema', blurb: 'Motion-picture stocks and lab processes' },
  { id: 'mono', name: 'Black and white', blurb: 'Silver, from smooth to coarse' },
  { id: 'slide', name: 'Slide and medium format', blurb: 'Bigger film, denser colour' },
  { id: 'video', name: 'Tape and small gauge', blurb: 'Moving pictures at home' },
  { id: 'experimental', name: 'Experimental', blurb: 'Wrong chemistry, odd lenses' },
]

const byId = new Map(CAMERAS.map((c) => [c.id, c]))
export const builtin = (id: string) => byId.get(id)
export const DEFAULT_CAMERA = 'porto400'
