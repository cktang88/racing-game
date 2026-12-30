import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { TRACKS } from '../shared/track.js'
import { createRace } from '../shared/sim.js'
import { chaseCamera } from '../client/chase-camera.js'
import { cues, cueClock } from '../client/course-cues.js'
import { steamShow } from '../client/caldera-steam.js'
import { vents } from '../client/caldera-valves.js'
import { chevrons } from '../client/festival.js'

const track = TRACKS.caldera
const cue = cues.caldera.find(c => c[0] === 'steam')
function setup(phone) {
  const group = new T.Group()
  group.userData.calderaDust = new T.Texture()
  const { mesh, draw } = steamShow(group, track, phone)
  assert.deepEqual(group.children, [mesh])
  assert.equal(mesh.material.map, group.userData.calderaDust)
  return { mesh, draw, g: mesh.geometry }
}

const point = new T.Vector3(),
  corner = new T.Vector3()
function center(g, j) {
  const { position } = g.attributes
  corner.fromBufferAttribute(position, j + 2)
  return point.fromBufferAttribute(position, j).lerp(corner, 0.5)
}

test('Caldera’s two relief discharges leave the pipe lips in order and replay exactly', () => {
  const camera = new T.PerspectiveCamera()
  camera.position.copy(track.sample(1990))
  camera.lookAt(new T.Vector3().copy(track.sample(2040)))
  camera.updateMatrixWorld()
  for (const phone of [true, false]) {
    const { mesh, draw, g } = setup(phone)
    draw(0.119, camera, phone)
    assert.equal(mesh.visible, false)
    for (const [i, v] of vents.entries()) {
      draw(i ? 0.585 : 0.165, camera, phone)
      const root = track.sample(v.station, v.x)
      const expected = new T.Vector3(
        root.x + 0.21 * v.dx * Math.cos(root.heading),
        root.y + v.y + 0.21 * v.dy,
        root.z + 0.21 * v.dx * Math.sin(root.heading)
      )
      assert.ok(mesh.visible)
      assert.ok(center(g, 0).distanceTo(expected) < 0.0001)
    }
    const capture = () => {
      draw(1.92, camera, phone)
      return g.attributes.position.array.slice(0, 2 * g.drawRange.count)
    }
    const first = capture()
    for (let i = 0; i < 150; i++) {
      draw(i / 30, camera, i % 2 === 0)
      if (!mesh.visible) continue
      const n = g.drawRange.count / 6
      assert.ok(n > 0 && n <= (phone || i % 2 === 0 ? 118 : 203))
      for (const a of Object.values(g.attributes)) {
        assert.equal(a.updateRanges[0].count, n * 4 * a.itemSize)
        assert.ok(a.array.subarray(0, n * 4 * a.itemSize).every(Number.isFinite))
      }
    }
    assert.deepEqual(capture(), first)
    draw(5, camera, phone)
    assert.equal(mesh.visible, false)
    draw(1.2, null, phone)
    assert.equal(mesh.visible, false)
  }
})

test('steam crosses above the pad and stays in sight on the approach to both roads', () => {
  const me = createRace([{ id: 'me' }], track.id, 'tour', 0, false).cars[0]
  const pad = track.pads.find(p => p.s === 2042)
  const spot = new T.Vector3().copy(track.sample(pad.s, pad.x))
  const target = new T.Vector3()
  spot.y += 0.1
  for (const phone of [false, true]) {
    const { mesh, draw, g } = setup(phone)
    const w = phone ? 360 : 800,
      h = phone ? 640 : 450
    const camera = new T.PerspectiveCamera(55, w / h, 0.12, 720)
    const rig = chaseCamera(camera, new T.Vector3())
    for (const route of [0, 3])
      for (const speed of [22, 40, 86]) {
        const clock = cueClock(track, [cue])
        me.v = speed
        me.x = 0
        rig.reset()
        let frames = 0
        for (let i = 0; i < 300; i++) {
          me.s = 1890 + (speed * i) / 30
          if (me.s > (route ? 2011 : 2057)) break // The tunnel hides the header.
          me.route = me.s >= 1950 ? route : 0
          rig.aim(track, me, 1 / 30, i / 30, 1000, false, 'chase')
          draw(clock(me, i / 30)[0], camera, phone)
          if (!mesh.visible) continue
          target.copy(spot).project(camera)
          let visible = 0
          for (let j = 0; j < g.drawRange.count / 1.5; j += 4) {
            if (g.attributes.color.getW(j) < 0.08) continue
            center(g, j).project(camera)
            if (Math.max(Math.abs(point.x), Math.abs(point.y), Math.abs(point.z)) > 1) continue
            corner.project(camera)
            const r = Math.hypot((point.x - corner.x) * w, (point.y - corner.y) * h) / 2
            if (r >= 8) visible++
            if (!route && me.s < pad.s && point.z < target.z && Math.abs(target.z) < 1) {
              const gap = Math.hypot((target.x - point.x) * w, (target.y - point.y) * h) / 2
              assert.ok(gap > r * 0.6, 'Dense core over the boost pad at ' + me.s)
            }
          }
          if (visible >= 6) frames++
        }
        assert.ok(frames >= (route ? 12 : 36), [phone, route, speed, frames].join(' '))
      }
  }
})

test('the low plume briefly veils distant chevrons without hiding the entry or the boost pad', () => {
  const boards = []
  chevrons(new T.Group(), track, m => boards.push(new T.Vector3().setFromMatrixPosition(m)))
  function board(station) {
    const p = track.sample(station, -10.31)
    return boards.find(v => v.distanceTo(p) < 2)
  }
  const pad = track.pads.find(p => p.s === 2042)
  const targets = [board(2028), board(2049), track.sample(pad.s, pad.x), board(2059), board(2069)]
  const me = createRace([{ id: 'me' }], track.id, 'tour', 0, false).cars[0]
  const camera = new T.PerspectiveCamera(55, 16 / 9, 0.12, 720)
  const ray = new T.Raycaster()
  const rig = chaseCamera(camera, new T.Vector3())
  for (const phone of [true, false]) {
    const { mesh, draw, g } = setup(phone)
    const dense = target => {
      ray.ray.origin.copy(camera.position)
      ray.far = ray.ray.direction.subVectors(target, camera.position).length()
      ray.ray.direction.normalize()
      // Count only the dense centre of a quadrant in the cloud atlas.
      return ray.intersectObject(mesh).some(({ uv, face }) => {
        const r = Math.hypot((uv.x % 0.5) - 0.25, (uv.y % 0.5) - 0.25)
        return g.attributes.color.getW(face.a) > 0.25 && r < 0.16
      })
    }
    for (const v of [22, 40, 86]) {
      for (const s of [2017, 2037]) {
        Object.assign(me, { s, v, x: 0 })
        rig.reset()
        rig.aim(track, me, 1 / 60, s / v, 1000, false, 'chase')
        draw(cueClock(track, [cue])(me, s / v)[0], camera, phone)
        g.computeBoundingSphere()
        assert.deepEqual(targets.map(dense), [false, false, false, s === 2017, s === 2017])
      }
    }
  }
})
