import { deckOcclusion } from './deck-occlusion.js'
import { roadDetail } from './road-detail.js'
import { normalSteps } from './geometry-steps.js'
import { finishBuild } from './build-steps.js'
import * as T from 'three'
import { wearAtlas } from './wear.js'
import { fixedTile, roadVisibility } from './road-culling.js'
import { CUT_WIDTH, CUT_CENTER, HALF_WIDTH, FORK_X } from '../shared/track.js'

// The opacity profile breaks up only the final 30 cm of the bank. At
// the very ends of a taper the whole strip can be narrower than that.
const bankMask = (inward, width) => Math.max(0, 1 - (1 - inward) * Math.max(1, width / 1.65))

// Batch lane paint, shoulders and deck surfaces by material. Subdivide at
// junctions so there are no triangles cutting straight across the forks.
export function ribbons(scene, track) {
  const batches = new Map()
  const atlas = wearAtlas(track)
  const deck = deckOcclusion(track.length)
  scene.userData.deckOcclusion = deck
  const visibility = roadVisibility(Infinity, deck)
  scene.userData.cullRoad = visibility.update
  scene.userData.registerRoad = visibility.register
  scene.userData.registerRoadSteps = visibility.registerSteps
  function strip(
    material,
    x1,
    x2,
    h1 = 0,
    h2 = h1,
    start = 0,
    end = track.length,
    repeats = 1,
    step = 1.5,
    route = 0,
    road = false,
    panel
  ) {
    if (!batches.has(material))
      batches.set(material, {
        pos: [], uv: [], mask: [], wear: [], index: [], color: [], ends: [], widths: [], sections: []
      })
    const { pos, uv, mask, wear, index, color, ends, widths, sections } = batches.get(material)
    // A profiled road still shares deck UVs, wear and the six spans
    // across its width. Evaluate its cross-section at build time.
    const contour = typeof road === 'function' ? road : null
    const n = Math.ceil((end - start) / step)
    if (road && !panel && n > 0) sections.push({ first: pos.length, start, end, rows: n })
    const interval = Math.max(1, Math.round(22 / step))
    let previous = null,
      travel = 0
    const period = track.length / Math.round(track.length / 18)
    const cut = route ? track.cuts[route - 1] : null
    // Meet the same paved lane and the same row of dashes at both
    // expansion joints. Absorb a whole number of repeats over each spur.
    const cutPeriod = cut ? (end - start) / period - Math.round((end - start - cut.length) / period) : 0
    const cutOrigin = cut ? cut.side * CUT_CENTER : 0
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        s = start + (end - start) * t
      const k = pos.length / 3
      const p = track.sample(s, 0, route),
        dx = Math.cos(p.heading),
        dz = Math.sin(p.heading)
      const l = typeof x1 === 'function' ? x1(s) : x1,
        r = typeof x2 === 'function' ? x2(s) : x2
      const hL = typeof h1 === 'function' ? h1(t, s) : h1,
        hR = typeof h2 === 'function' ? h2(t, s) : h2
      if (previous) travel += Math.hypot(p.x - previous.x, p.y - previous.y, p.z - previous.z)
      previous = p
      // Sample across wide road lettering so it follows the deck through bends.
      const across = road || panel?.length >= 4 ? 6 : 1
      for (let j = 0; j <= across; j++) {
        const u = j / across,
          x = l + (r - l) * u,
          y = contour ? contour(s, x, u) : hL + (hR - hL) * u
        pos.push(p.x + dx * x, p.y + y, p.z + dz * x)
        if (road) {
          uv.push(
            (x + cutOrigin) / 18 + 0.5,
            cut ? start / period + (i === n ? 1 : travel / cut.length) * cutPeriod : s / period
          )
          if (material.userData.spill) {
            // The optional fifth value identifies a branch. Its inside
            // edge dies away quickly to leave a clean stripe at the fork.
            const inner = (panel[4] === 1 && j === 0) || (panel[4] === -1 && j === across)
            const distance = panel[2] + (panel[3] - panel[2]) * t
            const cross = panel[0] + (panel[1] - panel[0]) * u
            mask.push(
              material.userData.looseBank ? bankMask(cross, r - l) : cross,
              inner ? Math.min(1, distance * 16) : distance
            )
          }
          wear.push(x / 18 + 0.5, (atlas.strips[route].origin + s) / atlas.length)
          const edge = Math.min(Math.abs(l - x), Math.abs(r - x))
          let shade = 0.46 + 0.54 * Math.min(1, edge * (route ? 1 : 0.55))
          if (track.id === 'nami' && s > 698 && s < 763)
            shade *= 0.38 + 0.62 * Math.min(1, Math.max(0, Math.abs(s - 729) - 6) / 21)
          if (track.id === 'caldera' && route === 1) shade *= 1 - 0.69 * Math.sin(t * Math.PI) ** 4
          // Cool occlusion from the abbey vault. The entrance sits
          // across the sun, so more light spills in on the west side.
          if (track.id === 'vale' && !route && s >= 3576 && s <= 3716) {
            const vault = T.MathUtils.smoothstep(Math.min(s - 3576, 3716 - s), 0, 11)
            const occlusion = vault * (0.24 + 0.31 * T.MathUtils.smoothstep(-x, -4, 8))
            color.push(
              shade * (1 - occlusion),
              shade * (1 - 0.84 * occlusion),
              shade * (1 - 0.59 * occlusion)
            )
          } else color.push(shade, shade, shade)
        } else if (material.userData.wallScale) {
          // Continue one horizontal masonry chart through district boundaries.
          // A thin coping and a fourteen-metre wall keep the same stone size.
          const scale = material.userData.wallScale
          uv.push(s * scale, -u * Math.hypot(r - l, hR - hL) * scale)
        } else if (panel) {
          const v = panel.length > 2 ? panel[2] + (panel[3] - panel[2]) * t : t * repeats
          if (material.userData.looseBank) {
            // Keep the grain fixed in road coordinates as the shoulder
            // narrows. Only the opacity follows the traffic-side edge.
            const width = Math.max(0.001, r - l)
            uv.push((l + width * u) / material.userData.scanWidth, v)
            const inward = x < 0 ? u : 1 - u
            const pockets = Math.sin(0.76 * x + 0.19 * s) + 0.52 * Math.cos(1.92 * x - 1.44 * s)
            const shade = (0.85 + 0.19 * pockets) * (0.58 + 0.42 * Math.min(1, inward * 6))
            mask.push(bankMask(inward, width), s / 13.72)
            color.push(shade, shade, shade * (1.08 - 0.08 * pockets))
          } else if (panel[4]) uv.push(panel[0] + (panel[1] - panel[0]) * t, panel[2] + (panel[3] - panel[2]) * u)
          else uv.push(panel[0] + (panel[1] - panel[0]) * u, v)
        } else uv.push(u, t * repeats)
        if (j < across && i < n) {
          const a = k + j,
            b = a + across + 1
          index.push(a, a + 1, b, b, a + 1, b + 1)
        }
      }
      if (i < n && (i === n - 1 || (i + 1) % interval === 0)) {
        ends.push(index.length)
        // Rails and masonry walls have just two vertices per row, with
        // UVs running along the strip. Keep paint and junction masks intact.
        const edge = panel?.length === 2 || (!panel && material.userData.wallScale)
        widths.push(road && !panel ? 6 : !road && edge && !material.userData.painted ? 1 : 0)
      }
    }
  }
  function flush() {
    return finishBuild(flushSteps())
  }

  function* flushSteps() {
    for (const [material, { pos, uv, mask, wear, index, color, ends, widths, sections }] of batches) {
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
      g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
      if (mask.length) g.setAttribute('uv1', new T.Float32BufferAttribute(mask, 2))
      if (wear.length) g.setAttribute('wearUV', new T.Float32BufferAttribute(wear, 2))
      if (color.length) g.setAttribute('color', new T.Float32BufferAttribute(color, 3))
      g.setIndex(index)
      if (index.length > 32000) yield
      yield* normalSteps(g)
      if (index.length > 32000) yield
      g.computeBoundingSphere()
      const mesh = new T.Mesh(g, material)
      mesh.receiveShadow = true
      fixedTile(mesh)
      deck.add(mesh, sections)
      const detail = roadDetail(g.attributes.position.array, widths, material.userData.runoff)
      yield* visibility.registerSteps(mesh, ends, undefined, null, detail)
      // Let the deck reject hidden undersides and retaining walls before
      // shading them. Both faces still draw on underpasses and raised forks.
      if (material.name === 'Road underside' || material.name === 'Quay retaining wall' || material.userData.wallScale)
        mesh.renderOrder = 3
      // These transparent strips have lap-sized bounds. Sorting by their
      // centres lets a road join cut through the middle of a loose bank
      // as the camera turns. Lay the paint, the carried dust, then the bank.
      if (material.userData.painted)
        mesh.renderOrder = material.userData.looseBank ? -7 : material.userData.spill ? -8 : -9
      if (material.name === 'Standing water') mesh.renderOrder = -6
      scene.add(mesh)
      yield
    }
    batches.clear()
  }
  return { strip, flush, flushSteps }
}

// Both crash barriers must fit between the two driving surfaces, even
// where those surfaces meet at the split and merge. Leave 20% clearance
// for changes in heading between the two splines.
export function dividerRoom(cut, s) {
  const t = (s - cut.start) / (cut.end - cut.start)
  return (cut.offset - (HALF_WIDTH - FORK_X)) * Math.sin(Math.PI * t) ** 2
}

export function roadSections(track) {
  const sections = []
  let from = 0
  for (const cut of track.cuts) {
    sections.push({ start: from, end: cut.start, route: 0 })
    sections.push({ start: cut.start, end: cut.end, route: 0, cut })
    sections.push({ start: cut.start, end: cut.end, route: cut.route, cut })
    from = cut.end
  }
  sections.push({ start: from, end: track.length, route: 0 })
  for (const section of sections) {
    const { route, cut } = section
    section.divider = side => cut && side === (route ? -cut.side : cut.side)
    section.edge = (side, offset = 0) => {
      if (offset > 0 && section.divider(side)) {
        return s => {
          const boundary = route ? CUT_WIDTH : track.edge(s, side, cut)
          return side * (boundary + Math.min(offset, 0.52) * Math.min(1, dividerRoom(cut, s) * 0.72))
        }
      }
      if (route) return side * (CUT_WIDTH + offset)
      if (cut && cut.side === side) return s => side * (track.edge(s, side, cut) + offset)
      return side * (HALF_WIDTH + offset)
    }
  }
  return sections
}
