import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { batches } from '../client/lido-batch.js'
import { sloopSteps } from '../client/lido-sloops.js'
import { finishBuild } from '../client/build-steps.js'
import { sailingSteps } from '../client/lido-sailing.js'
import { harbourWater } from '../client/lido-wake.js'
import { swellProfile, waveChart } from '../client/ocean.js'
import { TRACKS } from '../shared/track.js'

const wind = [-0.94, 0.34].map(n => n / Math.hypot(-0.94, 0.34))
const fleet = finishBuild(sailingSteps(wind))
const sea = finishBuild(swellProfile(wind))

test('each sloop follows its bow through the tack and responds to the projected swell', () => {
  let largest = 0
  for (const boat of fleet) {
    for (let t = 0; t < 160; t += 0.47) {
      boat.pose(t)
      const { x, z, speed, heading, heave, pitch, heel, radius, scale, turn } = boat
      const cross = wind[1] * Math.cos(heading) - wind[0] * Math.sin(heading)
      assert.ok(heel * cross >= 0 && Math.abs(heel) < 0.23)
      assert.ok(Math.abs(pitch) < 0.05)
      // Compare the cached coordinates with direct bank samples along
      // the wake, at the same 6.4 m lever arm on either side of the mast.
      const a = heading - Math.sign(turn) * Math.PI * 0.5
      function sample(d) {
        const angle = a + (Math.sign(turn) * d * scale) / radius
        const px = x + radius * (Math.cos(angle) - Math.cos(a))
        const pz = z + radius * (Math.sin(angle) - Math.sin(a))
        return sea.height(...sea.phase(px, pz), t) - 0.5
      }
      const bow = sample(6.4)
      const stern = sample(-6.4)
      assert.ok(Math.abs(heave - 0.155 * (bow + 2 * sample(0) + stern)) < 0.004)
      assert.ok(Math.abs(Math.tan(pitch) - (0.62 * (bow - stern)) / (12.8 * scale)) < 0.0006)
      largest = Math.max(largest, Math.abs(heave))
      boat.pose(t + 0.001)
      assert.ok(Math.abs((boat.x - x) * 1000 - speed * Math.cos(heading)) < 0.001)
      assert.ok(Math.abs((boat.z - z) * 1000 - speed * Math.sin(heading)) < 0.001)
    }
  }
  assert.ok(largest > 0.1)
})

test('the courses keep the fleet apart and clear of the road over a full turn', () => {
  const shore = []
  const track = TRACKS.lido
  for (let s = 0; s < track.length; s += 6) {
    shore.push(track.sample(s))
    const branch = track.branch(s)
    if (branch) shore.push(track.sample(s, 0, branch.route))
  }
  for (let t = 0; t <= 145; t += 0.5) {
    for (const [i, boat] of fleet.entries()) {
      boat.pose(t)
      const distance = p => (boat.x - p.x) ** 2 + (boat.z - p.z) ** 2
      for (let j = 0; j < i; j++) assert.ok(distance(fleet[j]) > (10 * (boat.scale + fleet[j].scale)) ** 2)
      for (const p of shore) assert.ok(distance(p) > (20 + 10 * boat.scale) ** 2)
    }
  }
})

function renderFleet() {
  const group = new T.Group()
  const b = batches(group, {
    trim: new T.MeshLambertMaterial(),
    shade: new T.MeshBasicMaterial(),
    surf: new T.MeshBasicMaterial({ map: new T.Texture() })
  })
  const boats = finishBuild(sloopSteps(b, wind))
  return { boats, draw: b.finish(TRACKS.lido) }
}

test('both sides of a heeling sloop meet sea level through a turn and replay seeks', () => {
  const { boats, draw } = renderFleet()
  const point = new T.Vector3()
  const pose = t => draw(t, 1 / 60, null, 1, false, true)
  for (let t = 0; t < 145; t++) {
    pose(t)
    for (const { mesh } of boats) {
      const position = mesh.geometry.attributes.position
      for (let i = 0; i < 36; i++) {
        point.fromBufferAttribute(position, i).applyMatrix4(mesh.matrix)
        if (i < 18) assert.ok(Math.abs(point.y) < 1e-6)
        else assert.ok(point.y > 0.4)
      }
    }
  }
  const mesh = boats[6].mesh
  const position = mesh.geometry.attributes.position
  const original = position.array.slice()
  const transform = mesh.matrix.clone()
  pose(50)
  assert.notDeepEqual(position.array, original)
  pose(144)
  assert.deepEqual(position.array, original)
  assert.deepEqual(mesh.matrix, transform)
  const before = position.version
  const camera = new T.PerspectiveCamera()
  camera.position.set(0, 3, 0)
  draw(90, 1 / 60, camera, 1, false, true)
  assert.ok(!mesh.visible)
  assert.equal(before, position.version)
})

test('a broken reflection starts at the rail and both wake arms follow the earlier stern', () => {
  const { boats, draw } = renderFleet()
  const boat = boats[6]
  const scene = new T.Group()
  const water = harbourWater(scene, [boat], wind, finishBuild(waveChart()))
  assert.equal(scene.children.length, 1)
  const [mesh] = scene.children
  const { position, color, uv } = mesh.geometry.attributes
  const camera = new T.PerspectiveCamera(53, 16 / 9, 0.12, 700)
  camera.position.set(469, 7, 47)
  camera.lookAt(522, 7, 49)
  camera.updateMatrixWorld()
  function render(t) {
    draw(t, 1 / 60, camera, 1, false, true)
    water(t, camera, true)
  }
  const time = 22.65
  render(time)
  assert.ok(mesh.visible && boat.mesh.visible)
  assert.ok(!mesh.material.depthWrite && mesh.material.forceSinglePass)
  assert.ok(mesh.geometry.drawRange.count / 3 < 340)
  const origin = new T.Vector3().fromBufferAttribute(boat.mesh.geometry.attributes.position, 0)
  origin.applyMatrix4(boat.mesh.matrix)
  const anchor = new T.Vector3().fromBufferAttribute(position, 0)
  assert.ok(anchor.distanceTo(origin) < 0.007)
  const image = new T.Vector3().fromBufferAttribute(position, 1)
  assert.ok(image.distanceTo(camera.position) < anchor.distanceTo(camera.position))
  assert.ok(color.getW(0) > 0.9 && color.getW(7) === 0)
  // Average the ends of the two arms to recover the stern, cancelling
  // their lateral spread. Old foam stays in place as the boat turns.
  const tip = position.count - 2
  const opposite = tip - (position.count - 8 * boat.waterline) / 2
  const centre = new T.Vector3().fromBufferAttribute(position, tip)
  centre.lerp(new T.Vector3().fromBufferAttribute(position, opposite), 0.5)
  assert.equal(color.getW(tip), 0)
  assert.equal(color.getW(opposite), 0)
  const original = [position, color, uv].map(a => a.array.slice())
  render(time - 8.4)
  assert.ok(Math.abs(centre.x - boat.x + 9 * boat.scale * Math.cos(boat.heading)) < 0.0001)
  assert.ok(Math.abs(centre.z - boat.z + 9 * boat.scale * Math.sin(boat.heading)) < 0.0001)
  render(time)
  for (const [i, attr] of [position, color, uv].entries()) assert.deepEqual(attr.array, original[i])
  const active = mesh.geometry.drawRange.count
  water(time, camera, false)
  assert.ok(mesh.visible && mesh.geometry.drawRange.count < active)
  camera.position.set(0, 4, 0)
  water(time, camera, true)
  assert.ok(!mesh.visible)
})

test('distant rigs skip the helm and deck fittings, then restore them on the same mesh', () => {
  const { boats, draw } = renderFleet()
  const boat = boats[6]
  const { geometry } = boat.mesh
  const camera = new T.PerspectiveCamera()
  function approach(distance) {
    boat.pose(22.65)
    camera.position.set(boat.x - distance, 7, boat.z)
    camera.lookAt(boat.x, 7, boat.z)
    camera.updateMatrixWorld()
    draw(22.65, 1 / 60, camera, 1, false, true)
    assert.ok(boat.mesh.visible)
    return geometry.drawRange.count / 3
  }
  const near = approach(80)
  const far = approach(216)
  assert.equal(near, geometry.index.count / 3)
  assert.ok(far < 450 && near - far > 240 && near < 750)
  assert.equal(approach(80), near)
})
