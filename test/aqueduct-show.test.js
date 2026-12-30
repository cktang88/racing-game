import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { TRACKS } from '../shared/track.js'
import { coursePlumes } from '../client/course-plumes.js'
import { basin, nozzle, fountains } from '../client/imperial-fountains.js'
import { cues, cueClock } from '../client/course-cues.js'
import { actionAudio } from '../client/action-audio.js'

const track = TRACKS.delta
const cue = cues.delta.find(c => c[0] === 'spill')
const [kind, , station, side] = cue
function fixture(t, software) {
  const canvas = { createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }
  globalThis.document = { createElement: () => ({ getContext: () => canvas }) }
  t.after(() => delete globalThis.document)
  const group = new T.Group(),
    camera = new T.PerspectiveCamera()
  camera.position.copy(track.sample(2225))
  camera.position.y += 4
  const plumes = coursePlumes(group, track, software)
  const draw = age => plumes(kind, station, side, age, camera, software ? 0.7 : 1)
  const jets = group.getObjectByName('Aqua · crossing jets')
  return { group, camera, jets, draw, plumes }
}

test('the grid sees the same instanced colours as the first rose and fountain cues', t => {
  const { group, plumes, camera, draw } = fixture(t, true)
  const batches = ['rose festival', 'spray', 'mist'].map(name => group.getObjectByName('Course · ' + name))
  const initial = batches.map(mesh => {
    assert.equal(mesh.visible, false)
    assert.equal(mesh.count, 0)
    assert.equal(mesh.instanceColor.count, mesh.instanceMatrix.count)
    assert.equal(mesh.instanceColor.usage, T.DynamicDrawUsage)
    return mesh.instanceColor
  })
  const [kind, , roses, side] = cues.delta.find(c => c[0] === 'petals')
  const fountain = camera.position.clone()
  camera.position.copy(track.sample(roses - 40))
  plumes(kind, roses, side, 1, camera, 0.69)
  assert.ok(batches[0].visible && batches[0].count > 0)
  assert.equal(batches[0].instanceColor.updateRanges[0].count, 3 * batches[0].count)
  camera.position.copy(fountain)
  draw(3)
  assert.equal(batches[0].visible, false)
  for (const [i, mesh] of batches.entries()) {
    assert.equal(mesh.instanceColor, initial[i])
    assert.ok(mesh.instanceColor.version > 0)
  }
})

for (const software of [false, true]) {
  test(
    'each aqueduct jet leaves its own bronze spout and lands in the opposite bowl, software=' + software,
    t => {
      const { jets, draw, plumes, camera, group } = fixture(t, software)
      const g = jets.geometry,
        pos = g.attributes.position,
        colour = g.attributes.color
      draw(3)
      assert.equal(pos.updateRanges[0].count, pos.array.length)
      assert.equal(g.index.count, g.drawRange.count)
      assert.ok(g.index.count / 3 < (software ? 3400 : 10200))
      assert.ok(g.index.array.every(k => k < pos.count))
      const stride = pos.count / fountains.length
      const v = new T.Vector3()
      const source = new T.Vector3()
      const drain = new T.Vector3()
      for (const [i, outlet] of fountains.entries()) {
        const p = track.sample(outlet.s)
        let start = Infinity,
          finish = Infinity
        source.copy(track.sample(outlet.s, -outlet.side * nozzle.x))
        source.y += nozzle.y
        drain.copy(track.sample(outlet.s, -outlet.side * basin.x))
        drain.y += basin.y
        for (let k = i * stride; k < (i + 1) * stride; k++) {
          v.fromBufferAttribute(pos, k)
          start = Math.min(start, v.distanceTo(source))
          finish = Math.min(finish, v.distanceTo(drain))
          const lateral = (v.x - p.x) * Math.cos(p.heading) + (v.z - p.z) * Math.sin(p.heading)
          if (Math.abs(lateral) < 6 && colour.getW(k) > 0.28) {
            assert.ok(v.y - p.y > 4.8, 'water in the driving corridor')
          }
        }
        assert.ok(start < 0.36 && finish < 0.52, outlet.s + ' inlet ' + start + ' outlet ' + finish)
      }
      const frame = pos.array.slice(),
        tints = colour.array.slice()
      for (let k = 1; k <= 69; k++) {
        draw(k / 10)
        for (const m of group.children) {
          if (!m.visible || !m.isInstancedMesh) continue
          assert.ok(m.count > 0 && m.count <= m.instanceMatrix.count)
          assert.ok(m.instanceMatrix.array.subarray(0, m.count * 16).every(Number.isFinite))
        }
        if (jets.visible) {
          assert.ok(pos.array.every(Number.isFinite) && colour.array.every(Number.isFinite))
          assert.ok(g.drawRange.count > 0 && g.drawRange.count <= g.index.count)
        }
      }
      assert.ok(group.children.every(m => !m.visible))
      draw(3)
      assert.deepEqual(pos.array, frame)
      assert.deepEqual(colour.array, tints)
      camera.position.x += 3
      draw(3)
      assert.deepEqual(pos.array, frame)
      assert.notDeepEqual(colour.array, tints)
      plumes(null)
      assert.ok(group.children.every(m => !m.visible))
      camera.position.y += 300
      draw(3)
      assert.ok(group.children.every(m => !m.visible))
    }
  )
}

test('at slow and boosted speeds the opening jet reaches the opposite side before the driver arrives', () => {
  for (const v of [16, 40, 63, 85]) {
    const clock = cueClock(track, [cue])
    const me = { id: 1, v }
    for (let j = -240; j <= 0; j++) {
      me.s = fountains[0].s + (v * j) / 60
      const age = clock(me, 8 + j / 60)[0]
      if (!j) assert.ok(age >= fountains[0].flight && age < 3.32 + fountains[0].flight)
    }
  }
})

test('basin splashes are heard across the road one flight time after launch', () => {
  let age
  const hits = []
  const audio = actionAudio(
    (type, from, to, length, level, delay, pan) => {
      if (type === 'noise' && !delay) hits.push({ age, pan })
    },
    () => {}
  )
  for (let i = -1; i <= 300; i++) {
    age = i / 100
    audio({ id: 'one', s: cue[1] + 40 * age }, { track: 'delta', time: 4 + age })
  }
  for (const { side, start, flight } of fountains) {
    assert.ok(hits.some(h => Math.abs(h.age - start) < 0.011 && h.pan * side > 0))
    assert.ok(hits.some(h => Math.abs(h.age - start - flight) < 0.011 && h.pan * side < 0))
  }
})
