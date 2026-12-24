import type { CameraProfile } from '../engine/types'

/** Structural check for built-in and imported cameras. Returns human-readable problems. */
export function validateCamera(p: unknown): string[] {
  const e: string[] = []
  if (!p || typeof p !== 'object') return ['Not a camera.']
  const c = p as CameraProfile
  const str = (k: 'id' | 'name' | 'family' | 'note' | 'inspired') => { if (typeof c[k] !== 'string') e.push(`${k} is missing.`) }
  ;(['id', 'name', 'family', 'note', 'inspired'] as const).forEach(str)
  if (typeof c.name === 'string' && (c.name.length < 1 || c.name.length > 40)) e.push('The name must be 1 to 40 characters.')
  const walk = (v: unknown, path: string) => {
    if (typeof v === 'number') { if (!Number.isFinite(v) || Math.abs(v) > 1000) e.push(`${path} is out of range.`) }
    else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`))
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, `${path}.${k}`)
  }
  if (!c.color || typeof c.color !== 'object') e.push('color is missing.')
  else {
    walk(c.color, 'color')
    for (const k of ['toe', 'shoulder'] as const) if (c.color[k] !== undefined && !(c.color[k]! >= 0.8 && c.color[k]! <= 8)) e.push(`color.${k} must be between 0.8 and 8.`)
    const con = [c.color.contrast ?? 1].flat()
    if (con.some((v) => !(v >= 0.3 && v <= 2.5))) e.push('color.contrast must be between 0.3 and 2.5.')
    if (c.color.mix && c.color.mix.length !== 9) e.push('color.mix needs nine numbers.')
    for (const k of ['balance', 'shift', 'black', 'white', 'mono'] as const) if (c.color[k] && c.color[k]!.length !== 3) e.push(`color.${k} needs three numbers.`)
  }
  if (!c.grain || typeof c.grain.amount !== 'number' || typeof c.grain.size !== 'number' || c.grain.response?.length !== 3) e.push('grain is incomplete.')
  else if (c.grain.amount < 0 || c.grain.amount > 1.5 || c.grain.size < 0.3 || c.grain.size > 4) e.push('grain is out of range.')
  if (c.optics) walk(c.optics, 'optics')
  if (c.fx) walk(c.fx, 'fx')
  if (c.tape) walk(c.tape, 'tape')
  if (!c.body || !['shell', 'grip', 'accent'].every((k) => /^#[0-9a-f]{6}$/i.test((c.body as any)[k]))) e.push('body colours must be hex values.')
  if (!c.suits) e.push('suits is missing.')
  return e
}
