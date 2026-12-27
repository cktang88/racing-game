import test from 'node:test'
import assert from 'node:assert/strict'
import { TRACKS, CUT_WIDTH } from '../shared/track.js'
import { MeshStandardMaterial, Group, Vector3 } from 'three'
import { roadSections, dividerRoom, ribbons } from '../client/ribbons.js'
import { medianBand } from '../client/median.js'
import { saddle } from '../client/attenuators.js'

test('all six dividers fit both railings between the driving lines at both ends', () => {
  for (const track of Object.values(TRACKS)) {
    const sections = roadSections(track)
    for (const cut of track.cuts) {
      const main = sections.find(section => section.cut === cut && !section.route)
      const fork = sections.find(section => section.route === cut.route)
      for (const d of [0.115, 0.3, 0.52, 1.46]) {
        const left = main.edge(cut.side, d)
        const right = fork.edge(-cut.side, d)
        for (let s = cut.start; s <= cut.end; s += 0.25) {
          const inner = cut.side * left(s) - track.edge(s, cut.side, cut)
          const outer = -cut.side * right(s) - CUT_WIDTH
          assert.ok(inner >= -1e-6 && outer >= -1e-6)
          assert.ok(inner + outer <= dividerRoom(cut, s) * 0.8 + 1e-6, track.id + ' at ' + s)
        }
      }
      assert.equal(fork.edge(cut.side, 0.52), cut.side * (CUT_WIDTH + 0.52))
    }
  }
})

for (const track of Object.values(TRACKS)) {
  test(track.name + ' leaves both overhangs clear as the route changes', () => {
    for (const section of roadSections(track).filter(s => s.cut)) {
      const scene = new Group(),
        { strip, flush } = ribbons(scene, track)
      const rail = new MeshStandardMaterial()
      medianBand(strip, section, rail, 0.3, 0.52, 0.8, 0.795, 5.7, 'rail')
      flush()
      const { position } = scene.children[0].geometry.attributes
      for (let i = 0; i < position.count; i++) {
        const t = Math.floor(i / 2) / (position.count / 2 - 1)
        const { start, end, route } = section
        const d = Math.min(t, 1 - t) * (end - start)
        const p = track.sample(start + (end - start) * t, 0, route)
        const height = position.getY(i) - p.y
        if (d < 2.6) assert.ok(height > 0 && height < 0.025)
        if (d > 11) assert.ok(height > 0.79 && height < 0.801)
      }
    }
  })

  test(track.name + ' places all four crash cushion feet outside both racing surfaces', () => {
    // Measure in plan view so even the cut that climbs away above the
    // concrete wall requires clear space. Scan both boundaries each 5 cm.
    for (const cut of track.cuts) {
      const m = saddle(track, cut)
      for (const sign of [-1, 1])
        for (const z of [0.08, -2.5]) {
          const foot = new Vector3(sign * 0.38, 0, z).applyMatrix4(m)
          for (const route of [0, cut.route]) {
            let distance = Infinity,
              side
            for (let s = cut.start; s < cut.end; s += 0.05) {
              const x = route ? -cut.side * CUT_WIDTH : cut.side * track.edge(s, cut.side, cut)
              const p = track.sample(s, x, route),
                dx = foot.x - p.x,
                dz = foot.z - p.z
              const r = dx * dx + dz * dz
              if (r < distance) {
                distance = r
                side = (dx * Math.cos(p.heading) + dz * Math.sin(p.heading)) * (route ? -cut.side : cut.side)
              }
            }
            assert.ok(side > 0.28, cut.name + ' margin ' + side)
          }
        }
    }
  })
}
