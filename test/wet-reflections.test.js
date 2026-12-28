import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { TRACKS } from '../shared/track.js'
import { createRace } from '../shared/sim.js'
import { chaseCamera } from '../client/chase-camera.js'
import { wetReflections } from '../client/wet-reflections.js'
import { addNami } from '../client/nami.js'

const road = {
  length: 330,
  cuts: [],
  dirt: [],
  local: s => s,
  gap: d => d,
  edge: () => 3,
  sample: s => ({ x: 0, y: 0, z: -s, heading: 0, pitch: 0 })
}

function frame(lights) {
  const camera = new T.PerspectiveCamera(54, 16 / 9, 0.12, 720)
  camera.position.set(0, 3, -8)
  camera.lookAt(0, 0, -27)
  camera.updateMatrixWorld()
  const scene = new T.Group()
  const light = wetReflections(scene, road, false)
  for (const l of lights) light.source(...l)
  light.update(camera, { cars: [] }, { s: 15 }, 1)
  const mesh = scene.children[0]
  assert.ok(mesh.visible)
  return mesh.geometry
}

function prefix(g) {
  const {
    index,
    drawRange,
    attributes: { position, color, uv }
  } = g
  const count = position.updateRanges[0].count / 3
  assert.ok(count > 1 && count < position.count)
  assert.ok(drawRange.count > 0 && drawRange.count % 3 === 0)
  assert.equal(index.updateRanges[0].count, drawRange.count)
  assert.equal(uv.updateRanges[0].count, 2 * count)
  assert.equal(color.updateRanges[0].count, 4 * count)
  return count
}

test('both sides of clipped reflections keep every paved triangle exactly once', () => {
  for (const side of [-1, 1]) {
    const g = frame([[[side * 7.4, 4.5, -46], 0xffbb55, 3.6, 1.4]])
    const count = prefix(g)
    const p = g.attributes.position
    const faces = g.index.array
    const rows = new Map()
    for (let i = 0; i < count; i++) {
      const z = p.getZ(i),
        x = p.getX(i)
      const row = rows.get(z) ?? []
      assert.ok(Math.abs(x) <= 2.811)
      if (row.length) assert.ok(row.at(-1) < x, 'collapsed tap')
      row.push(x)
      rows.set(z, row)
    }
    // The triangle areas must add up to each trapezoid on the flat road.
    let expected = 0,
      measured = 0,
      previous
    let clipped = false
    for (const [z, row] of rows) {
      if (row.length < 7) clipped = true
      const width = row.at(-1) - row[0]
      if (previous) expected += (previous.width + width) * Math.abs(z - previous.z) * 0.5
      previous = { width, z }
    }
    assert.ok(clipped)
    for (let i = 0; i < g.drawRange.count; i += 3) {
      const a = faces[i],
        b = faces[i + 1],
        c = faces[i + 2]
      assert.ok(Math.max(a, b, c) < count)
      const area =
        (p.getX(b) - p.getX(a)) * (p.getZ(c) - p.getZ(a)) - (p.getX(c) - p.getX(a)) * (p.getZ(b) - p.getZ(a))
      assert.ok(area < 0)
      measured += Math.abs(area) * 0.5
    }
    assert.ok(Math.abs(measured - expected) < 1e-5)
  }
})

test('stacked lanterns share a centroid without merging bright lamps or other colours', () => {
  const a = [[0, 7, -50], 0xffb248, 1.6, 0.38]
  const b = [[0, 9, -50], 0xffb248, 1.6, 0.38]
  const pair = frame([a, b])
  const single = frame([[[0, 8, -50], 0xffb248, 1.6, 0.76]])
  const count = prefix(pair)
  assert.equal(count, prefix(single))
  for (const key of ['position', 'color', 'uv']) {
    const p = pair.attributes[key]
    const end = count * p.itemSize
    assert.deepEqual(p.array.subarray(0, end), single.attributes[key].array.subarray(0, end))
  }
  const n = prefix(frame([a])) + prefix(frame([b]))
  assert.equal(prefix(frame([a, [b[0], 0xff5931, 1.6, 0.38]])), n)
  assert.equal(
    prefix(
      frame([
        [a[0], a[1], 1.6, 1.2],
        [b[0], b[1], 1.6, 1.2]
      ])
    ),
    n
  )
  assert.equal(prefix(frame([a, [b[0], b[1], 1.6, 0.42]])), n)
})

test('Nami keeps the whole market in the low reflection budget when eight racers boost', t => {
  // Collect the actual street lighting without rasterising the sign atlas.
  const brush = new Proxy({}, { get: () => () => brush, set: () => true })
  const { document, Path2D } = globalThis
  globalThis.document = { createElement: () => ({ getContext: () => brush }) }
  globalThis.Path2D = class {}
  t.after(() => {
    if (document) globalThis.document = document
    else delete globalThis.document
    if (Path2D) globalThis.Path2D = Path2D
    else delete globalThis.Path2D
  })
  const track = TRACKS.nami
  const scene = new T.Group()
  const wet = wetReflections(scene, track, true)
  addNami(new T.Group(), track, wet.source)
  const mesh = scene.children[0]
  const race = createRace([], 'nami')
  const me = race.cars[0]
  const camera = new T.PerspectiveCamera(54, 16 / 9, 0.12, 720)
  const chase = chaseCamera(camera, new T.Vector3())
  let peak = 0
  for (const route of [0, 2]) {
    const start = route ? 1088 : 1057
    chase.reset()
    for (let step = -12; step <= 20; step++) {
      const s = start + 0.9 * step
      for (const [i, c] of race.cars.entries()) {
        c.s = s + 2.65 * i
        c.route = route && c.s >= start ? route : 0
        c.x = [0, -4.6, 4.3, -0.9, -4.7, 4.8, -0.7, 4.1][i] * (c.route ? 0.38 : 1)
        c.v = 63
        c.boosting = true
      }
      chase.aim(track, me, 1 / 60, 3 + step / 60, 180, false, 'chase')
      if (step < 0) continue
      wet.update(camera, race, me, 0.68)
      peak = Math.max(peak, prefix(mesh.geometry))
    }
  }
  assert.ok(peak > 12000)
  assert.ok(peak < 0.95 * mesh.geometry.attributes.position.count)
  assert.ok(mesh.geometry.attributes.position.count <= 20480)
  wet.update(null, null, null)
  assert.equal(mesh.visible, false)
  assert.equal(mesh.geometry.drawRange.count, 0)
})
