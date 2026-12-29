import assert from 'node:assert/strict'
import test from 'node:test'
import { Raycaster, Vector3 } from 'three'
import { createRace, DT, stepRace } from '../shared/sim.js'
import { TRACKS } from '../shared/track.js'
import { solveChassis, suspension, wheelMotion } from '../shared/vehicle.js'
import { createCar } from '../client/car.js'
import { bumpStops } from '../client/body-travel.js'
import { alignToRoad } from '../client/road-pose.js'

const brush = new Proxy({}, { get: () => () => brush })
globalThis.document = { createElement: () => ({ getContext: () => brush }) }

// Match the transforms used in the chase view. A pitching car can put
// its front tyre through a roof while the centre is still high enough.
function driver(t, car, values) {
  Object.assign(car, values)
  const model = createCar(car.color, true, car.model, 'street', 'clean')
  const { cabin, wheels } = model.userData
  const chassis = suspension()
  const track = TRACKS[car.track]
  const tyres = wheels.map(wheel => ({ wheel, radius: wheel.position.y }))
  const panels = cabin.children.filter(o => o.isMesh && !o.material.transparent)
  t.after(() => model.userData.dispose())
  function update() {
    const p = track.sample(car.s, car.x, car.route)
    alignToRoad(model, car, p, track, DT)
    solveChassis(chassis, car, p.curvature, DT)
    bumpStops(chassis, car)
    cabin.rotation.set(chassis.pitch, 0, chassis.roll)
    cabin.position.y = chassis.heave
    for (const { wheel, radius } of tyres) {
      const { x, z } = wheel.position
      const motion = wheelMotion(chassis, car, x, z, radius)
      wheel.rotation.x -= DT * motion.omega
      wheel.rotation.y = -motion.steering
      wheel.position.y = radius + motion.travel
    }
    model.updateMatrixWorld()
  }
  return { model, car, wheels, panels, update }
}

function duel(t, track, first, second) {
  const race = createRace(
    [
      { id: 'a', model: first.model ?? 'estate', power: 'trail', chassis: 'street' },
      { id: 'b', model: 'estate', power: 'trail', chassis: 'street' }
    ],
    track
  )
  race.cars.length = 2
  const a = driver(t, race.cars[0], first)
  const b = driver(t, race.cars[1], second)
  function tick(input = {}, rival = {}) {
    stepRace(race, { a: { gas: true, boost: true, ...input }, b: { gas: true, ...rival } })
    a.update()
    b.update()
  }
  const impacts = () => race.events.filter(e => e.type === 'impact' && e.source === 'car')
  return { a, b, tick, impacts }
}

test('the boosted inside line on Nami keeps actual front and rear bumpers apart', t => {
  const { a, b, tick, impacts } = duel(
    t,
    'nami',
    { model: 'volt', s: 564, x: -6.4, v: 74.5 },
    { s: 571, x: -6.4, v: 54.7 }
  )
  // Shoot two opposing rays along the trailing car. Check its inner
  // bumper edge and its central ridge through the apex and rebound.
  const ray = new Raycaster(undefined, undefined, 0, 7)
  const steer = -0.61
  let hits = 0
  for (let i = 1; i <= 16; i++) {
    tick({ steer }, { steer })
    const forward = new Vector3(0, 0, -1).applyQuaternion(a.model.quaternion)
    for (const x of [-0.52, 0.02]) {
      const p = new Vector3(x, 0.36, 0).applyMatrix4(a.model.matrixWorld)
      ray.set(p, forward)
      const [tail] = ray.intersectObjects(b.panels, false)
      if (!tail) continue
      ray.set(p.addScaledVector(forward, 4), forward.clone().negate())
      const [nose] = ray.intersectObjects(a.panels, false)
      const gap = tail.distance + nose.distance - 4
      assert.ok(gap > -0.025, [i, x, gap].join(' '))
      hits++
    }
  }
  assert.ok(hits >= 16)
  assert.ok(impacts().length >= 2)
})

for (const event of ['a ramp landing', 'a hop', 'opposing hops']) {
  test('the descending tyre clears the painted roof on Caldera during ' + event, t => {
    const ramp = event === 'a ramp landing'
    const opposed = event === 'opposing hops'
    const { a, b, tick, impacts } = duel(
      t,
      'caldera',
      { s: ramp ? 130 : 14, x: ramp ? -0.6 : 0, v: ramp ? 67.05 : 74.5, item: ramp ? null : 'hop' },
      {
        // Keep the roof under the descending front wheel through the rebound.
        s: ramp ? 156 : opposed ? 32.5 : 34,
        x: ramp ? -1.2 : 0.6,
        v: ramp ? 35.1 : 54.7,
        item: opposed ? 'hop' : null
      }
    )
    const tyre = a.wheels.find(w => w.position.z < 0 && w.position.x * (ramp ? -1 : 1) > 0)
    const ray = new Raycaster(undefined, undefined, 0, 5)
    let reads = 0
    let landed = false
    for (let i = 1; i <= 125; i++) {
      tick({ use: !ramp && i === 1 }, { use: opposed && i === 52 })
      if (i < (ramp ? 62 : 51)) continue
      if (!a.car.air) {
        landed = true
        break
      }
      if (a.car.lift < b.car.lift + 0.5) continue
      const up = new Vector3(0, 1, 0).applyQuaternion(b.model.quaternion)
      // Aim inward from the outside face to catch the tread. The wheel
      // spins, so its bottom moves between triangles on successive ticks.
      const p = new Vector3().setFromMatrixPosition(tyre.matrixWorld)
      const inward = new Vector3(ramp ? 1 : -1, 0, 0).applyQuaternion(a.model.quaternion)
      p.addScaledVector(inward, 0.155)
      ray.set(p.clone().addScaledVector(up, -0.8), up)
      const [bottom] = ray.intersectObject(tyre, false)
      ray.set(p.clone().addScaledVector(up, 0.8), up.clone().negate())
      const [roof] = ray.intersectObjects(b.panels, false)
      if (!roof) continue
      const gap = bottom.distance + roof.distance - 1.6
      assert.ok(gap >= -0.025, [event, i, gap].join(' '))
      reads++
    }
    assert.ok(reads >= 1)
    assert.ok(impacts().length >= 2)
    assert.ok(landed)
  })
}

test('a clean hop clears the other car at full speed without a false roof strike', t => {
  const { a, b, tick, impacts } = duel(
    t,
    'caldera',
    { s: 14, x: 0, v: 74.5, item: 'hop' },
    { s: 24, x: 0.6, v: 54.7 }
  )
  for (let i = 1; i <= 72; i++) tick({ use: i === 1 })
  assert.ok(a.car.s > b.car.s + 5)
  assert.equal(a.car.lift, 0)
  assert.deepEqual(impacts(), [])
})
