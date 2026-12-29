import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { readGallery } from '../client/gallery-data.js'
import { coping } from '../client/rome-monuments.js'
import { addFans } from '../client/trackside.js'
import { TRACKS } from '../shared/track.js'
import { finishBuild } from '../client/build-steps.js'
import { circusSeats, terraces } from '../client/rome-circus.js'

const track = TRACKS.delta

function audience(t, phone) {
  t.mock.method(T.TextureLoader.prototype, 'load', () => new T.Texture())
  const group = new T.Group()
  const update = finishBuild(circusSeats(group, track, phone, { cover: x => (x < 0 ? 1 : 0) }))
  const crowd = group.getObjectByName('Circus · terraces')
  const view = new T.PerspectiveCamera(41, 16 / 9, 0.12, 720)
  function show(time, s, live = true, station = 92) {
    view.position.set(-4, 14, -station + 3)
    view.lookAt(-20, 17.3, -station)
    view.updateMatrixWorld()
    update(time, view, phone ? 0.7 : 1, live, { s })
  }
  return { show, crowd, group }
}

for (const phone of [false, true]) {
  test('Circus on ' + (phone ? 'phone' : 'desktop') + ' seats individuals on solid stairs in one draw', t => {
    const { show, crowd } = audience(t, phone)
    const g = crowd.geometry
    const { position: p, uv } = g.attributes
    const levels = terraces(phone)
    const actors = new Set()
    assert.ok(p.count / 4 > (phone ? 4500 : 6200))
    assert.ok(p.count < 65536)
    const feet = []
    function centre(i) {
      return [(p.getX(i) + p.getX(i + 1)) / 2, (p.getZ(i) + p.getZ(i + 1)) / 2]
    }
    for (let i = 0; i < p.count; i += 4) {
      const [x, z] = centre(i)
      const depth = x > 0 ? x - 46 : -18.8 - x
      const level = levels.find(row => row.depth >= depth)
      const stature = (p.getY(i + 2) - p.getY(i)) / 2.4
      assert.ok(Math.abs(p.getY(i) + 0.076 * stature - 11.5 - level.height) < 0.0001)
      assert.ok(-z < 136 || -z > 184, 'keep the elevated crossing open')
      feet.push([x, z])
      actors.add([Math.floor(4 * uv.getX(i)), Math.floor(8 * (1 - uv.getY(i)))].join(','))
    }
    assert.equal(actors.size, 32)
    show(1, 95)
    assert.ok(crowd.visible && g.drawRange.count > 0 && g.drawRange.count < g.index.count / 6)
    for (let i = 0; i < p.count; i += 4) {
      const [x, z] = centre(i)
      assert.ok(Math.abs(x - feet[i / 4][0]) < 0.0001 && Math.abs(z - feet[i / 4][1]) < 0.0001)
    }
    show(2, 1100, true, 1100)
    assert.equal(crowd.visible, false)
    assert.equal(g.drawRange.count, 0)
  })
}

test('the personal ovation follows a lap crossing and leaves remote views and calm mode still', t => {
  const { show, crowd } = audience(t, false)
  const g = crowd.geometry
  const sample = (...args) => {
    show(...args)
    return g.attributes.uv.array.slice()
  }
  const rest = sample(2, 92, false)
  const cheer = sample(2, 92)
  assert.notDeepEqual(cheer, rest)
  assert.notDeepEqual(cheer, sample(2.28, 92))
  assert.deepEqual(sample(2, 92 + track.length), cheer)
  assert.deepEqual(sample(2, 2000), rest)
  assert.deepEqual(sample(7, 92, false), rest)
  const grid = sample(6, -4, true, 2)
  assert.deepEqual(sample(6, track.length - 4, true, 2), grid)
  assert.notDeepEqual(sample(6, -4, false, 2), grid)
  const atlas = readFileSync(new URL('../public/people/circus.webp', import.meta.url))
  assert.equal(atlas.toString('ascii', 8, 12), 'WEBP')
  assert.ok(atlas.length < 245760)
})

test('the two rail rows share the stage wardrobe and yield their seats to the rig only when ready', t => {
  const bytes = readFileSync(new URL('../public/people/gallery.bin', import.meta.url))
  const cast = readGallery(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength))
  const brush = new Proxy({}, { get: () => () => brush })
  const old = globalThis.document
  globalThis.document = { createElement: () => ({ getContext: () => brush }) }
  t.after(() => {
    if (old) globalThis.document = old
    else delete globalThis.document
  })
  const { show, crowd, group } = audience(t, false)
  const count = () => crowd.geometry.drawRange.count
  show(2, 92)
  const far = count()
  addFans(group, track, cast)
  assert.equal(group.userData.fillBystanders, undefined)
  const rail = group.children.filter(item => item.name.startsWith('Circus · rail'))
  const other = group.getObjectByName('Cheering section')
  assert.equal(rail.length, 3)
  assert.ok(rail.every(m => m.material === other.material))
  assert.equal(rail[0].geometry.attributes.position, other.geometry.attributes.position)
  assert.notEqual(rail[0].geometry, other.geometry)
  assert.notEqual(rail[0].morphTargetInfluences, other.morphTargetInfluences)
  for (const actor of rail) supported(actor)
  const map = other.material.map
  map.userData.wardrobePending = 1
  show(2, 92)
  assert.equal(count(), far)
  assert.ok(rail.every(m => !m.visible))
  map.userData.wardrobePending = 0
  show(2, 92)
  assert.ok(count() < far)
  const front = rail.find(m => m.visible)
  assert.ok(front)
  const active = front.morphTargetInfluences.slice()
  show(2.21, 92)
  assert.notDeepEqual(front.morphTargetInfluences, active)
  show(2, 92, false)
  const calm = front.morphTargetInfluences.slice()
  show(17, 92, false)
  assert.deepEqual(calm, front.morphTargetInfluences)
  show(3, 1000, true, 1000)
  assert.ok(rail.every(m => !m.visible))
  assert.equal(count(), 0)
  show(2, 92)
  assert.deepEqual(front.morphTargetInfluences, active)
})

// Evaluate the posed support vertices, including the grip and the feet.
// A broad rectangular hand rest used to bury the tips by as much as 15 cm.
function supported(actor) {
  const p = new T.Vector3()
  const floor = actor.geometry.boundingBox.min.y
  const vertices = new Set(actor.geometry.index.array)
  const original = actor.morphTargetInfluences
  for (const t of [0, 0.51]) {
    let closest = Infinity
    const soles = [0, 0]
    actor.morphTargetInfluences = [
      Math.sin(t * 2.83),
      Math.cos(t * 2.83),
      Math.sin(t * 8.9),
      Math.cos(t * 8.9),
      0,
      0
    ]
    for (const i of vertices) {
      actor.getVertexPosition(i, p)
      const y = p.y - floor
      const rear = p.z < -1.42
      if (y < (rear ? 0.67 : 0.06)) {
        assert.ok(Math.abs(p.x) < 5.41 && p.z >= -2.76 && p.z < 0)
        assert.ok(y >= (rear ? 0.6099 : -0.0001))
        soles[Number(rear)]++
      }
      if (p.z <= coping[0][0]) continue
      const j = coping.findIndex(([z]) => z > p.z)
      if (j < 0) continue
      const [u, v] = coping[j - 1],
        [x, h] = coping[j]
      const cap = v + ((h - v) * (p.z - u)) / (x - u)
      closest = Math.min(closest, y - cap)
    }
    assert.ok(closest >= -0.001 && closest < 0.013, actor.name + ' grip clearance ' + closest)
    assert.ok(Math.min(...soles) > 200)
  }
  actor.morphTargetInfluences = original
}
