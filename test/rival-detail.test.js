import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Group, PerspectiveCamera } from 'three'
import { readFileSync } from 'node:fs'
import { MODELS } from '../shared/models.js'
import { createCar, cachedBody, prepareBody } from '../client/car.js'
import { bodyTransfer, unpackBody } from '../client/rival-body.js'
import { rivalQueue } from '../client/rival-queue.js'
import { tracksideCar, focusTraffic } from '../client/trackside-car.js'
import { traffic, parts, partKey, stamp } from '../client/traffic.js'
import { readTraffic } from '../client/traffic-data.js'

const brush = new Proxy({}, { get: () => () => brush })
globalThis.document = { createElement: () => ({ getContext: () => brush }) }
globalThis.Path2D = class {}

const approachFile = readFileSync(new URL('../public/rivals/approach.bin', import.meta.url))
const cards = readTraffic(approachFile)
const near = traffic(async () => cards, true)
await near.prepare()
function build(id, full, chassis = 'street') {
  const car = createCar('#0739ba', full, id, chassis, 'wing', 'pearl', 'tide', 'koi', { accent: '#fe04be' })
  const data = car.userData
  data.chassis = { pitch: 0.092 }
  for (const wheel of data.wheels) wheel.userData.angle = 0
  if (full) near.bind(car)
  return car
}

test('one worker handles a repeated driver and transfer shares buffers with the garage', () => {
  let ended = 0
  const jobs = []
  const ready = []
  const worker = { postMessage: job => jobs.push(job), terminate: () => ended++ }
  const request = rivalQueue(() => worker)
  const id = 'pack'
  const done = ok => ready.push(ok)
  request(id, false, true, done)
  request(id, false, true, done)
  request(id, true, true, done)
  assert.equal(jobs.length, 1)
  assert.equal(ready.length, 0)
  // Use separate copies here, as each worker owns its cache.
  const template = prepareBody(id, false)
  const transfer = bodyTransfer(template)
  const parts = structuredClone(template)
  const buffers = new Set()
  for (const g of parts.body.values()) {
    for (const a of Object.values(g.attributes)) buffers.add(a.array.buffer)
    buffers.add(g.index.array.buffer)
  }
  assert.equal(buffers.size, transfer.length)
  const moved = structuredClone(parts, { transfer: [...buffers] })
  assert.equal(parts.body.get('paint').attributes.position.array.byteLength, 0)
  const unpacked = unpackBody(moved)
  for (const [kind, g] of unpacked.body) {
    const orig = template.body.get(kind)
    assert.ok(g.isBufferGeometry)
    assert.ok(g.boundingSphere.isSphere)
    assert.deepEqual(g.userData, orig.userData)
    assert.deepEqual(g.drawRange, orig.drawRange)
    assert.deepEqual(g.index.array, orig.index.array)
    for (const [k, a] of Object.entries(g.attributes)) {
      const other = orig.attributes[k]
      assert.equal(a.itemSize, other.itemSize)
      assert.equal(a.normalized, other.normalized)
      assert.deepEqual(a.array, other.array)
    }
  }
  const glass = unpacked.body.get('glass')
  assert.equal(glass.index, unpacked.stripes.index)
  assert.equal(glass.attributes.position, unpacked.body.get('stock').attributes.position)
  worker.onmessage({ data: { ...jobs[0], kit: structuredClone(template) } })
  assert.equal(cachedBody(id, false, true), template)
  assert.equal(ended, 0)
  assert.deepEqual(ready, [true, true])
  const tail = prepareBody(id, true)
  bodyTransfer(tail)
  worker.onmessage({ data: { ...jobs[1], kit: structuredClone(tail) } })
  assert.equal(ended, 1)
  request(id, true, true, done)
  assert.equal(jobs.length, 2)
  assert.deepEqual(ready, [true, true, true, true])
})

test('the newest garage selection jumps the grid queue even if already warming', () => {
  const jobs = []
  const worker = { postMessage: job => jobs.push(job), terminate() {} }
  const queue = rivalQueue(() => worker)
  const ready = []
  queue('flow', false, false)
  queue('estate', false, false)
  queue('volt', false, false)
  queue('estate', false, false, ok => ready.push(ok))
  queue('volt', false, false, ok => ready.push(ok))
  assert.deepEqual(jobs.map(j => j.id), ['flow'])
  const kit = prepareBody('flow', false, false)
  worker.onmessage({ data: { ...jobs[0], kit } })
  assert.deepEqual(jobs.map(j => j.id), ['flow', 'volt'])
  worker.onerror()
  assert.deepEqual(ready, [false, false])
})

test('a blocked worker releases all queued drivers exactly once', () => {
  let worker
  const queue = rivalQueue(() => (worker = { postMessage() {}, terminate() {} }))
  const ready = []
  queue('volt', true, true, ok => ready.push(ok))
  queue('estate', true, true, ok => ready.push(ok))
  worker.onerror()
  queue('pursuit', false, true, ok => ready.push(ok))
  assert.deepEqual(ready, [false, false, false])
})

test('approach changes only panel indices and keeps every decal, lamp and door vertex', () => {
  assert.equal(Object.keys(cards).length, (MODELS.length * 2 + 1) * parts.length)
  assert.ok(approachFile.length < 410000)
  for (const id of MODELS)
    for (const chassis of ['street', 'trike', 'lift', 'formula']) {
      const a = build(id, true, chassis),
        b = build(id, true, chassis)
      const {
        coachwork: { body, trike },
        cabin,
        project
      } = a.userData
      const source = cabin.children.map(o => o.geometry)
      project(54)
      b.userData.project(54)
      let updates = 0
      for (const [i, mesh] of cabin.children.entries()) {
        const full = source[i]
        const name = parts.find(n => full === body.get(n))
        if (!name) {
          assert.equal(mesh.geometry, full)
          continue
        }
        updates++
        const g = mesh.geometry
        assert.notEqual(g, full)
        assert.equal(b.userData.cabin.children[i].geometry, g)
        const card = cards[partKey(chassis === 'formula' ? 'formula' : id, trike, name)]
        assert.equal(stamp(full), card.stamp)
        assert.equal(g.index.array, card.indices)
        for (const [attr, a] of Object.entries(g.attributes)) assert.equal(a, full.attributes[attr])
        const kept = new Set(g.index.array)
        for (const { door, offset, width, height } of full.userData.lofts || [])
          if (door) for (let n = offset; n < offset + width * height; n++) assert.ok(kept.has(n))
      }
      assert.equal(updates, 4)
      const reduced = cabin.children.map(o => o.geometry)
      project(85)
      for (const [i, mesh] of cabin.children.entries()) assert.equal(mesh.geometry, reduced[i])
      project(Infinity)
      project(85)
      for (const [i, mesh] of cabin.children.entries()) assert.equal(mesh.geometry, source[i])
      a.userData.dispose()
      b.userData.dispose()
    }
})

test('each race car submits one lamp mesh with independent brakes and fixed headlight and pod colors', () => {
  const lens = o => o.material?.isMeshBasicMaterial && !o.material.transparent
  for (const [id, chassis, detailed] of [
    ['flow', 'hover', false],
    ['estate', 'trike', true],
    ['pack', 'lift', true]
  ]) {
    const model = build(id, detailed, chassis)
    const { cabin } = model.userData
    const [mount] = cabin.children
    const rear = cabin.children.find(o => lens(o) && o.material.vertexColors)
    const wing = mount.children.find(lens)
    const fixed = cabin.children.filter(o => lens(o) && !o.material.vertexColors)
    assert.equal(fixed.length, chassis === 'hover' ? 3 : 1)
    mount.updateMatrix()
    const wingPoints = wing.geometry.attributes.position.clone().applyMatrix4(mount.matrix)
    const tail = rear.geometry.attributes.position.count
    const firstFixed = tail + wingPoints.count
    let rallyPoints
    if (chassis === 'lift') {
      const frame = cabin.getObjectByName('Rally pack')
      const spots = frame.children.find(lens)
      frame.updateMatrix()
      rallyPoints = spots.geometry.attributes.position.clone().applyMatrix4(frame.matrix)
      fixed.push(spots)
    }
    const indices = [rear, wing, ...fixed].reduce((n, o) => n + o.geometry.index.count, 0)
    const car = tracksideCar(detailed ? build(id, false, chassis) : model, detailed ? model : null)
    car.userData.project(24, detailed, detailed)
    const dim = rear.geometry
    const remaining = []
    cabin.traverse(o => { if (lens(o)) remaining.push(o) })
    assert.deepEqual(remaining.map(o => o.id), [rear.id])
    assert.equal(wing.parent, null)
    assert.equal(dim.index.count, indices)
    const { position, color } = dim.attributes
    assert.deepEqual(position.array.subarray(3 * tail, 3 * firstFixed), wingPoints.array)
    if (rallyPoints) {
      assert.deepEqual(position.array.slice(-3 * rallyPoints.count), rallyPoints.array)
      assert.ok(color.getX(position.count - 1) > 1, 'rally lenses retain HDR white')
    }
    const other = tracksideCar(build(id, false, chassis), detailed ? build(id, true, chassis) : null)
    other.userData.project(24, detailed, detailed)
    car.userData.update(0, 45, 0, false, true)
    const bright = rear.geometry
    assert.equal(other.userData.cabin.children.find(lens).geometry, dim)
    assert.equal(bright.index, dim.index)
    assert.equal(bright.attributes.position, position)
    assert.ok(bright.attributes.color.getY(0) > color.getY(0))
    assert.ok(bright.attributes.color.getY(tail) > color.getY(tail))
    assert.deepEqual(bright.attributes.color.array.subarray(firstFixed * 3), color.array.subarray(firstFixed * 3))
    car.userData.update(0, 45, 0, false, false)
    assert.equal(rear.geometry, dim)
    car.userData.dispose()
    other.userData.dispose()
  }
})

test('Camera switches keep the spring, wheel phase, boost, ground and all moving parts with the same driver', () => {
  for (const [id, chassis, count] of [
    ['pack', 'street', 4],
    ['pursuit', 'six', 6],
    ['flow', 'hover', 0],
    ['volt', 'trike', 3],
    ['estate', 'lift', 4]
  ]) {
    const compact = build(id, false, chassis),
      detail = build(id, true, chassis)
    const car = tracksideCar(compact, detail)
    const data = car.userData
    const spring = data.chassis
    const field = new Group()
    car.add(field)
    let phase = 0,
      angle = 0
    for (let i = 0; i < 80; i++) {
      const subject = i % 4 === 1,
        large = i % 4 === 3
      const next = subject || large ? detail : compact
      const other = next === detail ? compact : detail
      data.shadow.visible = i % 5 !== 0
      data.shadow.position.y = i * 0.01
      data.project(55, subject, large)
      assert.equal(data.cabin, next.userData.cabin)
      assert.equal(data.wheels, next.userData.wheels)
      assert.equal(data.shadow, next.userData.shadow)
      assert.equal(data.updateLinkage, next.userData.updateLinkage)
      assert.equal(next.parent, car)
      assert.equal(other.parent, null)
      assert.equal(field.parent, car)
      assert.equal(data.shadow.visible, i % 5 !== 0)
      assert.equal(data.shadow.position.y, i * 0.01)
      assert.equal(data.wheels.length, count)
      assert.equal(data.chassis, spring)
      const motion = next.userData.motion
      assert.equal(motion.phase, phase)
      data.update(1 / 60, 57, 0.4, true, i % 3 === 0)
      phase += 39 / 60
      for (const wheel of data.wheels) {
        assert.equal(wheel.userData.angle, angle)
        wheel.userData.angle = wheel.rotation.x = angle + 0.21
        wheel.rotation.y = 0.12
      }
      angle += 0.21
      data.updateLinkage?.()
      car.updateMatrixWorld()
      assert.equal(motion.phase, phase)
      if (i % 5 === 0) assert.equal(motion.ground, 0)
    }
    data.dispose()
  }
})

test('focus cannot be lost to an offscreen or differently ranked rival', () => {
  const camera = new PerspectiveCamera(55, 1.7, 0.1, 500)
  const cars = Array.from({ length: 8 }, (_, i) => {
    const o = new Group()
    o.position.set(i % 2, 0, -(6 + i * 0.2))
    o.userData.project = (px, subject, large) => Object.assign(o.userData, { px, subject, large })
    return o
  })
  for (let i = 0; i < 8; i++) {
    focusTraffic(cars, cars[i], camera, 640, 'auto', 1)
    for (const [j, o] of cars.entries()) {
      assert.equal(o.userData.subject, j === i)
      assert.equal(o.userData.large, j !== i)
    }
  }
  cars[1].position.x = 80
  focusTraffic(cars, cars[0], camera, 640, 'auto', 1)
  assert.equal(cars[1].userData.large, false)
  const close = cars[2]
  close.position.z = -18
  focusTraffic(cars, cars[0], camera, 640, 'auto', 1)
  assert.equal(close.userData.large, true)
  close.position.z = -38
  focusTraffic(cars, cars[0], camera, 640, 'auto', 1)
  assert.equal(close.userData.large, false)
  close.position.z = -18
  focusTraffic(cars, cars[0], camera, 640, 'auto', 1)
  assert.equal(close.userData.large, false)
})

test('a seek clears both hysteresis bands while preserving the active vehicle', () => {
  const compact = build('pursuit', false)
  const full = build('pursuit', true)
  const car = tracksideCar(compact)
  const data = car.userData
  const paint = full.userData.coachwork.body.get('paint')
  const panel = full.userData.cabin.children.find(mesh => mesh.geometry === paint)
  data.project(94, true, false)
  assert.equal(data.cabin, compact.userData.cabin)
  data.equip(full)
  data.project(94, true, false)
  assert.equal(data.cabin, full.userData.cabin)
  data.project(65, false, true)
  data.wheels[1].userData.angle = 3.6
  assert.notEqual(panel.geometry, paint)
  data.project(85, false, true)
  assert.notEqual(panel.geometry, paint)
  data.primary = data.preferred = true
  data.resetDetail()
  data.project(85, false, true)
  assert.equal(panel.geometry, paint)
  assert.equal(data.cabin, full.userData.cabin)
  assert.equal(data.wheels[1].userData.angle, 3.6)
  assert.equal(data.primary, false)
  assert.equal(data.preferred, false)
  data.dispose()
})

test('a car filling the frame keeps its fine panels even when boxed in on the grid', () => {
  const compact = build('pursuit', false)
  const full = build('pursuit', true)
  const car = tracksideCar(compact, full)
  const paint = full.userData.coachwork.body.get('paint')
  const panel = full.userData.cabin.children.find(mesh => mesh.geometry === paint)
  for (const [px, fine] of [
    [107, false],
    [146, false],
    [148, true],
    [117, true],
    [800, true],
    [106, false]
  ]) {
    car.userData.project(px, false, true, false)
    assert.equal(panel.geometry === paint, fine)
    assert.equal(car.userData.cabin, full.userData.cabin)
  }
  car.userData.project(100, false, true, true)
  assert.equal(panel.geometry, paint)
  car.userData.dispose()
})

test('small chase frames can reuse the close index set while keeping the full car', () => {
  const compact = build('pack', false)
  const full = build('pack', true)
  const car = tracksideCar(compact, full)
  const paint = full.userData.coachwork.body.get('paint')
  const panel = full.userData.cabin.children.find(mesh => mesh.geometry === paint)
  const camera = new PerspectiveCamera(55, 1.7, 0.1, 500)
  car.position.z = -8
  const render = (focal, mode) => {
    focusTraffic([car], car, camera, focal, mode, 1)
    assert.equal(car.userData.cabin, full.userData.cabin)
    assert.equal(panel.geometry.attributes.position, paint.attributes.position)
    assert.equal(car.userData.wheels, full.userData.wheels)
    return panel.geometry
  }
  assert.ok(render(300, 'auto').index.count < paint.index.count)
  assert.equal(render(300, 'ultra'), paint)
  assert.ok(render(440, 'speed').index.count < paint.index.count)
  assert.equal(render(1024, 'auto'), paint)
  car.userData.dispose()
})

test('distant traffic retires fine print and restores it before the next close pass', () => {
  const model = build('pack', false)
  const car = tracksideCar(model)
  const { plate, doorMarks } = model.userData
  const project = (pixels, subject, expected) => {
    car.userData.project(pixels, subject, false)
    assert.equal(plate.visible, expected)
    assert.ok(doorMarks.length && doorMarks.every(mark => mark.visible === expected))
  }
  project(8, false, false)
  project(20, false, true)
  project(7, false, false)
  project(7, true, true)
  car.userData.dispose()
})

test('a pack tied for camera priority keeps grid order until a closer car passes', () => {
  const camera = new PerspectiveCamera(55, 1.7, 0.1, 500)
  const cars = Array.from({ length: 8 }, () => {
    const car = new Group()
    car.position.z = -12
    car.userData.project = () => {}
    return car
  })
  function priority(quality, subject) {
    focusTraffic(cars, cars[subject], camera, 450, quality, 1)
    return cars.filter(c => c.userData.primary)
  }
  assert.deepEqual(priority('auto', 0), [cars[1]])
  assert.deepEqual(priority('ultra', 0), [cars[1], cars[2]])
  cars[7].position.z = -7
  assert.deepEqual(priority('ultra', 0), [cars[1], cars[7]])
  cars[1].visible = false
  assert.deepEqual(priority('ultra', 7), [cars[0], cars[2]])
  assert.deepEqual(priority('auto', 7), [cars[0]])
})
