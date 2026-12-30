import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { finishBuild } from '../client/build-steps.js'
import { roadVisibility } from '../client/road-culling.js'
import { SPIRE_WIND, swellProfile } from '../client/ocean.js'
import { spireSheets } from '../client/spire-coast.js'
import { rockyShore, stackWash, tide } from '../client/spire-tide.js'

test('Spire breakers close at the stack seam, with a darker sheltered side and transparent margins', () => {
  const ring = [
    [-8, 0, -3, 0],
    [8, 0, 3, 0.5],
    [-8, 0, -3, 1]
  ]
  const ledge = ring.map(([x, , z]) => [x * 0.96, 3, z * 0.96])
  let rows
  stackWash({ strip(r) { rows = r } }, [ring, ledge], 0, 0, 52)
  for (const row of rows) {
    assert.deepEqual(row[0].slice(0, 3), row[2].slice(0, 3))
    assert.deepEqual(row[0].slice(4), row[2].slice(4))
    assert.ok(row.every(p => p.every(Number.isFinite)))
  }
  for (const p of [...rows[0], ...rows.at(-1)]) assert.equal(p[8], 0)
  assert.ok(rows[0][0][1] > rows[0][1][1])
  assert.ok(rows[2][0][8] > rows[2][1][8])
  assert.ok(Math.abs(rows[4][0][0]) > Math.abs(rows[4][1][0]))
})

test('the moving shoreline shares all vertices between adjacent culling cells', () => {
  const samples = []
  const cliffs = []
  const sheet = { strip: rows => samples.push(rows) }
  const stone = { strip: rows => cliffs.push(rows) }
  const track = { sample: (z, x) => ({ x, z, heading: 0 }) }
  const ground = (x, z) => Math.max(0, 36 + Math.sin(z * 0.12) * 2 - x)
  const draw = rockyShore(sheet, track, ground, stone)
  draw(2440)
  draw(2472)
  for (let j = 0; j < samples[0].length; j++) {
    assert.deepEqual(samples[0][j].at(-1), samples[1][j][0])
    assert.deepEqual(cliffs[0][j].at(-1), cliffs[1][j][0])
    for (const [x, y, z] of cliffs[0][j]) {
      assert.ok(y >= 0)
      if (j === 0) assert.ok(y <= ground(x, z))
      if (j === 4) assert.equal(ground(x, z), 0)
    }
  }
})

test('the incoming swell lifts and drains at a stack, with exact seeks and no invisible uploads', () => {
  const group = new T.Group()
  const sea = finishBuild(swellProfile(SPIRE_WIND))
  const surf = tide(spireSheets(true), sea)
  const lip = [[-420, 0, -410, 0], [-420, 0, -413, 0.2]]
  stackWash(surf, [lip, lip.map(([x, , z]) => [x + 0.25, 3, z])], -408, -412, 34)
  const material = new T.MeshBasicMaterial({ map: new T.Texture() })
  const draw = finishBuild(surf.finish(group, { *registerSteps() {} }, 'test', material))
  const { position, color } = group.children[0].geometry.attributes
  assert.equal(position.usage, T.StreamDrawUsage)
  assert.equal(color.itemSize, 4)
  draw(1, { intersectsBox: () => false })
  assert.equal(position.version, 0)
  draw(1)
  const first = position.array.slice()
  const tint = color.array.slice()
  draw(1)
  assert.equal(position.version, 1)
  let low = Infinity, high = 0, bright = 0, dark = 1
  let strike = false, drained = false
  for (let frame = 0; frame < 480; frame++) {
    draw(1 + frame / 30)
    low = Math.min(low, position.getY(0))
    high = Math.max(high, position.getY(0))
    bright = Math.max(bright, color.getW(4))
    dark = Math.min(dark, color.getW(4))
    if (position.getY(2) > 1 && color.getX(2) > 1) strike = true
    if (strike && position.getY(2) < 0.2 && color.getX(2) < 0.25) drained = true
    assert.ok(position.array.every(Number.isFinite))
    assert.ok(color.array.every(Number.isFinite))
    for (const attr of [position, color]) {
      for (const range of attr.updateRanges) assert.ok(range.start + range.count <= attr.array.length)
    }
  }
  assert.ok(high - low > 1.3)
  assert.ok(bright - dark > 0.55)
  assert.ok(strike && drained, 'a bright rush above the rocks must return to dark, low water')
  draw(1)
  assert.deepEqual(position.array, first)
  assert.deepEqual(color.array, tint)
})

test('visible offshore cells do not upload a distant, hidden headland between them', () => {
  const group = new T.Group()
  const sea = finishBuild(swellProfile(SPIRE_WIND))
  const surf = tide(spireSheets(true), sea)
  function island(x, n) {
    const base = Array.from({ length: n }, (_, i) =>
      [x + 6 * Math.cos(i), 0, 6 * Math.sin(i), i / n]
    )
    stackWash(surf, [base, base.map(([a, , b]) => [a, 2, b])], x, 0, 26)
  }
  island(-180, 16)
  island(0, 88)
  island(180, 16)
  const material = new T.MeshBasicMaterial({ map: new T.Texture() })
  const draw = finishBuild(surf.finish(group, { *registerSteps() {} }, 'test', material))
  const { position, color } = group.children[0].geometry.attributes
  draw(0, { intersectsBox: box => box.max.x < -100 || box.min.x > 100 })
  for (const attr of [position, color]) {
    const ranges = attr.updateRanges
    assert.equal(ranges.length, 2)
    assert.ok(ranges[0].start + ranges[0].count < ranges[1].start)
    assert.ok(ranges[0].count + ranges[1].count < attr.array.length / 3)
  }
})

test('distant breakers animate just the drawn columns and restore every crest on a paused camera cut', () => {
  const group = new T.Group()
  const visibility = roadVisibility()
  const sea = finishBuild(swellProfile(SPIRE_WIND))
  const sample = sea.height
  let samples = 0
  sea.height = (...args) => {
    samples++
    return sample(...args)
  }
  const surf = tide(spireSheets(true), sea)
  for (const x of [-12, 12]) {
    const ring = Array.from({ length: 33 }, (_, i) => {
      const a = (i % 32) * Math.PI / 16
      return [x + 6 * Math.cos(a), 0, 6 * Math.sin(a), i / 32]
    })
    stackWash(surf, [ring, ring.map(([x, , z]) => [x, 3, z])], x, 0, 35)
  }
  const material = new T.MeshBasicMaterial({ map: new T.Texture() })
  const draw = finishBuild(surf.finish(group, visibility, 'test', material))
  assert.equal(group.children.length, 1)
  const g = group.children[0].geometry
  const { position, color } = g.attributes
  const full = g.index.array.slice()
  const camera = new T.PerspectiveCamera(60, 16 / 9, 0.12, 900)
  function frame(time, z, scale = 0.5, x = 0, hidden) {
    samples = 0
    camera.position.set(x, 1, z)
    draw(time, visibility.update(camera, false, scale), hidden)
    return samples
  }
  const normal = frame(7, 500, 1)
  const points = position.array.slice(), rgba = color.array.slice()
  frame(1, 50)
  const distant = frame(7, 500)
  assert.ok(distant > 0 && distant < normal * 0.6)
  assert.equal(g.drawRange.count, full.length / 2)
  const drawn = new Set(g.index.array.subarray(0, g.drawRange.count))
  for (let row = 0; row < 10; row++) {
    assert.ok(drawn.has(row * 33))
    assert.ok(drawn.has(row * 33 + 32))
  }
  for (const i of drawn) {
    for (let j = i * 3; j < i * 3 + 3; j++) assert.equal(position.array[j], points[j])
    for (let j = i * 4; j < i * 4 + 4; j++) assert.equal(color.array[j], rgba[j])
  }
  assert.equal(frame(9, -100), 0)
  assert.equal(frame(7, 50), normal)
  assert.deepEqual(g.index.array, full)
  assert.deepEqual(position.array, points)
  assert.deepEqual(color.array, rgba)
  assert.equal(frame(7, 50), 0)

  const version = position.version
  assert.equal(frame(8, 50, 1, 0, () => true), 0)
  assert.equal(position.version, version)
  assert.equal(frame(8, 50, 1, 0, box => box.min.x + box.max.x > 0), normal / 2)
  assert.equal(frame(8, 50), normal / 2)
  assert.equal(frame(7, 50), normal)

  // Seek the left stack forward, then cut to the cached right stack.
  const phase = material.map.offset.x
  camera.zoom = 12
  camera.updateProjectionMatrix()
  assert.equal(frame(9, 50, 1, -12), normal / 2)
  assert.equal(frame(7, 50, 1, 12), 0)
  assert.equal(material.map.offset.x, phase)
})
