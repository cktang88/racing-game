import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { finishBuild } from '../client/build-steps.js'
import { readGallery } from '../client/gallery-data.js'
import { frame } from '../client/lido-batch.js'
import { marketPlaces, marketPeople } from '../client/market-people.js'
import { marketStall } from '../client/market-stalls.js'

const bytes = readFileSync(new URL('../public/people/gallery.bin', import.meta.url))
const cast = readGallery(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength))

function shops() {
  const group = new T.Group()
  const material = new T.MeshLambertMaterial({ map: new T.Texture() })
  // Use a different grade and heading at every counter. Keep the actual
  // stone footprint, including the extra space in front of the buyer.
  const decks = []
  const b = {
    box(point, w, h, d, _, yaw, kind) {
      if (kind !== 'ashlar') return
      const deck = new T.Mesh(new T.BoxGeometry(w, h, d))
      deck.rotation.y = -yaw
      deck.position.set(...point)
      deck.updateMatrixWorld()
      decks.push(deck)
    },
    face() {},
    beam() {},
    sheet() {}
  }
  const stalls = Array.from({ length: 16 }, (_, i) => {
    const wall = frame([i * 120, i * 0.17, -31], 0.18 * i)
    const shop = marketStall(b, wall, 0.18 * i, -1.46, 3.81, 0x803830)
    return { ...shop, side: i < 8 ? -1 : 1, station: i * 120 }
  })
  marketPlaces(b, stalls)
  let court = 0
  group.userData.fillBystanders = function* (actors, linen) {
    assert.equal(actors, cast)
    assert.equal(linen, material)
    court++
    yield
  }
  const update = marketPeople(group, stalls, false)
  const build = group.userData.fillBystanders(cast, material)
  assert.equal(build.next().done, false)
  assert.equal(court, 1)
  assert.equal(group.userData.fillBystanders, undefined)
  const camera = new T.PerspectiveCamera()
  function view(i, time, live = true, scale = 1, distance = 8) {
    const { origin, yaw } = stalls[i]
    camera.position.set(...frame(origin, yaw)(0, 1.68, distance))
    update(time, camera, null, scale, live)
    group.updateMatrixWorld()
    const visible = group.children.filter(m => m.visible)
    assert.ok(visible.length <= 1)
    return visible[0]
  }
  return { group, material, view, build, decks }
}

test('the market shares the court load, waits for linen and settles between replays', () => {
  const { group, material, view, build } = shops()
  assert.equal(view(0, 1), undefined)
  finishBuild(build)
  assert.equal(group.children.length, 8)
  material.map.userData.wardrobePending = 1
  assert.equal(view(0, 1), undefined)
  material.map.userData.wardrobePending = 0
  const mesh = view(0, 2, false)
  const paused = mesh.morphTargetInfluences.slice()
  assert.equal(mesh.material, material)
  view(0, 12, false)
  assert.deepEqual(mesh.morphTargetInfluences, paused)
  view(0, 2)
  const gesture = mesh.morphTargetInfluences.slice()
  assert.notDeepEqual(gesture, paused)
  assert.equal(view(8, 7), mesh)
  assert.notDeepEqual(mesh.morphTargetInfluences, gesture)
  assert.equal(view(0, 2), mesh)
  assert.deepEqual(mesh.morphTargetInfluences, gesture)
  const near = mesh.geometry.drawRange.count
  view(0, 1, true, 0.7, 12)
  const middle = mesh.geometry.drawRange.count
  view(0, 1, true, 0.7, 28)
  assert.ok(near > middle && middle > mesh.geometry.drawRange.count)
  assert.ok(mesh.geometry.drawRange.count <= 2 * 240 * 3)
  assert.equal(view(0, 1, true, 0.7, 50), undefined)
})

test('retiring a circuit during the shared load leaves the detached group alone', () => {
  const { group, build } = shops()
  assert.equal(build.next().done, false)
  group.userData.retired = true
  finishBuild(build)
  assert.equal(group.children.length, 0)
})

test('shoes rest on each landing and leaning hands reach the counter throughout a gesture', () => {
  const { view, build, decks } = shops()
  finishBuild(build)
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0), 0, 0.17)
  const v = new T.Vector3()
  for (const [i, deck] of decks.entries()) {
    for (const time of [0, 0.72, 1.59]) {
      const mesh = view(i, time)
      let soles = 0
      let fingers = 0
      for (let j = 0; j < mesh.geometry.attributes.position.count; j++) {
        mesh.getVertexPosition(j, v)
        if (Math.abs(v.x) < 0.35 && v.z > 0.04 && v.z < 0.26 && v.y > 0.909 && v.y < 0.96) fingers++
        if (v.y > 0.0001) continue
        v.applyMatrix4(mesh.matrixWorld)
        ray.ray.origin.copy(v)
        ray.ray.origin.y += 0.15
        const hit = ray.intersectObject(deck)[0]
        assert.ok(hit && Math.abs(v.y - hit.point.y) < 0.001, 'footing at shop ' + i)
        soles++
      }
      assert.ok(soles > 0)
      if ([0, 4, 7].includes(i % 8)) assert.ok(fingers > 1, 'resting hands at shop ' + i)
    }
  }
})
