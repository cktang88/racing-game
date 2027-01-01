import test from 'node:test'
import assert from 'node:assert/strict'
import { Raycaster, Vector3 } from 'three'
import { createCar } from '../client/car.js'
import { MODELS } from '../shared/models.js'
import { exhaustFor } from '../client/coachwork.js'
import { reflectTraffic } from '../client/wet-traffic.js'
import { CHASSIS } from '../shared/styles.js'

const brush = new Proxy({}, { get: () => () => brush })
globalThis.document = { createElement: () => ({ getContext: () => brush }) }

function build(full, chassis, aero = 'sport') {
  const car = createCar('#7394ac', full, 'estate', chassis, aero)
  car.userData.update(1 / 60, 38, 0, true, false)
  car.updateMatrixWorld()
  return car
}

test('the wagon keeps its raised roof, factory wheels and both brake lamps through detail changes', () => {
  for (const full of [true, false]) {
    const car = build(full, 'street')
    const { cabin, wheels, runningGear } = car.userData
    const body = cabin.children.find(o => o.geometry?.userData.lofts?.some(l => l.roofSeat))
    assert.ok(body)
    const ray = new Raycaster(new Vector3(0.36, 2, 1.42), new Vector3(0, -1, 0))
    const roof = ray.intersectObject(body)[0]
    assert.ok(roof?.point.y > 1.41)
    const glass = cabin.children.find(o => o.material === car.userData.polished[1])
    ray.set(new Vector3(0.36, 2, 2.01), new Vector3(0, -1, 0))
    assert.ok(ray.intersectObject(glass)[0]?.point.y > 1.15)
    const [wing] = cabin.children
    const lamp = o => o.material?.isMeshBasicMaterial && o.material.vertexColors && !o.material.transparent
    const brake = cabin.children.find(lamp)
    assert.equal(wing.children.find(lamp)?.material, brake.material)
    const idle = brake.material.color.g
    car.userData.update(1 / 60, 38, 0, false, true)
    assert.ok(brake.material.color.g > idle)
    const rim = full ? wheels[0].geometry : runningGear.geometry
    assert.ok(rim.userData.rimBands.length > 5)
    if (!full) {
      assert.ok(rim.index.count / 3 < 650)
      runningGear.project(78)
      assert.ok(runningGear.geometry.index.count / 3 < 1800)
    }
    car.userData.dispose()
  }
})

test('Brina exhaust centres lie in the dark bore surrounded by the rolled metal lip', () => {
  const {
    banks: [x],
    y,
    z
  } = exhaustFor('estate')
  for (const full of [true, false]) {
    const car = build(full, 'street')
    const { cabin } = car.userData
    const shell = cabin.children.filter(o => o.geometry && !o.material.transparent)
    const ray = new Raycaster()
    const depth = (x, y) => {
      ray.set(new Vector3(x, y, z + 0.16), new Vector3(0, 0, -1))
      return ray.intersectObjects(shell, false)[0]?.point.z
    }
    for (const sign of [-1, 1]) {
      const inner = depth(sign * x, y)
      assert.ok(inner < z - 0.045 && inner > z - 0.115)
      for (const d of [-1, 1]) assert.ok(Math.abs(depth(sign * x, y + 0.079 * d) - z) < 0.032)
    }
    car.userData.dispose()
  }
})

test('wet traffic reflects the same nozzle centres as each car, including shortened and raised tails', () => {
  const track = { gap: d => d, sample: () => ({ x: 0, y: 0, z: 0, heading: 0, pitch: 0 }) }
  const pond = {
    s: 0,
    lane: 0,
    project(x, h, z, p) {
      Object.assign(p, { x, z, h: h - 0.026 })
    }
  }
  const jets = []
  let jet = false
  const reflect = reflectTraffic(
    track,
    {
      tint(r, g, b) {
        jet = b === 1.26
      }
    },
    (w, t, { local }) => {
      if (jet)
        jets.push(
          local.reduce((v, p) => v.add(new Vector3(p.x, p.h, p.z)), new Vector3()).multiplyScalar(0.25)
        )
    }
  )
  for (const model of MODELS)
    for (const chassis of Object.keys(CHASSIS)) {
      const car = { model, chassis, s: 0, x: 0, boosting: true, aero: 'sport' }
      jets.length = 0
      reflect(pond, 0, car, [car])
      const { banks, y, z } = exhaustFor(chassis === 'formula' ? 'formula' : model)
      const rendered = createCar('#eeeeee', false, model, chassis, 'sport')
      rendered.updateMatrixWorld()
      const tail = rendered.getObjectByName('Afterburner').parent
      assert.equal(jets.length, banks.length * 2)
      for (const x of banks)
        for (const s of [-1, 1]) {
          const q = tail.localToWorld(new Vector3(s * x, y, z))
          assert.ok(
            jets.some(p => p.distanceTo(q) < 0.003),
            model + ' ' + chassis
          )
        }
      rendered.userData.dispose()
    }
})
