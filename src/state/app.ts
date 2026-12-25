import { create } from 'zustand'

export type Screen = 'camera' | 'collection' | 'studio' | 'gallery'
export type Sheet = null | { kind: 'settings' } | { kind: 'camera'; id: string } | { kind: 'creator'; id?: string; from?: string } | { kind: 'install' } | { kind: 'diagnostics' }

interface App {
  screen: Screen
  /** Shelf open in the collection. 'best' is the short, simple view. */
  shelf: string
  sheet: Sheet
  /** Photo open in the studio. */
  editing: string | null
  /** Other pictures that receive the same look when the edit is saved. */
  batch: string[]
  toast: { id: number; text: string; tone: 'info' | 'error' } | null
  /** True while a capture, recording or export is running. Updates wait for this. */
  busy: number
  /** Bumped when user cameras change, so lists refresh. */
  camerasRev: number
  go: (s: Screen) => void
  open: (s: Sheet) => void
  edit: (id: string | null, batch?: string[]) => void
  say: (text: string, tone?: 'info' | 'error') => void
  hush: () => void
}

let n = 0
export const useApp = create<App>()((set) => ({
  screen: 'camera', shelf: 'best', sheet: null, editing: null, batch: [], toast: null, busy: 0, camerasRev: 0,
  go: (screen) => set({ screen, sheet: null }),
  open: (sheet) => set({ sheet }),
  edit: (editing, batch = []) => set(editing ? { editing, batch, screen: 'studio', sheet: null } : { editing, batch: [] }),
  say: (text, tone = 'info') => set({ toast: { id: ++n, text, tone } }),
  hush: () => set({ toast: null }),
}))

export const say = (text: string, tone?: 'info' | 'error') => useApp.getState().say(text, tone)
export const fail = (e: unknown, fallback = 'Something went wrong. Try that again.') => {
  console.error(e)
  say(e instanceof Error && e.message ? e.message : fallback, 'error')
}

/** Marks work that must not be interrupted by an app update. */
export async function busy<T>(f: () => Promise<T>): Promise<T> {
  useApp.setState((s) => ({ busy: s.busy + 1 }))
  try { return await f() } finally { useApp.setState((s) => ({ busy: s.busy - 1 })) }
}
