import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { PerspectiveCamera } from 'three'
import { MODELS } from '../shared/models.js'
import { createCar, rivalBody } from '../client/car.js'
import { traffic, partKey, parts, stamp } from '../client/traffic.js'
import { readTraffic } from '../client/traffic-data.js'
import { focusTraffic, tracksideCar } from '../client/trackside-car.js'

const source = readFileSync(new URL('../public/rivals/distance.bin', import.meta.url))
const entries = readTraffic(source)
const brush = new Proxy({}, { get: () => () => brush })
globalThis.document = { createElement: () => ({ getContext: () => brush }) }
globalThis.Path2D = class {}

function driver(id, trike, detailed = false) {
  return createCar('#472123', detailed, id, id === 'formula' ? 'formula' : trike ? 'trike' : 'six', 'wing', 'pearl', 'tide', 'koi')
}

test('all distant variants match source topology and keep every door vertex, lamp, texture and accessory', async () => {
  const grid = traffic(async () => entries)
  await grid.prepare()
  assert.equal(Object.keys(entries).length, parts.length * (MODELS.length * 2 + 1))
  assert.ok(source.length < MODELS.length * 28600)
  for (const id of [...MODELS, 'formula'])
    for (const trike of id === 'formula' ? [false] : [false, true]) {
      const car = driver(id, trike)
      const original = new Map()
      car.traverse(o => {
        if (o.isMesh) original.set(o, o.geometry)
      })
      grid.bind(car)
      const body = rivalBody(id, trike)
      car.userData.project(20)
      const maps = new Map()
      for (const [o, g] of original) if (o.geometry !== g) maps.set(g, o.geometry)
      assert.equal(maps.size, 3)
      let nearTotal = 0,
        farTotal = 0
      for (const part of parts) {
        const full = body.get(part),
          far = maps.get(full)
        const entry = entries[partKey(id, trike, part)]
        assert.equal(
          entry.stamp,
          stamp(full),
          'Rebuild the rival index lists with node scripts/bake-distance.mjs'
        )
        for (const [key, attr] of Object.entries(full.attributes)) assert.equal(attr, far.attributes[key])
        assert.ok(far.index.count % 3 === 0)
        assert.equal(far.index.array, entry.indices)
        const kept = new Set(far.index.array)
        for (const { door, offset, width, height } of full.userData.lofts || [])
          if (door) {
            for (let i = offset; i < offset + width * height; i++) assert.ok(kept.has(i))
          }
        nearTotal += full.index.count
        farTotal += far.index.count
      }
      // The open cockpit, wishbones and front foils have more exposed edges.
      if (id === 'formula') assert.ok(farTotal < 3000 * 3 && farTotal < nearTotal / 2)
      else assert.ok(farTotal < nearTotal * 0.45)
      car.userData.project(33)
      for (const [o, g] of original) assert.equal(o.geometry, maps.get(g) ?? g)
      car.userData.project(35)
      for (const [o, g] of original) assert.equal(o.geometry, g)
      car.userData.project(31)
      for (const [o, g] of original) assert.equal(o.geometry, g)
      car.userData.project(29)
      for (const [o, g] of original) assert.equal(o.geometry, maps.get(g) ?? g)
      car.userData.dispose()
    }
})

test('a hidden rival skips wheel uploads then returns with current steering and contact shadow', () => {
  const compact = driver('pack', false)
  const car = tracksideCar(compact)
  const { runningGear, shadow, wheels, update } = compact.userData
  car.updateMatrixWorld(true)
  const revision = runningGear.instanceMatrix.version
  car.visible = false
  car.position.set(14, 2, -11)
  update(1 / 60, 53, 0.7, false, false)
  car.updateMatrixWorld(true)
  assert.equal(runningGear.instanceMatrix.version, revision)
  car.visible = true
  car.updateMatrixWorld()
  assert.ok(runningGear.instanceMatrix.version > revision)
  assert.deepEqual(Array.from(runningGear.instanceMatrix.array.slice(0, 16)), wheels[0].matrix.elements.map(Math.fround))
  assert.equal(shadow.matrixWorld.elements[12], car.position.x)
  assert.equal(shadow.matrixWorld.elements[14], car.position.z)
  car.userData.dispose()
})

test('only rivals change detail and repeated liveries can share the same far indices', async () => {
  const grid = traffic(async () => entries)
  const player = driver('pack', false, true)
  const left = driver('pack', false),
    right = driver('pack', false)
  for (const c of [player, left, right]) grid.bind(c)
  assert.equal(player.userData.project, undefined)
  const paint = c => c.userData.cabin.children.find(o => o.material?.panelPrint)
  const initial = paint(left).geometry
  left.userData.project(8)
  assert.equal(paint(left).geometry, initial)
  await grid.prepare()
  left.userData.project(8)
  assert.notEqual(paint(left).geometry, initial)
  assert.equal(paint(right).geometry, initial)
  right.userData.project(8)
  assert.equal(paint(left).geometry, paint(right).geometry)
  assert.notEqual(paint(left).material, paint(right).material)
  for (const c of [player, left, right]) c.userData.dispose()
})

test('an unavailable, mismatched or truncated asset keeps the original geometry', async () => {
  const id = partKey('pack', false, 'paint')
  for (const entry of [
    undefined,
    null,
    { stamp: 0, indices: new Uint16Array([1, 2, 3]) },
    { stamp: entries[id].stamp, indices: new Uint16Array([1, 2, 65535]) },
    { stamp: entries[id].stamp, indices: new Uint16Array([0, 1]) },
    ...[[], [0, 1], [1, 1, 1.5], [1, 2, 90000], [-1, 0, 1]].map(indices => ({
      stamp: entries[id].stamp,
      indices
    }))
  ]) {
    const grid = traffic(async () => {
      if (entry === undefined) throw Error('unavailable')
      return { [id]: entry }
    })
    const car = driver('pack', false)
    grid.bind(car)
    await grid.prepare()
    car.userData.project(12)
    assert.ok(car.userData.cabin.children.some(o => o.geometry === rivalBody('pack', false).get('paint')))
    car.userData.dispose()
  }
})

test('the traffic loader rejects partial transfers, corrupt deltas and unknown versions', () => {
  for (const end of [0, 1, 4, 5, 7, 43, 128, 5000, source.length - 1])
    assert.throws(() => readTraffic(source.subarray(0, end)))
  for (const i of [0, 4, 69, 512, 1024, source.length - 1]) {
    const copy = Buffer.from(source)
    copy[i] ^= 1
    assert.throws(() => readTraffic(copy))
  }
  assert.throws(() => readTraffic(Buffer.concat([source, Buffer.from([0])])))
})

test('low-resolution traffic restores the full shell before a near pass or profile change', async () => {
  const grid = traffic(async () => entries)
  await grid.prepare()
  const car = driver('pack', false)
  grid.bind(car)
  const paint = car.userData.shell.body.get('paint')
  const panel = car.userData.cabin.children.find(o => o.geometry === paint)
  for (const [pixels, priority, full] of [
    [40, true, true],
    [40, false, false],
    [51, false, false],
    [53, false, true],
    [47, false, true],
    [40, false, false],
    [40, true, true]
  ]) {
    car.userData.project(pixels, priority)
    assert.equal(panel.geometry === paint, full)
    assert.equal(panel.geometry.attributes.position, paint.attributes.position)
  }
  car.userData.dispose()
})

test('chase focus keeps detailed rivals and the followed car sharp while close models load', async () => {
  const grid = traffic(async () => entries)
  await grid.prepare()
  const model = driver('pack', false)
  grid.bind(model)
  const car = tracksideCar(model)
  const paint = model.userData.shell.body.get('paint')
  const panel = model.userData.cabin.children.find(o => o.geometry === paint)
  const camera = new PerspectiveCamera(55, 1.7, 0.1, 500)
  car.position.z = -12.4
  for (const [mode, scale, followed, full] of [
    ['speed', 1, false, false],
    ['speed', 1, true, true],
    ['auto', 0.69, false, false],
    ['auto', 1, false, true],
    ['speed', 1, false, false],
    ['ultra', 1, false, true]
  ]) {
    focusTraffic([car], followed ? car : null, camera, 400, mode, scale)
    assert.equal(panel.geometry === paint, full)
  }
  car.userData.dispose()
})
