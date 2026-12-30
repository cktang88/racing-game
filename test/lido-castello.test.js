import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { TRACKS, CUT_WIDTH } from '../shared/track.js'
import { LIDO_SUN } from '../client/daylight.js'
import { batches } from '../client/lido-batch.js'
import { sunlight } from '../client/lido-light.js'
import { castello } from '../client/lido-castello.js'
import { funivia } from '../client/lido-funivia.js'
import { mercato } from '../client/lido-mercato.js'

const track = TRACKS.lido
const plants = { foliage() {}, contact() {}, bush() {} }
const rocks = { stack: p => p }

function scene() {
  const group = new T.Group()
  const materials = { surf: new T.MeshBasicMaterial({ map: new T.Texture() }) }
  for (const key of [
    'trim',
    'ashlar',
    'pearl',
    'enamel',
    'glass',
    'walls',
    'roof',
    'canvas',
    'shade',
    'leaf'
  ]) {
    materials[key] = new T.MeshBasicMaterial({ side: T.DoubleSide, transparent: key === 'shade' })
  }
  const builder = batches(group, materials)
  return { group, builder }
}

test('the climb, descent, raised shortcut and return meet actual arch openings', () => {
  const { group, builder } = scene()
  castello(builder, track, rocks, plants)
  mercato(builder, track, plants)
  builder.finish(track)
  const structures = group.children.filter(m => !m.material.transparent)
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, 1, 0), 0.02, 60)
  for (const [s, route] of [
    [1506, 0],
    [1834, 0],
    [2059, 0],
    [2059, 3],
    [2554, 0]
  ]) {
    const width = route ? CUT_WIDTH : track.edge(s, 1)
    for (const offset of [-width, -width * 0.5, 0, width * 0.5, width]) {
      // The same aqueduct spans the climb and return at different angles.
      const msg = 'at ' + s + 'm, offset ' + offset + ', route ' + route
      let vault = false
      for (let d = -6; d <= 6; d += 2) {
        const p = track.sample(s + d, offset, route)
        ray.ray.origin.set(p.x, p.y, p.z)
        const [hit] = ray.intersectObjects(structures, false)
        if (!hit) continue
        assert.ok(hit.distance > 10, 'vault too low ' + msg)
        vault = true
      }
      assert.ok(vault, 'missing vault ' + msg)
    }
  }
  let sail = 0
  for (let s = 615; s <= 719; s += 2) {
    for (const offset of [-8, 0, 8]) {
      const p = track.sample(s, offset)
      ray.ray.origin.set(p.x, p.y, p.z)
      const [hit] = ray.intersectObjects(structures, false)
      if (!hit) continue
      assert.ok(hit.distance > 10, 'canopy too low at ' + s)
      sail++
    }
  }
  assert.ok(sail > 30)
})

test('both tram cars reverse along their wires and stay clear of the climb', () => {
  const { group, builder } = scene()
  funivia(builder, rocks, plants)
  const update = builder.finish(track)
  const cars = group.children.filter(m => m.name.includes('Funivia'))
  assert.equal(cars.length, 2)
  const climb = []
  for (let s = 835; s <= 949; s += 2) climb.push(track.sample(s))
  let high = -Infinity,
    low = Infinity,
    close = Infinity
  const box = new T.Box3()
  for (let j = 0; j <= 500; j++) {
    update(j * 0.1, 0.1)
    group.updateMatrixWorld()
    const [a, b] = cars
    high = Math.max(high, a.position.y)
    low = Math.min(low, a.position.y)
    close = Math.min(close, a.position.distanceTo(b.position))
    for (const car of cars) {
      box.setFromObject(car)
      for (const p of climb) {
        if (p.x < box.min.x - 9 || p.x > box.max.x + 9 || p.z < box.min.z - 9 || p.z > box.max.z + 9) continue
        assert.ok(box.min.y > p.y + 16, 'tramway clearance near ' + p.z)
      }
    }
  }
  assert.ok(high - low > 43)
  assert.ok(close > 9 && close < 11)
})

test('the low sun field reaches both ends of the long circuit', () => {
  const field = sunlight()
  for (const s of [450, 865, 1785, 2105, 2571]) {
    const p = track.sample(s)
    const [x, y, z] = LIDO_SUN.map((v, k) => v * 0.74 + [p.x, p.y, p.z][k])
    const points = [x - 8, y - 7, z, x + 8, y - 7, z, x + 8, y + 7, z, x - 8, y + 7, z]
    field.draw(points, [0, 1, 2, 0, 2, 3], 6)
    assert.ok(field.cover(p.x, p.y, p.z) > 0.85, 'unshaded at ' + s)
    assert.equal(field.cover(x, y, z), 0)
  }
})

test('two streets share one opaque draw while sorting panes and island haze independently', () => {
  const group = new T.Group()
  const brick = new T.MeshLambertMaterial()
  const pane = new T.MeshBasicMaterial({ transparent: true })
  const builder = batches(group, {
    trim: brick,
    glass: pane,
    islet: new T.MeshLambertMaterial(),
    shade: new T.MeshBasicMaterial({ transparent: true })
  })
  for (const x of [-106, 106]) {
    const wall = [[x, 0, -30], [x + 1, 0, -30], [x + 1, 2, -30], [x, 2, -30]]
    for (let i = 0; i < 110; i++) builder.face(wall, 0xffffff, 'trim')
    builder.face(wall, 0xffffff, 'glass')
    builder.face(wall, 0xffffff, 'islet')
  }
  const update = builder.finish(track)
  const streets = group.children.filter(m => m.material === brick)
  assert.equal(streets.length, 1)
  assert.equal(group.children.filter(m => m.material === pane).length, 2)
  const islands = group.children.filter(m => m.name.startsWith('Costa · islet '))
  assert.equal(islands.length, 2)
  assert.notEqual(islands[0].material, islands[1].material)
  const camera = new T.PerspectiveCamera(50, 1, 0.1, 720)
  const { geometry } = streets[0]
  const position = geometry.attributes.position
  for (const x of [106, -106, 106]) {
    camera.position.x = x
    update(0, 0, camera)
    assert.equal(geometry.drawRange.count, 110 * 6)
    const { start, count } = geometry.drawRange
    for (const i of geometry.index.array.subarray(start, start + count))
      assert.equal(Math.sign(position.getX(i)), Math.sign(x))
  }
  assert.equal(position.version, 0)
})

test('the distant part of a frustum-culled shadow batch can return in view', () => {
  const { group, builder } = scene()
  for (let j = 0; j < 145; j++) {
    const z = j % 2 ? 16 : 159
    const x = 3 + j * 0.019
    builder.face(
      [
        [x, 0, z],
        [x + 1, 0, z],
        [x + 1, 3, z],
        [x, 3, z]
      ],
      0xffffff,
      'leaf'
    )
  }
  const update = builder.finish(track)
  const [leaves] = group.children
  const full = leaves.geometry.index.count
  const camera = new T.PerspectiveCamera(55, 1, 0.1, 720)
  update(0, 0, camera, 1, true)
  assert.ok(leaves.visible && !camera.layers.test(leaves.layers))
  assert.ok(leaves.geometry.drawRange.count > 0 && leaves.geometry.drawRange.count < full)
  camera.rotation.y = Math.PI
  update(0, 0, camera, 1, true)
  assert.ok(leaves.visible && camera.layers.test(leaves.layers))
  assert.equal(leaves.geometry.drawRange.count, full)
  const seen = new Set(leaves.geometry.index.array)
  assert.equal(seen.size, 145 * 4)
})
