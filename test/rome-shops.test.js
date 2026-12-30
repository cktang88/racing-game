import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { finishBuild } from '../client/build-steps.js'
import { streetFrame } from '../client/doorsteps.js'
import { readGallery } from '../client/gallery-data.js'
import { insulaPlot, portico, shopGoods } from '../client/insula.js'
import { frame } from '../client/lido-batch.js'
import { shopPeople, shopPlaces } from '../client/rome-shops.js'

const bytes = readFileSync(new URL('../public/people/gallery.bin', import.meta.url))
const cast = readGallery(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength))
const track = { gap: d => d - 6000 * Math.round(d / 6000) }

function street(software = false) {
  const group = new T.Group()
  const material = new T.MeshLambertMaterial({ map: new T.Texture() })
  const galleries = [{}]
  let loaded = false
  group.userData.fillBystanders = function* (actors, linen, stands) {
    assert.equal(actors, cast)
    assert.equal(linen, material)
    assert.equal(stands, galleries)
    loaded = true
    yield
  }
  const shops = Array.from({ length: 14 }, (_, i) => {
    const side = i < 7 ? 1 : -1
    const w = side > 0 ? 5.8 : 8.8
    const front = 8.5
    const station = 300 * i
    const yaw = 0.54 * i
    const f = streetFrame([station, 0, 0], yaw, (x, z) => 0.02 * x - 0.12 * z, w + 0.5, front + 0.765, 0.1)
    const plot = { ...insulaPlot(336, i, 1, station), side }
    return { plot, f, station, yaw, w, front, span: w / 15 }
  })
  // Include a narrower competing site within one camera range of the
  // first one. The same actors cannot be borrowed while still in sight.
  const next = { ...shops[0], station: 34, f: frame([34, 0, 0], 0), span: 0.12 }
  const shade = []
  const places = shopPlaces({
    face(points, _, kind) {
      assert.equal(kind, 'ground')
      shade.push(new T.Box3().setFromPoints(points.map(p => new T.Vector3(...p))))
    }
  }, [next, ...shops])
  const update = shopPeople(group, places, track, software)
  const build = group.userData.fillBystanders(cast, material, galleries)
  assert.equal(build.next().done, false)
  assert.ok(loaded)
  assert.equal(group.userData.fillBystanders, undefined)
  const camera = new T.PerspectiveCamera(70, 2, 0.1, 300)
  function show(shop, time, scale = 1, d = 5, driver = { s: shop.station - 8 }) {
    const { f, front } = shop
    camera.position.set(...f(0, 1.65, front + d))
    camera.lookAt(...f(0, 1, front + (d < 0 ? -20 : 0)))
    camera.updateMatrixWorld()
    const frustum = new T.Frustum().setFromProjectionMatrix(
      new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    )
    update(time, camera, frustum, scale, driver)
    group.updateMatrixWorld()
    const live = group.children.filter(m => m.visible)
    assert.ok(live.length <= 1)
    return live[0]
  }
  return { group, build, show, shops, places, shade, material }
}

test('Via reuses its gallery cast across porches and restores their gestures after a seek', () => {
  const { group, build, show, shops, places, material } = street()
  const house = shops.find(shop => shop.plot.trade === 'house')
  assert.equal(show(house, 1), undefined)
  finishBuild(build)
  assert.equal(group.children.length, 7)
  assert.ok([...places.values()].every(sites => sites.length === 2))
  material.map.userData.wardrobePending = 1
  assert.equal(show(house, 1), undefined)
  material.map.userData.wardrobePending = 0
  const mesh = show(house, 2)
  assert.equal(mesh.material, material)
  const near = mesh.morphTargetInfluences.slice()
  show(house, 2, 1, 5, { s: house.station - 300 })
  assert.ok(mesh.morphTargetInfluences.slice(2).every(value => value === 0))
  assert.notDeepEqual(mesh.morphTargetInfluences, near)
  show(house, 3, 1, 5, null)
  const calm = mesh.morphTargetInfluences.slice()
  show(house, 27, 1, 5, null)
  assert.deepEqual(mesh.morphTargetInfluences, calm)
  assert.equal(show(shops[shops.indexOf(house) + 7], 37), mesh)
  assert.equal(show(house, 2), mesh)
  assert.deepEqual(mesh.morphTargetInfluences, near)
  show(house, 2, 1, 5, { s: house.station - 8 + 6000 })
  assert.ok(mesh.morphTargetInfluences.every((v, i) => Math.abs(near[i] - v) < 1e-10))
  assert.equal(show(house, 2, 1, -5), undefined)
  assert.equal(show(house, 2, 1, 80), undefined)
  assert.equal(show(house, 2, 1, 60), mesh)
  assert.equal(show(house, 2, 0.7, 60), undefined)
})

test('compact scenery limits each active group to a single draw and keeps its shoes on the paving', () => {
  const { build, show, shops, shade } = street(true)
  finishBuild(build)
  const p = new T.Vector3()
  for (const shop of shops) {
    const { f, w, yaw, front, plot } = shop
    const centre = new T.Vector3(...f(0, 0.1, front))
    const patches = shade.filter(box => box.distanceToPoint(centre) < w + 1)
    const mesh = show(shop, 1)
    assert.equal(mesh.name, 'Via · ' + plot.trade)
    const close = mesh.geometry.drawRange.count
    show(shop, 1, 1, 28)
    const middle = mesh.geometry.drawRange.count
    show(shop, 1, 1, 42)
    const far = mesh.geometry.drawRange.count
    assert.ok(close > middle && middle > far && far <= patches.length * 240 * 3)
    assert.equal(show(shop, 1, 1, 60), undefined)
    const local = new T.Matrix4().makeRotationY(-yaw).setPosition(...f(0, 0)).invert()
    const obstacles = solids(shop)
    const feet = new Set()
    for (const t of [0, 0.57, 1.42]) {
      show(shop, t)
      for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
        mesh.getVertexPosition(i, p)
        p.applyMatrix4(mesh.matrixWorld).applyMatrix4(local)
        assert.ok(p.y >= 0.0999 && !obstacles.some(b => b.containsPoint(p)), plot.trade)
        if (p.y > 0.101) continue
        assert.ok(Math.abs(p.x) < w + 0.5 && p.z < front + 0.765 && p.z > front - 3)
        p.set(...f(p.x, 0.105, p.z))
        const patch = patches.find(box => box.distanceToPoint(p) < 0.001)
        assert.ok(patch, plot.trade)
        feet.add(patch)
      }
    }
    assert.equal(feet.size, patches.length)
  }
})

test('retiring the course during gallery loading leaves no shop meshes behind', () => {
  const { group, build } = street()
  group.userData.retired = true
  finishBuild(build)
  assert.equal(group.children.length, 0)
})

// Conservative envelopes for the actual posts, hanging cloth, marble
// slabs and stacks of pots, in the local frame of this building.
function solids({ plot, front, w }) {
  const boxes = []
  const b = {
    box(p, x, y, z) {
      boxes.push(new T.Box3().setFromCenterAndSize(new T.Vector3(...p), new T.Vector3(x, y, z)))
    },
    beam(a, b, r, s) {
      if (a[1] > 2.1) return
      const width = Math.max(r, s)
      boxes.push(new T.Box3(
        new T.Vector3(a[0] - width, a[1], a[2] - width),
        new T.Vector3(a[0] + width, b[1], a[2] + width)
      ))
    },
    sheet(rows, _, kind) {
      if (kind === 'canvas') boxes.push(new T.Box3().setFromPoints(rows.flat().map(p => new T.Vector3(...p))))
    },
    face() {}
  }
  const f = frame([0, 0, 0], 0)
  portico(b, f, 0, w, front - 3.15, plot, 0xffffff, false)
  shopGoods(b, f, 0, w, front, plot)
  return boxes
}
