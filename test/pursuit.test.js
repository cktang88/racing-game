import test from 'node:test'
import assert from 'node:assert/strict'
import { Raycaster, Vector3 } from 'three'
import { createCar, prepareBody } from '../client/car.js'
import { exhaustFor } from '../client/coachwork.js'

const brush = new Proxy({}, { get: () => () => brush })
globalThis.document = { createElement: () => ({ getContext: () => brush }) }

function build(detailed, chassis, aero = 'sport') {
  const car = createCar('#951921', detailed, 'pursuit', chassis, aero)
  car.userData.update(1 / 60, 54, 0, true, false)
  car.updateMatrixWorld()
  return car
}

test('Falco carries the livery across both rear shoulders above the carbon lower body', () => {
  for (const detailed of [true, false]) {
    // Both the driver's vinyl and the compact rival's printed panel
    // multiply their paint by the colours on this shared shell.
    const { position, color } = prepareBody('pursuit', false, detailed).body.get('paint').attributes
    for (const side of [-1, 1]) {
      let shoulder = 0,
        lower = 0
      for (let i = 0; i < position.count; i++) {
        const x = side * position.getX(i),
          y = position.getY(i),
          z = position.getZ(i)
        if (x < 0.68 || z < 1 || z > 1.98) continue
        if (y > 0.87) {
          // Only the neutral baked occlusion should modulate the ink.
          assert.ok(color.getX(i) >= 0.39)
          assert.equal(color.getX(i), color.getY(i))
          assert.equal(color.getX(i), color.getZ(i))
          shoulder++
        } else if (x > 0.82 && y > 0.32 && y < 0.51) {
          assert.ok(color.getZ(i) < 0.05)
          lower++
        }
      }
      assert.ok(shoulder && lower)
    }
  }
})

test('Falco sport posts and fin rails enter the rear deck at both ends, including trikes', () => {
  const ray = new Raycaster()
  for (const detailed of [true, false])
    for (const chassis of ['street', 'trike'])
      for (const aero of ['sport', 'fin']) {
        const car = build(detailed, chassis, aero)
        const { cabin } = car.userData
        const wing = cabin.children[0]
        const deck = cabin.children.find(o => o.geometry?.userData.lofts?.some(l => l.deck))
        const support = wing.children.find(o => o.geometry?.attributes.uv && !o.geometry.attributes.color)
        const points = support.geometry.attributes.position
        let bottom = Infinity
        for (let i = 0; i < points.count; i++) bottom = Math.min(bottom, points.getY(i))
        const bases = new Set()
        for (let i = 0; i < points.count; i++) {
          if (points.getY(i) - bottom > 0.002) continue
          const point = new Vector3().fromBufferAttribute(points, i)
          const x = point.x,
            z = point.z
          ray.set(wing.localToWorld(new Vector3(x, 2, z)), new Vector3(0, -1, 0))
          const hit = ray.intersectObject(deck, false)[0]
          assert.ok(hit && wing.worldToLocal(hit.point).y - point.y > 0.003, [aero, chassis, x, z].join(' '))
          bases.add(Math.sign(x) + '/' + (z < 1.79 ? 'front' : 'rear'))
        }
        assert.equal(bases.size, 4)
        car.userData.dispose()
      }
})

test('Falco jets centre on recessed bores, the plate clears its lip and the wing joins the brake circuit', () => {
  const ray = new Raycaster()
  const {
    banks: [x]
  } = exhaustFor('pursuit')
  for (const detailed of [true, false])
    for (const chassis of ['street', 'trike']) {
      const car = build(detailed, chassis)
      const { cabin } = car.userData
      const fire = car.getObjectByName('Afterburner')
      const tail = fire.parent
      const shell = cabin.children.filter(o => o.geometry && !o.material.transparent)
      const depth = (x, y) => {
        ray.set(tail.localToWorld(new Vector3(x, y, 3)), new Vector3(0, 0, -1))
        const hit = ray.intersectObjects(shell, false)[0]
        assert.ok(hit)
        return tail.worldToLocal(hit.point).z
      }
      const { y, z } = fire.position
      assert.ok(fire.visible)
      for (const s of [-1, 1]) {
        const inside = depth(s * x, y)
        assert.ok(inside < z - 0.065 && inside > z - 0.13)
        for (const d of [-1, 1]) assert.ok(Math.abs(depth(s * x, y + 0.093 * d) - z) < 0.037)
      }
      const plate = tail.children.find(o => o.geometry?.type === 'PlaneGeometry' && !o.material.transparent)
      for (const sx of [-1, 0, 1])
        for (const sy of [-1, 1]) {
          assert.ok(
            depth(sx * plate.scale.x * 0.465, plate.position.y + sy * plate.scale.y * 0.46) < plate.position.z
          )
        }
      if (chassis === 'trike') {
        // The outer edge of the central wheel's mudguard sits under
        // the diffuser. A fourth pair of fins here would cut into it.
        for (const x of [-0.174, 0.174])
          for (const local of [2.264, 2.291, 2.318]) {
            const z = tail.localToWorld(new Vector3(0, 0, local)).z
            ray.set(new Vector3(x, 0.45, z), new Vector3(0, 1, 0))
            const body = ray.intersectObjects(shell, false)[0]
            const top = 0.399 + Math.sqrt(0.46 ** 2 - (z - 2.05) ** 2)
            assert.ok(body && body.point.y > top + 0.006)
          }
      }
      const light = o => o.material?.isMeshBasicMaterial && o.material.vertexColors && !o.material.transparent
      const lamp = cabin.children.find(light).material
      assert.equal(cabin.children[0].children.find(light)?.material, lamp)
      const green = lamp.color.g
      car.userData.update(1 / 60, 35, 0, false, true)
      assert.ok(lamp.color.g > green)
      assert.equal(fire.visible, false)
      car.userData.dispose()
    }
})

test('Falco engine hardware clears the lift glass and traffic retains split rims without modelling the engine', () => {
  const car = build(true, 'street')
  const { cabin, polished } = car.userData
  const hatch = cabin.children.find(o => o.material === polished[3])
  const opaque = cabin.children.filter(o => o.geometry && !o.material.transparent)
  const ray = new Raycaster()
  // Probe through the two V stays at the rear cylinders. On a flat plan
  // view the brace and glass can look aligned even while intersecting.
  for (const s of [-1, 1])
    for (const [x, z] of [
      [0.142, 1.35],
      [0.179, 1.25],
      [0.218, 1.15],
      [0.257, 1.05]
    ]) {
      ray.set(new Vector3(s * x, 2, z), new Vector3(0, -1, 0))
      const glazing = ray.intersectObject(hatch, false)[0]
      const engine = ray.intersectObjects(opaque, false)[0]
      assert.ok(engine && glazing && glazing.point.y - engine.point.y > 0.002)
    }
  car.userData.dispose()
  const traffic = build(false, 'street')
  const { runningGear, cabin: body, polished: finish } = traffic.userData
  assert.ok(!body.children.some(o => o.material && o.material === finish[3]))
  assert.ok(runningGear.geometry.userData.rimBands.length >= 10)
  assert.ok(runningGear.geometry.index.count / 3 < 650)
  runningGear.project(78)
  assert.ok(runningGear.geometry.index.count / 3 < 1800)
  traffic.userData.dispose()
})

test('the side intake stays open where the door curves back toward the rear wheel', () => {
  const ray = new Raycaster()
  for (const detailed of [true, false]) {
    const car = build(detailed, 'street')
    const shell = car.userData.cabin.children.filter(o => o.geometry && !o.material.transparent)
    const paint = shell.find(o => o.geometry.userData.lofts?.some(l => l.door))
    const grille = shell.filter(o => o !== paint)
    // At these stations the more widely spaced rings of the rival's
    // door can protrude through a duct that clears the player's skin.
    for (const side of [-1, 1])
      for (const [z, y] of [
        [0.25, 0.366],
        [0.31, 0.363],
        [0.42, 0.344],
        [0.65, 0.527],
        [0.699, 0.535],
        // The old skin used to show through the upper corner above
        // the pressure rails. Check the full width and both corners.
        [0.65, 0.681],
        [0.634, 0.725],
        [0.637, 0.764],
        [0.681, 0.651],
        [0.649, 0.592],
        [0.588, 0.697],
        [0.437, 0.459]
      ]) {
        ray.set(new Vector3(side * 1.5, y, z), new Vector3(-side, 0, 0))
        const panel = ray.intersectObject(paint, false)[0]
        const duct = ray.intersectObjects(grille, false)[0]
        assert.ok(panel && duct && panel.distance - duct.distance > 0.002, [side, z, y].join(' '))
      }
    car.userData.dispose()
  }
})

test('Falco roof rails turn around the haunch and leave the two side windows clear', () => {
  const ray = new Raycaster()
  for (const full of [true, false]) {
    const car = build(full, 'street')
    const { cabin } = car.userData
    const { body } = car.userData.coachwork ?? car.userData.shell
    const part = key => cabin.children.find(o => o.geometry === body.get(key))
    const trim = part('trim'),
      paint = part('paint'),
      glass = part('canopy')
    for (const s of [-1, 1]) {
      const aim = (z, y) => ray.set(new Vector3(s * 1.5, y, z), new Vector3(-s, 0, 0))
      for (const [z, y] of [
        [0.68, 0.955],
        [0.693, 1.035],
        [0.649, 1.099],
        [0.462, 1.156],
        [0.545, 0.72],
        [0.26, 0.445],
        [-0.015, 0.353],
        [-0.5, 0.312]
      ]) {
        aim(z, y)
        const a = ray.intersectObject(trim, false)[0]
        const b = ray.intersectObject(paint, false)[0]
        const gap = b?.distance - a?.distance
        assert.ok(gap > 0.012 && gap < 0.158, [s, full, z, y, gap].join(' '))
      }
      for (const z of [-0.24, -0.15, -0.001, 0.186, 0.285])
        for (const y of [0.956, 0.998, 1.029, 1.066]) {
          aim(z, y)
          const pane = ray.intersectObject(glass, false)[0]
          const lining = ray.intersectObjects([trim, paint], false)[0]
          assert.ok(
            pane && (!lining || lining.distance - pane.distance > 0.047),
            [s, full, z, y, lining?.distance - pane?.distance].join(' ')
          )
        }
    }
    car.userData.dispose()
  }
})
