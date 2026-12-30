import test from 'node:test'
import assert from 'node:assert/strict'
import { MeshStandardMaterial } from 'three'
import { setEnvironment } from '../client/stage.js'
import { localProbe, roadLight } from '../client/road-light.js'

const stride = 384,
  pixels = stride * 128 * 4
const cube = () => {
  const data = new Uint8Array(pixels * 2)
  data.fill(255, pixels)
  return localProbe(data, 200)
}
test('road light blends adjacent stations in linear light and crosses the line continuously', () => {
  const { texture, update } = cube()
  assert.equal(texture.isPMREMTexture, true)
  const sample = distance => {
    update(distance)
    return texture.image[1].mipmaps[0].data[0]
  }
  assert.equal(sample(0), 0)
  assert.equal(sample(50), 188)
  assert.equal(sample(100), 255)
  assert.equal(sample(150), 188)
  assert.equal(sample(200), 0)
  assert.equal(sample(-50), 188)
  const version = texture.version
  assert.equal(update(-50.1), false)
  assert.equal(texture.version, version)
  assert.equal(texture.image.length, 6)
  for (const face of texture.image) {
    assert.deepEqual(
      face.mipmaps.map(m => m.width),
      [64, 32, 16, 8]
    )
    for (const { data } of face.mipmaps) assert.ok(data.every(c => c === 188))
  }
  assert.throws(() => localProbe(new Uint8Array(7), 100))
})

test('an unaligned atlas preserves all four colour channels in both directions', () => {
  const input = new Uint8Array(2 * pixels + 7).subarray(3, 3 + 2 * pixels)
  input.set([12, 92, 207, 16])
  input.set([219, 60, 2, 171], pixels)
  const { texture, update } = localProbe(input, 128)
  function first(distance) {
    update(distance)
    return [...texture.image[0].mipmaps[0].data.subarray(0, 4)]
  }
  assert.deepEqual(first(0), [12, 92, 207, 16])
  assert.deepEqual(first(64), [219, 60, 2, 171])
  const near = first(13)
  assert.deepEqual(first(-13), near)
  assert.ok(near[3] > 16 && near[3] < first(51)[3])
})

test('the cubemap atlas preserves six face offsets and each roughness level', () => {
  const data = new Uint8Array(pixels * 2)
  for (let f = 0; f < 6; f++) {
    let y = 0
    for (let w = 64; w >= 8; w >>= 1) {
      for (let i = 0; i < w; i++) {
        const k = 4 * ((y + i) * stride + f * w)
        data.fill(f * 28 + w, k, k + 4 * w)
      }
      y += w
    }
  }
  const { texture, update } = localProbe(data, 700)
  update(0)
  for (const [f, face] of texture.image.entries()) {
    for (const { width, data } of face.mipmaps) assert.ok(data.every(c => c === f * 28 + width))
  }
})
test('an older asset cannot replace the lighting of the selected track', async () => {
  const waiting = new Map()
  let refreshed = 0
  const lights = roadLight(
    () => refreshed++,
    track => new Promise((resolve, reject) => waiting.set(track.id, { resolve, reject }))
  )
  const old = lights.select({ id: 'nami' })
  const latest = lights.select({ id: 'lido' })
  const day = cube(),
    night = cube()
  let released = 0
  for (const p of [day, night]) p.texture.addEventListener('dispose', () => released++)
  waiting.get('lido').resolve(day)
  await latest
  waiting.get('nami').resolve(night)
  await old
  assert.equal(refreshed, 1)
  assert.equal(released, 1)
  const m = new MeshStandardMaterial({ envMapIntensity: 1.34 })
  const car = { userData: { polished: [m] } }
  lights.update(car, 150)
  assert.equal(m.envMap, day.texture)
  assert.ok(m.envMapIntensity > 1.34)
  const other = lights.select({ id: 'caldera' })
  waiting.get('caldera').reject(new Error('Unavailable'))
  await other
  lights.update([car], 2)
  assert.equal(released, 2)
  assert.equal(m.envMap, null)
  assert.equal(m.envMapIntensity, 1.34)
})

test('studio light replaces the moving street probe and releases it on exit', async () => {
  const street = cube(),
    room = cube()
  const lights = roadLight(
    () => {},
    async () => street
  )
  await lights.select({ id: 'nami' })
  const paint = new MeshStandardMaterial({ envMapIntensity: 1.11 })
  const car = { userData: { polished: [paint] } }
  lights.update(car, 7)
  const level = paint.envMapIntensity,
    version = street.texture.version
  lights.update(car, 9, room.texture)
  assert.equal(paint.envMap, room.texture)
  assert.notEqual(paint.envMapIntensity, level)
  assert.equal(street.texture.version, version)
  lights.update(car, 13)
  assert.equal(paint.envMap, street.texture)
  assert.equal(paint.envMapIntensity, level)
  assert.ok(street.texture.version > version)
})

test('the opaque sampler agrees with the sRGB transfer function at every weight', () => {
  const input = new Uint8ClampedArray(pixels * 2)
  for (let i = 0; i < 256; i++) {
    const offset = (Math.floor(i / 64) * stride + (i % 64)) * 4
    input.set([i, 255 - i, i ^ 157, 255], offset)
    input.set([255 - i, i, i ^ 39, 255], pixels + offset)
  }
  const colors = Array.from({ length: 256 }, (_, i) => {
    const x = i / 255
    return Math.round((x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4) * 4095)
  })
  const encode = x => Math.round(255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055))
  const { update, texture } = localProbe(input, 128, true)
  for (let weight = 0; weight <= 64; weight++) {
    update(weight)
    const actual = texture.image[0].mipmaps[0].data
    for (let i = 0; i < 256; i++) {
      const target = (Math.floor(i / 64) * stride + (i % 64)) * 4
      for (let c = 0; c < 4; c++) {
        const k = target + c
        const v = Math.round((colors[input[k]] * (64 - weight) + colors[input[pixels + k]] * weight) / 64)
        assert.equal(actual[i * 4 + c], c === 3 ? 255 : encode(v / 4095))
      }
    }
  }
})

test('a late road probe stays out of the workshop and takes over on return', () => {
  const workshop = {},
    panorama = {},
    probe = {}
  const scene = { environment: workshop }
  const tiles = ['Wet asphalt', 'Standing water', 'Asphalt', 'Road deck', 'Rail'].map(name => ({
    material: new MeshStandardMaterial({ name })
  }))
  const group = { visible: false, children: tiles, environment: panorama, probe }
  setEnvironment(scene, group)
  assert.equal(scene.environment, workshop)
  for (const t of tiles.slice(0, 4)) assert.equal(t.material.envMap, probe)
  assert.equal(tiles[4].material.envMap, null)
  const shader = tiles[0].material.version
  group.visible = true
  setEnvironment(scene, group)
  assert.equal(scene.environment, probe)
  assert.equal(tiles[0].material.version, shader)
  delete group.probe
  setEnvironment(scene, group)
  assert.equal(scene.environment, panorama)
  assert.equal(tiles[1].material.envMap, panorama)
})

test('Bellfort paint catches the window light inside both portals and stays continuous across laps', () => {
  const count = 29
  const length = 4069.5
  const data = new Uint8Array(pixels * count)
  for (let i = 0; i < count; i++) data.fill(i * 8, i * pixels, (i + 1) * pixels)
  const probe = localProbe(data, length, true, 'vale')
  const sample = s => {
    probe.update(s)
    return probe.texture.image[0].mipmaps[0].data[0]
  }
  for (const [index, s] of [3574, 3590, 3650, 3704, 3718].entries()) {
    assert.equal(sample(s), (22 + index) * 8)
    assert.equal(sample(s + length), sample(s))
    assert.equal(sample(s - length), sample(s))
  }
  assert.ok(sample(3630) > sample(3590) && sample(3630) < sample(3650))
  assert.equal(sample(0), sample(length))
})
