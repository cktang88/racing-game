import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { harbourLighting } from '../client/nami-light.js'
import { wetReflections } from '../client/wet-reflections.js'
import { wetGrain, asphaltMask } from '../client/wet-surface.js'
import { wetWeather } from '../client/wet-weather.js'
import { ribbons } from '../client/ribbons.js'
import { TRACKS, CUT_WIDTH } from '../shared/track.js'

const straight = {
  length: 512,
  local: s => s,
  gap: d => d,
  edge: () => 9,
  dirt: [],
  cuts: [],
  sample: (s, x = 0) => ({ x, y: 0, z: -s, heading: 0, pitch: 0 })
}

function view(x = 0) {
  const camera = new T.PerspectiveCamera(58, 16 / 9, 0.1, 350)
  camera.position.set(x, 3, -8)
  camera.lookAt(x, 0, -27)
  camera.updateMatrixWorld()
  return camera
}
function litSign(group) {
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute([-4, 1, -46, 4, 1, -46, 4, 8, -46, -4, 8, -46], 3))
  g.setAttribute('uv', new T.Float32BufferAttribute([0.1, 0.35, 0.4, 0.35, 0.4, 0.75, 0.1, 0.75], 2))
  g.setIndex([0, 1, 2, 0, 2, 3])
  g.computeVertexNormals()
  const sign = new T.Mesh(g, new T.MeshBasicMaterial({ map: new T.Texture() }))
  sign.name = 'Nami · signs'
  group.add(sign)
  return sign
}

test('a streetlamp warms the matching deck while retaining its painted-in shadows', () => {
  const group = new T.Group()
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute([0, 6, 0, 0, -5, 0, 18, 6, 0, 0, 6, 0], 3))
  const c = new T.Float32BufferAttribute([1, 1, 1, 1, 1, 1, 1, 1, 1, 0.5, 0.5, 0.5], 3)
  g.setAttribute('color', c)
  const asphalt = new T.MeshStandardMaterial({ name: 'Wet asphalt' })
  group.add(new T.Mesh(g, asphalt))
  const lighting = harbourLighting()
  lighting.add([0, 16, 0], 0xffb577, 1, 1, true)
  lighting.bake(group)
  assert.equal(asphalt.vertexColors, true)
  assert.ok(c.getX(0) > c.getZ(0) * 2)
  assert.equal(c.getX(1), c.getX(2))
  assert.equal(c.getX(0), c.getX(3) * 2)
  assert.equal(group.children.length, 1)
})

test('the same patches of asphalt accept glints and sign reflections on both renderers', () => {
  const road = wetGrain()
  const lamp = wetGrain(true)
  const art = asphaltMask()
  assert.equal(art.channel, 1)
  assert.deepEqual(road.repeat.toArray(), [1, 2])
  let lo = 255,
    hi = 0
  for (let i = 0; i < art.image.data.length; i += 4) {
    const a = art.image.data[i]
    if (a !== art.image.data[i + 1] || a !== lamp.image.data[i + 3] || a !== road.image.data[i + 3])
      assert.fail('coverage mismatch')
    lo = Math.min(lo, a)
    hi = Math.max(hi, a)
  }
  assert.ok(lo < 10 && hi > 245)
})

test('fine wet aggregate winds seamlessly in both directions and preserves average lamp energy', () => {
  const group = new T.Group()
  wetReflections(group, TRACKS.nami, false)
  const m = group.getObjectByName('Nami · Wet reflections').material
  const { data, width, height } = m.alphaMap.image
  const basis = (u, v) => new T.Vector2(u, v).applyMatrix3(m.alphaMap.matrix)
  const x = basis(1, 0),
    z = basis(0, 1)
  assert.equal(x.dot(z), 0)
  for (const n of [...x.toArray(), ...z.toArray()]) assert.ok(Number.isInteger(n))
  assert.ok(Math.abs(x.length() / 18 - z.length() / 9) < 0.01)
  assert.ok(m.alphaMap.generateMipmaps && x.length() * width > 1800)
  let sum = 0
  for (let i = 0; i < data.length; i += 4) {
    sum += data[i]
    assert.equal(data[i], data[i + 1])
  }
  assert.ok(Math.abs((sum / (width * height * 255)) * m.opacity - 1) < 0.01)
})

test('lamp streaks do not repeat in every lane or on the old three-metre diagonal', () => {
  const { data, width, height } = wetGrain().image
  const channel = (i, j, component) => data[4 * ((i % width) + width * (j % height)) + component] / 255
  for (const [dx, dz] of [
    [6, 0],
    [3, 1.8],
    [0, 3.6]
  ]) {
    for (const component of [1, 3]) {
      let error = 0
      for (let j = 0; j < height; j++)
        for (let i = 0; i < width; i++) {
          const value = channel(i, j, component)
          const offset = channel(
            i + Math.round((dx * width) / 18),
            j + Math.round((dz * height) / 9),
            component
          )
          error += Math.abs(value - offset)
        }
      assert.ok(error / (width * height) > 0.11)
    }
  }
})

test('wet and porous stone stay distinct after four mip levels', () => {
  const { data, width, height } = wetGrain().image
  const block = 16
  const samples = (width * height) / block ** 2
  let wet = 0,
    dry = 0,
    gloss = 0,
    matte = 0
  for (let y = 0; y < height; y += block)
    for (let x = 0; x < width; x += block) {
      let roughness = 0,
        glint = 0
      for (let i = y; i < y + block; i++)
        for (let j = x; j < x + block; j++) {
          const k = 4 * (i * width + j)
          roughness += data[k + 1]
          glint += data[k + 3]
        }
      roughness /= block ** 2 * 255
      if (roughness < 0.42) {
        wet++
        gloss += glint
      } else if (roughness > 0.68) {
        dry++
        matte += glint
      }
    }
  // Wet patches catch the lamps. Keep both kinds large enough to read
  // on the approach, but leave a range of intermediate roughnesses.
  assert.ok(wet > 0.12 * samples && dry > 0.12 * samples)
  assert.ok(wet + dry < 0.85 * samples)
  assert.ok(gloss / wet > 2 * (matte / dry))
})

test('a reflected shop sign follows the eye, stays in its atlas tile and releases stale geometry', () => {
  const group = new T.Group()
  const wet = wetReflections(group, straight, false)
  const panel = litSign(group)
  let offset
  for (const x of [0, 3]) {
    wet.update(view(x), { cars: [] }, { s: 15 }, 1)
    const mesh = group.getObjectByName('Nami · Neon on asphalt')
    assert.equal(mesh.material.map, panel.material.map)
    assert.equal(mesh.visible, true)
    const {
      index,
      attributes: { position, uv, color },
      drawRange
    } = mesh.geometry
    assert.ok(drawRange.count > 6 && drawRange.count % 6 === 0)
    const count = position.updateRanges[0].count / 3
    assert.ok(count < position.count)
    assert.equal(index.updateRanges[0].count, drawRange.count)
    let cx = 0
    for (let i = 0; i < count; i++) {
      const z = -position.getZ(i)
      // A lamp 38 m from the eye reflects 38 * 3 / (3 + height) m ahead.
      assert.ok(z >= 8 + (38 * 3) / 11 - 1e-4 && z <= 8 + (38 * 3) / 4 + 1e-4)
      assert.ok(uv.getX(i) > 0.099 && uv.getX(i) < 0.401 && uv.getY(i) > 0.349 && uv.getY(i) < 0.751)
      assert.ok(color.getW(i) >= 0 && color.getW(i) <= 1)
      cx += position.getX(i)
    }
    if (x === 0) offset = cx / count
    else assert.ok(cx / count > offset + 0.6)
    wet.update(null, null, null)
    assert.equal(mesh.visible, false)
  }
})

test('dipped beams turn into a drift and leave the pavement during a jump', () => {
  const group = new T.Group()
  const wet = wetReflections(group, straight, false)
  const car = { s: 15, x: 0, route: 0, model: 'pack' }
  function direction(yaw, air) {
    Object.assign(car, { yaw, air })
    wet.update(view(), { cars: [car] }, car, 1)
    const { position, color } = group.getObjectByName('Nami · Wet reflections').geometry.attributes
    let sum = 0,
      light = 0
    for (let i = 0; i < position.updateRanges[0].count / 3; i++) {
      if (color.getZ(i) < 0.9) continue
      sum += position.getX(i) * color.getW(i)
      light += color.getW(i)
    }
    return light ? sum / light : null
  }
  assert.ok(direction(0.19, 0) > 0.7)
  assert.ok(direction(-0.19, 0) < -0.7)
  assert.equal(direction(0, 1), null)
})

test('light strips use the paved lane on both shortcuts, including the offset scan', () => {
  const track = TRACKS.nami
  const group = new T.Group()
  const wet = wetReflections(group, track, false)
  const camera = view()
  for (const cut of track.cuts) {
    const s = (cut.start + cut.end) / 2
    const driver = { s, x: 0, route: cut.route, model: 'flow' }
    const p = track.sample(s, 0, cut.route)
    const eye = track.sample(s - 8, 0, cut.route)
    camera.position.set(eye.x, eye.y + 3, eye.z)
    camera.lookAt(p.x, p.y, p.z)
    camera.updateMatrixWorld()
    wet.update(camera, { cars: [driver] }, driver, 1)
    const { position, uv } = group.getObjectByName('Nami · Wet reflections').geometry.attributes
    const scene = new T.Group()
    const deck = ribbons(scene, track)
    deck.strip(
      new T.MeshStandardMaterial(),
      -CUT_WIDTH,
      CUT_WIDTH,
      0,
      0,
      cut.start,
      cut.end,
      1,
      0.5,
      cut.route,
      true
    )
    deck.flush()
    const pavement = scene.children[0].geometry.attributes
    let inspected = 0
    for (let i = 0; i < position.updateRanges[0].count / 3; i++) {
      const wx = position.getX(i),
        wz = position.getZ(i)
      if (Math.hypot(wx - p.x, wz - p.z) > 9) continue
      // Locate the cross-section in physical space before comparing UVs.
      // A single film spans the deck. The shortcut takes its outer lane.
      for (let j = 0; j < pavement.position.count; j += 7) {
        const a = pavement.position.getX(j),
          b = pavement.position.getZ(j)
        const u = pavement.position.getX(j + 6) - a,
          v = pavement.position.getZ(j + 6) - b
        const t = ((wx - a) * u + (wz - b) * v) / (u * u + v * v)
        if (t < 0 || t > 1 || Math.hypot(a + t * u - wx, b + t * v - wz) > 0.001) continue
        const left = pavement.uv.getX(j),
          right = pavement.uv.getX(j + 6)
        assert.ok(Math.abs(uv.getX(i) - (left + t * (right - left))) < 0.0001)
        assert.ok(Math.abs(uv.getY(i) - 2 * pavement.uv.getY(j)) < 0.0001)
        inspected++
        break
      }
    }
    assert.ok(inspected > 0)
  }
})

test('rain spray catches boost light, then stops emitting at takeoff', () => {
  const group = new T.Group()
  const rain = wetWeather(group, straight, false)
  const car = { v: 44, s: 15, x: 0, chassis: 'six' }
  const mesh = group.getObjectByName('Nami · Rain and spray')
  function tint() {
    rain.update(1.7, view(), { cars: [car] }, car, 1)
    const c = mesh.geometry.attributes.color
    let sum = 0
    for (let i = 0; i < c.updateRanges[0].count / 4; i++) sum += c.getZ(i) - c.getX(i)
    return sum
  }
  assert.ok(tint() < 0)
  car.boosting = true
  assert.ok(tint() > 0)
  car.air = 1
  assert.equal(tint(), 0)
})

test('spray spreads down the path of travel when the tail steps out', () => {
  const group = new T.Group()
  const rain = wetWeather(group, straight, false)
  const c = { v: 52, s: 15, x: 0, yaw: 0, chassis: 'street' }
  const mesh = group.getObjectByName('Nami · Rain and spray')
  // Tile 2 is the continuous wake behind both wheels, independent of the
  // streaks, droplets and individual rain impacts in the same draw.
  function wake(vx, braking = false) {
    Object.assign(c, { vx, braking })
    rain.update(1.7, view(), { cars: [c] }, c, 1)
    const { position, color, uv } = mesh.geometry.attributes
    let alpha = 0,
      lateral = 0
    for (let i = 0; i < (mesh.geometry.drawRange.count / 6) * 4; i += 4) {
      if (uv.getX(i) > 0.5 || uv.getY(i) < 0.5) continue
      const a = color.getW(i)
      alpha += a
      lateral += (a * (position.getX(i) + position.getX(i + 2))) / 2
    }
    return { alpha, x: lateral / alpha }
  }
  const straightLine = wake(0)
  const right = wake(13)
  const left = wake(-13)
  assert.ok(right.x < straightLine.x - 0.15)
  assert.ok(left.x > straightLine.x + 0.15)
  assert.ok(right.alpha > straightLine.alpha)
  assert.ok(wake(0, true).alpha > straightLine.alpha)
})
