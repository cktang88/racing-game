import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { TRACKS } from '../shared/track.js'
import { createRace, DT } from '../shared/sim.js'
import { chaseCamera } from '../client/chase-camera.js'
import { tiltFrame, tiltStation, tiltSide, listsSteps } from '../client/vale-lists.js'
import { valeGround } from '../client/vale.js'
import { finishBuild } from '../client/build-steps.js'
import { villageBatch } from '../client/hamlet.js'
import { rails } from '../client/vale-tilt.js'
import { frame } from '../client/lido-batch.js'

const track = TRACKS.vale
const tilt = tiltFrame(track)
const world = new T.Matrix4().makeRotationY(tilt.yaw).setPosition(tilt.x, tilt.y, tilt.z)

test('the tilt has no head-height cross rails, hidden end gates or obstructions to the near lane', t => {
  t.mock.method(T.TextureLoader.prototype, 'load', () => new T.Texture())
  const group = new T.Group()
  const batch = villageBatch(group, false)
  finishBuild(rails(batch, frame([tilt.x, tilt.y, tilt.z], -tilt.yaw), tilt.yaw, false))
  batch.finish(track)
  const local = world.clone().invert()
  const point = new T.Vector3()
  const center = new T.Box3()
  for (const mesh of group.children) {
    if (!mesh.name.startsWith('Costa · trim')) continue
    const positions = mesh.geometry.attributes.position
    for (let i = 0; i < positions.count; i++) {
      const p = point.fromBufferAttribute(positions, i).applyMatrix4(local)
      if (Math.abs(p.x) < 0.32) center.expandByPoint(p)
      else assert.ok(Math.abs(p.x) > 3.85)
      if (p.x > 1) assert.ok(p.y < 0.56)
    }
  }
  assert.ok(center.min.z <= -33 && center.max.z >= 33)
  assert.ok(center.max.y < 1.04)
})

for (const software of [true, false]) {
  test('Bellfort footings join the earth and stay level under both riders, software=' + software, t => {
    t.mock.method(T.TextureLoader.prototype, 'load', () => new T.Texture())
    const group = new T.Group()
    const { soil } = finishBuild(valeGround(group, track, software))
    const batch = villageBatch(group, software)
    const sheet = batch.sheet
    let lanes = 0,
      banks = 0
    batch.sheet = (rows, _, type) => {
      if (type === 'tilt') {
        lanes++
        for (const row of rows)
          for (const [x, y, z] of row) {
            assert.equal(y, tilt.y)
            assert.ok(y > soil(x, z))
          }
      }
      if (type === 'grass') {
        banks++
        for (const row of rows) for (const [x, y, z] of row) if (y !== tilt.y) assert.ok(y < soil(x, z))
      }
      sheet(rows, _, type)
    }
    finishBuild(listsSteps(group, batch, track, software, soil))
    assert.equal(lanes, 1)
    assert.equal(banks, 4)
  })
}

test('the entire tournament and its runouts sit behind the outside rail', () => {
  const local = world.clone().invert()
  const p = new T.Vector3()
  for (let s = 0; s < track.length; s += 0.5) {
    p.copy(track.sample(s)).applyMatrix4(local)
    const d = Math.hypot(Math.max(0, Math.abs(p.x) - 4.6), Math.max(0, Math.abs(p.z) - 35))
    assert.ok(d > 12, 'less than 3 m between the lists and the lane at ' + s)
  }
  assert.equal(track.branch(tiltStation), undefined)
  assert.ok(tiltSide * track.bend(tiltStation) < 0)
})

test('the chase lens frames the crossing from both sides of the lane', () => {
  const me = createRace([{ id: 'driver', model: 'pack', power: 'pack' }], 'vale', 'tour', 0, false).cars[0]
  for (const aspect of [16 / 9, 9 / 16]) {
    const camera = new T.PerspectiveCamera(55, aspect, 0.12, 720)
    const rig = chaseCamera(camera, new T.Vector3())
    for (const speed of [18, 40, 80]) {
      for (const offset of [-6, 0, 6]) {
        me.s = tiltStation - 37
        me.v = speed
        me.x = offset
        rig.reset()
        rig.aim(track, me, DT, me.s / speed, 1000, false, 'chase')
        const p = new T.Vector3(0, 2.1, 0).applyMatrix4(world).project(camera)
        assert.ok(Math.abs(p.x) < 0.95 && Math.abs(p.y) < 0.65 && Math.abs(p.z) < 1, [
          p.x,
          p.y,
          offset,
          speed
        ])
      }
    }
  }
})

test('the local charge reaches the surveyed frame at both canter and boost approaches', async () => {
  const { cueClock, joustCue, joustStrike, joustSightline } = await import('../client/course-cues.js')
  assert.equal(joustCue[2], tiltStation)
  assert.equal(joustCue[3], tiltSide)
  assert.equal(joustSightline, tiltStation - 37)
  for (const v of [16, 23, 40, 72, 86]) {
    const clock = cueClock(track, [joustCue])
    const me = { id: 'driver', s: 0, v }
    for (let tick = -240; tick <= 0; tick++) {
      me.s = joustSightline + (tick * v) / 60
      const [age] = clock(me, 44 + tick / 60)
      if (tick === 0) assert.ok(Math.abs(age - joustStrike) < 0.0001)
    }
  }
})
