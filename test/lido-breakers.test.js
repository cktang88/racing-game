import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { TRACKS } from '../shared/track.js'
import { chaseCamera } from '../client/chase-camera.js'
import { cueClock, cues } from '../client/course-cues.js'
import { lidoBreakers } from '../client/lido-breakers.js'
import { copingHeight } from '../client/lido-marina.js'

const track = TRACKS.lido
const sites = cues.lido.filter(([kind]) => kind === 'surf')

test('the market and aqueduct crests reach the chase lens on narrow phones and at boost speed', () => {
  const point = new T.Vector3()
  for (const phone of [true, false]) {
    const group = new T.Group()
    const draw = lidoBreakers(group, track, phone)
    const camera = new T.PerspectiveCamera(55, phone ? 0.46 : 16 / 9, 0.12, 720)
    const rig = chaseCamera(camera, new T.Vector3())
    const { position, color } = group.children[0].geometry.attributes
    for (const cue of sites) {
      const [kind, start, site, side] = cue
      const wall = track.sample(site)
      for (const v of [18, 40, 78, 85]) {
        const me = { id: 'chase', s: start + 49.6, v, x: 0, steer: 0, yaw: 0 }
        const age = cueClock(track, [cue])(me, 20)[0]
        rig.reset()
        rig.aim(track, me, 1 / 60, 20, 1000, false, 'chase')
        camera.updateMatrixWorld()
        draw(kind, site, side, age, camera, phone ? 0.7 : 1)
        assert.ok(group.children.every(m => m.visible))
        let visible = 0
        for (let i = 0; i < position.count; i++) {
          if (color.getW(i) < 0.45 || position.getY(i) < wall.y + 4) continue
          point.fromBufferAttribute(position, i).project(camera)
          if (point.x > -1 && point.x < 0 && Math.abs(point.y) < 1 && point.z < 1) visible++
        }
        assert.ok(visible > 8, `missed wave at ${site} m, ${v} m/s, aspect ${camera.aspect}`)
      }
    }
  }
})

test('breaking water stays outside the road, drains and replays within three draws', () => {
  const group = new T.Group()
  const draw = lidoBreakers(group, track, false)
  const [body, spray, mist] = group.children
  const camera = new T.PerspectiveCamera()
  const { position, color } = body.geometry.attributes
  const point = new T.Vector3()
  assert.equal(group.children.length, 3)
  const triangles = m => (m.count * (m.geometry.index ?? m.geometry.attributes.position).count) / 3
  for (const [kind, start, site, side] of sites) {
    const wall = track.sample(site)
    camera.position.copy(track.sample(start + 40))
    camera.lookAt(wall.x, wall.y, wall.z)
    const samples = Array.from({ length: 33 }, (_, i) => track.sample(site + 2 * i - 32))
    function checkClearance() {
      if (!Number.isFinite(point.x + point.y + point.z)) assert.fail('invalid position')
      let nearest = Infinity,
        height
      for (const p of samples) {
        const d = (point.x - p.x) ** 2 + (point.z - p.z) ** 2
        if (d < nearest) {
          nearest = d
          height = p.y
        }
      }
      if (nearest < 9.8 ** 2) assert.fail('surf reached the rail')
      return point.y - height
    }
    const render = (t, scale = 1) => draw(kind, site, side, t, camera, scale)
    render(1.24)
    const snapshot = position.array.slice()
    for (let t = 0.2; t < 5; t += 0.2) {
      render(t)
      for (let i = 0; i < position.count; i++) {
        point.fromBufferAttribute(position, i)
        const height = checkClearance()
        if (t > 3.5 && color.getW(i) > 0) assert.ok(height < copingHeight + 0.35, 'unsettled wake')
      }
      for (const m of [spray, mist]) {
        assert.ok(m.count <= m.instanceMatrix.count)
        for (let i = 0; i < m.count; i++) {
          point.fromArray(m.instanceMatrix.array, 16 * i + 12)
          checkClearance()
        }
      }
      render(t, 0.7)
      assert.ok(body.geometry.drawRange.count / 3 + triangles(spray) + triangles(mist) < 4050)
    }
    render(4.21)
    let top = 0,
      paving = 0
    for (let i = 0; i < position.count; i++) {
      if (color.getW(i) < 0.4) continue
      point.fromBufferAttribute(position, i)
      const height = checkClearance()
      if (height >= copingHeight) top++
      if (height < 0) paving++
    }
    assert.ok(top > 3 && paving > 3, 'expected foam on the coping and paving')
    render(5)
    assert.ok(group.children.every(m => !m.visible))
    render(1.24)
    assert.deepEqual(position.array, snapshot)
  }
})
