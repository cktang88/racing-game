import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { trackFor } from '../shared/track.js'
import { createRace } from '../shared/sim.js'
import { wetMirrors } from '../client/wet-mirrors.js'
import {
  standingWater,
  standingWaterSteps,
  shoreline,
  pool,
  wetGrain,
  wetGrainSteps
} from '../client/wet-surface.js'
import { finishBuild } from '../client/build-steps.js'
import { chaseCamera } from '../client/chase-camera.js'

const track = trackFor('nami')

test('building Nami in slices survives another view requesting its masks mid-pass', () => {
  const road = wetGrainSteps()
  const pools = standingWaterSteps()
  for (let i = 0; i < 6; i++) {
    assert.equal(road.next().done, false)
    assert.equal(pools.next().done, false)
  }
  const dry = wetGrain()
  const wet = standingWater()
  const resumed = finishBuild(road)
  const water = finishBuild(pools)
  assert.notEqual(dry, resumed)
  assert.deepEqual(dry.image.data, resumed.image.data)
  assert.deepEqual(wet.map.image.data, water.map.image.data)
  assert.deepEqual(wet.normalMap.image.data, water.normalMap.image.data)
  assert.equal(wetGrainSteps().next().done, true)
  assert.equal(standingWaterSteps().next().done, true)
})

test('the puddle, signs, windows and passing cars use a common broken shoreline', () => {
  const paint = standingWater()
  const mask = shoreline()
  const { data: wave, width: w, height: h } = paint.map.image
  const alpha = mask.image.data
  const reflected = setup().mesh.material
  assert.ok(paint.alphaTest > 0 && paint.alphaTest < reflected.opacity / 255)
  assert.equal(reflected.alphaTest, paint.alphaTest)
  assert.equal(mask.channel, 1)
  assert.equal(alpha.length, w * h * 4)
  assert.equal(paint.normalMap.image.width, w)
  assert.equal(paint.normalMap.image.height, h)
  let clear = 0,
    bank = 0,
    middle = 0,
    centre = 0
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const k = 4 * (x + y * w)
      for (let channel = 0; channel < 4; channel++) assert.equal(alpha[k + channel], wave[k + 3])
      if (!x || x === w - 1 || !y || y === h - 1) assert.equal(alpha[k], 0)
      if (!alpha[k]) clear++
      if (alpha[k] > 24 && alpha[k] < 166) bank++
      if (Math.abs((2 * x) / w - 1) < 0.54 && Math.abs((2 * y) / h - 1) < 0.65) {
        centre++
        if (alpha[k] > 128) middle++
      }
    }
  }
  assert.ok(clear > w * h * 0.07 && clear < w * h * 0.34)
  assert.ok(bank > w * h * 0.05)
  assert.ok(middle / centre > 0.88)
  for (const m of [mask, paint.map, paint.normalMap, paint]) m.dispose()
})

function setup() {
  const root = new T.Group()
  const mirror = wetMirrors(root, track)
  const mesh = root.getObjectByName('Nami · Traffic in water')
  const eye = new T.PerspectiveCamera(52, 16 / 9, 0.12, 720)
  const chase = chaseCamera(eye, new T.Vector3())
  const race = createRace([{ id: 'racer', model: 'pack', color: '#ffcc12' }], 'nami')
  const me = race.cars[0]
  const draw = (cars = race.cars) => {
    chase.aim(track, me, 1 / 60, 2, 330, false, 'chase')
    mirror(2, eye, me, 1, cars)
  }
  return { mesh, race, me, draw }
}

test('undertrays and lights in the water follow the driver and disappear on a dry road', () => {
  const { mesh, me, draw } = setup()
  Object.assign(me, { s: 310, x: 2, v: 18, route: 0, yaw: 0 })
  draw([me])
  assert.equal(mesh.visible, true)
  const { position, color, uv1 } = mesh.geometry.attributes
  const n = mesh.geometry.drawRange.count
  const points = position.array.slice(0, n * 3)
  assert.ok(n > 32)
  assert.equal(uv1.count, position.count)
  const brightest = () => Math.max(...color.array.subarray(0, n * 3))
  const normal = brightest()
  me.braking = true
  draw([me])
  assert.ok(brightest() > normal)
  me.braking = false
  me.yaw = 0.19
  draw([me])
  assert.notDeepEqual(position.array.subarray(0, n * 3), points)
  me.phase = 1
  draw([me])
  assert.equal(mesh.visible, false)
  me.phase = 0
  draw([])
  assert.equal(mesh.visible, false)
  me.s = 245
  draw([me])
  assert.equal(mesh.visible, false)
  me.s = 310
  me.route = 1
  draw([me])
  assert.equal(mesh.visible, false)
})

test('eight close cars stay inside the mirror buffer through all standing water', () => {
  const { mesh, me, race, draw } = setup()
  const g = mesh.geometry
  const ids = race.cars.map(c => c.id)
  let peak = 0
  for (const patch of track.dirt) {
    let active = 0
    for (let i = -24; i <= 12; i++) {
      for (const [j, c] of race.cars.entries())
        Object.assign(c, {
          s: patch.s + i + 4.2 * j,
          x: patch.x + 0.47 * ((j % 3) - 1),
          yaw: 0.26 * Math.sin(j + i / 6),
          route: 0,
          v: 43,
          lift: j === 3 ? 0.57 : 0,
          boosting: j % 3 === 0
        })
      draw()
      if (!mesh.visible) continue
      active++
      const n = g.drawRange.count
      assert.equal(n % 3, 0)
      peak = Math.max(peak, n)
      for (const a of Object.values(g.attributes)) {
        assert.ok(a.count >= n)
        assert.equal(a.updateRanges[0].count, n * a.itemSize)
        for (let k = 0; k < n * a.itemSize; k++) assert.ok(Number.isFinite(a.array[k]))
      }
      const map = g.attributes.uv1
      for (let j = 0; j < n; j++) {
        assert.ok(Math.abs(map.getY(j) - 0.5) <= 0.501)
        assert.ok(Math.abs(map.getX(j) - 0.5) <= 0.5 + 0.09 / (pool.half * 2))
      }
    }
    assert.ok(active > 17)
  }
  assert.ok(peak < g.attributes.position.count * 0.9)
  assert.deepEqual(
    race.cars.map(c => c.id),
    ids
  )
})

test('at the same distance the wet film stays more continuous along wheel travel than across the lane', () => {
  const grain = wetGrain()
  const { data, width, height } = grain.image
  // One 18 × 9 m tile. Compare water coverage about 42 cm away.
  const step = Math.round((width * 0.42) / 18)
  assert.equal(width, 2 * height)
  let along = 0,
    across = 0
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const water = data[(y * width + x) * 4]
      along += Math.abs(water - data[(((y + step) % height) * width + x) * 4])
      across += Math.abs(water - data[(y * width + ((x + step) % width)) * 4])
    }
  }
  assert.ok(across > along * 1.1)
  grain.dispose()
})
