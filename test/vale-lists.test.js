import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { TRACKS } from '../shared/track.js'
import { createRace, DT } from '../shared/sim.js'
import { chaseCamera } from '../client/chase-camera.js'
import { tiltFrame, listsSteps } from '../client/vale-lists.js'
import { tournaments } from '../client/tournaments.js'
import { valeGround } from '../client/vale.js'
import { finishBuild } from '../client/build-steps.js'
import { villageBatch } from '../client/hamlet.js'
import { bench, rails } from '../client/vale-tilt.js'
import { frame } from '../client/lido-batch.js'
import { readGallery } from '../client/gallery-data.js'
import { tribune } from '../client/vale-tribune.js'
import { campSteps } from '../client/vale-camp.js'
import { cues, cueClock, joustStrike, joustCue, joustContact } from '../client/course-cues.js'

const track = TRACKS.vale
const fields = tournaments.map(({ station, side }) => {
  const tilt = tiltFrame(track, station)
  const world = new T.Matrix4().makeRotationY(tilt.yaw).setPosition(tilt.x, tilt.y, tilt.z)
  return { station, side, tilt, world }
})
const { tilt, world } = fields[0]

test('swallowtails stay fixed to their poles and respect a still camera', t => {
  t.mock.method(T.TextureLoader.prototype, 'load', () => new T.Texture())
  const group = new T.Group()
  const batch = villageBatch(group, false)
  finishBuild(campSteps(batch, frame([0, 0, 0], 0), 0, false))
  const update = batch.finish(track)
  const mesh = group.children.find(m => m.name.endsWith('Bellfort · pennons'))
  const camera = new T.PerspectiveCamera()
  const pose = mesh.morphTargetInfluences
  assert.equal(mesh.geometry.morphAttributes.position.length, 2)
  for (const delta of mesh.geometry.morphAttributes.position) {
    assert.equal(delta.count, mesh.geometry.attributes.position.count)
    for (let i = 0; i < delta.count; i++) {
      if (mesh.geometry.attributes.uv.getX(i) === 0) {
        assert.equal(Math.hypot(delta.getX(i), delta.getY(i), delta.getZ(i)), 0)
      }
    }
  }
  const still = [...pose]
  update(1, DT, camera, 1, false, true)
  assert.notDeepEqual(pose, still)
  update(1.7, DT, camera, 1, false, false)
  assert.deepEqual(pose, still)
})

test('the court watches the local charge and cheers after contact, without reacting to other events', t => {
  const bytes = readFileSync(new URL('../public/people/gallery.bin', import.meta.url))
  const cast = readGallery(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength))
  const group = new T.Group()
  t.mock.method(T.TextureLoader.prototype, 'load', () => new T.Texture())
  const batch = villageBatch(group, false)
  const cueList = cues.vale
  cues.vale = [['bells'], joustCue]
  t.after(() => {
    cues.vale = cueList
  })
  const update = finishBuild(tribune(group, batch, frame([0, 0, 0], 0), 0, false))
  const map = new T.Texture()
  const material = new T.MeshLambertMaterial({ map })
  const camera = new T.PerspectiveCamera()
  const react = age => update(camera, 1, null, [joustStrike + 0.41, age])
  react(0)
  finishBuild(group.userData.fillBystanders(cast, material))
  const mesh = group.getObjectByName('Bellfort · judges and guests')
  assert.equal(mesh.material, material)
  // The roof shades the rear benches more deeply than the open rail.
  const { position, color } = mesh.geometry.attributes
  let rail = 0,
    back = 0
  for (let i = 0; i < position.count; i++) {
    if (position.getZ(i) > 0) rail = Math.max(rail, color.getX(i))
    if (position.getZ(i) < -1.5) back = Math.max(back, color.getX(i))
  }
  assert.ok(back > 0.1 && back < rail * 0.6 && rail < 0.9)
  const pose = mesh.morphTargetInfluences
  map.userData.wardrobePending = true
  react(1)
  assert.equal(mesh.visible, false)
  map.userData.wardrobePending = false
  react(-1)
  assert.equal(mesh.visible, true)
  assert.ok(pose.every(p => p === 0))
  react(joustStrike - 0.25)
  assert.ok(pose[4] < 0, 'follow the red horse approaching the middle rail')
  assert.equal(Math.hypot(pose[2], pose[3]), 0)
  react(joustStrike + 0.49)
  assert.ok(pose[4] > 0, 'follow the horse as it clears the broken lances')
  assert.ok(Math.hypot(pose[2], pose[3]) > 0.98)
  update(camera, 1, null, null)
  assert.ok(pose.every(p => p === 0))
  camera.position.x = 180
  react(0)
  assert.equal(mesh.visible, false)
})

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
  test('the roof has closed seams and a dark centre above the charge, software=' + software, t => {
    t.mock.method(T.TextureLoader.prototype, 'load', () => new T.Texture())
    const group = new T.Group()
    const batch = villageBatch(group, software)
    const seams = new Map()
    const point = p => p.slice(0, 3).map(n => Math.round(n * 1e5))
    let triangles = 0,
      middle = 0
    batch.sheet = (rows, colour, kind) => {
      if (kind !== 'canvas' || rows[0][0][1] < 3.8) return
      triangles += 2 * (rows.length - 1) * (rows[0].length - 1)
      for (const edge of [0, -1]) {
        const seam = rows.map(row => point(row.at(edge))).join('/')
        seams.set(seam, (seams.get(seam) ?? 0) + 1)
      }
      // The central six metres face the road, between the middle braces.
      const [x, , z] = rows[0][Math.floor(rows[0].length / 2)]
      if (x > -5 && Math.abs(z - bench) < 3) {
        middle++
        const { r, g, b } = new T.Color(colour)
        assert.ok(0.213 * r + 0.715 * g + 0.072 * b < 0.15)
      }
    }
    finishBuild(tribune(group, batch, frame([0, 0, 0], 0), 0, software))
    assert.ok(middle > 0 && triangles <= (software ? 640 : 1050))
    for (const count of seams.values()) assert.equal(count, 2)
  })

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
        const { tilt } = fields[lanes++]
        for (const row of rows)
          for (const [x, y, z] of row) {
            assert.equal(y, tilt.y)
            assert.ok(y > soil(x, z))
          }
      }
      if (type === 'grass') {
        const { tilt } = fields[lanes - 1]
        banks++
        for (const row of rows) for (const [x, y, z] of row) if (y !== tilt.y) assert.ok(y < soil(x, z))
      }
      sheet(rows, _, type)
    }
    finishBuild(listsSteps(group, batch, track, software, soil))
    assert.equal(lanes, fields.length)
    assert.equal(banks, fields.length * 4)
  })
}

for (const { station, side, world } of fields) {
  test('the inside lists at ' + station + ' keep both the road and the shortcut clear', () => {
    const local = world.clone().invert()
    const p = new T.Vector3()
    for (let s = 0; s < track.length; s += 0.5) {
      for (const route of [0, track.branch(s)?.route]) {
        if (route == null) continue
        p.copy(track.sample(s, 0, route)).applyMatrix4(local)
        const d = Math.hypot(Math.max(0, Math.abs(p.x) - 4.6), Math.max(0, Math.abs(p.z) - 35))
        assert.ok(d > (route ? 6.25 : 12), 'less than 3 m between the lists and the lane at ' + s)
      }
    }
    assert.equal(track.branch(station), undefined)
    assert.ok(side * track.bend(station) > 0)
    assert.ok(side * track.bend(station + 30) > 0.01)
  })

  test('the chase lens frames the crossing at ' + station + ' from both sides of the lane', () => {
    const me = createRace([{ id: 'driver', model: 'pack', power: 'pack' }], 'vale', 'tour', 0, false).cars[0]
    for (const aspect of [16 / 9, 9 / 16]) {
      const camera = new T.PerspectiveCamera(55, aspect, 0.12, 720)
      const rig = chaseCamera(camera, new T.Vector3())
      for (const speed of [18, 40, 80]) {
        for (const offset of [-6, 0, 6]) {
          me.s = joustContact(speed, aspect < 1 ? 1 : 0, station)
          me.v = speed
          me.x = offset
          rig.reset()
          rig.aim(track, me, DT, me.s / speed, 1000, false, 'chase')
          const p = new T.Vector3(0, 2.1, 0).applyMatrix4(world).project(camera)
          assert.ok(Math.abs(p.x) < 0.95 && Math.abs(p.y) < 0.65 && Math.abs(p.z) < 1, [
            p.x, p.y, offset, speed, aspect
          ])
        }
      }
    }
  })

  test('the local charge reaches ' + station + ' at both canter and boost speeds', () => {
    const cue = cues.vale.find(c => c[0] === 'joust' && c[2] === station)
    assert.equal(cue[3], side)
    for (const v of [16, 23, 40, 72, 86]) {
      const clock = cueClock(track, [cue])
      const me = { id: 'driver', s: 0, v }
      for (let tick = -240; tick <= 0; tick++) {
        me.s = joustContact(v, 0, station) + (tick * v) / 60
        const [age] = clock(me, 44 + tick / 60)
        if (tick === 0) {
          assert.ok(Math.abs(age - joustStrike) < 0.0001)
          assert.ok(me.s <= station - 37)
          assert.ok(me.s + 0.73 * v <= station - 15.99)
        }
      }
    }
  })
}
