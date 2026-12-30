import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { TRACKS } from '../shared/track.js'
import { cueClock, cues } from '../client/course-cues.js'
import { courseAction } from '../client/course-action.js'
import { tiltFrame } from '../client/vale-lists.js'
import { breachEffects } from '../client/breach.js'
import { procession } from '../client/procession.js'
import { scutum } from '../client/roman-costume.js'

function verify(group) {
  for (const m of group.children) {
    if (!m.isInstancedMesh || !m.visible) continue
    assert.ok(m.count > 0 && m.count <= m.instanceMatrix.count, m.name)
    assert.ok(m.instanceMatrix.array.subarray(0, m.count * 16).every(Number.isFinite), m.name)
  }
}

test('each circuit has three or more timed approaches and a fresh clock after a lap or camera cut', () => {
  for (const track of Object.values(TRACKS)) {
    const list = cues[track.id]
    assert.ok(list.length >= 3)
    const clock = cueClock(track)
    const start = list[0][1]
    const driver = { id: 1, s: start }
    assert.equal(clock(driver, 20)[0], 0)
    assert.equal(clock(driver, 20.25)[0], 0.25)
    assert.equal(clock(driver, 20.25)[0], 0.25)
    assert.equal(clock({ ...driver, id: 2 }, 20.25)[0], 0)
    assert.equal(clock({ ...driver, s: track.length - 1 }, 20.3)[0], (track.length - 1 - start) / 40)
    assert.ok(clock({ ...driver, s: track.length + 1 }, 20.4)[0] < 0)
    assert.equal(clock(driver, 19)[0], 0)
    for (const [, trigger, site] of list) assert.ok(trigger < site && site < track.length)
  }
})

test('the wall is intact before impact, fails with the car stopped and can be reset for a replay', () => {
  const g = new T.Group(),
    t = TRACKS.vale,
    camera = new T.PerspectiveCamera()
  const render = breachEffects(g, t, new T.MeshLambertMaterial(), null, false)
  const me = Object.freeze({ s: 934, id: 'chase' })
  camera.position.copy(t.sample(me.s))
  const wall = g.children[0]
  render(1, camera, true, me)
  const start = wall.instanceMatrix.array.slice(0, 16 * 56)
  assert.ok(g.children[1].visible)
  for (let i = 1; i < 90; i++) {
    render(1 + i * 0.1, camera, true, me)
    verify(g)
  }
  assert.notDeepEqual(start, wall.instanceMatrix.array.slice(0, 16 * 56))
  assert.ok(g.children.slice(1).every(m => !m.visible))
  render(1, camera, true, me)
  assert.deepEqual(start, wall.instanceMatrix.array.slice(0, 16 * 56))
  render(3, camera, false, me)
  assert.ok(g.children.slice(1).every(m => !m.visible))
  assert.deepEqual(start, wall.instanceMatrix.array.slice(0, 16 * 56))
})

test('all chase cues reach the renderer, fit their pools and shut off for reduced motion', t => {
  const ctx = {
    createRadialGradient: () => ({ addColorStop() {} }),
    fillRect() {}, scale() {}, moveTo() {}, lineTo() {}, beginPath() {},
    closePath() {}, stroke() {}, fill() {}, ellipse() {}
  }
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) }
  t.after(() => {
    delete globalThis.document
    delete globalThis.window
    delete globalThis.requestAnimationFrame
  })
  globalThis.window = {}
  globalThis.requestAnimationFrame = callback => callback()
  t.mock.method(T.FileLoader.prototype, 'load', (url, done) => {
    assert.equal(url, '/vale/coursers.bin')
    const bytes = readFileSync(new URL('../public' + url, import.meta.url))
    done(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength))
  })
  for (const track of Object.values(TRACKS)) {
    const g = new T.Group(),
      camera = new T.PerspectiveCamera()
    const render = courseAction(g, track, false)
    const temporary = g.children.filter(m => !m.name.startsWith('Via ·') && !m.name.startsWith('Bellfort ·'))
    for (const [kind, start, station] of cues[track.id]) {
      if (kind === 'breach' || kind === 'cast') continue // siege has independent overlapping clocks
      const me = Object.freeze({ id: 'chase', s: start + 45 })
      camera.position.copy(track.sample(me.s))
      camera.lookAt(new T.Vector3().copy(track.sample(station)))
      camera.updateMatrixWorld()
      render(start, me, camera, 1, false)
      assert.ok(temporary.some(m => m.visible), kind)
      if (kind === 'joust') {
        const rigs = g.children.filter(m => m.name === 'Joust')
        assert.equal(rigs.length, 1)
        const [riders] = rigs
        const { x, y, z } = tiltFrame(track, station)
        assert.ok(riders.visible)
        assert.deepEqual(riders.position.toArray(), [x, y, z])
        camera.rotateY(Math.PI)
        camera.updateMatrixWorld()
        render(start, me, camera, 1, false)
        assert.equal(riders.visible, false)
      }
      verify(g)
      render(start, me, camera, 1, true)
      assert.ok(temporary.every(m => !m.visible), kind)
      render(start, null, camera, 1, false)
      assert.ok(g.children.every(m => !m.visible || m.name.startsWith('Bellfort ·')))
    }
  }
})

test('the curved shield face is continuous between brass bindings', () => {
  for (const small of [false, true]) {
    const geo = scutum(small),
      p = geo.attributes.position,
      index = geo.index
    const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, 0, -1))
    const mesh = new T.Mesh(geo, new T.MeshBasicMaterial({ side: T.DoubleSide }))
    assert.ok(index.array.every(i => i < p.count))
    for (let i = -27; i <= 27; i++) {
      const x = i * 0.01
      ray.ray.origin.set(x, 0.376, 1)
      assert.ok(
        ray.intersectObject(mesh).some(hit => Math.abs(hit.point.z + 0.96 * x * x) < 0.001),
        String(x)
      )
    }
  }
})

test('Roman ranks brace, freeze in calm mode and cull off camera with a smaller phone budget', () => {
  const g = new T.Group(),
    render = procession(g, TRACKS.delta, false)
  const [guards, shields] = g.children
  const small = g.getObjectByName('Via · legionaries far')
  const matrices = () => (guards.visible ? guards : small).instanceMatrix.array.slice(0, 16)
  render(2, { s: 65 }, 1, false)
  const before = matrices(),
    fullCount = guards.count
  render(3, { s: 87 }, 1, false)
  assert.ok(Math.abs(matrices()[0] - before[0]) > 0.075, 'guard turns towards the passing car')
  assert.ok(shields.instanceMatrix.array[13] < matrices()[13] + 1.3)
  render(5, { s: 65 }, 0.65, true)
  assert.equal(guards.count, 0)
  assert.equal(small.count, fullCount)
  assert.ok(small.geometry.index.count < guards.geometry.index.count / 2)
  const pose = matrices()
  render(7, { s: 65 }, 0.65, true)
  assert.deepEqual(matrices(), pose)
  // Alternate detail every half metre. Count every active batch before
  // the optional phone frustum test or extra shadow passes.
  const check = (s, scale, draws, budget) => {
    render(s / 40, { s }, scale, false)
    verify(g)
    let calls = 0, tris = 0
    for (const mesh of g.children) {
      if (!mesh.visible) continue
      calls++
      tris += mesh.count * mesh.geometry.index.count / 3
    }
    assert.ok(calls <= draws && tris <= budget, s + ' m, ' + calls + ' draws, ' + tris + ' triangles')
  }
  for (let s = -10; s < TRACKS.delta.length; s += 0.5) {
    check(s, 1, 25, 120000)
    check(s, 0.68, 20, 36000)
  }
  render(5, { s: 1900 }, 1, false)
  assert.ok(g.children.every(m => !m.visible))
})

test('boosted drivers see the wall fall before passing it, and a launch cannot reverse under brakes', () => {
  for (const v of [34, 40, 60, 73, 85]) {
    const clock = cueClock(TRACKS.vale)
    let driver = { id: 'run', s: 855, v }
    let hit
    for (let i = 0; i < 500; i++) {
      driver.s = 855 + (i * v) / 60
      const age = clock(driver, i / 60)[1]
      if (age >= 0) {
        hit = driver.s
        assert.ok(Math.abs(clock({ ...driver, v: 0 }, (i + 1) / 60)[1] - age - 1 / 60) < 0.00001)
        break
      }
    }
    assert.ok(hit >= 1059 && hit <= 1062, 'Breach at ' + hit + ' m')
  }
})

test('the negative grid never triggers finish petals or the opening shells', () => {
  for (const track of [TRACKS.nami, TRACKS.delta]) {
    const clock = cueClock(track)
    for (const s of [-19, -12, -5, 0]) assert.ok(clock({ id: 1, s, v: 0 }, 0).every(t => t < 0))
    const speed = 74
    for (let s = 1; s < 90; s++) {
      const ages = clock({ id: 1, s, v: speed }, s / speed)
      if (s === 89) assert.ok(ages[0] > 0.95)
    }
  }
})

test('slow corners and boosts frame a flypast at the same point, independent of siege timing', () => {
  const flight = ['flight', 530, 620, 1, 1.5]
  const volley = cues.vale.find(cue => cue[0] === 'breach')
  for (const v of [12, 18, 32, 40, 56, 72, 85]) {
    const clock = cueClock(TRACKS.vale, [flight, volley])
    const me = { id: 'driver', v }
    for (let i = -120; i <= 0; i++) {
      me.s = 590 + v * i / 60
      clock(me, 10 + i / 60)
    }
    assert.ok(Math.abs(clock(me, 10)[0] - 1.5) < 1e-6, String(v))
    assert.ok(Math.abs(clock({ ...me, v: 0 }, 10.1)[0] - 1.6) < 1e-6)
    const impact = Math.max(volley[1], volley[2] - 2.65 * v)
    assert.ok(Math.abs(clock({ ...me, s: impact }, 20)[1]) < 1e-6)
  }
})


test('slow drivers reach all five walls in the dust and braking cannot recall a leading firebrand', () => {
  const sites = cues.vale.filter(([kind]) => kind === 'breach')
  for (const v of [12, 18, 25, 34, 40, 65, 85]) {
    const clock = cueClock(TRACKS.vale)
    const me = { id: 'home', v }
    let site = 0
    for (let frame = 0; site < sites.length; frame++) {
      me.s = 580 + frame * v / 60
      const age = clock(me, frame / 60)[site]
      if (me.s < sites[site][2]) continue
      assert.ok(age > 0.7 && age < 2.67, 'age ' + age + ' at ' + v + ' m/s')
      site++
    }
  }
  // The leading stone has left, but the large one is still in the sling.
  const clock = cueClock(TRACKS.vale)
  const age = clock({ id: 'home', v: 40, s: 860 }, 1)[0]
  assert.ok(Math.abs(age + 2.1) < 1e-6)
  assert.equal(clock({ id: 'home', v: 0, s: 860 }, 1.125)[0], age + 0.125)
})
