import assert from 'node:assert/strict'
import test from 'node:test'
import { Euler, Vector3 } from 'three'
import { TRACKS, CUT_WIDTH } from '../shared/track.js'
import { JUMP, PAD, padSpan, LOOSE } from '../shared/surfaces.js'
import { makeObstacles } from '../shared/course.js'
import { makePickups } from '../shared/items.js'
import { buildModels } from '../client/obstacle-models.js'
import { roadSections } from '../client/ribbons.js'
import { saddle } from '../client/attenuators.js'

const models = buildModels()
const at = (fn, s) => (typeof fn === 'number' ? fn : fn(s))

// Project a world position back to the curved deck. Its rate depends on
// the road's length through the fork and which side of the bend we are on.
function project(track, world, s, route) {
  let x
  for (let i = 0; i < 3; i++) {
    const p = track.sample(s, 0, route)
    const sin = Math.sin(p.heading)
    const cos = Math.cos(p.heading)
    const dx = world.x - p.x
    const dz = world.z - p.z
    x = dx * cos + dz * sin
    s += (dx * sin - dz * cos) / ((p.rate ?? 1) * Math.max(0.7, 1 - x * p.curvature))
  }
  return { s, x }
}

function edgeMargin(track, s, x, route = 0) {
  return (route ? CUT_WIDTH : track.edge(s, Math.sign(x))) - Math.abs(x)
}

// Match the placed, stationary prop, including the yaw on cones and drums.
// A radius alone misses corners on the barricades and the tire stack straps.
function propMargin(track, prop) {
  const { s, x, route, type } = prop
  const p = track.sample(s, x, route)
  const yaw = type === 'cone' ? Math.sin(s * 4) * 0.37 : type === 'barrel' ? Math.sin(s) * 0.28 : 0
  const rest = new Euler(0, yaw, 0)
  const basis = new Euler(p.pitch, -p.heading, 0, 'YXZ')
  const v = new Vector3()
  const model = models[type]
  let margin = edgeMargin(track, s, x, route) - prop.radius
  for (const mesh of [model.near, model.far]) {
    const points = mesh.attributes.position
    for (let i = 0; i < points.count; i++) {
      v.fromBufferAttribute(points, i).applyEuler(rest)
      v.y += model.pivot
      v.applyEuler(basis)
      v.x += p.x
      v.z += p.z
      const q = project(track, v, s, route)
      margin = Math.min(margin, edgeMargin(track, q.s, q.x, route))
    }
  }
  return margin
}

for (const track of Object.values(TRACKS)) {
  test(track.name + ' keeps every solid prop on its own deck at both detail levels', () => {
    for (const prop of makeObstacles(track)) {
      const margin = propMargin(track, prop)
      assert.ok(margin > 0.05, `${prop.type} at ${prop.s} m has ${margin} m to the edge`)
    }
  })

  test(track.name + ' keeps all reward and loose surface footprints inside the road', () => {
    function check(points, halfWidth, before, after = before) {
      for (const p of points) {
        for (let i = 0; i <= 50; i++) {
          const s = p.s - before + ((before + after) * i) / 50
          for (const x of [p.x - halfWidth, p.x + halfWidth])
            assert.ok(edgeMargin(track, s, x) >= 0, `Outside road at ${s} m, lane ${x}`)
        }
      }
    }
    for (const pad of track.pads) check([pad], PAD.half, padSpan(pad))
    check(track.ramps, JUMP.half, JUMP.run, 0)
    check(track.dirt, LOOSE.half, LOOSE.span)
    check(track.dirt, 3.19, 11.6) // Translucent gravel apron in loose-surface.js
    check(makePickups(track), 1.4, 1.4)
  })

  test(track.name + ' aligns the split and merge surfaces and keeps the crash cushions clear', () => {
    const sections = roadSections(track)
    for (const cut of track.cuts) {
      const main = sections.find(e => e.cut === cut && !e.route)
      const split = sections.find(e => e.route === cut.route)
      const mainEdge = main.edge(cut.side)
      const splitEdge = split.edge(-cut.side)
      const samples = Math.round((cut.end - cut.start) * 10)
      for (let i = 0; i <= samples; i++) {
        const s = cut.start + i / 10
        const x = at(mainEdge, s)
        assert.ok(Math.abs(cut.side * x - track.edge(s, cut.side, cut)) < 1e-6)
        const inner = track.sample(s, at(splitEdge, s), cut.route)
        if (!i || i === samples) {
          const outer = track.sample(s, x)
          assert.ok(Math.hypot(inner.x - outer.x, inner.y - outer.y, inner.z - outer.z) < 1e-5)
        } else {
          const q = project(track, inner, s, 0)
          assert.ok(cut.side * q.x >= track.edge(q.s, cut.side, cut) - 1e-4, `${cut.name} at ${s} m`)
        }
      }
      // The upright amber crash cushion occupies a 76 cm wide envelope.
      const transform = saddle(track, cut)
      for (let z = -2.6; z < 0.301; z += 0.1) {
        for (const x of [-0.38, 0.38]) {
          const point = new Vector3(x, 0, z).applyMatrix4(transform)
          for (const route of [0, cut.route]) {
            const q = project(track, point, cut.start + 30, route)
            assert.ok(edgeMargin(track, q.s, q.x, route) < -0.2, cut.name)
          }
        }
      }
    }
  })
}
