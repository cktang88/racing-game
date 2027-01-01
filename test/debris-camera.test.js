import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, NoBlending, NormalBlending, PerspectiveCamera, Vector3 } from 'three'
import { makeProps, propSteps } from '../client/obstacles.js'
import { revealShaders } from '../client/warm-grid.js'
import { buildModels, obstacleModelSteps } from '../client/obstacle-models.js'
import { chaseCamera } from '../client/chase-camera.js'
import { TRACKS } from '../shared/track.js'
import { createRace, DT, stepRace } from '../shared/sim.js'

const ctx = new Proxy(
  {
    createImageData(w, h) {
      return { data: new Uint8ClampedArray(w * h * 4) }
    }
  },
  { get: (target, key) => target[key] || (() => ctx) }
)
globalThis.document = { createElement: () => ({ getContext: () => ctx }) }
globalThis.Path2D = class {
  constructor() {
    return ctx
  }
}

function fixture(t) {
  const race = createRace([{ id: 'driver', model: 'pack', power: 'pack' }], 'lido')
  const me = race.cars[0]
  const scene = new Group()
  const props = makeProps(scene, TRACKS.lido, race.obstacles)
  t.after(() => props.dispose())
  return { race, me, scene, props }
}

test('leaving during grid assembly installs neither partial props nor an incomplete rematch cache', t => {
  const partial = obstacleModelSteps()
  assert.equal(partial.next().done, false)
  partial.return()
  const complete = buildModels()
  assert.deepEqual(Object.keys(complete), ['cone', 'barrel', 'tire', 'break'])
  const race = createRace([{ id: 'driver', model: 'pack', power: 'pack' }], 'lido')
  const scene = new Group()
  const build = propSteps(scene, TRACKS.lido, race.obstacles)
  let passes = 0
  for (;;) {
    const step = build.next()
    if (step.done) {
      t.after(() => step.value.dispose())
      assert.ok(scene.children.length >= race.obstacles.length)
      assert.ok(passes > 5)
      break
    }
    assert.equal(scene.children.length, 0)
    passes++
  }
})

test('the grid includes each heavy close-up obstacle once without leaving duplicates on the road', t => {
  const race = createRace([{ id: 'driver', model: 'pack', power: 'pack' }], 'nami')
  const scene = new Group()
  const props = makeProps(scene, TRACKS.nami, race.obstacles)
  t.after(() => props.dispose())
  const undo = revealShaders(scene)
  const details = []
  scene.traverseVisible(o => {
    if (o.layers.isEnabled(0) && o.geometry?.attributes.position.array.byteLength > 65536)
      details.push(o)
  })
  undo()
  assert.equal(details.length, 2)
  assert.ok(details.every(o => !o.parent))
  const me = race.cars[0]
  for (const type of ['tire', 'break']) {
    const p = race.obstacles.find(o => o.type === type)
    Object.assign(me, { s: p.s, x: p.x })
    props.update(DT, race.obstacles, me)
    const actual = scene.getObjectByName('Road ' + type + ' ' + p.id).getObjectByName(type)
    assert.ok(details.some(o => o.geometry === actual.geometry && o.material === actual.material))
  }
})

test('a cone launched into the lens fades independently and returns to its shared paint on reset', t => {
  const { race, me, scene, props } = fixture(t)
  const cone = scene.getObjectByName('Road cone 1').getObjectByName('cone')
  const next = scene.getObjectByName('Road cone 2').getObjectByName('cone')
  const material = next.material
  const p = race.obstacles[1]
  Object.assign(me, { s: p.s + 6, x: p.x })
  props.impact({ source: 'cone', other: 1, speed: 45, side: 1 }, me)
  p.cooldown = 2
  props.update(DT, race.obstacles, me)
  const camera = cone.getWorldPosition(new Vector3())
  props.update(0, race.obstacles, me, camera)
  assert.equal(cone.visible, false)
  camera.y += 3.6
  props.update(0, race.obstacles, me, camera)
  const fade = cone.material
  assert.ok(cone.visible && fade.transparent && !fade.depthWrite)
  assert.equal(fade.blending, NormalBlending)
  assert.equal(material.blending, NoBlending)
  assert.ok(material.depthWrite)
  assert.ok(fade.opacity > 0 && fade.opacity < 1)
  assert.equal(fade.map, material.map)
  assert.equal(next.material, material)
  assert.equal(material.transparent, false)
  assert.equal(material.opacity, 1)
  props.update(0, race.obstacles, me, camera)
  assert.equal(cone.material, fade)
  props.reset()
  p.cooldown = 0
  props.update(0, race.obstacles, me, cone.getWorldPosition(camera))
  assert.ok(cone.visible)
  assert.equal(cone.material, material)
  let disposed = false
  fade.addEventListener('dispose', () => {
    disposed = true
  })
  t.after(() => assert.ok(disposed))
})

test('a rail exit through the Lido chicane never puts launched debris inside the lens', t => {
  const { race, me, scene, props } = fixture(t)
  // Run this line alone. A faster rival reaching the cones first can
  // scatter them completely clear of the camera under test.
  race.cars = [me]
  const camera = new PerspectiveCamera(50, 16 / 9, 0.12, 720)
  const rig = chaseCamera(camera, new Vector3())
  let faded = false,
    crossed = false
  const point = new Vector3()
  // Use road positions so a change in launch acceleration does not
  // move the boost point. Exit at cone two and hit cone three sideways.
  const exit = race.obstacles[1].s
  for (let i = 0; i < 600 && me.s < exit + 56; i++) {
    stepRace(race, { driver: { steer: me.s < exit ? -1 : 1, gas: true, boost: me.s >= exit - 41 } })
    for (const e of race.events) {
      if (e.time !== race.time || e.type !== 'impact') continue
      const car = race.cars.find(c => c.id === e.car)
      props.impact(e, car)
      if (car === me) rig.impact(e.strength, e.side)
    }
    rig.aim(TRACKS.lido, me, DT, i * DT, i, false, 'chase')
    props.update(DT, race.obstacles, me, camera.position)
    for (const p of race.obstacles.slice(0, 3)) {
      if (!p.cooldown) continue
      const mesh = scene.getObjectByName('Road cone ' + p.id).getObjectByName('cone')
      if (mesh.material.transparent && mesh.material.opacity < 1) faded = true
      const d = mesh.getWorldPosition(point).distanceTo(camera.position)
      if (d < 1.5) {
        crossed = true
        assert.ok(!mesh.visible)
      }
    }
  }
  assert.ok(faded && crossed)
})

test('individual barricade slats fade independently without changing the shared atlas or another obstacle', t => {
  const { race, me, scene, props } = fixture(t)
  const barricade = race.obstacles.find(o => o.type === 'break')
  const group = scene.getObjectByName('Road break ' + barricade.id)
  const [, wall, lower, middle] = group.children
  const original = wall.material
  Object.assign(me, { s: barricade.s + 6, route: barricade.route, x: barricade.x })
  props.impact({ source: 'break', other: barricade.id, speed: 52, side: -1 }, me)
  barricade.cooldown = 3
  props.update(DT, race.obstacles, me)
  const camera = lower.getWorldPosition(new Vector3())
  camera.y += 3.8
  props.update(0, race.obstacles, me, camera)
  assert.ok(lower.visible && middle.visible && !wall.visible)
  assert.notEqual(lower.material, middle.material)
  assert.ok(lower.material.opacity > middle.material.opacity)
  assert.equal(lower.material.map, original.map)
  assert.equal(middle.material.emissiveMap, original.emissiveMap)
  assert.equal(original.opacity, 1)
  props.update(1.6, race.obstacles, me, camera)
  assert.ok(!group.visible)
  barricade.cooldown = 0
  props.update(DT, race.obstacles, me, camera)
  assert.ok(wall.visible && !lower.visible && !middle.visible)
  assert.equal(wall.material, original)
  assert.equal(middle.material, original)
})
