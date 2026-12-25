import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { cameraById, withFilm } from '../cameras/registry'
import { DEFAULT_CAMERA } from '../cameras'
import { NO_CROP, type Gear, type Recipe } from '../engine/recipe'
import type { CameraProfile, StampStyle } from '../engine/types'

export type ShootMode = 'photo' | 'video' | 'double' | 'half' | 'action' | 'booth' | 'wiggle'
export type FlashMode = 'off' | 'on' | 'torch'
export type Grid = 'off' | 'thirds' | 'square' | 'golden' | 'cross'

export interface Setup { film?: string; leaks?: number }

export interface Settings {
  camera: string
  favorites: string[]
  recent: string[]
  mode: ShootMode
  facing: 'environment' | 'user'
  /** 'auto' follows the selected camera. */
  aspect: string
  landscape: boolean
  frame: string
  stamp: 'auto' | StampStyle
  /** Print today's date on imported pictures instead of the day they were taken. */
  stampToday: boolean
  /** What each camera was last set up with. */
  setup: Record<string, Setup>
  gear: Gear
  gel: number
  temperature: number
  tint: number
  grid: Grid
  level: boolean
  timer: 0 | 3 | 10
  flash: FlashMode
  mirror: boolean
  /** Use the camera sensor's still pipeline when the browser offers it. */
  sensorStills: boolean
  mic: boolean
  tapeSound: boolean
  bitrate: 8 | 16 | 25
  exportSide: 2048 | 3072 | 4096
  seenInstall: boolean
  /** The first-run page explains the camera request before the browser asks. */
  welcomed: boolean
  set: (p: Partial<Settings>) => void
  pickCamera: (id: string) => void
  toggleFavorite: (id: string) => void
  setUp: (id: string, p: Setup) => void
}

export const useSettings = create<Settings>()(
  persist(
    (set, get) => ({
      camera: DEFAULT_CAMERA, favorites: ['porto400', 'overdue400', 'festa27', 'neon800'], recent: [], mode: 'photo', facing: 'environment',
      aspect: 'auto', landscape: false, frame: 'auto', stamp: 'auto', stampToday: false, setup: {}, gear: {}, gel: 0, temperature: 0, tint: 0,
      grid: 'off', level: false, timer: 0, flash: 'off', mirror: true, sensorStills: true, mic: true, tapeSound: true, bitrate: 16, exportSide: 4096, seenInstall: false, welcomed: false,
      set,
      pickCamera: (id) => set({ camera: id, recent: [id, ...get().recent.filter((x) => x !== id)].slice(0, 12) }),
      toggleFavorite: (id) => { const f = get().favorites; set({ favorites: f.includes(id) ? f.filter((x) => x !== id) : [...f, id] }) },
      setUp: (id, p) => set({ setup: { ...get().setup, [id]: { ...get().setup[id], ...p } } }),
    }),
    { name: 'grain-settings', version: 1 },
  ),
)

export const PHOTO_ASPECTS = ['3:4', '1:1', '4:5', '2:3', '9:16', '6:7', '2.39:1']

/** Aspect after applying the camera default and the landscape toggle. Half-frame and booth have fixed cells. */
export function liveAspect(s: Settings): string {
  if (s.mode === 'half' || s.mode === 'action') return '3:4'
  if (s.mode === 'booth') return '1:1'
  let a = s.aspect === 'auto' ? cameraById(s.camera).aspect ?? (s.mode === 'video' ? '9:16' : '3:4') : s.aspect
  const [w, h] = a.split(':').map(Number)
  if (s.landscape && w < h) a = `${h}:${w}`
  return a
}

/** A camera the way the user last left it. */
export const asSetUp = (c: CameraProfile, s: Pick<Settings, 'setup'> = useSettings.getState()) => withFilm(c, s.setup[c.id]?.film)
/** The parts of a recipe that come from how a camera is set up. Undefined values clear those of the camera before it. */
export const setupOf = (id: string, s: Pick<Settings, 'setup'> = useSettings.getState()): Pick<Recipe, 'film' | 'leaks'> => ({ film: s.setup[id]?.film, leaks: s.setup[id]?.leaks })

/** The recipe a picture taken right now would get. */
export function liveRecipe(s: Settings, over: Partial<Recipe> = {}, exposure = 0): Recipe {
  const cam = cameraById(s.camera)
  const adjust: Recipe['adjust'] = {}
  if (exposure) adjust.exposure = exposure
  if (s.temperature) adjust.temperature = s.temperature
  if (s.tint) adjust.tint = s.tint
  return {
    v: 1, camera: s.camera, ...(cam.custom ? { profile: cam } : {}), ...setupOf(s.camera, s), intensity: 1, adjust, gear: { ...s.gear }, gel: s.gel,
    crop: { ...NO_CROP, aspect: liveAspect(s) },
    frame: s.mode === 'half' || s.mode === 'action' || s.mode === 'booth' ? 'none' : s.frame === 'auto' ? cam.frame ?? 'none' : s.frame,
    stamp: s.stamp === 'auto' ? cam.stamp ?? 'none' : s.stamp,
    stampAt: Date.now(), seed: 1, ...over,
  }
}
