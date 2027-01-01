import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Raycaster, Vector3 } from 'three'
import { MODELS } from '../shared/models.js'
import { bodyId } from '../client/coachwork.js'
import { createCar, prepareBody } from '../client/car.js'
import { soloRace } from '../client/solo.js'

const brush = new Proxy({}, { get: () => () => brush })
globalThis.document = { createElement: () => ({ getContext: () => brush }) }
globalThis.Path2D = class {}

function assemble(model, full) {
  return createCar('#ff7200', full, model, 'formula', 'sport', 'gloss', 'stock', 'seven', {
    accent: '#162130',
    name: 'Ciro'
  })
}

test('the single-seater has one shared shell at each detail and keeps all eight driving models', () => {
  for (const model of MODELS) {
    const { me } = soloRace({ model, chassis: 'formula', track: 'delta' }, 'sport')
    assert.equal(me.model, model)
    assert.equal(me.chassis, 'formula')
    assert.equal(bodyId(me.model, me.chassis), 'formula')
    for (const full of [true, false]) {
      const car = assemble(model, full)
      const data = car.userData
      const body = (full ? data.coachwork : data.shell).body
      assert.equal(body, prepareBody('formula', false, full).body)
      assert.equal(data.wheels.length, 4)
      assert.equal(data.plate, undefined)
      data.batchLamps()
      data.update(1 / 60, 48, 0.21, true, true)
      car.updateMatrixWorld(true)
      assert.ok(car.getObjectByName('Afterburner').visible)
      data.dispose()
    }
  }
})

test('both open-wheel sidepods receive a right-side-up number, with air above the front suspension', () => {
  for (const full of [true, false]) {
    const car = assemble('prototype', full)
    car.updateMatrixWorld(true)
    const {
      cabin,
      doorMarks: [number]
    } = car.userData
    for (const s of [-1, 1]) {
      // A front-facing hit on both sides also checks the winding of the transfer.
      const ray = new Raycaster(new Vector3(2 * s, 0.465, -0.05), new Vector3(-s, 0, 0))
      const hit = ray.intersectObject(number)[0]
      assert.ok(hit && hit.point.x * s > 0.85)
      assert.ok(Math.abs(hit.uv.x - 0.5) < 0.001 && Math.abs(hit.uv.y - 0.5) < 0.001)
      ray.ray.origin.y += 0.06
      assert.ok(ray.intersectObject(number)[0].uv.y > hit.uv.y)
      ray.set(new Vector3(0.83 * s, 2, -1.405), new Vector3(0, -1, 0))
      assert.equal(ray.intersectObject(cabin).filter(h => h.point.y > 0.735).length, 0)
    }
    car.userData.dispose()
  }
})
