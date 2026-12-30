import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { TRACKS, CUT_WIDTH } from '../shared/track.js'
import { addDelta, addDeltaSteps } from '../client/delta.js'
import { seasideMaterials } from '../client/lido-materials.js'

const track = TRACKS.delta

test('only the coastal course requests cliffs, surf and the fishing village', t => {
  const files = new Set()
  t.mock.method(T.TextureLoader.prototype, 'load', url => {
    files.add(url)
    return new T.Texture()
  })
  const coastal = ['surf', 'villaggio']
  for (const bed of ['01', '04']) {
    for (const layer of ['stone', 'arm', 'depth', 'relief']) coastal.push(layer + bed)
  }
  for (const software of [true, false]) {
    files.clear()
    const rome = addDeltaSteps(new T.Group(), track, software)
    rome.next()
    rome.return()
    assert.ok(files.has('/spire/redwood.webp') && files.has('/lido/ashlar.webp'))
    for (const key of coastal) assert.ok(!files.has('/lido/' + key + '.webp'), key)
    files.clear()
    const lido = seasideMaterials(new T.Group(), software)
    assert.ok(lido.surf.map && lido.islet.displacementMap && lido.walls.map)
    for (const key of coastal) assert.ok(files.has('/lido/' + key + '.webp'), key)
  }
})

test('Via Imperia crosses fifty metres above the Circus floor', () => {
  const lower = track.sample(160)
  const upper = track.sample(2108.8)
  assert.ok(Math.hypot(lower.x - upper.x, lower.z - upper.z) < 0.2)
  assert.ok(upper.y - lower.y > 50)
  assert.ok(Math.abs(Math.cos(upper.heading - lower.heading)) < 0.1)
})

test('Via Imperia keeps the race line, shortcuts and landmark sightlines clear', t => {
  t.mock.method(T.TextureLoader.prototype, 'load', () => new T.Texture())
  const group = new T.Group()
  const update = addDelta(group, track, true)
  const ray = new T.Raycaster()
  const up = new T.Vector3(0, 1, 0)
  const origin = new T.Vector3()
  const solid = group.children.filter(mesh => /ashlar|masonry|painted|trim|roof|grass|bark/.test(mesh.name))
  assert.ok(solid.some(m => m.name.includes('painted')))
  // The countryside spans kilometres. Keep the old terrain samples and
  // texture coordinates without an individual draw per 96 m plot.
  const fields = solid.filter(m => m.name.includes('grass') && m.userData.range >= 720)
  assert.ok(fields.length > 0 && fields.length <= 64)
  assert.ok(fields.every(m => m.geometry.index.array instanceof Uint16Array))
  for (const mesh of solid) mesh.geometry.computeBoundingBox()
  // On the descent each level cap must reach the underside uphill
  // and stay below the pavement downhill.
  const caps = solid.filter(m => m.name.includes('ashlar'))
  const walls = caps.filter(m => !m.userData.range)
  assert.ok(walls.length && walls.every(m => !m.material.transparent && m.renderOrder === 1))
  assert.ok(fields.every(m => m.renderOrder > 1 && m.renderOrder < 5), 'fill fields between walls and sky')
  const down = new T.Vector3(0, -1, 0)
  for (const [first, last] of [[2324, 2524], [2884, 3064]]) {
    for (let s = first; s <= last; s += 20) {
      for (const [ds, x] of [[0, 0], [-2.65, 8.8], [2.65, -8.8], [-2.65, -8.8], [2.65, 8.8]]) {
        const p = track.sample(s + ds, x)
        ray.set(origin.set(p.x, p.y + 0.1, p.z), down)
        ray.far = 0.1 + 1.17
        const stone = caps.filter(m => ray.ray.intersectsBox(m.geometry.boundingBox))
        const hit = ray.intersectObjects(stone, false)[0]
        assert.ok(hit && hit.point.y < p.y, 'pier cap at ' + s + 'm, offset ' + ds + ', lane ' + x)
      }
    }
  }
  function clear(s, x, cut) {
    const p = track.sample(s, x, cut?.route)
    ray.set(origin.set(p.x, p.y + 0.15, p.z), up)
    ray.far = 6.85
    const nearby = solid.filter(m => m.geometry.boundingBox.distanceToPoint(origin) < 7)
    const hit = ray.intersectObjects(nearby, false)[0]
    assert.ok(
      !hit,
      (cut?.name ?? 'main') + ' at ' + s + ', ' + x + ' hit ' + hit?.object.name + ' y=' + hit?.point.y
    )
  }
  for (const cut of track.cuts) {
    for (let s = cut.start; s < cut.end; s += 5)
      for (const x of [0, CUT_WIDTH - 0.5, 0.5 - CUT_WIDTH]) clear(s, x, cut)
  }
  for (let s = 0; s < track.length; s += 9) {
    clear(s, 0)
    for (const side of [-1, 1]) clear(s, side * (track.edge(s, side) - 0.9))
  }
  // Trackside pines can cover a shortcut sign from a distance even
  // while leaving ample clearance for a driver underneath the crown.
  const trees = group.children.filter(m => /leaf|bark|windbreak/.test(m.name))
  const ridge = trees.filter(m => m.name.includes('windbreak'))
  const triangles = ridge.reduce((n, m) => n + m.geometry.index.count / 3, 0)
  assert.ok(triangles > 0 && triangles < 3000)
  assert.ok(ridge.every(m => !m.castShadow && m.material === trees.find(t => t.name.includes('leaf')).material))
  for (const cut of track.cuts) {
    const sign = cut.start - 41
    const p = track.sample(sign, 6.6 * cut.side)
    const centre = new T.Vector3(p.x, p.y + 6.9, p.z)
    for (let distance = 20; distance <= 130; distance += 5) {
      const q = track.sample(sign - distance)
      origin.set(q.x, q.y + 3.6, q.z)
      ray.set(origin, centre.clone().sub(origin).normalize())
      ray.far = centre.distanceTo(origin)
      const nearby = trees.filter(m => ray.ray.intersectsBox(m.geometry.boundingBox))
      assert.equal(ray.intersectObjects(nearby, false).length, 0, cut.name + ' obscured at ' + distance)
    }
  }
  const channel = group.children.filter(m => m.name.includes('stream'))
  const tiber = channel[0]
  const waterFaces = channel.reduce((sum, m) => sum + m.geometry.index.count / 3, 0)
  assert.ok(waterFaces < 2500)
  for (const [x, z, width] of [[118, -513, 36], [247, -286, 40], [463, -214, 39], [629, -271, 43]]) {
    for (const side of [-1, 0, 1]) {
      ray.set(origin.set(x, 2, z + side * width), down)
      ray.far = 3
      const water = ray.intersectObjects(channel, false)[0]
      assert.ok(water && Math.abs(water.point.y - 0.24) < 0.001, 'river reaches both banks at ' + x)
    }
  }
  update(3, 1 / 60, null)
  assert.ok(tiber.material.normalMap.offset.x > 0)

  // Look across the valley from the return straight. The roof, column
  // and podium must all survive distance culling, even on small screens.
  const driver = track.sample(5600)
  const temple = track.sample(4100, 65)
  const camera = new T.PerspectiveCamera(55, 16 / 9, 0.12, 720)
  camera.position.set(driver.x, driver.y + 4, driver.z)
  camera.lookAt(temple.x, 94, temple.z)
  update(3, 1 / 60, camera, 0.7)
  for (const y of [80, 94, 110]) {
    const target = new T.Vector3(
      temple.x + 23.52 * Math.sin(temple.heading),
      y,
      temple.z - 23.52 * Math.cos(temple.heading)
    )
    const distance = target.distanceTo(camera.position)
    ray.set(camera.position, target.sub(camera.position).normalize())
    ray.near = distance - 6
    ray.far = distance + 6
    const skyline = solid.filter(m => m.visible && ray.ray.intersectsBox(m.geometry.boundingBox))
    assert.ok(ray.intersectObjects(skyline, false).length, 'missing temple stone at y=' + y)
  }
})
