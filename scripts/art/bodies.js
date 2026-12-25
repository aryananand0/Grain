// The fifteen camera bodies. Each takes the camera's colours and its own seeded variations.
import { THREE, M, at, box, button, cyl, dial, eye, flash, front, group, hsl, isMetal, label, lathe, lens, line, lug, mesh, mixc, pill, plan, ribbed, rrect, screw, slab, soft, viewfinder } from './kit.js'

const PI = Math.PI
const bright = (hex) => hsl(hex).l > 0.45
/** Lettering that stays legible on its background. */
const ink = (bg) => (bright(bg) ? '#1a1918' : '#ece8df')
const name = (t, h, on, x, y, z, o) => at(label(t, h, ink(on), o), x, y, z)
const trim = (c) => (isMetal(c) || bright(c) ? M.chrome() : M.dark('#77787a'))

const bodies = {
  slr(b, r, n) {
    const W = 5.3, D = 1.25, H = 2.35, metal = isMetal(b.shell)
    const g = group()
    g.add(plan(pill(W, D, 0.5), 0.26, M.shell(b.shell), 0, 0.07))
    g.add(plan(pill(W - 0.06, D - 0.05, 0.48), H - 0.2, M.leather(b.grip), 0.2, 0.02))
    const top = M.shell(b.shell)
    g.add(plan(pill(W, D, 0.5), 0.62, top, H - 0.08, 0.09))
    // prism housing
    const s = 0.12 + r() * 0.14, pw = 1.95
    g.add(slab(soft([[-pw / 2, 0, 0.02], [pw / 2, 0, 0.02], [pw / 2 - 0.12, 0.42, 0.1], [0.5 + s, 0.98, 0.14], [-0.5 - s, 0.98, 0.14], [-pw / 2 + 0.12, 0.42, 0.1]]), D * 0.98, top, 0.06, 0.09))
    g.children.at(-1).position.y = H + 0.42
    g.add(slab(rrect(1.1, 0.4, 0.1, 0, H + 0.66), 0.12, metal ? M.satin('#a9a7a2') : M.black(), D / 2 + 0.05, 0.03))
    g.add(name(n, 0.23, metal ? '#111111' : '#000000', 0, H + 0.865, D / 2 + 0.125))
    if (metal) g.children.at(-1).material.color.set('#efece4')
    g.add(dial(0.42, 0.3, trim(b.shell), 1.55, H + 0.5, 0, 34), dial(0.33, 0.24, trim(b.shell), -1.95, H + 0.5, 0, 28))
    g.add(button(0.13, 0.22, M.gloss(b.accent), 2.22, H + 0.5, 0.18), at(cyl(0.22, 0.09, trim(b.shell)), 2.22, H + 0.5, 0.18))
    g.add(lug(-W / 2 - 0.03, H + 0.15, 0.1), lug(W / 2 + 0.03, H + 0.15, 0.1))
    // mirror box plate, self-timer, lens
    g.add(front(cyl(1.3, 0.22, M.satin(metal ? '#c3c0ba' : '#4b4c4e'), 0.04), 0, H * 0.53, D / 2 - 0.06))
    g.add(at(slab(rrect(0.16, 0.7, 0.07), 0.12, trim(b.shell), 0, 0.03), -1.72, H * 0.45, D / 2 + 0.06, 0, 0, 0.12), front(cyl(0.16, 0.14, trim(b.shell)), -1.72, H * 0.83, D / 2))
    const len = 0.95 + r() * 0.7
    g.add(front(lens({ r: 1.13, len, glass: 0.5 + r() * 0.14, accent: b.accent, text: ['GRAIN 50mm 1:1.8', 'GRAIN 35mm 1:2', 'GRAIN 55mm 1:1.4', 'GRAIN 85mm 1:2'][(r() * 4) | 0], grip: r() < 0.4 ? 'scallop' : 'rib', rings: len > 1.3 ? 2 : 1 }), 0, H * 0.53, D / 2 + 0.14))
    return g
  },

  rangefinder(b, r, n) {
    const W = 5.2, D = 1.12, H = 2.15
    const g = group(), top = M.shell(b.shell), z = D / 2
    g.add(plan(pill(W, D, 0.54), 0.22, top, 0, 0.06), plan(pill(W - 0.05, D - 0.05, 0.52), H - 0.1, M.leather(b.grip), 0.16, 0.02), plan(pill(W, D, 0.54), 0.78, top, H, 0.08))
    g.add(viewfinder(0.62, 0.4, 1.78, H + 0.22, z), viewfinder(0.24, 0.24, -0.55, H + 0.3, z), viewfinder(0.78, 0.34, 0.55, H + 0.25, z, '#101011', '#b9b6a8'))
    g.add(line(n, 0.24, ink(isMetal(b.shell) ? '#ffffff' : b.shell), -2.02, H + 0.42, z + 0.012, { weight: 550, max: 1.25 }))
    g.add(dial(0.42, 0.24, trim(b.shell), 1.02, H + 0.76, -0.02, 40), dial(0.34, 0.3, trim(b.shell), -2.0, H + 0.76, 0, 30))
    g.add(at(cyl(0.3, 0.1, trim(b.shell)), 1.95, H + 0.76, 0.08), button(0.12, 0.2, M.gloss(b.accent), 1.95, H + 0.78, 0.08))
    g.add(box(0.8, 0.07, 0.62, M.satin('#8b8a86'), 0, H + 0.77, 0, 0.02))
    g.add(lug(-W / 2 - 0.02, H + 0.1, 0.05), lug(W / 2 + 0.02, H + 0.1, 0.05))
    const metal = bright(b.shell) || r() < 0.35
    g.add(front(cyl(1.02, 0.12, M.satin(), 0.03), 0.12, H * 0.52, z - 0.02))
    const lever = at(slab(rrect(0.17, 0.62, 0.08), 0.12, trim('#bbbbbb'), 0, 0.03), -1.2, H * 0.22, z + 0.04, 0, 0, 0.35); g.add(lever)
    g.add(front(lens({ r: 0.86, len: 0.72 + r() * 0.35, glass: 0.44 + r() * 0.08, accent: b.accent, metal, text: r() < 0.5 ? 'GRAIN 35mm 1:2' : 'GRAIN 40mm 1:2.8', grip: r() < 0.5 ? 'scallop' : 'rib' }), 0.12, H * 0.52, z + 0.08))
    return g
  },

  compact(b, r, n) {
    const W = 4.7, D = 1.35, H = 2.55, z = D / 2
    const g = group(), skin = M.shell(b.shell)
    g.add(slab(soft([[-W / 2, 0, 0.42], [W / 2, 0, 0.5], [W / 2, H - 0.12, 0.5], [0.7, H + 0.02, 0.6], [-W / 2, H, 0.42]]), D, skin, 0, 0.2))
    // grip and recessed lens panel
    g.add(slab(soft([[-W / 2 + 0.02, 0.18, 0.3], [-W / 2 + 0.85, 0.18, 0.26], [-W / 2 + 0.95, H * 0.78, 0.26], [-W / 2 + 0.02, H * 0.78, 0.3]]), 0.5, M.rubber(mixc(b.grip, '#000000', 0.15)), z - 0.02, 0.16))
    g.add(slab(soft([[-0.85, 0.32, 0.5], [1.75, 0.32, 0.5], [1.75, H - 0.34, 0.5], [-0.85, H - 0.34, 0.5]]), 0.2, M.plastic(mixc(b.grip, '#101010', 0.5)), z + 0.02, 0.06))
    g.add(front(eye({ r: 0.84, len: 0.42, accent: b.accent }), 0.32, H * 0.46, z + 0.06))
    g.add(flash(0.8, 0.4, 1.58, H - 0.62, z + 0.02), viewfinder(0.42, 0.28, 0.42, H - 0.36, z + 0.02), viewfinder(0.18, 0.18, -0.18, H - 0.31, z + 0.02, '#0c0c0c', '#401414'))
    g.add(line(n, 0.23, ink(b.shell), -2.0, H - 0.3, z + 0.012, { weight: 650, max: 1.45 }))
    g.add(plan(pill(0.95, 0.5, 0.24), 0.08, M.plastic('#19191a'), H - 0.01, 0.03)); g.children.at(-1).position.x = -1.45
    g.add(button(0.2, 0.16, M.gloss(b.accent), -1.62, H - 0.02, 0), lug(W / 2 + 0.02, H * 0.72, 0))
    return g
  },

  disposable(b, r, n) {
    const W = 4.6, D = 1.15, H = 2.25, z = D / 2
    const g = group()
    g.add(slab(rrect(W, H, 0.16), D - 0.12, M.plastic('#161617'), 0, 0.06))
    // printed card sleeve with cut-outs left open for lens, flash and finder
    const card = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.28 })
    const s = soft([[-W / 2 - 0.02, 0.1, 0.03], [W / 2 + 0.02, 0.1, 0.03], [W / 2 + 0.02, H - 0.24, 0.03], [-W / 2 - 0.02, H - 0.24, 0.03]])
    const hole = new THREE.Path(); hole.absarc(0.05, H * 0.45, 0.8, 0, PI * 2, true); s.holes.push(hole)
    g.add(slab(s, D + 0.03, card(b.shell), 0, 0.015))
    // graphics: a diagonal sweep and a horizon, cut to the card
    const sweep = (soft([[-W / 2, 0.12, 0.01], [-0.95, 0.12, 0.01], [-1.5, 1.98, 0.01], [-W / 2, 1.98, 0.01]]))
    g.add(slab(sweep, 0.02, card(b.grip), z + 0.018, 0.004), slab(soft([[-0.95 + 0.06, 0.12, 0.01], [-0.95 + 0.24, 0.12, 0.01], [-1.5 + 0.24, 1.98, 0.01], [-1.5 + 0.06, 1.98, 0.01]]), 0.02, card(b.accent), z + 0.018, 0.004))
    const l = name(n, n.length > 9 ? 0.3 : 0.36, b.grip, -1.88, 1.05, z + 0.036, { weight: 750, width: 118 }); l.rotation.z = PI / 2; g.add(l)
    g.add(front(eye({ r: 0.62, len: 0.24, accent: '#2c2c2d' }), 0.05, H * 0.45, z - 0.06))
    g.add(flash(0.9, 0.52, 1.6, 1.28, z + 0.03), viewfinder(0.4, 0.3, 0.05, H - 0.33, z - 0.02))
    g.add(name(`${/\b(24|27|36)$/.exec(n)?.[1] ?? 27} exp`, 0.2, b.shell, 1.6, 0.42, z + 0.036, { weight: 600 }))
    const wheel = ribbed(0.42, 0.14, M.plastic('#1d1d1e'), 34, 0.05); g.add(at(wheel, -1.55, H - 0.07, -0.2))
    g.add(button(0.2, 0.1, M.plastic(b.accent), 1.35, H - 0.01, 0.05))
    return g
  },

  digicam(b, r, n) {
    const W = 4.3, D = 0.95, H = 2.55, z = D / 2, metal = isMetal(b.shell)
    const g = group(), skin = metal ? M.satin(mixc(b.shell, '#ffffff', 0.2)) : hsl(b.shell).l < 0.2 ? M.paint(b.shell) : M.gloss(b.shell)
    g.add(slab(rrect(W, H, 0.34 + r() * 0.24), D, skin, 0, 0.13))
    g.add(slab(soft([[-W / 2 + 0.16, 0.2, 0.18], [-W / 2 + 0.62, 0.2, 0.18], [-W / 2 + 0.62, H - 0.3, 0.18], [-W / 2 + 0.16, H - 0.3, 0.18]]), 0.18, M.rubber(b.grip), z + 0.02, 0.07))
    const x = 0.42, y = H * 0.45, L = 0.42 + r() * 0.5
    // telescoping zoom: three polished tubes
    const steel = metal || bright(b.shell) ? M.satin('#cfcdc9') : M.dark('#5c5d60')
    g.add(front(group(cyl(1.02, 0.12, M.chrome(), 0.04), at(cyl(0.92, 0.12 + L * 0.42, steel, 0.02), 0, 0.02), at(cyl(0.8, L * 0.8 + 0.1, steel, 0.02), 0, 0.02)), x, y, z - 0.02))
    g.add(front(eye({ r: 0.7, len: 0.2, accent: b.accent, body: '#1a1a1b' }), x, y, z + L * 0.8))
    g.add(flash(0.72, 0.34, -1.12, H - 0.62, z), viewfinder(0.26, 0.2, -0.3, H - 0.5, z), viewfinder(0.12, 0.12, 1.66, H - 0.46, z, '#0c0c0c', '#5a1a12'))
    g.add(line(n, 0.22, ink(b.shell), 1.92, 0.24, z + 0.012, { weight: 620, align: 1, max: 0.92 }))
    g.add(at(cyl(0.3, 0.12, M.chrome()), -1.15, H - 0.02, 0), button(0.2, 0.18, steel, -1.15, H - 0.02, 0), at(plan(pill(0.5, 0.2, 0.1), 0.07, M.chrome(), 0, 0.02), -0.3, H - 0.02, 0))
    return g
  },

  folding(b, r, n) {
    const W = 4.7, D = 0.95, H = 2.9, z = D / 2
    const g = group(), edge = M.shell(b.shell)
    g.add(slab(rrect(W, H, 0.34), D, edge, 0, 0.1), slab(rrect(W - 0.3, H - 0.3, 0.24, 0, 0.15), 0.1, M.leather(b.grip), z, 0.02))
    // open door, struts and bellows
    const reach = 2.0, y0 = 0.62
    g.add(slab(rrect(2.9, 2.35, 0.18, 0, 0.3), 0.14, M.void(), z + 0.03, 0.02))
    g.add(box(2.8, 0.1, reach + 0.25, edge, 0, 0.26, z + reach / 2 + 0.12, 0.05), box(2.45, 0.05, reach, M.leather(b.grip), 0, 0.36, z + reach / 2 + 0.05, 0.02))
    g.add(box(0.1, 0.07, reach, M.chrome(), -0.62, 0.4, z + reach / 2, 0.02), box(0.1, 0.07, reach, M.chrome(), 0.62, 0.4, z + reach / 2, 0.02))
    const folds = 9, hide = M.leather(mixc(b.accent, '#0c0b0b', isMetal(b.accent) ? 0.96 : 0.35))
    for (let i = 0; i < folds; i++) {
      const t = i / (folds - 1), s = 2.25 - t * 0.85, zz = z + 0.12 + t * (reach - 0.55)
      for (const k of [0, 1]) g.add(slab(rrect(s - k * 0.22, s - k * 0.22, 0.12, 0, 1.55 - (s - k * 0.22) / 2), 0.09, hide, zz + k * 0.075, 0.04))
    }
    const f = z + reach - 0.42
    g.add(slab(soft([[-0.78, 0.46, 0.1], [0.78, 0.46, 0.1], [0.78, 2.3, 0.5], [-0.78, 2.3, 0.5]]), 0.12, M.shell(isMetal(b.shell) ? b.shell : '#a8a59d'), f, 0.03))
    g.add(front(group(cyl(0.72, 0.22, M.satin(), 0.04), at(ribbed(0.66, 0.12, M.chrome(), 60, 0.03), 0, 0.2)), 0, y0 + 0.93, f + 0.05))
    g.add(front(eye({ r: 0.52, len: 0.2, accent: b.accent, body: '#111112' }), 0, y0 + 0.93, f + 0.36))
    for (const s of [-1, 1]) g.add(at(box(0.06, 1.7, 0.09, M.chrome(), 0, 0, 0, 0.02), s * 1.22, 0.5, z + 0.5, 0.95, 0, 0))
    // finder on top
    g.add(box(1.05, 0.42, 0.55, edge, -0.2, H - 0.04, 0.05, 0.08), viewfinder(0.5, 0.24, -0.2, H + 0.06, 0.32))
    g.add(dial(0.34, 0.2, M.chrome(), 1.65, H - 0.03, 0, 30), dial(0.28, 0.14, M.chrome(), -1.75, H - 0.03, 0, 26))
    { const t = name(n, 0.22, b.grip, 1.86, 1.5, z + 0.062); t.rotation.z = PI / 2; t.scale.setScalar(Math.min(1, 1.9 / t.userData.w)); g.add(t) }
    return g
  },

  instant(b, r, n) {
    const W = 4.5, H = 3.6, g = group(), skin = M.plastic(b.shell), dark = M.plastic(b.grip)
    // side profile, extruded across the width: deep base, sloping face, flash bar on top
    const prof = soft([[-1.5, 0, 0.3], [1.55, 0, 0.35], [1.55, 1.05, 0.22], [0.92, 1.55, 0.3], [0.8, H, 0.4], [-0.75, H, 0.45], [-1.5, 1.4, 0.6]])
    const body = slab(prof, W, skin, 0, 0.16); const turn = group(body); turn.rotation.y = -PI / 2; g.add(turn)
    g.add(box(W - 0.5, 0.16, 0.2, M.void(), 0, 0.42, 1.5, 0.05), box(W - 0.3, 0.07, 0.1, M.chrome('#8c8a86'), 0, 0.32, 1.56, 0.02))
    const face = (o) => { const q = group(o); q.position.set(0, 1.62, 0.95); q.rotation.x = -0.055; return q }
    g.add(face(group(
      slab(rrect(W - 0.24, 1.86, 0.26, 0, 0.02), 0.16, dark, 0, 0.05),
      front(eye({ r: 0.8, len: 0.42, accent: b.accent, body: '#19191a' }), 0.12, 0.88, 0.02),
      flash(1.0, 0.56, -1.42, 1.08, 0.06), viewfinder(0.5, 0.42, 1.45, 1.12, 0.06), front(cyl(0.2, 0.14, M.gloss(b.accent), 0.05), -1.42, 0.45, 0.05),
      front(cyl(0.13, 0.05, M.window('#201010'), 0.02), 1.45, 0.62, 0.07))))
    // colour stripes down the front, our own order
    const hues = [b.accent, mixc(b.accent, '#f2c14b', 0.55), mixc(b.accent, '#3b7f8c', 0.75)]
    hues.forEach((c, i) => g.add(box(0.13, 0.62, 0.03, M.gloss(c), 0.12 - 0.17 + i * 0.17, 0.62, 1.555, 0.012)))
    g.add(line(n, 0.24, ink(b.shell), -1.98, 0.9, 1.562, { weight: 650, max: 1.6 }))
    return g
  },

  cine(b, r, n) {
    const g = group(), skin = M.paint(b.shell), dark = M.paint(b.grip)
    g.add(box(1.7, 2.3, 3.5, skin, 0, 0.25, -0.6, 0.14))
    g.add(box(1.76, 0.24, 3.4, dark, 0, 0.12, -0.6, 0.05), box(1.1, 0.2, 1.5, M.satin('#77767a'), 0, 0, -0.5, 0.04))
    // two film rolls in one magazine on top
    const R = 1.12
    for (const zz of [-1.5, 0.35]) { const m = cyl(R, 1.3, skin, 0.1); const o = group(m); o.rotation.z = PI / 2; o.position.set(0.65, 3.45, zz); g.add(o)
      const cap = group(ribbed(0.36, 0.1, M.satin(), 30, 0.03)); cap.rotation.z = -PI / 2; cap.position.set(0.64, 3.45, zz); g.add(cap)
      const rim = group(lathe([[0.9, 0], [0.9, 0.04], [0.84, 0.04], [0.84, 0]], M.satin('#8b8a88'))); rim.rotation.z = -PI / 2; rim.position.set(0.65, 3.45, zz); g.add(rim) }
    g.add(box(1.3, 1.1, 1.8, skin, 0, 2.4, -0.6, 0.1))
    // side door, dial and plate
    g.add(box(0.06, 1.7, 2.3, dark, 0.86, 0.6, -0.8, 0.03)); { const k = group(ribbed(0.3, 0.16, M.satin(), 30, 0.03)); k.rotation.z = -PI / 2; k.position.set(0.88, 1.45, -1.5); g.add(k) }
    const pl = label(n, 0.32, ink(b.grip), { weight: 600 }); at(pl, 0.9, 1.45, -0.45, 0, PI / 2, 0); g.add(pl)
    // turret or prime, with matte box
    const z = 1.15
    g.add(slab(rrect(1.62, 2.1, 0.2, 0, 0.36), 0.12, M.satin('#6f6e6c'), z + 0.02, 0.03))
    if (r() < 0.45) {
      g.add(front(cyl(0.95, 0.16, M.satin('#9b9994'), 0.03), 0, 1.4, z + 0.06))
      for (const [a, rr, l] of [[PI / 2 + 0.2, 0.46, 1.5], [PI * 1.18, 0.38, 0.8], [PI * 1.85, 0.42, 1.1]]) g.add(front(lens({ r: rr, len: l, glass: 0.55, accent: b.accent, text: 'GRAIN CINE 25', metal: isMetal(b.shell) }), Math.cos(a) * 0.52, 1.4 + Math.sin(a) * 0.52, z + 0.2))
    } else {
      g.add(front(lens({ r: 0.78, len: 1.5, glass: 0.62, accent: b.accent, text: 'GRAIN CINE 40mm T1.9', rings: 2 }), 0, 1.4, z + 0.06))
      const mb = rrect(2.5, 1.9, 0.12, 0, 0.45), hole = new THREE.Path(); hole.moveTo(-1.02, 0.66); hole.lineTo(-1.02, 2.14); hole.lineTo(1.02, 2.14); hole.lineTo(1.02, 0.66); hole.closePath(); mb.holes.push(hole)
      g.add(slab(mb, 0.55, M.matte('#121213'), z + 1.62, 0.04))
      g.add(at(box(2.3, 0.06, 0.95, M.matte('#141415'), 0, 0, 0, 0.02), 0, 2.32, z + 2.2, 0.16, 0, 0))
      for (const s of [-0.62, 0.62]) { const rod = group(cyl(0.07, 2.3, M.chrome(), 0.01, 24)); rod.rotation.x = PI / 2; rod.position.set(s, 0.36, z - 0.3); g.add(rod) }
    }
    // eyepiece along the left side
    { const ep = group(cyl(0.24, 1.9, M.black(), 0.04), at(cyl(0.36, 0.4, M.rubber(), 0.08), 0, -0.3, 0)); ep.rotation.x = PI / 2; ep.position.set(-1.1, 2.0, -2.0); g.add(ep) }
    g.add(box(0.24, 0.26, 2.6, M.dark(), 0, 4.72, -0.55, 0.08), box(0.2, 0.3, 0.2, M.dark(), 0, 4.5, 0.4, 0.05), box(0.2, 0.3, 0.2, M.dark(), 0, 4.5, -1.5, 0.05))
    g.scale.setScalar(0.92)
    return g
  },

  super8(b, r, n) {
    const g = group(), skin = M.paint(b.shell), dark = M.leather(b.grip)
    const side = soft([[-2.1, 1.9, 0.3], [1.3, 1.9, 0.12], [1.3, 3.75, 0.2], [0.6, 3.95, 0.3], [-1.9, 3.95, 0.4], [-2.1, 3.6, 0.3]])
    const turn = group(slab(side, 1.35, skin, 0, 0.12)); turn.rotation.y = -PI / 2; g.add(turn)
    g.add(box(1.42, 1.1, 2.5, dark, 0, 2.3, -0.55, 0.05))
    const gr = group(slab(soft([[-0.85, 0, 0.3], [0.1, 0, 0.26], [0.35, 2.05, 0.12], [-0.62, 2.05, 0.12]]), 0.95, M.leather(b.grip), 0, 0.2)); gr.rotation.y = -PI / 2; g.add(gr)
    g.add(box(0.99, 0.1, 1.05, M.chrome(), 0, -0.02, -0.38, 0.04))
    g.add(at(box(0.3, 0.44, 0.22, M.gloss(b.accent), 0, 0, 0, 0.09), 0, 1.35, 0.3, -0.12))
    g.add(front(lens({ r: 0.84, len: 1.65, glass: 0.6, accent: b.accent, text: 'GRAIN ZOOM 8-64mm', rings: 2 }), 0, 2.86, 1.25), slab(rrect(1.2, 1.7, 0.15, 0, 2.02), 0.1, M.satin('#8b8a86'), 1.32, 0.03))
    g.add(viewfinder(0.5, 0.26, 0, 3.56, 1.3))
    const pl = label(n, 0.27, ink(b.grip), { weight: 600 }); g.add(at(pl, 0.722, 2.95, -0.6, 0, PI / 2, 0))
    { const k = group(ribbed(0.34, 0.16, M.satin(), 30, 0.03)); k.rotation.z = -PI / 2; k.position.set(0.7, 3.62, 0.55); g.add(k) }
    { const ep = group(cyl(0.3, 0.5, M.rubber(), 0.1)); ep.rotation.x = -PI / 2; ep.position.set(0, 3.45, -2.05); g.add(ep) }
    return g
  },

  camcorder(b, r, n) {
    const g = group(), metal = isMetal(b.shell), skin = metal ? M.satin(mixc(b.shell, '#fff', 0.15)) : M.plastic(b.shell), dark = M.plastic(b.grip)
    const side = soft([[-2.5, 0.1, 0.35], [1.7, 0.1, 0.3], [1.95, 0.5, 0.3], [1.95, 2.15, 0.3], [-2.2, 2.3, 0.4], [-2.5, 1.9, 0.3]])
    const turn = group(slab(side, 1.7, skin, 0, 0.14)); turn.rotation.y = -PI / 2; g.add(turn)
    // tape door on the side
    g.add(box(0.12, 1.45, 2.7, dark, 0.86, 0.42, -0.75, 0.05), box(0.05, 0.62, 1.5, M.window('#15171a'), 0.93, 0.92, -0.75, 0.02))
    const pl = label(n, 0.26, ink(b.grip), { weight: 650 }); g.add(at(pl, 0.925, 0.68, -0.75, 0, PI / 2, 0))
    // lens block
    g.add(slab(rrect(1.75, 1.75, 0.3, 0, 0.35), 0.55, dark, 1.95, 0.12))
    g.add(front(lens({ r: 0.76, len: 1.0, glass: 0.66, accent: b.accent, text: 'GRAIN VIDEO ZOOM 12x', rings: 1 }), 0, 1.22, 2.16))
    g.add(flash(0.7, 0.2, 0, 2.18, 1.55, b.grip))
    // viewfinder tube, handle and microphone
    { const e = group(cyl(0.34, 2.3, dark, 0.08), at(cyl(0.46, 0.45, M.rubber(), 0.12), 0, -0.4, 0)); e.rotation.x = PI / 2; e.position.set(-0.15, 2.72, -1.9); g.add(e) }
    { const m = group(cyl(0.17, 1.1, M.matte('#1c1c1d'), 0.07)); m.rotation.x = PI / 2; m.position.set(0.5, 2.62, 0.75); g.add(m) }
    g.add(box(0.36, 0.4, 0.9, dark, -0.15, 2.2, -0.9, 0.08), box(0.3, 0.3, 0.4, dark, 0.5, 2.28, 1.1, 0.06))
    g.add(box(0.3, 0.1, 0.5, M.gloss(b.accent), 0.3, 2.27, -1.6, 0.05), box(0.03, 0.1, 2.5, M.gloss(b.accent), 0.93, 1.72, -0.75, 0.012))
    return g
  },

  tlr(b, r, n) {
    const W = 2.7, D = 2.6, H = 4.0, z = D / 2, g = group(), hide = M.leather(b.grip), edge = M.shell(b.shell)
    g.add(box(W, H, D, edge, 0, 0, 0, 0.16), box(W + 0.03, H - 0.5, D - 0.42, hide, 0, 0.25, 0, 0.04), box(W - 0.42, H - 0.5, 0.1, hide, 0, 0.25, z - 0.03, 0.04))
    // focusing panel with two lenses
    g.add(slab(soft([[-1.02, 0.42, 0.4], [1.02, 0.42, 0.4], [1.02, 3.72, 0.4], [-1.02, 3.72, 0.4]]), 0.36, isMetal(b.shell) ? edge : M.satin('#a8a59e'), z + 0.16, 0.07))
    const L = (y, l, t) => front(lens({ r: 0.72, len: l, glass: 0.6, accent: b.accent, text: t, metal: true, grip: 'rib' }), 0, y, z + 0.33)
    g.add(L(1.35, 0.55, 'GRAIN 75mm 1:3.5'), L(2.88, 0.45, 'GRAIN VIEW 1:2.8'))
    g.add(name(n, 0.2, '#ffffff', 0, 2.115, z + 0.348, { weight: 620 }))
    // hood
    g.add(box(2.35, 0.12, 2.3, edge, 0, H - 0.02, 0, 0.04))
    const leaf = M.leather(b.grip)
    g.add(at(box(2.1, 1.15, 0.05, leaf, 0, 0, 0, 0.02), 0, H + 0.08, 0.98, -0.1), at(box(2.1, 1.3, 0.05, leaf, 0, 0, 0, 0.02), 0, H + 0.08, -0.98, 0.1), at(box(0.05, 1.1, 1.9, leaf, 0, 0, 0, 0.02), 1.03, H + 0.08, 0, 0, 0, -0.04), at(box(0.05, 1.1, 1.9, leaf, 0, 0, 0, 0.02), -1.03, H + 0.08, 0, 0, 0, 0.04))
    // focus knob and crank on the side
    { const k = group(ribbed(0.58, 0.32, M.satin(), 44, 0.04), at(cyl(0.44, 0.02, M.black(), 0.008), 0, 0.315, 0)); k.rotation.z = -PI / 2; k.position.set(W / 2, 1.2, 0.2); g.add(k) }
    { const k = group(cyl(0.4, 0.14, M.satin(), 0.03)); k.rotation.z = -PI / 2; k.position.set(W / 2, 2.9, -0.2); g.add(k) }
    g.add(lug(-W / 2 - 0.02, 3.6, 0.4), lug(W / 2 + 0.05, 3.6, 0.6))
    return g
  },

  toy(b, r, n) {
    const W = 4.6, D = 1.7, H = 2.75, z = D / 2, g = group(), skin = M.plastic(b.shell), dark = M.plastic(b.grip)
    g.add(slab(soft([[-W / 2, 0, 0.35], [W / 2, 0, 0.35], [W / 2, 2.2, 0.35], [-W / 2, 2.2, 0.35]]), D, skin, 0, 0.18))
    g.add(slab(soft([[-1.35, 1.9, 0.1], [1.35, 1.9, 0.1], [1.1, H + 0.05, 0.25], [-1.1, H + 0.05, 0.25]]), D * 0.8, skin, 0, 0.12))
    g.add(flash(1.1, 0.4, -0.35, 2.22, D * 0.4 + 0.01, b.grip), viewfinder(0.42, 0.34, 0.8, 2.25, D * 0.4))
    g.add(slab(rrect(W - 0.5, 1.6, 0.2, 0, 0.26), 0.08, dark, z, 0.03))
    g.add(front(group(cyl(1.12, 0.42, skin, 0.08), at(ribbed(1.0, 0.42, dark, 26, 0.08), 0, 0.4)), 0, 1.1, z))
    g.add(front(eye({ r: 0.86, len: 0.26, accent: b.accent, body: '#151516' }), 0, 1.1, z + 0.72))
    { const t = name(n, 0.23, b.grip, 1.82, 1.06, z + 0.052, { weight: 700 }); t.rotation.z = PI / 2; t.scale.setScalar(Math.min(1, 1.35 / t.userData.w)); g.add(t) }
    g.add(dial(0.42, 0.26, dark, 1.65, 2.18, 0, 18), at(cyl(0.3, 0.1, M.plastic(b.accent), 0.04), -1.75, 2.18, 0.2))
    g.add(front(cyl(0.1, 0.08, M.plastic(b.accent), 0.03), 1.62, 1.55, z + 0.03))
    return g
  },

  diver(b, r, n) {
    const W = 4.6, D = 1.9, H = 2.9, z = D / 2, g = group(), skin = M.gloss(b.shell), dark = M.rubber(b.grip)
    g.add(slab(rrect(W, H, 0.75), D, skin, 0, 0.32), slab(rrect(W + 0.1, H + 0.1, 0.78, 0, -0.05), 0.3, dark, -0.1, 0.1))
    g.add(front(group(cyl(1.18, 0.5, dark, 0.12), at(ribbed(1.08, 0.2, M.plastic(b.shell), 16, 0.1), 0, 0.42)), 0.25, H * 0.47, z - 0.05))
    g.add(front(eye({ r: 0.9, len: 0.18, accent: b.accent, tint: '#0d2a38' }), 0.25, H * 0.47, z + 0.52))
    g.add(viewfinder(0.7, 0.36, 0.25, H - 0.44, z - 0.04), box(1.5, 0.3, 1.1, dark, 0.25, H - 0.06, 0, 0.12))
    { const k = group(ribbed(0.5, 0.42, M.plastic(b.accent), 12, 0.12)); k.position.set(-1.5, H - 0.05, 0); g.add(k) }
    { const k = group(ribbed(0.36, 0.3, dark, 12, 0.08)); k.position.set(1.72, H - 0.05, 0); g.add(k) }
    for (const [x, y] of [[-1.95, 0.42], [1.95, 0.42], [-1.95, H - 0.5], [1.95, H - 0.5]]) g.add(screw(x, y, z - 0.1, 0.13))
    g.add(line(n, 0.26, ink(b.shell), -2.02, H * 0.47, z + 0.012, { weight: 750, max: 1.02 }))
    return g
  },

  medium(b, r, n) {
    const g = group(), edge = M.shell(b.shell), hide = M.leather(b.grip), W = 2.95, H = 2.95, D = 2.5, z = D / 2
    g.add(box(W, H, D, edge, 0, 0.12, 0, 0.12), box(W + 0.03, H - 0.42, D - 0.4, hide, 0, 0.33, 0, 0.03), box(W - 0.36, H - 0.42, 0.06, hide, 0, 0.33, z - 0.01, 0.02))
    g.add(box(W - 0.1, 0.14, D + 0.9, M.satin('#8e8c88'), 0, 0, -0.3, 0.04))
    // film back with dark slide
    g.add(box(W - 0.06, H - 0.1, 1.05, edge, 0, 0.2, -z - 0.56, 0.12), box(W, H - 0.55, 0.72, hide, 0, 0.42, -z - 0.56, 0.03), box(0.5, 0.05, 0.4, M.chrome(), W / 2 + 0.12, 2.1, -z - 0.02, 0.02))
    { const k = group(ribbed(0.34, 0.14, M.satin(), 30, 0.03)); k.rotation.z = -PI / 2; k.position.set(W / 2, 1.5, -z - 0.56); g.add(k) }
    { const k = group(ribbed(0.54, 0.4, M.satin(), 40, 0.045), at(cyl(0.4, 0.02, M.black(), 0.008), 0, 0.395, 0)); k.rotation.z = -PI / 2; k.position.set(W / 2, 1.6, 0.15); g.add(k) }
    const tall = r() < 0.5
    if (tall) { // prism finder
      const t = group(slab(soft([[-1.55, 0, 0.05], [1.2, 0, 0.05], [1.05, 0.55, 0.2], [0.1, 1.15, 0.25], [-1.35, 0.95, 0.2]]), 2.0, edge, 0, 0.12)); t.rotation.y = -PI / 2; t.position.y = H + 0.1; g.add(t)
      g.add(slab(rrect(1.4, 0.34, 0.08, 0, H + 0.2), 0.1, M.black(), 1.18, 0.03), name(n, 0.23, '#000000', 0, H + 0.375, 1.245))
    } else { // waist-level hood
      const leaf = M.paint(isMetal(b.shell) ? '#26272a' : b.shell)
      g.add(box(2.5, 0.14, 2.2, edge, 0, H + 0.08, 0, 0.04), at(box(2.2, 1.05, 0.05, leaf, 0, 0, 0, 0.02), 0, H + 0.18, 0.92, -0.08), at(box(2.2, 1.25, 0.05, leaf, 0, 0, 0, 0.02), 0, H + 0.18, -0.92, 0.08), at(box(0.05, 1.0, 1.8, leaf, 0, 0, 0, 0.02), 1.08, H + 0.18, 0), at(box(0.05, 1.0, 1.8, leaf, 0, 0, 0, 0.02), -1.08, H + 0.18, 0))
      g.add(name(n, 0.22, b.grip, 0, 0.5, z + 0.026))
    }
    g.add(front(cyl(1.28, 0.16, M.satin(), 0.04), 0, 1.66, z - 0.04))
    g.add(front(lens({ r: 1.16, len: 1.25 + r() * 0.4, glass: 0.6, accent: b.accent, metal: r() < 0.4, text: 'GRAIN 80mm 1:2.8', rings: 2 }), 0, 1.66, z + 0.1))
    g.add(front(cyl(0.17, 0.12, M.chrome(), 0.04), 1.2, 0.42, z))
    return g
  },

  phone(b, r, n) {
    const W = 2.2, H = 4.7, D = 0.72, z = D / 2, g = group(), skin = M.satin(b.shell), dark = M.gloss(b.grip)
    g.add(slab(rrect(W, H, 0.5), D, skin, 0, 0.16), slab(rrect(W - 0.24, H - 0.24, 0.42, 0, 0.12), 0.08, M.paint(b.shell), z, 0.03))
    g.add(slab(rrect(W - 0.44, 1.5, 0.4, 0, H - 1.86), 0.14, dark, z + 0.05, 0.05))
    g.add(front(eye({ r: 0.46, len: 0.12, accent: '#c9ccd0', body: '#0d0d0e' }), -0.22, H - 1.1, z + 0.1))
    g.add(front(cyl(0.17, 0.05, M.chrome(), 0.02), 0.52, H - 0.88, z + 0.1), front(cyl(0.12, 0.06, M.lamp(), 0.03), 0.52, H - 1.3, z + 0.1))
    g.add(name(n, 0.24, b.shell, 0, 1.75, z + 0.05, { weight: 600 }), slab(rrect(0.8, 0.07, 0.03, 0, 1.35), 0.03, M.gloss(b.accent), z + 0.04, 0.01))
    for (let i = 0; i < 5; i++) g.add(slab(rrect(0.5, 0.045, 0.02, 0, 0.5 + i * 0.11), 0.03, M.void(), z + 0.035, 0.008))
    g.add(at(cyl(0.17, 0.42, M.plastic(b.grip), 0.06), 0.68, H - 0.04, -0.05), box(0.08, 0.7, 0.24, M.chrome(), W / 2 + 0.02, 3.0, 0, 0.03))
    return g
  },
}
export const build = (shape, body, r, name) => bodies[shape](body, r, name)
