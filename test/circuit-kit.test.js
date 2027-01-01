import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Vector3 } from 'three'
import { createCar, prepareBody } from '../client/car.js'
import { circuitBody, circuitHeight } from '../client/car-circuit.js'
import { MODELS } from '../shared/models.js'
import { CHASSIS } from '../shared/styles.js'

const brush = new Proxy({}, { get: () => () => brush })
globalThis.document = { createElement: () => ({ getContext: () => brush }) }
globalThis.Path2D = class {}

const build = (id, full, chassis, wing = 'sport') =>
  createCar('#1a2542', full, id, chassis, wing, 'gloss', 'groupa', 'twentyfour', {
    wheelStyle: 'rally',
    rims: '#ffffff',
    accent: '#eb2733',
    name: 'MIRA'
  })
const kit = car => car.userData.cabin.children.find(mesh => mesh.geometry?.name === 'Circuit trim')
const count = car => {
  let n = 0
  car.traverse(o => {
    if (o.isMesh) n++
  })
  return n
}

test('Circuit preserves the tyres, graphics, plates and exhausts on every model at both detail levels', () => {
  assert.equal(CHASSIS.circuit, 'Circuit')
  const parts = new Set()
  for (const model of MODELS)
    for (const full of [true, false]) {
      const street = build(model, full, 'street'),
        circuit = build(model, full, 'circuit')
      const a = street.userData,
        b = circuit.userData
      assert.equal(b.rideHeight, a.rideHeight)
      const wheels = car => car.wheels.map(w => [...w.position.toArray(), ...w.scale.toArray()])
      assert.deepEqual(wheels(b), wheels(a))
      assert.equal(b.plate.material, a.plate.material)
      assert.equal(b.doorMarks[0].geometry, a.doorMarks[0].geometry)
      assert.equal(b.doorMarks[0].material, a.doorMarks[0].material)
      for (const item of ['Afterburner', 'Driver plate']) {
        const at = car => car.getObjectByName(item).getWorldPosition(new Vector3()).toArray()
        assert.deepEqual(at(circuit), at(street))
      }
      assert.equal(count(circuit), count(street) + 1)
      const g = kit(circuit).geometry
      parts.add(g)
      assert.ok(g.index.count / 3 < (full ? 3000 : 1100))
      const p = g.attributes.position
      const box = new Box3().setFromBufferAttribute(p)
      assert.ok(box.min.z < -2.46 && box.max.z > 2.45 && box.min.y >= 0.072 && box.max.y < 0.5)
      assert.ok(box.max.x > 1.1 && box.max.x < 1.155)
      // Each triangle must lie entirely to one side of both moving wheels.
      // At full steering lock the front tyre can reach up to 453 mm in Z.
      for (const hub of [-1.405, 1.41])
        for (let i = 0; i < g.index.count; i += 3) {
          const a = p.getZ(g.index.getX(i)) - hub
          const b = p.getZ(g.index.getX(i + 1)) - hub
          const c = p.getZ(g.index.getX(i + 2)) - hub
          assert.ok(Math.max(a, b, c) < -0.465 || Math.min(a, b, c) > 0.465)
        }
      street.userData.dispose()
      circuit.userData.dispose()
    }
  assert.equal(parts.size, 6)
})

test('only the high glasshouses move, with shared door positions and the original traffic topology', () => {
  for (const model of MODELS)
    for (const full of [true, false]) {
      const stock = prepareBody(model, false, full)
      const next = circuitBody(model, stock)
      const drop = model === 'volt' ? 0.076 : model === 'estate' ? 0.092 : 0
      assert.equal(next === stock, !drop)
      assert.equal(circuitBody(model, stock), next)
      if (!drop) continue
      let highest = 0
      for (const [kind, source] of stock.body) {
        const body = next.body.get(kind)
        assert.equal(body.index, source.index)
        assert.equal(body.attributes.uv, source.attributes.uv)
        assert.deepEqual(body.drawRange, source.drawRange)
        const a = source.attributes.position,
          b = body.attributes.position
        for (let i = 0; i < a.count; i++) {
          assert.equal(a.getX(i), b.getX(i))
          assert.equal(a.getZ(i), b.getZ(i))
          const y = a.getY(i)
          assert.equal(b.getY(i), Math.fround(circuitHeight(model, y)))
          if (y <= 1.044) assert.equal(b.getY(i), y)
          highest = Math.max(highest, y - b.getY(i))
        }
      }
      assert.ok(Math.abs(highest - drop) < 1e-6)
      assert.equal(next.stripes.attributes.position, next.body.get('stock').attributes.position)
    }
})

test('the wagon brake strip stays on its lowered wing even after batching both cars', () => {
  for (const full of [true, false]) {
    const lamp = car =>
      car.userData.cabin.children.find(
        o => o.geometry?.attributes.color && o.material?.isMeshBasicMaterial && !o.material.transparent
      )
    const street = build('estate', full, 'street')
    const race = build('estate', full, 'circuit')
    const tail = lamp(street).geometry.attributes.position.count
    for (const car of [street, race]) {
      car.userData.batchLamps()
      car.userData.update(1 / 60, 45, 0, false, true)
    }
    const a = lamp(street).geometry.attributes.position,
      b = lamp(race).geometry.attributes.position
    assert.equal(a.count, b.count)
    assert.ok(Math.abs(a.getY(tail) - b.getY(tail) - 0.092) < 1e-5)
    assert.deepEqual(a.array.subarray(0, tail * 3), b.array.subarray(0, tail * 3))
    street.userData.dispose()
    race.userData.dispose()
  }
})

test('matched Circuit outlines follow the vinyl without recolouring another car or adding a draw', () => {
  for (const full of [false, true]) {
    const base = build('pursuit', full, 'circuit')
    const source = kit(base).geometry
    const colors = source.attributes.color.array.slice()
    for (const wrap of ['wave', 'stripes', 'blossom', 'tag']) {
      const car = createCar('#dddddd', full, 'pursuit', 'circuit', 'sport', 'gloss', wrap, 'twentyfour', {
        accent: '#ff00ff'
      })
      const part = kit(car)
      assert.equal(part.material, kit(base).material)
      assert.equal(part.geometry.index.count, source.index.count)
      const street = createCar('#dddddd', full, 'pursuit', 'street', 'sport', 'gloss', wrap, 'twentyfour')
      assert.equal(count(car), count(street) + 1)
      street.userData.dispose()
      const color = part.geometry.attributes.color
      for (const [start, end, section] of source.userData.outlines) {
        const dyed = wrap === 'tag' ? section === 'clip' : section !== 'outlet' || wrap === 'wave'
        for (let i = start; i < end; i++) {
          if (dyed) assert.ok(color.getX(i) === 1 && color.getY(i) === 0 && color.getZ(i) === 1)
          else assert.equal(color.getY(i), source.attributes.color.getY(i))
        }
      }
      let freed = 0
      part.geometry.addEventListener('dispose', () => freed++)
      car.userData.dispose()
      assert.equal(freed, 1)
    }
    assert.deepEqual(source.attributes.color.array, colors)
    base.userData.dispose()
  }
})
