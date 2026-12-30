import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { contactMaterial } from '../client/contact-material.js'
import { impactParticles } from '../client/impact-particles.js'
import { contactAudio } from '../client/impact-audio.js'
import { contactClip } from '../client/impact-synthesis.js'
import { roadClip, roadClips } from '../client/road-synthesis.js'
import { skidMarks, rearRubber } from '../client/impact-skids.js'
import { tireEffects } from '../client/effects.js'

function rig() {
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera()
  camera.position.set(5, 5, 39)
  const model = new T.Group()
  model.position.set(5, 2, 31)
  const car = { id: 'a', v: 50, vx: 0, tilt: 0, yaw: 0, lift: 0, color: '#10a0ff', scrape: 0 }
  const contact = { type: 'impact', source: 'rail', end: 1, side: 1, strength: 1, speed: 10, id: 1 }
  const flashes = {
    count: 0,
    emit() {
      this.count++
    }
  }
  const mist = {
    count: 0,
    emit(point, velocity, color) {
      this.color = color
      this.count++
    }
  }
  const fx = impactParticles(scene, flashes, mist)
  const sparks = scene.getObjectByName('Contact sparks')
  const debris = scene.getObjectByName('Bodywork fragments')
  function frame(dt = 1 / 60) {
    fx.tick(car, model, dt)
    fx.render(dt, camera)
  }
  return { scene, camera, model, car, contact, fx, sparks, debris, mist, flashes, frame }
}

function position(mesh, index) {
  const matrix = new T.Matrix4()
  mesh.getMatrixAt(index, matrix)
  return new T.Vector3().setFromMatrixPosition(matrix)
}

function mockCanvas(t) {
  const previous = globalThis.document
  t.after(() => {
    if (previous === undefined) delete globalThis.document
    else globalThis.document = previous
  })
  const ctx = { createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) }
}

test('a replay cut restores moving grit, tumbling chips and hot sparks without another emission', t => {
  mockCanvas(t)
  t.mock.method(Math, 'random', () => 0.57)
  const scene = new T.Scene()
  const fx = tireEffects(scene)
  const { camera, model, car } = rig()
  Object.assign(car, { track: 'lido', s: 750, x: 0, chassis: 'street', drifting: true, driftTime: 2 })
  const chips = scene.getObjectByName('Gravel spray')
  const grit = scene.getObjectByName('Tyre grit')
  const sparks = scene.getObjectByName('Contact sparks')
  const pools = [chips, grit, sparks, scene.getObjectByName('Tyre plumes')]
  camera.position.z = 17
  for (let i = 0; i < 3; i++) {
    car.s += car.v / 60
    model.position.z -= car.v / 60
    fx.tick(car, model, 1 / 60)
    fx.render(1 / 60, camera)
    assert.ok(pools.every(m => !m.visible))
  }
  assert.equal(chips.instanceMatrix.version, 0)
  assert.equal(grit.geometry.attributes.position.version, 0)
  camera.position.z = 39
  camera.lookAt(model.position)
  fx.render(0, camera)
  assert.ok(pools.every(m => m.visible))
  const birth = position(chips, 0)
  camera.position.z = 17
  fx.render(1 / 60, camera)
  assert.ok(pools.every(m => !m.visible))
  camera.position.z = 39
  fx.render(0, camera)
  assert.ok(position(chips, 0).distanceTo(birth) > 0.01)
  fx.render(1, camera)
  assert.ok(pools.every(m => !m.visible))
})

test('wheel spray replaces smoke on wet asphalt without hiding drift charge sparks', t => {
  mockCanvas(t)
  const scene = new T.Scene()
  const { car, camera, model } = rig()
  const fx = tireEffects(scene)
  const haze = scene.children.find(mesh => mesh.material.blending === T.NormalBlending && !mesh.name)
  const plume = scene.getObjectByName('Tyre plumes')
  const sparks = scene.getObjectByName('Contact sparks')
  Object.assign(car, { braking: true, track: 'nami', chassis: 'street' })
  function render() {
    model.position.z -= car.v / 30
    fx.tick(car, model, 1 / 30)
    fx.render(1 / 30, camera)
  }
  render()
  assert.equal(haze.count, 0)
  Object.assign(car, { drifting: true, driftTime: 3 })
  render()
  assert.equal(haze.count, 0)
  assert.ok(sparks.count >= 2)
  car.muddy = true
  render()
  assert.equal(haze.count, 0)
  assert.equal(plume.visible, false)
  car.track = 'caldera'
  render()
  render()
  assert.ok(plume.visible)
  fx.reset()
  Object.assign(car, { muddy: false, track: 'lido' })
  render()
  render()
  assert.ok(plume.visible)
})

test('a tyre running onto a shoulder throws earth while the other skids on dry road', t => {
  mockCanvas(t)
  t.mock.method(Math, 'random', () => 0.57)
  const scene = new T.Scene()
  const { car, camera, model } = rig()
  const fx = tireEffects(scene)
  Object.assign(car, { track: 'lido', x: 3.3, braking: true, chassis: 'street', v: 42 })
  for (const s of [522, 523.4]) {
    car.s = s
    model.position.z -= car.v / 30
    fx.tick(car, model, 1 / 30)
    fx.render(1 / 30, camera)
  }
  const gravel = scene.getObjectByName('Gravel spray')
  assert.ok(gravel.count > 0)
  for (let i = 0; i < gravel.count; i++) assert.ok(position(gravel, i).x > model.position.x)
  const grains = scene.getObjectByName('Tyre grit').geometry
  assert.ok(grains.drawRange.count > 0)
  for (let i = 0; i < grains.drawRange.count; i++) {
    assert.ok(grains.attributes.position.getX(i) > model.position.x)
  }
  const marks = scene.getObjectByName('Tyre marks').geometry
  assert.equal(marks.drawRange.count, 6)
  assert.ok(marks.attributes.position.getX(0) < model.position.x)
  assert.ok(scene.getObjectByName('Tyre impressions').visible)
})

test('airborne item damage flashes once and resets independently of road impacts', t => {
  mockCanvas(t)
  const scene = new T.Scene()
  const { car, camera, model } = rig()
  const fx = tireEffects(scene)
  car.air = 0.35
  car.hit = 0.25
  const flash = scene.children.find(mesh => mesh.material.blending === T.AdditiveBlending && !mesh.name)
  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < 2; j++) {
      fx.tick(car, model, 1 / 60)
      fx.render(1 / 60, camera)
      assert.equal(flash.count, 23)
      assert.equal(scene.getObjectByName('Contact sparks').count, 0)
    }
    fx.reset()
    assert.ok(scene.children.every(mesh => !mesh.visible))
  }
})

test('slide sparks trail both rear tyres and the trike centre without a distant shower', () => {
  const { camera, car, model, fx, sparks } = rig()
  model.userData.gap = 34
  fx.drift(car, model, 1 / 30, rearRubber('coupe'), 1)
  fx.render(1 / 30, camera)
  assert.equal(sparks.count, 0)
  model.userData.gap = 0
  for (const chassis of ['coupe', 'six', 'lift', 'trike', 'hover']) {
    const tyres = rearRubber(chassis)
    for (const charge of [0.25, 0.73, 1]) {
      fx.drift(car, model, 1 / 30, tyres, charge)
      fx.render(1 / 30, camera)
      assert.ok(sparks.count >= tyres.x.length && sparks.count % tyres.x.length === 0)
      for (let i = 0; i < sparks.count; i++) {
        const p = position(sparks, i).sub(model.position)
        assert.ok(p.y > 0 && p.y < 0.3 && p.z >= tyres.z)
        assert.ok(Math.abs(p.x) < 1.7)
        if (tyres.x.length === 2) assert.equal(Math.sign(p.x), i % 2 ? 1 : -1)
        const tint = new T.Color()
        sparks.getColorAt(i, tint)
        if (charge < 1) {
          assert.ok(tint.b > tint.r && tint.b > tint.g)
          assert.equal(tint.r > tint.g, charge > 0.5)
        }
      }
      fx.reset()
    }
  }
})

test('the same slide heats from ice through violet to a denser spectral fan at every refresh rate', t => {
  let seed = 71809
  t.mock.method(Math, 'random', () => (seed = (seed * 16807) % 2147483647) / 2147483647)
  const counts = []
  for (const hz of [30, 60, 120]) {
    const { car, model, camera, fx, sparks } = rig()
    const dt = 1 / hz
    const samples = []
    for (const charge of [0.25, 0.72, 1]) {
      fx.reset()
      const channels = new Set()
      for (let step = 0; step < hz / 10; step++) {
        model.position.z -= car.v * dt
        fx.drift(car, model, dt, rearRubber('coupe'), charge)
        fx.render(dt, camera)
        for (let i = 0; i < sparks.count; i++) {
          const tint = new T.Color()
          sparks.getColorAt(i, tint)
          const channelsRGB = [tint.r, tint.g, tint.b]
          channels.add(channelsRGB.indexOf(Math.max(...channelsRGB)))
        }
      }
      if (charge === 1) assert.equal(channels.size, 3)
      else assert.deepEqual([...channels], [2])
      samples.push(sparks.count)
      fx.render(0.35, camera)
      assert.equal(sparks.count, 0)
    }
    assert.ok(samples[0] < samples[1] && samples[1] < samples[2])
    counts.push(samples)
  }
  assert.deepEqual(counts[0], counts[1])
  assert.deepEqual(counts[1], counts[2])
})

test('software drift flashes upload exactly the visible corners and disappear on reset', t => {
  mockCanvas(t)
  const { car, model, camera } = rig()
  const scene = new T.Scene()
  const fx = tireEffects(scene, true, true)
  const glow = scene.children.find(m => !m.name && m.material.blending === T.AdditiveBlending)
  Object.assign(car, { track: 'nami', chassis: 'street', driftTime: 1.6, drifting: true })
  for (let i = 0; i < 4; i++) {
    model.position.z -= car.v / 30
    fx.tick(car, model, 1 / 30)
    fx.render(1 / 30, camera)
  }
  assert.ok(glow.visible && glow.count > 1)
  assert.equal(glow.geometry.drawRange.count, 6 * glow.count)
  for (const a of ['position', 'color']) {
    const attribute = glow.geometry.attributes[a]
    assert.equal(attribute.updateRanges[0].count, 12 * glow.count)
    assert.ok(attribute.array.subarray(0, 12 * glow.count).every(Number.isFinite))
  }
  fx.reset()
  assert.ok(!glow.visible && !glow.count)
})

test('a full drift carries hot flecks, long streaks and two distinct wheel lights at any refresh', t => {
  mockCanvas(t)
  let seed
  t.mock.method(Math, 'random', () => (seed = (seed * 16807) % 2147483647) / 2147483647)
  const samples = []
  for (const hz of [30, 60, 120]) {
    seed = 509
    const { car, model, camera } = rig()
    const scene = new T.Scene()
    const fx = tireEffects(scene)
    const sparks = scene.getObjectByName('Contact sparks')
    const glow = scene.children.find(m => !m.name && m.material.blending === T.AdditiveBlending)
    const count = scene.children.length
    // Preserve the original spark sample independently of THREE's random UUIDs during setup.
    seed = 369261861
    Object.assign(car, { track: 'nami', chassis: 'street', driftTime: 1.6, drifting: true })
    for (let i = 0; i < hz / 10; i++) {
      model.position.z -= car.v / hz
      fx.tick(car, model, 1 / hz)
      fx.render(1 / hz, camera)
    }
    const lengths = []
    const m = new T.Matrix4()
    for (let i = 0; i < sparks.count; i++) {
      sparks.getMatrixAt(i, m)
      lengths.push(new T.Vector3().setFromMatrixColumn(m, 1).length())
    }
    assert.ok(Math.min(...lengths) < 0.19 && Math.max(...lengths) > 0.64)
    assert.equal(scene.children.length, count)
    assert.ok(glow.count >= 4)
    const left = new T.Color()
    const right = new T.Color()
    glow.getColorAt(0, left)
    glow.getColorAt(1, right)
    assert.ok(!left.equals(right))
    assert.equal(glow.instanceMatrix.updateRanges[0].count, glow.count * 16)
    samples.push([sparks.count, glow.count, left.getHex(), right.getHex()])
  }
  assert.deepEqual(samples[0], samples[1])
  assert.deepEqual(samples[1], samples[2])
})

test('reduced motion, unbanked, dirty and interrupted slides do not light the tyres', t => {
  mockCanvas(t)
  const scene = new T.Scene()
  const { car, model, camera } = rig()
  const fx = tireEffects(scene)
  const sparks = scene.getObjectByName('Contact sparks')
  for (const overrides of [
    { calm: true },
    { drifting: false },
    { driftTime: 0.27 },
    { grind: 1, v: 0 },
    { railTime: 0.24 },
    { x: 8 },
    { hit: 0.5 },
    { air: 0.2 },
    { muddy: true },
    {}
  ]) {
    const player = {
      ...car,
      track: 'lido',
      chassis: 'street',
      s: 30,
      x: 0,
      drifting: true,
      driftTime: 2,
      ...overrides
    }
    fx.tick(player, model, 1 / 30, player.calm)
    fx.render(1 / 30, camera)
    assert.equal(sparks.visible, !Object.keys(overrides).length)
    fx.reset()
  }
})

test('a rail strike cuts off the drift fan and leaves only short hot fragments on the struck side', () => {
  const { fx, car, model, camera, sparks, contact, frame } = rig()
  fx.drift(car, model, 1 / 30, rearRubber('coupe'), 1)
  fx.render(1 / 30, camera)
  assert.ok(sparks.count > 0)
  fx.impact(contact, car)
  frame()
  assert.ok(sparks.count > 0)
  const color = new T.Color(), transform = new T.Matrix4()
  for (let i = 0; i < sparks.count; i++) {
    sparks.getColorAt(i, color)
    sparks.getMatrixAt(i, transform)
    assert.ok(color.r > color.g * 5 && color.g > color.b)
    assert.ok(transform.elements[12] > model.position.x)
    assert.ok(new T.Vector3().setFromMatrixColumn(transform, 1).length() < 0.32)
  }
})

test('rubber follows the correct rear tyres up and around a sloping corner', () => {
  for (const chassis of ['trike', 'lift', 'six', 'street', 'hover']) {
    const { scene, car, model } = rig()
    const marks = skidMarks(scene)
    const mesh = scene.getObjectByName('Tyre marks')
    car.chassis = chassis
    car.crash = 0.38
    model.rotation.set(0.1, 0, 0, 'YXZ')
    for (let i = 0; i < 3; i++) {
      car.yaw = i * 0.08
      model.rotation.y = -car.yaw
      model.position.z -= 1
      model.position.y += Math.tan(0.1)
      marks.tick(car, model)
      marks.render(1 / 60)
    }
    assert.equal(mesh.visible, chassis !== 'hover')
    if (chassis === 'hover') continue
    const n = chassis === 'trike' ? 1 : 2
    assert.equal(mesh.geometry.drawRange.count, 2 * n * 6)
    const at = i => new T.Vector3().fromBufferAttribute(mesh.geometry.attributes.position, i)
    for (let i = 0; i < n; i++) {
      assert.ok(at(i * 4 + 3).equals(at((i + n) * 4)))
      assert.ok(at(i * 4 + 2).equals(at((i + n) * 4 + 1)))
      const x = (at(i * 4).x + at(i * 4 + 1).x) / 2 - 5
      if (n === 1) assert.ok(Math.abs(x) < 1e-5)
      else assert.ok(i === 0 ? x < -0.9 : x > 0.9)
      const p = at(i * 4 + 2)
      assert.ok(Math.abs(p.y - (2 - 0.016 + (31 - p.z) * Math.tan(0.1))) < 1e-5)
    }
    marks.render(1.5)
    assert.equal(mesh.visible, false)
  }
})

test('rubber strips do not bridge jumps, mud, teleports, culled frames or restarts', () => {
  const { scene, car, model } = rig()
  const marks = skidMarks(scene)
  const mesh = scene.getObjectByName('Tyre marks')
  car.braking = true
  function frame(delta = 1, hz = 60) {
    model.position.z -= delta
    marks.tick(car, model)
    marks.render(1 / hz)
  }
  frame()
  for (const key of ['air', 'muddy', 'lift']) {
    car[key] = 1
    frame()
    car[key] = 0
    frame()
    assert.equal(mesh.visible, false)
  }
  frame(18)
  marks.render(1 / 60)
  frame()
  assert.equal(mesh.visible, false)
  frame()
  assert.equal(mesh.visible, true)
  marks.reset()
  frame()
  assert.equal(mesh.visible, false)
  assert.equal(mesh.geometry.drawRange.count, 0)
  for (let i = 0; i < 220; i++) frame()
  // Only the preceding 74 frames still have ink at 60 Hz. At 120 Hz
  // the ring wraps before its oldest segment has fully faded.
  assert.equal(mesh.geometry.drawRange.count, 74 * 2 * 6)
  for (let i = 0; i < 220; i++) frame(0.5, 120)
  assert.equal(mesh.geometry.drawRange.count, 256 * 6)
})

test('skids keep aging out of sight and upload only the strips visible after a camera cut', t => {
  mockCanvas(t)
  const scene = new T.Scene()
  const fx = tireEffects(scene)
  const { camera, model, car } = rig()
  const marks = scene.getObjectByName('Tyre marks')
  const { position, color } = marks.geometry.attributes
  Object.assign(car, { track: 'lido', s: 520, x: 0, braking: true, chassis: 'street' })
  camera.position.z = 10
  for (let i = 0; i < 12; i++) {
    model.position.z -= 1
    car.s++
    fx.tick(car, model, 1 / 60)
    fx.render(1 / 60, camera)
  }
  assert.equal(marks.visible, false)
  assert.equal(position.version, 0)
  camera.position.z = 25
  camera.lookAt(model.position)
  fx.render(0, camera)
  const count = marks.geometry.drawRange.count
  assert.ok(count > 0 && count < 22 * 6)
  assert.equal(position.updateRanges[0].count, (count / 6) * 12)
  assert.equal(color.updateRanges[0].count, (count / 6) * 16)
  camera.position.z = 44
  fx.render(0, camera)
  assert.equal(marks.geometry.drawRange.count, 22 * 6)
  camera.position.z = 10
  fx.render(1.4, camera)
  camera.position.z = 44
  fx.render(0, camera)
  assert.equal(marks.visible, false)
})

test('contact particles start on the struck corner of a rotated, climbing car', () => {
  for (const side of [-1, 1])
    for (const end of [-1, 1]) {
      const { car, model, frame, fx, contact, sparks, debris } = rig()
      car.yaw = -0.28
      model.rotation.set(0.13, -2.73 - car.yaw, 0, 'YXZ')
      fx.impact({ ...contact, side, end }, car)
      // Delayed event. The burst should still line up with the visible car.
      model.position.z -= 4
      frame(0.1)
      for (const mesh of [sparks, debris]) {
        assert.ok(mesh.count > 0)
        for (let i = 0; i < mesh.count; i++) {
          const local = position(mesh, i)
            .sub(model.position)
            .applyQuaternion(model.quaternion.clone().invert())
          assert.ok(local.x * side > 0.95 && local.x * side < 1.22)
          assert.ok(-local.z * end > 1.48 && -local.z * end < 1.88)
          assert.ok(local.y > 0.25 && local.y < 0.55)
        }
      }
      const origin = position(debris, 0)
      model.position.x += 11
      frame()
      assert.ok(position(debris, 0).distanceTo(origin) < 1.2)
    }
})

test('scrape emission follows signed contact intensity, speed and elapsed time', () => {
  for (const hz of [30, 60, 120])
    for (const speed of [0, 20, 50]) {
      const { car, frame, sparks, debris } = rig()
      Object.assign(car, { scrape: -0.8, v: speed })
      for (let n = 0; n < hz / 10; n++) frame(1 / hz)
      assert.equal(sparks.count, speed === 0 ? 0 : speed === 20 ? 8 : 16)
      for (let i = 0; i < sparks.count; i++) assert.ok(position(sparks, i).x < 5)
      assert.equal(debris.count, 0)
      car.scrape = 0
      car.railTime = 0.32
      for (let n = 0; n < hz / 2; n++) frame(1 / hz)
      assert.equal(sparks.visible, false)
      car.air = 0.4
      car.scrape = 1
      frame()
      assert.equal(sparks.count, 0)
    }
})

test('bank, timber and masonry strikes throw chips from the contact side without metal light', () => {
  const mistColors = new Set()
  for (const [track, s, min, max] of [
    ['spire', 555, 0, 0.15],
    ['lido', 790, 0, 0.13],
    ['vale', 2200, 0.25, 0.55],
    ['delta', 655, 0.08, 0.36],
    ['caldera', 1498, 0.05, 0.21]
  ]) {
    const { car, model, contact, frame, fx, mist, flashes, sparks, debris } = rig()
    Object.assign(car, { track, s })
    fx.impact({ ...contact, side: -1 }, car)
    frame()
    assert.equal(sparks.count, 0)
    assert.equal(flashes.count, 0)
    assert.ok(debris.count > 0 && mist.count > 0)
    mistColors.add(mist.color)
    for (let i = 0; i < debris.count; i++) {
      const point = position(debris, i).sub(model.position)
      assert.ok(point.x < -1 && point.y >= min && point.y <= max)
    }
  }
  assert.equal(mistColors.size, 5)
})

test('a forest scrape sheds a steady wake, quiet in reduced motion and clear on release', () => {
  const samples = []
  for (const hz of [30, 60, 120]) {
    const { car, fx, model, camera, frame, sparks, debris, flashes, mist } = rig()
    Object.assign(car, { track: 'spire', s: 555, grind: -1 })
    for (let i = 0; i < hz / 5; i++) {
      fx.tick(car, model, 1 / hz, true)
      fx.render(1 / hz, camera)
    }
    assert.equal(debris.count + mist.count, 0)
    for (let i = 0; i < hz / 5; i++) frame(1 / hz)
    assert.equal(sparks.count + flashes.count, 0)
    assert.ok(debris.count > 0 && mist.count > 0)
    samples.push([debris.count, mist.count])
    car.grind = 0
    for (let i = 0; i < hz / 2; i++) frame(1 / hz)
    assert.equal(debris.count, 0)
    assert.equal(mist.count, samples.at(-1)[1])
  }
  assert.deepEqual(samples[0], samples[1])
  assert.deepEqual(samples[0], samples[2])
})

test('a glancing scrape follows a changing edge and keeps car hits metallic', () => {
  const { car, fx, frame, contact, sparks, debris, flashes } = rig()
  Object.assign(car, { track: 'lido', s: 2659, scrape: 0.8 })
  fx.impact({ ...contact, type: 'scrape' }, car)
  frame(1 / 30)
  assert.ok(debris.count > 0)
  assert.equal(sparks.count + flashes.count, 0)
  car.s = 2661
  frame(1 / 30)
  assert.ok(sparks.count > 0 && flashes.count > 0)
  fx.reset()
  car.s = 790
  car.scrape = 0
  fx.impact({ ...contact, source: 'car' }, car)
  frame()
  assert.ok(sparks.count > 0)
})

test('cargo throws thin straw, terracotta shards, woven strips and splinters in the existing mesh', () => {
  const widths = []
  for (const [track, source] of [
    ['delta', 'cone'],
    ['delta', 'barrel'],
    ['delta', 'tire'],
    ['vale', 'barrel'],
    ['spire', 'break']
  ]) {
    const { car, frame, contact, fx, sparks, debris } = rig()
    Object.assign(car, { track, s: 600 })
    fx.impact({ ...contact, source }, car)
    frame()
    assert.equal(sparks.count, 0)
    assert.ok(debris.count > 0)
    const m = new T.Matrix4()
    debris.getMatrixAt(0, m)
    const scale = new T.Vector3().setFromMatrixScale(m)
    widths.push(scale.z / scale.x)
  }
  const [straw, clay, wicker, cask, hurdle] = widths
  assert.ok(straw < cask && cask < wicker && wicker < clay)
  assert.ok(Math.abs(cask - hurdle) < 1e-6)
})

test('heavy contacts scatter more debris and dust, plastics and tyres produce no metal shower', () => {
  const light = rig(),
    hard = rig()
  light.fx.impact({ ...light.contact, source: 'car', strength: 0.17 }, light.car)
  hard.fx.impact({ ...hard.contact, source: 'car' }, hard.car)
  light.frame()
  hard.frame()
  assert.ok(hard.sparks.count > light.sparks.count)
  assert.ok(hard.debris.count > light.debris.count)
  assert.ok(hard.mist.count > light.mist.count)
  for (const source of ['tire', 'barrel', 'break', 'cone']) {
    const { fx, contact, car, frame, sparks, debris, mist } = rig()
    fx.impact({ ...contact, source }, car)
    frame()
    assert.equal(sparks.count, 0)
    assert.ok(debris.count > 0 && mist.count > 0)
  }
})

test('a repeated snapshot, hidden car or rematch cannot replay old impacts', () => {
  const { fx, contact, car, frame, camera, sparks, debris } = rig()
  fx.impact(contact, car)
  frame()
  const count = sparks.count
  fx.impact(contact, car)
  frame()
  assert.equal(sparks.count, count)
  for (let i = 0; i < 60; i++) frame()
  fx.impact(contact, car)
  frame()
  assert.equal(sparks.count, 0)
  fx.impact({ ...contact, id: 2 }, car)
  fx.render(1 / 60, camera)
  frame()
  assert.equal(sparks.count, 0)
  fx.reset()
  fx.impact(contact, car)
  frame()
  assert.equal(sparks.count, count)
  fx.reset()
  assert.equal(sparks.visible, false)
  assert.equal(debris.visible, false)
})

test('eight cars can saturate both fixed pools with finite transforms', () => {
  const { fx, contact, car, camera, model, sparks, debris, scene } = rig()
  for (let tick = 0; tick < 15; tick++) {
    for (let i = 0; i < 8; i++) {
      const other = { ...car, id: 'car' + i, scrape: 1 }
      fx.impact({ ...contact, id: tick, side: i % 2 ? 1 : -1 }, other)
      fx.tick(other, model, 1 / 60)
    }
    fx.render(1 / 60, camera)
    assert.ok(sparks.count <= 240)
    assert.ok(debris.count <= 120)
  }
  assert.equal(scene.children.length, 2)
  for (const mesh of [sparks, debris]) {
    assert.equal(mesh.count, mesh.instanceMatrix.count)
    assert.ok(mesh.instanceMatrix.array.every(Number.isFinite))
    assert.ok(mesh.instanceColor.array.every(Number.isFinite))
  }
})

test('contact clips have distinct material responses, quiet tails and headroom', () => {
  for (const rate of [44100, 48000]) {
    const brightness = {}
    for (const source of ['rail', 'scrape', 'car', 'cone', 'tire', 'barrel', 'break']) {
      const clip = contactClip(source, rate)
      assert.ok(clip.every(Number.isFinite))
      assert.ok(Math.abs(clip[0]) < 1e-5 && Math.abs(clip.at(-1)) < 1e-5)
      const peak = clip.reduce((p, x) => Math.max(p, Math.abs(x)), 0)
      const rms = Math.sqrt(clip.reduce((sum, x) => sum + x * x, 0) / clip.length)
      assert.ok(peak > 0.28 && peak < 0.9)
      assert.ok(rms > 0.05 && rms < 0.25)
      brightness[source] = clip.reduce((s, x, i) => (i ? s + Math.abs(x - clip[i - 1]) : 0), 0) / clip.length
    }
    assert.equal(new Set(Object.values(brightness)).size, 7)
    assert.ok(brightness.rail > 2 * brightness.tire)
    assert.ok(brightness.break > 2 * brightness.tire)
  }
})

// Two Butterworth sections approximate the passband of a small speaker.
// Compare the first strike and rebound to the original full-range signal.
function biquad(data, rate, hz, highpass) {
  const k = Math.tan((Math.PI * hz) / rate)
  const norm = 1 / (1 + Math.SQRT2 * k + k * k)
  const b0 = highpass ? norm : k * k * norm
  const b1 = highpass ? -2 * b0 : 2 * b0
  const a1 = 2 * (k * k - 1) * norm
  const a2 = (1 - Math.SQRT2 * k + k * k) * norm
  let z1 = 0,
    z2 = 0
  return Float64Array.from(data, x => {
    const y = b0 * x + z1
    z1 = b1 * x - a1 * y + z2
    z2 = b0 * x - a2 * y
    return y
  })
}

test('tire and barrel strikes retain a midrange knock on small speakers', () => {
  const energy = data => data.reduce((sum, x) => sum + x * x, 0)
  for (const rate of [44100, 48000]) {
    for (const material of ['tire', 'barrel']) {
      const signal = contactClip(material, rate).subarray(0, Math.round(rate * 0.15))
      const band = biquad(biquad(signal, rate, 340, true), rate, 5800, false)
      const retained = 10 * Math.log10(energy(band) / energy(signal))
      assert.ok(retained > -11.8, material + ' ' + rate + ' Hz ' + retained + ' dB')
    }
  }
})

function audioRig(stereo = true) {
  const sources = [],
    pans = []
  const param = () => ({
    value: 0,
    setTargetAtTime(x) {
      this.value = x
    }
  })
  const node = () => ({
    connect(other) {
      this.output = other
      return other
    },
    disconnect() {
      this.output = null
    },
    start() {
      this.playing = true
    },
    stop() {
      this.playing = false
      this.onended?.()
    }
  })
  const ctx = {
    currentTime: 1,
    sampleRate: 48000,
    createBiquadFilter: () => ({ ...node(), frequency: param(), Q: param() }),
    createBuffer: (n, length, sampleRate) => {
      const data = Array.from({ length: n }, () => new Float32Array(length))
      return { getChannelData: i => data[i], sampleRate }
    },
    createGain: () => ({ ...node(), gain: param() }),
    createBufferSource: () => {
      const effect = { ...node(), playbackRate: param() }
      sources.push(effect)
      return effect
    }
  }
  if (stereo)
    ctx.createStereoPanner = () => {
      const speaker = { ...node(), pan: param() }
      pans.push(speaker)
      return speaker
    }
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const pcm = noise.getChannelData(0)
  for (let i = 0; i < pcm.length; i++) pcm[i] = ((i * 97) % 201) / 100 - 1
  const fx = contactAudio(ctx, node(), noise)
  return { fx, sources, pans, pcm }
}

test('the worker transfers each road and material clip once and releases after the bank fills', async t => {
  const before = { Worker: globalThis.Worker, self: globalThis.self }
  t.after(() => {
    for (const [key, value] of Object.entries(before)) {
      if (value === undefined) delete globalThis[key]
      else globalThis[key] = value
    }
  })
  const shipped = new Map()
  let released = false
  globalThis.self = {}
  await import('../client/impact-worker.js')
  globalThis.Worker = class {
    postMessage(payload) {
      assert.equal(payload.rate, 48000)
      self.postMessage = (reply, transfer) => {
        const channels = Array.isArray(reply.clip) ? reply.clip : [reply.clip]
        assert.equal(channels.length, transfer.length)
        channels.forEach((channel, i) => assert.equal(transfer[i], channel.buffer))
        const data = structuredClone(reply, { transfer })
        assert.ok(!shipped.has(data.kind))
        shipped.set(data.kind, data.clip)
        this.onmessage({ data })
      }
      self.onmessage({ data: structuredClone(payload) })
    }
    terminate() {
      released = true
    }
  }
  const { fx, sources, pcm } = audioRig()
  assert.ok(released)
  assert.ok(!fx.clips.pending)
  for (const kind of roadClips) {
    const channels = shipped.get(kind)
    const buffer = fx.clips.get(kind)
    assert.equal(buffer.sampleRate, kind === 'joints' ? 24000 : 48000)
    assert.deepEqual(channels, roadClip(kind, 48000, pcm))
    for (let i = 0; i < 2; i++) {
      assert.deepEqual(buffer.getChannelData(i), channels[i])
      assert.ok(channels[i].some(x => x !== 0))
      assert.ok(channels[i].every(Number.isFinite))
    }
    shipped.delete(kind)
  }
  assert.equal(shipped.size, 7)
  for (const [source, samples] of shipped) {
    fx.impact({ type: source === 'scrape' ? 'scrape' : 'impact', source, strength: 0.5 })
    assert.deepEqual(sources.at(-1).buffer.getChannelData(0), samples)
  }
})

test('a late join keeps its playback speed if road clips arrive after the graph or a worker fails', t => {
  const before = globalThis.Worker
  t.after(() => {
    if (before === undefined) delete globalThis.Worker
    else globalThis.Worker = before
  })
  let worker
  globalThis.Worker = class {
    postMessage() {
      worker = this
    }
    terminate() {}
  }
  const { fx, pcm } = audioRig()
  const gravel = fx.clips.loop('gravel', 0.02)
  const joints = fx.clips.loop('joints', 0)
  gravel.playbackRate.value = 0.67
  assert.ok(fx.clips.pending)
  assert.ok(!gravel.playing && !joints.playing)
  worker.onmessage({ data: { kind: 'gravel', clip: roadClip('gravel', 48000, pcm) } })
  assert.ok(gravel.playing && !joints.playing)
  assert.equal(gravel.playbackRate.value, 0.67)
  const landing = fx.clips.get('landing')
  worker.onmessage({ data: { kind: 'landing', clip: roadClip('landing', 48000, pcm) } })
  assert.equal(fx.clips.get('landing'), landing)
  worker.onerror()
  assert.ok(!fx.clips.pending)
  assert.ok(joints.playing)
  assert.deepEqual(joints.buffer.getChannelData(1), roadClip('joints', 48000, pcm)[1])
})

test('a scrape pans with the barrier, follows speed and falls silent on release', () => {
  const { fx, sources, pans } = audioRig()
  const volume = sources[0].output.output.output.gain
  fx.update(27, -0.7)
  assert.ok(pans[0].pan.value < 0)
  const slow = volume.value
  fx.update(63, 0.7)
  assert.ok(pans[0].pan.value > 0)
  assert.ok(volume.value > slow && slow > 0)
  fx.update(63, 0)
  assert.equal(volume.value, 0)
  fx.update(0, -1)
  assert.equal(volume.value, 0)
  assert.equal(sources.length, 1)
})

test('impact voices favour hard nearby crashes and release on stop with mono fallback', () => {
  for (const stereo of [true, false]) {
    const { fx, sources, pans } = audioRig(stereo)
    const hit = { source: 'car', strength: 0.25, side: -1, speed: 12 }
    for (let i = 0; i < 20; i++) fx.impact(hit)
    assert.equal(sources.length, 9)
    if (stereo) assert.ok(pans.at(-1).pan.value < 0)
    const light = sources.at(-1).output.gain.value
    fx.impact({ ...hit, strength: 1 }, 1)
    assert.equal(sources.length, 10)
    assert.equal(sources.filter(s => s.playing && !s.loop).length, 8)
    assert.ok(sources.at(-1).output.gain.value > light)
    if (stereo) assert.equal(pans.at(-1).pan.value, 1)
    fx.stop()
    assert.equal(sources.filter(s => s.playing && !s.loop).length, 0)
  }
})

test('stone, timber and loose banks use distinct strikes and grazes from the existing bank', () => {
  for (const type of ['impact', 'scrape']) {
    const { fx, sources, pans } = audioRig()
    const event = { type, source: 'rail', strength: 0.8, side: -1, speed: 22 }
    const strike = (material, expected) => {
      fx.impact(event, undefined, 1, material)
      const input = sources.at(-1)
      assert.equal(input.buffer, fx.clips.get(expected))
      assert.ok(pans.at(-1).pan.value < 0)
      return input
    }
    const stone = strike('stone', 'break')
    const gravel = strike('gravel', 'break')
    assert.ok(stone.playbackRate.value < gravel.playbackRate.value)
    const earth = strike('earth', 'landing')
    const sand = strike('sand', 'landing')
    assert.ok(sand.output.gain.value < earth.output.gain.value)
    strike('timber', 'barrel')
    strike('metal', type === 'impact' ? 'rail' : 'scrape')
    assert.equal(sources.length, 7)
  }
})

test('nearby cargo sounds follow the recorded impact and retain the spatial mix', () => {
  const { fx, sources, pans } = audioRig()
  for (const [track, source, s, route, clip] of [
    ['lido', 'cone', 146, 0, 'landing'],
    ['lido', 'tire', 177, 0, 'cone'],
    ['lido', 'cone', 2750, 0, 'cone'],
    ['spire', 'break', 695, 1, 'break'],
    ['delta', 'barrel', 476, 0, 'break'],
    ['vale', 'barrel', 72, 0, 'barrel'],
    ['nami', 'barrel', 100, 0, 'barrel']
  ]) {
    const event = { source, s, route, strength: 1, side: -1 }
    fx.impact(event, 0.42, 0.25, contactMaterial(track, event))
    const voice = sources.at(-1)
    assert.equal(voice.buffer, fx.clips.get(clip))
    assert.equal(pans.at(-1).pan.value, 0.42)
    assert.ok(voice.output.gain.value > 0 && voice.output.gain.value < 0.25)
  }
})

test('a continuous rub changes colour at a verge transition without starting more voices', () => {
  const { fx, sources } = audioRig()
  const filter = sources[0].output
  function band(material) {
    fx.update(52, 0.72, material)
    return [filter.frequency.value, filter.Q.value, filter.output.output.gain.value]
  }
  const metal = band('metal')
  const sand = band('sand')
  assert.ok(sand.every((v, i) => v > 0 && v < metal[i]))
  const tones = ['stone', 'timber', 'gravel', 'earth', 'sand', 'metal'].map(m => band(m)[0])
  assert.equal(new Set(tones).size, 6)
  assert.deepEqual(band(), metal)
  assert.equal(sources.length, 1)
})

test('only loaded rails shed flakes and grey haze, consistently across frame rates', () => {
  for (const hz of [30, 60, 120]) {
    for (const side of [-1, 1]) {
      const { car, frame, debris, mist, fx, model, camera } = rig()
      car.grind = side
      car.v = 8
      for (let i = 0; i < hz / 2; i++) frame(1 / hz)
      car.v = 48
      for (let i = 0; i < hz / 2; i++) {
        fx.tick(car, model, 1 / hz, true)
        fx.render(1 / hz, camera)
      }
      assert.equal(mist.count, 0)
      assert.equal(debris.count, 0)
      for (let i = 0; i < hz / 6; i++) frame(1 / hz)
      assert.equal(debris.count, 3)
      assert.equal(mist.count, 3)
      for (let i = 0; i < debris.count; i++) assert.ok((position(debris, i).x - 5) * side > 0)
      car.air = 0.1
      for (let i = 0; i < hz / 2; i++) frame(1 / hz)
      assert.equal(debris.count, 0)
      assert.equal(mist.count, 3)
    }
  }
})
