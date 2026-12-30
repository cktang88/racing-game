import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { ribbons } from '../client/ribbons.js'

function track(sections = [[0, 100]], sample = s => ({ x: 0, y: 0, z: -s, heading: 0 })) {
  const scene = new T.Group()
  const material = new T.MeshBasicMaterial()
  const { strip, flush } = ribbons(scene, { length: 100, cuts: [], sample })
  for (const [a, b] of sections) strip(material, -8, 8, 0, 0, a, b, 1, 1, 0, true)
  flush()
  const view = new T.PerspectiveCamera(60, 16 / 9, 0.12, 720)
  view.position.set(0, 3, 0)
  const deck = scene.userData.deckOcclusion
  const project = (s = 4) => {
    deck.update(view, s)
    return deck.forView(view)
  }
  return { scene, material, view, deck, project }
}

const box = (x, y, z, radius = 0.1) => new T.Box3().setFromCenterAndSize(
  new T.Vector3(x, y, z), new T.Vector3().setScalar(radius * 2)
)

test('only a complete box behind the solid road can be skipped', () => {
  const { project } = track()
  const hidden = project()
  assert.ok(hidden(box(0, -8, -38)))
  assert.ok(!hidden(box(35, -8, -38)), 'past the edge')
  assert.ok(!hidden(box(0, -1, -38, 2)), 'emerges through the road')
  assert.ok(!hidden(box(0, 0, -6)), 'the deck cannot hide itself')
  assert.ok(!hidden(box(0, 1, -6)), 'above the deck')
  assert.ok(!hidden(box(0, -6, 1)), 'behind the eye')
  assert.ok(project(104)(box(0, -8, -38)), 'later lap')
  assert.ok(project(-2)(box(0, -8, -38)), 'finish wrap')
})

test('separate strips leave open gaps even in the same draw', () => {
  const { project, scene } = track([[0, 10], [22, 98]])
  const hidden = project()
  assert.equal(scene.children.length, 1)
  assert.ok(hidden(box(0, -15, -36)))
  assert.ok(!hidden(box(0, -5, -40)), 'ray meets the gap at 15 m')
})

test('compaction restores hidden cells before the next unmasked draw', () => {
  const { scene, project, view } = track()
  const geo = new T.BoxGeometry(2, 2, 2, 5, 5, 5).translate(0, -6, -32)
  const mesh = new T.Mesh(geo, new T.MeshBasicMaterial())
  const full = geo.index.array.slice()
  scene.userData.registerRoad(mesh, [full.length / 2, full.length])
  for (const station of [0, null, 30, 0, null]) {
    project(station)
    scene.userData.cullRoad(view, false, 0.5)
    assert.equal(mesh.visible, station !== 0)
    assert.equal(geo.drawRange.count, mesh.visible ? full.length : 0)
    if (mesh.visible) assert.deepEqual(geo.index.array, full)
  }
})

test('camera cuts and non-solid materials reset the previous footprint', () => {
  const { project, view, deck, material } = track()
  assert.ok(project())
  assert.equal(deck.forView(view.clone()), null)
  view.position.x = 8
  view.updateMatrixWorld()
  assert.equal(deck.forView(view), null)
  view.position.x = 0
  assert.equal(project(null), null)
  for (const option of ['transparent', 'wireframe', 'alphaTest', 'displacementMap', 'depthWrite', 'colorWrite']) {
    const original = material[option]
    material[option] = !original
    assert.equal(project(), null, option)
    material[option] = original
  }
  assert.ok(project())
  view.rotation.y = Math.PI
  assert.equal(project(), null)
  view.rotation.y = 0
  view.position.y = -3
  assert.equal(project(), null)
  deck.update(new T.OrthographicCamera(), 4)
  assert.equal(deck.forView(view), null)
})

test('a bend with a crest hides only points covered by actual road triangles', () => {
  const { scene, project, view } = track([[0, 75]], s => ({
    x: s * s / 230, y: 2 * Math.sin(s / 15), z: -s, heading: Math.atan(s / 115)
  }))
  const ray = new T.Raycaster()
  let n = 0
  for (const x of [-5, 0, 5]) {
    view.position.set(x, 5, 0)
    view.lookAt(1, 2, -16)
    const hidden = project()
    scene.userData.cullRoad(view, false, 0.5)
    for (let z = -80; z <= -10; z += 10) {
      for (let i = -44; i <= 44; i += 4) for (let j = -22; j < 6; j += 3) {
        const bounds = box(i, j, z, 0.5)
        if (!hidden(bounds)) continue
        n++
        for (const p of [bounds.min, bounds.max, new T.Vector3(i, j, z)]) {
          ray.set(view.position, p.clone().sub(view.position).normalize())
          ray.far = p.distanceTo(view.position)
          assert.ok(ray.intersectObject(scene).length > 0, 'missing deck before ' + p.toArray())
        }
      }
    }
  }
  assert.ok(n > 100, 'exercise a range of hidden boxes')
})
