import test from 'node:test'
import assert from 'node:assert/strict'
import { DirectionalLight, Group, PerspectiveCamera, Vector3 } from 'three'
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
  assert.equal(capture.rivals[0].w, 0)
  const cruise = capture.shutter
  assert.ok(cruise > 0)
  race.cars[1].v = 27.5
  race.cars[0].boosting = true
  update(false, 'nami')
  assert.equal(light.z, 0)
  assert.equal(capture.rivals[0].w, 0.5)
  assert.ok(capture.shutter > cruise)
  rival.visible = false
  update(true)
  assert.equal(capture.shutter, 0)
  assert.ok(capture.rivals.every(r => r.z > 0))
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
  capture.focusDevices([], camera)
  assert.ok(capture.devices.every(p => p.w === 0))
})
