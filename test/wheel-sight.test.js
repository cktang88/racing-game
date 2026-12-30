import assert from 'node:assert/strict'
import test from 'node:test'
import { Raycaster, Vector3 } from 'three'
import { createCar } from '../client/car.js'
import { tracksideCar } from '../client/trackside-car.js'
import { MODELS } from '../shared/models.js'
import { WHEELS } from '../shared/styles.js'

const brush = new Proxy({}, { get: () => () => brush })
globalThis.document = { createElement: () => ({ getContext: () => brush }) }
globalThis.Path2D = class {}

function driver(chassis, id = 'pack', wheelStyle = 'factory') {
  const make = detailed =>
    createCar('#473ac3', detailed, id, chassis, 'sport', 'chrome', 'stock', 'none', {
      wheelStyle,
      rims: '#cd8931'
    })
  const car = tracksideCar(make(false), make(true))
  car.userData.project(125, true, false)
  return car
}

test('the tread covers removed details on both edges of the inboard viewing angle', () => {
  const ray = new Raycaster()
  const aim = new Vector3()
  for (const chassis of ['street', 'lift'])
    for (const style of Object.keys(WHEELS))
      for (const model of style === 'factory' ? MODELS : ['pack']) {
        const car = driver(chassis, model, style)
        const { wheels, screenWheels } = car.userData
        const wheel = wheels[0]
        const full = wheel.geometry
        const p = full.attributes.position
        // Exercise a rolled, countersteering front wheel in droop.
        car.position.set(-120, 42, 180)
        car.rotation.set(-0.16, 2.31, 0.08, 'YXZ')
        wheel.position.y -= 0.048
        wheel.rotation.set(-1.24, 0.34, 0, 'YXZ')
        car.updateMatrixWorld()
        for (const inset of [0.78, 2.09]) {
          const eye = wheel.localToWorld(new Vector3((chassis === 'lift' ? 0.155 : 0) - inset, 3.6, 4.8))
          screenWheels(eye, false)
          const back = wheel.geometry
          assert.ok(back.index.count < full.index.count * 0.75)
          for (const [name, a] of Object.entries(full.attributes)) assert.equal(back.attributes[name], a)
          // Every sampled ray to an omitted vertex must hit rubber first.
          const active = new Set(full.index.array)
          const kept = new Set(back.index.array)
          let checked = 0
          for (let i = 0; i < p.count; i += 71) {
            if (!active.has(i) || kept.has(i)) continue
            aim.fromBufferAttribute(p, i).applyMatrix4(wheel.matrixWorld)
            ray.far = eye.distanceTo(aim)
            ray.set(eye, aim.sub(eye).normalize())
            assert.ok(ray.intersectObject(wheel, false).length, [chassis, model, style, i].join(' '))
            checked++
          }
          assert.ok(checked > 5)
          screenWheels(eye, true)
          assert.equal(wheel.geometry, full)
          screenWheels(wheel.localToWorld(new Vector3(1, 3.6, 4.8)), false)
          assert.equal(wheel.geometry, full)
        }
        car.userData.dispose()
      }
})

test('each wheel selects its own face and returns to the full mesh on camera cuts and shadow passes', () => {
  for (const chassis of ['street', 'six', 'trike', 'lift', 'hover']) {
    const car = driver(chassis)
    const data = car.userData
    const eye = new Vector3(0, 2.44, 6)
    if (chassis === 'hover') {
      assert.equal(data.screenWheels, undefined)
      data.dispose()
      continue
    }
    const wheels = data.wheels
    const original = wheels.map(w => w.geometry)
    data.screenWheels(eye, false)
    const back = wheels[0].geometry
    assert.notEqual(back, original[0])
    assert.ok(back.index.count < original[0].index.count * 0.55)
    wheels[0].rotation.y = -0.25
    data.screenWheels(eye, false)
    assert.equal(wheels[0].geometry, original[0])
    if (chassis === 'trike') {
      const rear = wheels.at(-1)
      const other = rear.children[0]
      data.screenWheels(new Vector3(0.43, 2, 7), false)
      assert.equal(rear.geometry, original.at(-1))
      assert.notEqual(other.geometry, original.at(-1))
      data.screenWheels(new Vector3(-0.43, 2, 7), false)
      assert.notEqual(rear.geometry, original.at(-1))
      assert.equal(other.geometry, original.at(-1))
    }
    data.project(10, false, false)
    assert.equal(data.screenWheels, undefined)
    data.project(130, false, true)
    data.screenWheels(eye, true)
    for (const [i, w] of wheels.entries()) assert.equal(w.geometry, original[i])
    let disposals = 0
    back.addEventListener('dispose', () => disposals++)
    data.dispose()
    data.dispose()
    assert.equal(disposals, 1)
  }
})
