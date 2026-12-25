import { useLayoutEffect, useRef } from 'react'
import { asSetUp, useSettings } from '../state/settings'
import { leakOdds } from '../engine/recipe'
import type { CameraProfile, Film } from '../engine/types'

/** A 35 mm can in the film's own two colours. */
const Can = ({ film }: { film: Film }) => (
  <svg viewBox="0 0 44 56" aria-hidden="true">
    <path d="M32 10h9v40h-9z" fill="#5b4a44" /><path d="M34 13h2v3h-2zM34 20h2v3h-2zM34 27h2v3h-2zM34 34h2v3h-2zM34 41h2v3h-2z" fill="#1a1a1a" />
    <path d="M14 1h9v6h-9z" fill="#2c2c2c" />
    <rect x="3" y="5" width="31" height="46" rx="2.5" fill={film.can[0]} />
    <path d="M3 33h31v15.5a2.5 2.5 0 0 1-2.5 2.5h-26A2.5 2.5 0 0 1 3 48.5z" fill={film.can[1]} />
    <path d="M2 5.5h33v4H2zM2 48h33v4H2z" fill="#b9b6ae" />
    <path d="M7 10h4v38H7z" fill="#fff" opacity=".22" /><path d="M28 10h6v38h-6z" fill="#000" opacity=".2" />
  </svg>
)

/** Which film is in the camera. Nothing to choose for cameras that only take one. */
export function FilmPicker({ camera, value, onPick }: { camera: CameraProfile; value?: string; onPick: (id: string) => void }) {
  const row = useRef<HTMLDivElement>(null)
  const on = camera.films?.find((f) => f.id === value) ?? camera.films?.[0]
  // With more films than fit, the one in use is brought into the middle of the row.
  useLayoutEffect(() => {
    const r = row.current, b = r?.querySelector<HTMLElement>('[aria-checked=true]')
    if (r && b) r.scrollLeft += b.getBoundingClientRect().left + b.offsetWidth / 2 - r.getBoundingClientRect().left - r.clientWidth / 2
  }, [camera.id, on?.id])
  if (!camera.films || !on) return null
  return (
    <div className="films">
      <div ref={row} role="radiogroup" aria-label="Film">
        {camera.films.map((f) => <button key={f.id} role="radio" aria-checked={f === on} onClick={() => onPick(f.id)}><Can film={f} /><span>{f.name}</span></button>)}
      </div>
      <p className="small dim">{on.note}</p>
    </div>
  )
}

/** How often stray light gets in. Remembered for each camera. */
export function LeakOdds({ camera, value, onChange, onCommit }: { camera: CameraProfile; value?: number; onChange: (v: number) => void; onCommit?: () => void }) {
  const v = Math.round((value ?? leakOdds(camera)) * 100)
  return <label className="strength"><span>Chance</span><input type="range" min={0} max={100} step={5} value={v} aria-label="Chance of a light leak" aria-valuetext={`${v} in 100 pictures`} onChange={(e) => onChange(Number(e.target.value) / 100)} onPointerUp={onCommit} onKeyUp={onCommit} /><output>{v}%</output></label>
}

/** Film and leaks for the camera in hand. */
export function CameraSetup({ camera }: { camera: CameraProfile }) {
  const setUp = useSettings((s) => s.setUp)
  const { film, leaks } = useSettings((s) => s.setup[camera.id]) ?? {}
  return (<>
    {camera.films && <div className="group"><h3>Film</h3><FilmPicker camera={camera} value={film} onPick={(id) => setUp(camera.id, { film: id })} /></div>}
    <div className="group"><h3>Random light leaks</h3><LeakOdds camera={asSetUp(camera)} value={leaks} onChange={(v) => setUp(camera.id, { leaks: v })} />
      <p className="pad small dim">{(leaks ?? leakOdds(camera)) ? 'Some pictures get stray light at an edge, others none.' : 'Off for this camera.'}</p></div>
  </>)
}
