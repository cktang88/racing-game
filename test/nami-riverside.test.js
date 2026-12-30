import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { TRACKS } from '../shared/track.js'
import { shipyard } from '../client/nami-batch.js'
import { promenade } from '../client/nami-quay.js'

const track = TRACKS.nami
function waterfront() {
  const scene = new T.Group()
  const dock = new T.MeshStandardMaterial({
    map: new T.Texture(),
    normalMap: new T.Texture(),
    roughnessMap: new T.Texture()
  })
  dock.userData.deck = 'dock'
  scene.add(new T.Mesh(new T.BufferGeometry(), dock))
  const yard = shipyard(scene, new Proxy({}, { get: () => new T.Texture() }))
  Array.from(promenade(yard, track))
  const draw = yard.finish()
  const mesh = scene.getObjectByName('Nami · quay')
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0), 0, 4)
  const depth = (s, x) => {
    const p = track.sample(s, x)
    ray.ray.origin.set(p.x, p.y + 1, p.z)
    const hit = ray.intersectObject(mesh, false)[0]
    return hit ? p.y - hit.point.y : Infinity
  }
  return { mesh, dock, depth, draw, fittings: scene.getObjectByName('Nami · Moorings steel') }
}

test('Nami joins both shopping streets and the Pier One path to the road at the local grade', () => {
  const { depth } = waterfront()
  for (const [first, last, side] of [
    [555, 617, 1],
    [616, 666, -1],
    [776, 935, -1],
    [790, 987, 1],
    [986, 1069, -1],
    [1040, 1235, 1],
    [1240, 1310, -1],
    [1373, 1590, -1],
    [1441, 1605, 1],
    [2440, 2556, 1],
    [2556, 2632, -1],
    [2645, 2745, 1],
    [2705, 2807, -1],
    [2814, 2939, 1]
  ]) {
    for (let s = first; s <= last; s += 19) {
      for (const x of [9.66, 11]) {
        const drop = depth(s, side * x)
        assert.ok(
          drop > 0.04 && drop < 1.23,
          'bad curb at ' + s + ' m, offset ' + side * x + ' m, drop ' + drop
        )
      }
    }
  }
  for (const s of [50, 128, 400, 700, 720, 1730, 1950, 2120, 2280])
    for (const sign of [-1, 1]) assert.equal(depth(s, sign * 11), Infinity, 'infilling a crossing at ' + s)
  for (const s of [1095, 1120, 1165, 1208]) assert.equal(depth(s, -11), Infinity, 'blocking Skyway at ' + s)
})

test('the working quays share a wet concrete draw, recover from culling and retain all three port scans', () => {
  const { mesh, dock, draw } = waterfront()
  for (const channel of ['map', 'roughnessMap', 'normalMap'])
    assert.equal(mesh.material[channel], dock[channel])
  const g = mesh.geometry
  const { position, normal, uv } = g.attributes
  assert.ok(position.count > 0 && position.count < 30000)
  assert.ok(g.index.array instanceof Uint16Array)
  for (const attribute of [position, normal, uv]) assert.ok(attribute.array.every(Number.isFinite))
  const indices = g.index.array.slice()
  const camera = new T.PerspectiveCamera(55, 16 / 9, 0.12, 720)
  const p = track.sample(1022)
  const q = track.sample(1044)
  camera.position.set(p.x, p.y + 2.65, p.z)
  camera.lookAt(q.x, q.y + 0.85, q.z)
  draw(2, camera)
  assert.ok(g.drawRange.count > 0 && g.drawRange.count < indices.length)
  draw(4)
  assert.deepEqual(g.index.array, indices)
})

test('only the quay fittings drop out at distance, leaving the solid waterfront visible', () => {
  const { mesh, fittings, draw } = waterfront()
  const g = fittings.geometry
  assert.ok(g.index.array instanceof Uint16Array)
  const p = track.sample(2840, 16)
  const camera = new T.PerspectiveCamera(50, 1, 0.1, 720)
  function above(distance) {
    camera.position.set(p.x, p.y + distance, p.z + 3)
    camera.lookAt(p.x, p.y, p.z)
    draw(1, camera)
  }
  above(32)
  assert.ok(fittings.visible && g.drawRange.count > 0)
  assert.ok(g.drawRange.count < g.index.count / 8)
  above(255)
  assert.equal(fittings.visible, false)
  assert.equal(mesh.visible, true)
  draw(1)
  assert.equal(g.drawRange.count, g.index.count)
})
