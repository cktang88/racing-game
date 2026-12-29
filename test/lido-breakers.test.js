import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { HALF_WIDTH, TRACKS } from '../shared/track.js'
import { LOOSE } from '../shared/surfaces.js'
import { chaseCamera } from '../client/chase-camera.js'
import { cueClock, cues, driverShow } from '../client/course-cues.js'
import { courseAction } from '../client/course-action.js'
import { lidoBreakers } from '../client/lido-breakers.js'
import { copingHeight } from '../client/lido-marina.js'

const track = TRACKS.lido
const sites = cues.lido.filter(([kind]) => kind === 'surf')

test('only a local wheel crossing live wash throws a wake, including after the lap wraps', () => {
  for (const phone of [false, true]) {
    const group = new T.Group()
    const draw = courseAction(group, track, phone)
    const read = driverShow(car => car.id === 'owner')
    const camera = new T.PerspectiveCamera()
    const spray = group.getObjectByName('Lido · spindrift')
    const mist = group.getObjectByName('Lido · whitecaps')
    const wash = group.getObjectByName('Lido · breaking over the rail')
    for (const [, , station] of sites) {
      const p = track.sample(station)
      camera.position.copy(track.sample(station - 7))
      camera.lookAt(p.x, p.y, p.z)
      camera.updateMatrixWorld()
      function drops(car, calm = false) {
        const t = car.s / 40,
          ages = calm ? null : read(track, car, t)
        draw(t, car, camera, phone ? 0.7 : 1, calm || !ages, ages)
        for (const m of [mist, spray]) {
          assert.ok(m.count <= m.instanceMatrix.count)
          assert.ok(m.instanceMatrix.array.subarray(0, m.count * 16).every(Number.isFinite))
        }
        return spray.count + mist.count
      }
      const car = { id: 'owner', v: 40, s: station, x: -5.85 }
      const dry = drops({ ...car, x: 0 })
      const wet = drops(car)
      assert.ok(wet > dry + 7)
      assert.equal(drops({ ...car, chassis: 'hover' }), dry)
      assert.equal(drops({ ...car, air: 1 }), dry)
      assert.equal(drops({ ...car, lift: 0.2 }), dry)
      assert.equal(drops({ ...car, id: 'rival' }), 0)
      assert.ok(!wash.visible)
      assert.equal(drops(car, true), 0)
      assert.ok(!wash.visible)
      assert.equal(drops({ ...car, s: track.length + station }), wet)
    }
  }
})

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

test('the offshore swell stays beyond the rail and its impact throws low spray over it', () => {
  const group = new T.Group()
  const draw = lidoBreakers(group, track, false)
  const [body, spray, mist] = group.children
  const camera = new T.PerspectiveCamera()
  const { position, color } = body.geometry.attributes
  const point = new T.Vector3()
  assert.equal(group.children.length, 4, 'one extra draw carries water onto the road')
  const triangles = m => (m.count * (m.geometry.index ?? m.geometry.attributes.position).count) / 3
  for (const [kind, start, site, side] of sites) {
    const wall = track.sample(site)
    camera.position.copy(track.sample(start + 40))
    camera.lookAt(wall.x, wall.y, wall.z)
    const samples = Array.from({ length: 33 }, (_, i) => track.sample(site + 2 * i - 32))
    let airborne = 0
    function checkClearance(sprayAge) {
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
      if (nearest < 9.8 ** 2) {
        assert.ok(sprayAge > 0.72 && sprayAge < 3.34, 'only the impact spray crosses the rail')
        assert.ok(nearest > 5 ** 2, 'keep the centre line clear of the splash')
        assert.ok(point.y - height <= 2, 'fine spray should stay below eye level')
        if (nearest < 8.5 ** 2) airborne++
      }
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
          checkClearance(t)
        }
      }
      render(t, 0.7)
      assert.ok(body.geometry.drawRange.count / 3 + triangles(spray) + triangles(mist) < 4050)
    }
    assert.ok(airborne > 80, 'the rail must break the crest into a spray fan')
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

test('water travels across the promenade, breaks low over the outer lane and drains on both tiers', () => {
  for (const phone of [false, true]) {
    const group = new T.Group()
    const draw = lidoBreakers(group, track, phone)
    const camera = new T.PerspectiveCamera()
    const wash = group.getObjectByName('Lido · breaking over the rail')
    const { position, color, normal } = wash.geometry.attributes
    assert.equal(wash.material.roughnessMap, wash.material.map)
    assert.ok(wash.material.normalMap.isTexture)
    for (const [kind, start, station, side] of sites) {
      camera.position.copy(track.sample(start + 40))
      const wall = track.sample(station)
      camera.lookAt(wall.x, wall.y, wall.z)
      const samples = Array.from({ length: 97 }, (_, i) => {
        const s = station + i * 0.5 - 24
        const mud = track.dirt.find(p => Math.abs(track.gap(s - p.s)) <= LOOSE.span)
        return { ...track.sample(s), edge: mud ? side * mud.x + LOOSE.half : 0 }
      })
      const point = new T.Vector3()
      function reach(age, scale = 1) {
        draw(kind, station, side, age, camera, scale)
        const used = position.updateRanges[0]?.count / 3
        if (!wash.visible) return 0
        assert.ok(used <= position.count)
        assert.ok(normal.array.subarray(0, used * 3).every(Number.isFinite))
        const tris = wash.geometry.drawRange.count / 3
        assert.ok(tris <= (phone || scale < 0.8 ? 1600 : 3200))
        let spread = 0
        for (let i = 0; i < used; i++) {
          if (color.getW(i) < 0.15) continue
          point.fromBufferAttribute(position, i)
          let d = Infinity,
            y,
            edge
          for (const p of samples) {
            const r = (p.x - point.x) ** 2 + (p.z - point.z) ** 2
            if (r < d) {
              d = r
              y = point.y - p.y
              edge = p.edge
            }
          }
          assert.ok(Math.sqrt(d) > edge, 'the foam must not hide a patch of loose dirt')
          const lane = HALF_WIDTH - Math.sqrt(d)
          if (lane > 0.4) assert.ok(y > 0 && y < 0.38, 'rolling water must stay on the ground')
          if (lane > 0) assert.ok(lane < 5.55, 'leave the middle of the course visible')
          spread = Math.max(spread, lane)
        }
        return spread
      }
      assert.equal(reach(0.73), 0)
      assert.ok(reach(1.22) > 1.3)
      assert.ok(reach(1.54, 0.7) > 3.1)
      assert.ok(reach(1.87) > 3.9)
      const peak = position.array.slice()
      assert.ok(reach(3.12) < 2.6)
      assert.ok(reach(4.24) < 1.3)
      reach(5)
      assert.ok(!wash.visible)
      reach(1.87)
      assert.deepEqual(position.array, peak)
      draw(null)
      assert.ok(!wash.visible)
    }
  }
})
