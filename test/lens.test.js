import test from 'node:test'
import assert from 'node:assert/strict'
import { DirectionalLight, Group, PerspectiveCamera, Vector3, Vector4 } from 'three'
import { lens } from '../client/lens.js'

function fixture() {
  const view = new PerspectiveCamera(51, 16 / 9, 0.12, 720)
  view.position.set(-5, 6, 11)
  view.lookAt(3, 1, -5)
  const car = new Group()
  car.position.set(1, 2, -4)
  car.rotation.set(0.04, Math.PI * 0.84, 0.07)
  const rival = new Group()
  rival.position.set(7, 2, -9)
  const sun = new DirectionalLight()
  sun.position.set(18, 12, -19)
  const race = { cars: [{ v: 55 }, { v: 55 }] }
  const capture = lens()
  const update = (calm = false, track = 'lido') =>
    capture.update(view, sun, car, { id: track }, race.cars[0], calm, [car, rival], race)
  return { view, sun, car, rival, race, capture, update }
}

test('chase and cropped garage views reconstruct positions back into local car space', () => {
  const { view, car, capture, update } = fixture()
  for (const crop of [false, true]) {
    if (crop) view.setViewOffset(1280, 720, -170, -46, 1280, 720)
    update()
    const point = new Vector3(1, 0.21, -1.33)
    const clip = point.clone().applyMatrix4(car.matrixWorld).project(view)
    const { projection: p, range } = capture
    const z = (range.x * range.y) / (range.y + (clip.z * 0.5 + 0.5) * (range.x - range.y))
    const local = new Vector3((clip.x * 0.5 + 0.5) * p.x + p.z, (clip.y * 0.5 + 0.5) * p.y + p.w, -1)
      .multiplyScalar(z)
      .applyMatrix4(capture.carFromView)
    assert.ok(local.distanceTo(point) < 1e-9)
  }
})

test('relative motion locks parallel cars and resets across track, visibility and accessibility changes', () => {
  const { race, capture, update, rival, view, sun } = fixture()
  update()
  const light = capture.light
  assert.ok(light.z > 0)
  assert.equal(capture.rivalFromView[0].elements[15], 0)
  const cruise = capture.shutter
  assert.ok(cruise > 0)
  race.cars[1].v = 27.5
  race.cars[0].boosting = true
  update(false, 'nami')
  assert.equal(light.z, 0)
  assert.equal(capture.rivalFromView[0].elements[15], 0.5)
  assert.ok(capture.shutter > cruise)
  rival.visible = false
  update(true)
  assert.equal(capture.shutter, 0)
  assert.ok(capture.rivalFromView.every(r => r.elements[14] === 1000))
  capture.update(view, sun, null, { id: 'lido' })
  assert.equal(capture.shutter, 0)
})

test('only the three closest visible collectibles receive a motion lock', () => {
  const camera = new PerspectiveCamera(54, 16 / 9, 0.12, 720)
  camera.position.set(0, 2, 7)
  camera.updateMatrixWorld()
  const capture = lens()
  const items = [-14, -6, -10, -43, 8, 5, -2].map(z => {
    const bay = new Group(),
      device = new Group()
    bay.add(device)
    bay.position.set(3, 0, z)
    device.position.y = 1.2
    device.scale.setScalar(0.7)
    return bay
  })
  items[5].visible = false
  capture.focusDevices(items, camera)
  assert.deepEqual(
    capture.devices.map(p => p.z).sort((a, b) => a - b),
    [-17, -13, -9]
  )
  for (const p of capture.devices) {
    assert.equal(p.x, 3)
    assert.equal(p.y, -0.8)
    assert.ok(p.w > 1 && p.w < 1.1)
  }
  // A charging lamp has no airborne device to focus on.
  items[6].children[0].visible = false
  capture.focusDevices(items, camera)
  assert.deepEqual(
    capture.devices.map(p => p.z).sort((a, b) => a - b),
    [-21, -17, -13]
  )
  capture.focusDevices([], camera)
  assert.ok(capture.devices.every(p => p.w === 0))
})

test('rival exposure recovers both exhausts and the high wing during a passing drift', () => {
  const { rival, view, race, capture, update } = fixture()
  const rig = new Group()
  rig.rotation.set(0.096, -0.38, 0.07)
  rig.position.set(4, -2, 5)
  rig.add(rival)
  for (const yaw of [-0.42, 0, 0.37])
    for (const pitch of [-0.21, 0.09, 0.29]) {
      rival.rotation.set(pitch, yaw, 0.045, 'YXZ')
      race.cars[1].v = 37
      update()
      const slot = capture.rivalFromView[0]
      for (const [x, y, z] of [
        [-0.92, 0.4, 2.19],
        [0.92, 0.4, 2.19],
        [1.18, 2.09, 1.78]
      ]) {
        const local = new Vector4(x, y, z, 1)
        const point = local.clone().applyMatrix4(rival.matrixWorld).applyMatrix4(view.matrixWorldInverse)
        const restored = point.applyMatrix4(slot)
        assert.ok(Math.abs(restored.x - x) < 1e-9)
        assert.ok(Math.abs(restored.y - y) < 1e-9)
        assert.ok(Math.abs(restored.z - z) < 1e-9)
        assert.ok(Math.abs(restored.w - 18 / 55) < 1e-9)
      }
    }
  // A rival disappearing behind the camera cannot retain its previous pose.
  rival.visible = false
  update()
  assert.ok(capture.rivalFromView.every(m => m.elements[14] === 1000))
})

test('only visible moving wheel faces receive a tangential exposure, including either side of a trike', () => {
  const { rival, view, capture, update } = fixture()
  view.position.set(0, 1, 6)
  view.lookAt(0, 1, 0)
  const wheel = (x, z, omega = 129) => {
    const p = new Group()
    p.position.set(x, 0.37, z)
    Object.assign(p.userData, { omega, radius: 0.37 })
    return p
  }
  const rear = wheel(0.219, 2.05)
  rear.userData.opposite = 0.438
  const right = wheel(1, -1.405),
    left = wheel(-1, -1.405)
  const slow = wheel(1, 0, 14)
  rival.userData.wheels = [rear, left, right, slow]
  right.rotation.y = -0.2
  for (const side of [-1, 1]) {
    rival.position.set(3 * side, 0, 0)
    update()
    const visible = capture.hubs.filter(v => v.w)
    assert.equal(visible.length, 2)
    const [rim, front] = visible
    assert.ok(Math.abs(rim.x - 2.781 * side) < 0.000001)
    assert.ok(Math.abs(rim.z + 3.95) < 0.000001)
    assert.equal(front.x, 2 * side)
    assert.equal(capture.spin[0].x, 1)
    assert.ok(capture.spin[0].w > 0.4 && capture.spin[0].w < 0.5)
    assert.equal(capture.spin[1].z, side < 0 ? Math.sin(0.2) : 0)
    update(true)
    assert.ok(capture.hubs.every(h => !h.w))
  }
  for (const [x, z] of [
    [3, -26],
    [3, 11],
    [24, 1]
  ]) {
    rival.position.set(x, 0, z)
    update()
    assert.ok(capture.hubs.every(h => !h.w))
  }
})

test('the shutter follows road velocity throughout a drift, including a rising deck', () => {
  const { capture, view, sun, car, rival, race } = fixture()
  const driver = race.cars[0],
    track = { id: 'nami' }
  view.position.set(0, 0, 0)
  view.rotation.set(0, 0, 0)
  car.rotation.set(0.19, -0.43, 0.11)
  car.userData.roadHeading = 0
  car.userData.roadPitch = 0
  const motion = { thrust: 0, lateralSpeed: 0, verticalSpeed: 0, forwardSpeed: 50 }
  const update = () => capture.update(view, sun, car, track, driver, false, [car, rival], race, motion)
  update()
  assert.equal(capture.vanishing.x, 0.5)
  assert.equal(capture.vanishing.y, 0.5)
  const base = capture.shutter
  motion.lateralSpeed = -7
  motion.verticalSpeed = 5
  motion.thrust = 0.5
  driver.boosting = true
  update()
  const { x, y } = capture.vanishing
  assert.ok(x < 0.5 && y > 0.5)
  assert.ok(Math.abs(capture.shutter - base * 1.3) < 1e-9)
  car.rotation.set(-0.07, 0.21, 0.02)
  update()
  assert.equal(capture.vanishing.x, x)
  assert.equal(capture.vanishing.y, y)
})
