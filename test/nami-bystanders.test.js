import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { TRACKS } from '../shared/track.js'
import { readGallery } from '../client/gallery-data.js'
import { finishBuild } from '../client/build-steps.js'
import { shipyard, seeded, clearance, at } from '../client/nami-batch.js'
import { residential } from '../client/nami-city.js'
import { pedestrians } from '../client/nami-pedestrians.js'
import { ferryLanding, pierStop } from '../client/nami-wharf.js'
import { promenade } from '../client/nami-quay.js'

const track = TRACKS.nami
function streets() {
  const group = new T.Group()
  const b = shipyard(group, new Proxy({}, { get: () => new T.Texture() }))
  const { place, animate } = pedestrians(group, track)
  b.people = place
  finishBuild(promenade(b, track))
  ferryLanding(b, track)
  pierStop(b, track)
  finishBuild(residential(b, track, seeded(1806546111), clearance(track), []))
  b.finish()
  const bytes = readFileSync(new URL('../public/people/gallery.bin', import.meta.url))
  const cast = readGallery(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength))
  const material = new T.MeshStandardMaterial({ map: new T.Texture() })
  finishBuild(group.userData.fillBystanders(cast, material))
  const camera = new T.PerspectiveCamera(45, 16 / 9, 0.12, 720)
  function look(s, side, live = true, time = 7, scale = 1) {
    camera.position.set(...at(track, s - 10, side * 5, 3.9))
    camera.lookAt(...at(track, s, side * 14, 0.5))
    animate(time, camera, scale, live ? { s: s - 5 } : null)
    group.updateMatrixWorld()
  }
  return { group, look, material }
}

test('the warm street waits for its shared wardrobe and only reacts to the local car', () => {
  const { group, look, material } = streets()
  assert.equal(group.userData.fillBystanders, undefined)
  const crowd = group.getObjectByName('Nami · street waiting')
  assert.equal(crowd.material, material)
  material.map.userData.wardrobePending = true
  look(1024, -1)
  assert.equal(crowd.visible, false)
  material.map.userData.wardrobePending = false
  look(1024, -1, false)
  const calm = crowd.morphTargetInfluences.slice()
  assert.equal(crowd.visible, true)
  const near = crowd.geometry.drawRange.count
  look(1024, -1, false, 14, 0.7)
  assert.deepEqual(crowd.morphTargetInfluences, calm)
  assert.ok(crowd.geometry.drawRange.count < near)
  look(1024, -1, true, 14)
  assert.notDeepEqual(crowd.morphTargetInfluences, calm)
  look(2080, -1)
  assert.equal(crowd.visible, false)
})

test('the conversation continues while the commuter follows the driver and pauses in calm mode', () => {
  const { group, look } = streets()
  const queue = group.getObjectByName('Nami · street queue')
  const commuter = group.getObjectByName('Nami · street commuter')
  look(2725, -1)
  const stop = queue.matrixWorld.clone()
  const pose = queue.morphTargetInfluences.slice()
  assert.ok(Math.abs(commuter.morphTargetInfluences[4]) > 0.1)
  look(2725, -1, true, 7.5)
  assert.notDeepEqual(queue.morphTargetInfluences, pose)
  assert.deepEqual(queue.morphTargetInfluences.slice(2), [0, 0, 0, 0])
  look(2725, -1, false)
  assert.equal(Math.abs(commuter.morphTargetInfluences[4]), 0)
  const still = queue.morphTargetInfluences.slice()
  look(1219, 1, true, 17)
  assert.ok(queue.visible && !queue.matrixWorld.equals(stop))
  look(2725, -1, false, 18)
  assert.ok(queue.visible && queue.matrixWorld.equals(stop))
  assert.deepEqual(queue.morphTargetInfluences, still)
})

test('restaurant staff, diners and ferry passengers have solid landings under their shoes', () => {
  const { group, look } = streets()
  const surfaces = group.children.filter(o => o.name.endsWith(' steel') || o.name === 'Nami · quay')
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0), 0, 0.3)
  const foot = new T.Vector3()
  for (const [s, side, name] of [
    [796, -1, 'conversation'],
    [920, -1, 'queue'],
    [1024, -1, 'waiting'],
    [1059, -1, 'drinks'],
    [1088, 1, 'terrace'],
    [1104, 1, 'host'],
    [1114, 1, 'supper'],
    [1141, 1, 'vendor'],
    [1219, 1, 'queue'],
    [2725, -1, 'queue'],
    [2725, -1, 'commuter']
  ]) {
    look(s, side)
    const person = group.getObjectByName('Nami · street ' + name)
    assert.ok(person.visible, name)
    const p = person.geometry.attributes.position
    let contacts = 0
    for (let i = 0; i < p.count; i++) {
      if (p.getY(i) > 0.00001) continue
      foot.fromBufferAttribute(p, i).applyMatrix4(person.matrixWorld)
      ray.ray.origin.copy(foot)
      ray.ray.origin.y += 0.16
      const hit = ray.intersectObjects(surfaces, false)[0]
      assert.ok(
        hit && Math.abs(foot.y - hit.point.y) < 0.025,
        name + ' at ' + s + ' m, contact ' + (hit ? hit.point.y - foot.y : 'missing')
      )
      contacts++
    }
    assert.ok(contacts > 0)
  }
})
