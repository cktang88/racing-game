import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Group } from 'three'
import { lightField } from '../client/weapon-light.js'
import { traitLights } from '../client/trait-lights.js'
import { trackFor } from '../shared/track.js'
import { POWERS } from '../shared/powers.js'
import { ink } from '../client/power-ink.js'

function grid(power) {
  return Array.from({ length: 8 }, (_, i) => ({
    s: 22 + i * 5,
    x: i % 2 ? 2 : -2,
    route: 0,
    v: 63,
    yaw: 0.23,
    lift: 0,
    power,
    active: true,
    powerTimer: 1.2,
    finish: null,
    driftTime: 1.4,
    boosting: true,
    turbo: 1.2,
    shield: 2.4,
    boost: 60
  }))
}

function rig() {
  const group = new Group()
  const field = lightField(group)
  const draw = traitLights(trackFor('lido'), field)
  function frame(cars, calm = false, time = 1.43, models) {
    field.begin()
    draw(time, { cars }, cars[0], calm, models)
    field.end()
    const visible = group.children.filter(m => m.visible)
    if (!visible.length) return []
    assert.equal(visible.length, 1)
    const geometry = visible[0].geometry
    const count = geometry.drawRange.count
    // Leave more than half the light budget for attacks, hits and gates.
    assert.ok(count <= geometry.index.count / 2)
    const points = geometry.attributes.position.array.slice(0, count * 2)
    assert.ok(points.every(Number.isFinite))
    return points
  }
  return { frame, dispose: field.dispose }
}

test('each ordinary power has its own on-car signature in one existing draw', () => {
  const { frame, dispose } = rig()
  assert.deepEqual(Object.keys(ink).sort(), Object.keys(POWERS).sort())
  const shapes = new Set()
  for (const id of Object.keys(POWERS)) {
    const cars = grid(id)
    const points = frame(cars)
    if (id === 'swap') {
      // The two-ended portal has a dedicated emitter.
      assert.equal(points.length, 0)
      continue
    }
    assert.ok(points.length >= 8 * 3 * 4, id)
    const shape = points.slice(0, 144).join()
    assert.ok(!shapes.has(shape), id)
    shapes.add(shape)
    const calm = frame(cars, true)
    assert.deepEqual(calm, frame(cars, true, 6.1))
    assert.equal(
      frame(
        cars,
        false,
        0,
        cars.map(() => ({ visible: false }))
      ).length,
      0
    )
    for (const c of cars) c.active = false
    assert.equal(frame(cars).length, 0)
  }
  dispose()
})

test('a spent shield, broken drift, hit, full battery or cancelled thrust gives no false tell', () => {
  const { frame, dispose } = rig()
  for (const [power, lost] of Object.entries({
    aegis: { shield: 0 },
    flow: { driftTime: 0 },
    vault: { turbo: 0 },
    rebound: { hit: 0.2 },
    relay: { boost: 100 },
    pursuit: { boost: 100 },
    clean: { finish: 45.77 },
    sting: { boosting: false }
  })) {
    const c = grid(power)[0]
    assert.ok(frame([c]).length, power)
    Object.assign(c, lost)
    assert.equal(frame([c]).length, 0, power)
  }
  dispose()
})

test('only a nearby accelerating rival on the same branch supplies the Live Wire spark', () => {
  const { frame, dispose } = rig()
  const [me, target] = grid('relay')
  target.active = false
  const solo = frame([me]).length
  assert.ok(frame([me, target]).length > solo)
  for (const patch of [{ route: 1 }, { finish: 4.3 }, { s: me.s + 20 }, { boosting: false }]) {
    assert.equal(frame([me, { ...target, ...patch }]).length, solo)
  }
  dispose()
})
