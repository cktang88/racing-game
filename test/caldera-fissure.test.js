import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { finishBuild } from '../client/build-steps.js'
import { rimLightSteps } from '../client/caldera-radiance.js'
import { eruption } from '../client/caldera-eruption.js'
import { actionAudio } from '../client/action-audio.js'
import { chaseCamera } from '../client/chase-camera.js'
import { createRace, DT } from '../shared/sim.js'
import { cueClock, driverShow } from '../client/course-cues.js'
import { TRACKS } from '../shared/track.js'
import { eruptionLife, fissure, flight, pour } from '../client/caldera-fissure.js'

const track = TRACKS.caldera

test('both halves of the lava curtain clear the viaduct throughout their flight', () => {
  const road = []
  for (let s = 2420; s <= 2780; s += 2) road.push(track.sample(s))
  const height = [0, 0]
  const out = {}
  let gap = Infinity
  for (const vent of fissure) {
    const parcels = pour(vent, false)
    const compact = pour(vent, true)
    assert.deepEqual(parcels.slice(0, compact.length), compact)
    for (const p of parcels) {
      for (const f of [-2, -1, 0, 1, 2]) {
        for (let t = 0; t <= eruptionLife; t += 0.125) {
          const { x, y, z } = flight(out, p, t, f)
          if (y < p.y) break
          assert.ok(t + p.start < eruptionLife)
          height[vent.bank] = Math.max(height[vent.bank], y - p.y)
          for (const q of road) gap = Math.min(gap, (x - q.x) ** 2 + (z - q.z) ** 2)
        }
      }
    }
  }
  // Include the largest hot clumps, both hanger lines and a full metre
  // of tolerance for the distance between adjacent samples.
  assert.ok(gap > 21 ** 2)
  assert.ok(height.every(h => h > 50 && h < 65))
})

test('a clump tears in mid-air without a jump or a change in net momentum', () => {
  const p = pour(fissure[1], true)[0]
  const t = p.split
  assert.deepEqual(flight({}, p, t, 1), flight({}, p, t, -1))
  const a = flight({}, p, t + 1, 1)
  const b = flight({}, p, t + 1, -1)
  const centre = flight({}, p, t + 1)
  for (const k of ['x', 'y', 'z']) assert.ok(Math.abs(a[k] + b[k] - 2 * centre[k]) < 1e-9)
  const acceleration = flight({}, p, t).y - 2 * centre.y + flight({}, p, t + 2).y
  assert.ok(Math.abs(acceleration + 9.81) < 1e-9)
})

test('the rim reflects the eruption only while its local cue is active', () => {
  const g = new T.BufferGeometry()
  const color = new T.Float32BufferAttribute([0.5, 0.5, 0.6, 0.5, 0.5, 0.6], 3)
  const base = color.array.slice()
  g.setAttribute('color', color)
  g.setAttribute('position', new T.Float32BufferAttribute([-192, 18, 131, 0, 2, 0], 3))
  g.setAttribute('normal', new T.Float32BufferAttribute([0, 1, 0, 0, 1, 0], 3))
  g.setAttribute('wearUV', new T.Float32BufferAttribute([0, 0, 1, 1], 2))
  const light = finishBuild(rimLightSteps(new T.Group().add(new T.Mesh(g))))
  const read = cueClock(track)
  light(read({ s: 2200 }, 2))
  assert.equal(color.version, 0)
  const ages = read({ s: 2550 }, 10)
  light(ages)
  assert.ok(color.getX(0) > color.getY(0) && color.getY(0) > base[1])
  assert.deepEqual(color.array.slice(2), base.slice(2))
  assert.deepEqual(color.updateRanges, [{ start: 0, count: 3 }])
  light(ages)
  assert.equal(color.version, 1)
  light(null)
  assert.deepEqual(color.array, base)
  light(null)
  assert.equal(color.version, 2)
})

test('both banks stay in the chase view at speed in either lane and screen orientation', () => {
  const me = createRace([{ id: 'me', model: 'pack', power: 'pack' }], 'caldera', 'tour', 0, false).cars[0]
  const p = new T.Vector3(), q = new T.Vector3()
  for (const aspect of [16 / 9, 390 / 844]) {
    const camera = new T.PerspectiveCamera(55, aspect, 0.12, 720)
    const rig = chaseCamera(camera, new T.Vector3())
    const group = new T.Group()
    const draw = eruption(group, aspect < 1, new T.Texture())
    const [ash, lava] = group.children
    for (const { material } of [ash, lava]) {
      // Skip clear texels but keep even a single alpha step at 2% opacity.
      assert.ok(material.alphaTest > 0 && material.alphaTest < 0.02 / 255)
      assert.ok(material.transparent && !material.depthWrite)
    }
    const { position, color } = lava.geometry.attributes
    for (const s of [2550, 2614]) {
      for (const x of [-7, 7]) {
        for (const v of [40, 88]) {
          Object.assign(me, { x, v, s })
          rig.reset()
          rig.aim(track, me, DT, s / v, 1000, false, 'chase')
          camera.updateMatrixWorld()
          draw(camera, 1, cueClock(track)(me, 3 + s / v))
          assert.ok(ash.visible && lava.visible)
          let hot = 0
          const vertices = 4 * (lava.geometry.drawRange.count / 6)
          assert.ok(vertices < position.count)
          assert.equal(position.updateRanges[0].count, 3 * vertices)
          for (let i = 0; i < vertices; i += 4) {
            p.fromBufferAttribute(position, i).lerp(q.fromBufferAttribute(position, i + 2), 0.5).project(camera)
            if (Math.abs(p.x) < 1 && p.y > 0 && p.y < 1 && p.z < 1 && color.getX(i) > 1 && color.getW(i) > 0.4)
              hot++
          }
          assert.ok(hot > 20, [aspect, s, x, v, hot].join(', '))
          draw(camera, 1, null)
          assert.ok(!ash.visible && !lava.visible)
        }
      }
    }
  }
})

test('only the local driver hears both pressure rolls, once each lap', () => {
  const me = { id: 'local', s: 0, v: 70 }
  const race = { track: 'caldera', time: 10 }
  const show = driverShow(car => car.id === me.id)
  const reports = []
  const audio = actionAudio((type, from, to, duration, level, delay, pan) => {
    if (type === 'sine' && to === 32) reports.push([race.time, pan])
  }, () => {}, show)
  for (let lap = 0; lap < 2; lap++) {
    reports.length = 0
    for (let i = 0; i < 420; i++) {
      race.time = 10 + lap * 70 + i * DT
      me.s = lap * track.length + 2350 + me.v * i * DT
      assert.equal(show(track, { ...me, id: 'other' }, race.time + 3), null)
      audio(me, race)
      audio(me, race)
    }
    assert.equal(reports.length, 6)
    assert.ok(reports.every(([, pan]) => pan > 0 && pan < 1))
    const lead = reports[0][0] - 10 - lap * 70
    assert.ok(Math.abs(lead - ((2550 - 2350) / me.v - 2.25 + 0.54)) < DT)
  }
})
