import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { aimBay, angles, bayCamera, bayPose, carOutline } from '../client/bay-camera.js'
import { createCar } from '../client/car.js'
import { focusStudioShadow, workshop, workshopSteps } from '../client/showroom.js'
import { AERO, CHASSIS } from '../shared/styles.js'
import { MODELS } from '../shared/models.js'

const noop = new Proxy({}, { get: () => () => noop })
globalThis.document = { createElement: () => ({ getContext: () => noop }) }

test('the entire body remains inside the editing area for every car, axle arrangement and wing', () => {
  const camera = new T.PerspectiveCamera(50, 1, 0.12, 720)
  const p = new T.Vector3()
  for (const model of MODELS)
    for (const chassis of Object.keys(CHASSIS))
      for (const wing of Object.keys(AERO)) {
        const car = createCar('#1c2942', true, model, chassis, wing)
        car.userData.update(0, 0, 0, false, false)
        const outline = carOutline(car)
        assert.ok(outline.length > 90 && outline.length < 240)
        assert.equal(carOutline(car), outline)
        for (const [w, h] of [
          [320, 700],
          [768, 1024],
          [568, 320],
          [1024, 770],
          [1280, 720],
          [3440, 1440]
        ]) {
          for (const view of ['hero', 'nose', 'side', 'roof']) {
            for (const angle of [0, 0.962, -1.106]) {
              const pose = bayPose({ view, angle }, w, h)
              const far = aimBay(camera, pose, outline, w, h)
              assert.ok(far > 3 && far < 11)
              for (const v of outline) {
                p.copy(v).project(camera)
                const dx = Math.abs((1 + p.x) * 0.5 - pose.cx)
                const dy = Math.abs((1 - p.y) * 0.5 - pose.cy)
                if (dx > pose.width * 0.50001 || dy > pose.heightLimit * 0.50001 || p.z >= 1 || p.z <= -1) {
                  assert.fail([model, chassis, wing, w, h, view, angle, p.x, p.y, p.z].join(' '))
                }
              }
            }
          }
        }
        car.userData.dispose()
      }
})

test('orbit, tilt and zoom stay outside the vehicle, lights and tool carts', () => {
  const camera = new T.PerspectiveCamera(50, 1, 0.12, 720)
  const car = createCar('#ff4300', true, 'flow', 'lift', 'wing')
  const aim = bayCamera()
  function check() {
    const { x, y, z } = camera.position
    const d = Math.hypot(x, z)
    assert.ok(y > 0.2 && y < 4.29 && d < 7.03)
    if (d >= 4.146) assert.ok(y < 3.53)
    if (y <= 2.51) assert.ok(d > 2.89)
    assert.ok(
      Number.isFinite(camera.fov) && camera.fov > 3 && camera.fov < 144,
      JSON.stringify({ x, y, z, d, fov: camera.fov })
    )
  }
  for (const view of angles)
    for (const lift of [-1.1, 0, 2.55]) {
      for (let j = 0; j < 96; j++) {
        const angle = (j / 96) * 2 * Math.PI
        aim(camera, car, { view, angle, lift, zoom: 2.65 }, 1280, 720, 1 / 60, true)
        check()
      }
      for (const next of angles) {
        aim(camera, car, { view, lift }, 1280, 720, 1 / 60, true)
        for (let i = 0; i < 50; i++) {
          const { moving } = aim(camera, car, { view: next }, 1280, 720, 1 / 60, false)
          check()
          if (i === 49) assert.equal(moving, false)
        }
      }
    }
  car.userData.dispose()
})

test('the workshop geometry fits the packed lighting texture with valid surface charts', t => {
  t.mock.method(T.TextureLoader.prototype, 'load', () => new T.Texture())
  const room = new T.Group()
  workshop(room)
  const { height, count } = room.userData.layout
  assert.ok(height <= 2048 && count > 5000)
  let lit = 0
  room.traverse(o => {
    if (!o.material?.isMeshStandardMaterial) return
    lit++
    assert.ok(o.material.bayLighting?.isTexture)
    const { position, uv2 } = o.geometry.attributes
    assert.equal(uv2.count, position.count)
    assert.ok(uv2.normalized)
    const u = uv2.array
    for (let j = 0; j < u.length; j++) {
      if (u[j] < 64 || u[j] > 65471) assert.fail('Missing UV margin on ' + o.name)
    }
  })
  assert.ok(lit >= 5)
})

test('the garage can pause across cached texture completions without changing its lighting layout', t => {
  const loading = []
  t.mock.method(T.TextureLoader.prototype, 'load', function (url) {
    this.manager.itemStart(url)
    loading.push(() => this.manager.itemEnd(url))
    return new T.Texture()
  })
  const finishImages = () => loading.splice(0).forEach(done => done())
  const room = new T.Group()
  let complete = 0
  const build = workshopSteps(room, () => complete++)
  let result = build.next()
  let slices = 0
  while (!result.done) {
    finishImages()
    if (slices < 5) assert.equal(complete, 0)
    result = build.next()
    slices++
  }
  finishImages()
  assert.ok(slices > 20)
  assert.equal(complete, 1)
  assert.ok(room.children.includes(result.value))
  const sync = new T.Group()
  workshop(sync)
  finishImages()
  assert.deepEqual(room.userData.layout, sync.userData.layout)
  const sizes = group => group.children.map(mesh => mesh.geometry.attributes.position.count)
  assert.deepEqual(sizes(room), sizes(sync))
})

test('the workshop focuses the sun on the car and returns the entire shadow projection to the track', () => {
  const { shadow } = new T.DirectionalLight()
  const { camera } = shadow
  Object.assign(camera, { left: -24, right: 24, top: 24, bottom: -24, near: 4, far: 120 })
  camera.updateProjectionMatrix()
  const original = camera.projectionMatrix.clone()
  shadow.normalBias = 0.024
  shadow.bias = -0.00012
  for (let visit = 0; visit < 2; visit++) {
    const restore = focusStudioShadow(shadow)
    assert.equal(shadow.normalBias, 0)
    assert.equal((camera.right - camera.left) / camera.zoom, 8)
    assert.equal(shadow.bias * (camera.far - camera.near), -0.005)
    assert(!camera.projectionMatrix.equals(original))
    restore()
    assert.equal(shadow.normalBias, 0.024)
    assert.equal(shadow.bias, -0.00012)
    assert(camera.projectionMatrix.equals(original))
  }
})
