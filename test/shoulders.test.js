import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { TRACKS, HALF_WIDTH } from '../shared/track.js'
import { shoulders, shoulderWidth, onShoulder } from '../shared/surfaces.js'
import { createRace, predictCar, DT } from '../shared/sim.js'
import { makePickups } from '../shared/items.js'
import { TUNE } from '../shared/tuning.js'
import { drivingTrait } from '../shared/powers.js'
import { ribbons } from '../client/ribbons.js'
import { shoulderStrips } from '../client/road-furniture.js'
import { shoulderBed } from '../client/districts.js'
import { looseSurface } from '../client/loose-surface.js'

test('loose aggregate feathers inward on either side without stretching the diffuse scan', () => {
  for (const track of [TRACKS.delta, TRACKS.vale, TRACKS.caldera]) {
    const group = new T.Group()
    const { strip, flush } = ribbons(group, track)
    const loader = { load: () => new T.Texture() }
    looseSurface(group, track, false, loader, (mat, w, h) => shoulderStrips(track, strip, mat, w, h))
    flush()
    const bank = group.children.find(m => m.material.name === 'Loose shoulder')
    assert.ok(bank.material.transparent && !bank.material.depthWrite)
    assert.equal(bank.material.alphaMap.channel, 1)
    const { color, uv, uv1, position } = bank.geometry.attributes
    assert.equal(color.count, uv.count)
    assert.equal(uv1.count, uv.count)
    for (let i = 0; i < uv.count; i += 7) {
      assert.equal(uv1.getX(i) + uv1.getX(i + 6), 1)
      assert.ok(uv.getX(i + 6) > uv.getX(i))
      const metres = Math.hypot(
        position.getX(i + 6) - position.getX(i),
        position.getZ(i + 6) - position.getZ(i)
      )
      const repeats = (uv.getX(i + 6) - uv.getX(i)) * bank.material.map.repeat.x
      // Even at the taper, every metre samples one third of the scan.
      assert.ok(Math.abs(repeats * 3 - metres) < 0.002)
    }
  }
})

test('the grove and cove banks carry local scans and turn the loose edge toward traffic', () => {
  for (const [track, name] of [[TRACKS.spire, 'forest'], [TRACKS.lido, 'beach']]) {
    const surface = new T.MeshStandardMaterial()
    surface.userData.deck = name
    surface.wearMap = new T.Texture()
    let seen = 0
    const capture = (mat, left, right, low, high, start, end, repeats, step, route, road, panel) => {
      if (!road) return
      const span = shoulders[track.id].find(([s]) => s === start)
      assert.equal(shoulderBed(track, span), name)
      assert.equal(mat.userData.deck, name)
      assert.equal(mat.wearMap, surface.wearMap)
      assert.equal(mat.alphaMap.channel, 1)
      const { data, width, height } = mat.alphaMap.image
      for (let i = 0; i < height; i++) {
        assert.equal(data[4 * i * width + 1], 255)
        assert.ok(data[4 * (i * width + width - 1) + 1] < 30)
      }
      assert.equal(panel[span[2] < 0 ? 1 : 0], 1)
      seen++
    }
    shoulderStrips(track, capture, new T.MeshStandardMaterial(), 6.38, 23.2, null, () => surface)
    assert.equal(seen, track.id === 'spire' ? 2 : 1)
  }
})

for (const track of Object.values(TRACKS)) {
  test(track.name + ' shoulder mesh follows the grip boundary and avoids forks', () => {
    for (const { s, x } of makePickups(track)) assert.ok(!onShoulder(track, s, x), s)
    const group = new T.Group()
    const { strip, flush } = ribbons(group, track)
    const material = new T.MeshStandardMaterial()
    shoulderStrips(track, strip, material, 6.38, 23.2)
    flush()
    assert.equal(group.children.length, 1)
    const { position, normal, uv } = group.children[0].geometry.attributes
    for (const attribute of [position, normal, uv]) assert.ok(attribute.array.every(Number.isFinite))
    let vertex = 0
    for (const span of shoulders[track.id]) {
      const [start, end, side] = span
      assert.equal(shoulderWidth(span, start), 0)
      assert.equal(shoulderWidth(span, end), 0)
      const widths = [1, 2, 3].map(k => shoulderWidth(span, start + k * (end - start) / 4))
      assert.ok(Math.max(...widths) > 4.5 && Math.max(...widths) - Math.min(...widths) > 1)
      const n = Math.ceil((end - start) / 23.2)
      for (let i = 0; i < n; i++) {
        const a = start + (end - start) * i / n
        const b = start + (end - start) * (i + 1) / n
        const steps = Math.ceil((b - a) / 0.55)
        for (let j = 0; j <= steps; j++, vertex += 7) {
          const s = a + (b - a) * (j / steps)
          const x = side * (HALF_WIDTH - shoulderWidth(span, s))
          const p = track.sample(s, x)
          const k = vertex + (side < 0 ? 6 : 0)
          assert.ok(Math.hypot(position.getX(k) - p.x, position.getZ(k) - p.z) < 0.001)
          assert.ok(!track.branch(s))
          assert.ok(!onShoulder(track, s, x - side * 0.01))
          if (Math.abs(x) < 7.8) assert.ok(onShoulder(track, s + track.length, x + side * 0.01))
        }
      }
    }
    assert.equal(vertex, position.count)
  })

  test(track.name + ' has driveable shoulders with grip and exit burst for Mudlark', () => {
    for (const [start, end, side] of shoulders[track.id]) {
      const s = (start + end) / 2
      const [normal, trail] = createRace([{ id: 'a', power: 'pack' }, { id: 'b', power: 'trail' }], track.id).cars
      for (const car of [normal, trail]) {
        car.v = 50
        for (let i = 0; i < 9; i++) {
          Object.assign(car, { s, x: side * 6.5 })
          predictCar(car, { gas: true }, DT, { obstacles: [] })
          assert.ok(car.muddy && !car.railTime)
        }
      }
      assert.ok(trail.v > normal.v, start)
      Object.assign(trail, { s, x: start === 1526 ? 3.5 : 0 })
      predictCar(trail, { gas: true }, DT, { obstacles: [] })
      assert.ok(!trail.muddy && trail.turbo >= TUNE.trail.seconds - DT, start)
    }
  })
}

test('Mudlark cannot cash out by settling against the rail or slowing in place', () => {
  for (const condition of [{ railTime: 0.3 }, { v: 20 }]) {
    const [car] = createRace([{ id: 'a', power: 'trail' }]).cars
    Object.assign(car, { v: 54, meter: 0.4, muddy: true }, condition)
    drivingTrait(car, 0, DT)
    assert.equal(car.turbo, 0)
    assert.equal(car.meter, 0)
  }
})

test('Spire mining road matches the dust and grip interval on every lap', async () => {
  const { onGravel } = await import('../shared/surfaces.js')
  const { district } = await import('../client/districts.js')
  const track = TRACKS.spire
  for (const s of [3589, 3590, 3700, 4039, 4040]) {
    const dusty = s >= 3590 && s < 4040
    assert.equal(onGravel(track, s + track.length, 0), dusty)
    assert.equal(district('spire', s, 0) === 'haul', dusty)
    assert.equal(onGravel(track, s, 1), false)
  }
  const run = power => {
    const [c] = createRace([{ id: 'a', power, model: 'pack' }], 'spire').cars
    c.v = 50
    for (let i = 0; i < 14; i++) {
      Object.assign(c, { s: 3610, x: 0 })
      predictCar(c, { gas: true }, DT, { obstacles: [] })
      assert.equal(c.muddy, false)
    }
    return c.v
  }
  assert.ok(run('trail') > run('aegis') + 2)
})
