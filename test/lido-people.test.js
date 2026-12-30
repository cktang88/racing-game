import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import * as T from 'three'
import { TRACKS } from '../shared/track.js'
import { finishBuild } from '../client/build-steps.js'
import { chaseCamera } from '../client/chase-camera.js'
import { readGallery } from '../client/gallery-data.js'
import { landscape } from '../client/lido-land.js'
import { marina, stormBays } from '../client/lido-marina.js'
import { mercato } from '../client/lido-mercato.js'
import { promenadePeople } from '../client/lido-people.js'

const track = TRACKS.lido
const bytes = readFileSync(new URL('../public/people/gallery.bin', import.meta.url))
const cast = readGallery(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength))
const vec = p => new T.Vector3(...p)

function promenade(software = false) {
  const group = new T.Group()
  const shade = []
  const material = new T.MeshLambertMaterial({ map: new T.Texture() })
  const tiles = {
    face(points, color, surface) {
      assert.equal(surface, 'ground')
      shade.push(new T.Box3().setFromPoints(points.map(vec)))
    }
  }
  const update = promenadePeople(group, tiles, track, software)
  const build = group.userData.fillBystanders(cast, material)
  const camera = new T.PerspectiveCamera(54, 16 / 9, 0.1, 300)
  const rig = chaseCamera(camera, new T.Vector3())
  const projection = new T.Matrix4()
  const view = new T.Frustum()
  function show(s, time = 0, scale = 1, driver = { s }, backwards = false) {
    rig.reset()
    rig.aim(track, { s, x: 0, v: 40, steer: 0, yaw: 0 }, 1 / 60, time, 1000, false, 'chase')
    if (backwards) camera.rotateY(Math.PI)
    camera.updateMatrixWorld()
    projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    view.setFromProjectionMatrix(projection)
    update(time, camera, view, scale, driver)
    return group.children.filter(m => m.visible)
  }
  return { group, shade, material, show, build }
}

test('the promenade shares the gallery wardrobe and resumes a local reaction after a replay seek', () => {
  const { group, shade, material, show, build } = promenade()
  assert.equal(build.next().done, false)
  assert.equal(group.userData.fillBystanders, undefined)
  assert.deepEqual(show(593), [])
  finishBuild(build)
  assert.equal(group.children.length, 5)
  assert.equal(shade.length, 11)
  material.map.userData.wardrobePending = 1
  assert.deepEqual(show(593), [])
  material.map.userData.wardrobePending = 0
  const mesh = show(593, 3)[0]
  assert.equal(mesh.material, material)
  const pose = mesh.morphTargetInfluences.slice()
  assert.ok(Math.abs(pose[2]) + Math.abs(pose[3]) > 0.4)
  show(593, 3, 1, { s: 300 })
  assert.ok(mesh.morphTargetInfluences.slice(2).every(x => !x))
  show(593, 4, 1, null)
  const calm = mesh.morphTargetInfluences.slice()
  show(593, 28, 1, null)
  assert.deepEqual(mesh.morphTargetInfluences, calm)
  assert.deepEqual(show(593, 3, 1, { s: 593 }, true), [])
  assert.deepEqual(show(1088), [])
  assert.equal(show(593, 3, 1, { s: 593 + track.length })[0], mesh)
  assert.deepEqual(mesh.morphTargetInfluences, pose)
  assert.ok(group.children.every(m => m.material === material))
})

test('compact chase views draw only the nearby groups and drop distant faces', () => {
  const { show, build } = promenade(true)
  finishBuild(build)
  const seen = new Set()
  for (let s = 168; s < 740; s++) {
    const live = show(s)
    assert.ok(live.length <= 2)
    assert.ok(live.reduce((n, m) => n + m.geometry.drawRange.count / 3, 0) <= 2700)
    for (const m of live) seen.add(m)
  }
  assert.equal(seen.size, 5)
  const mesh = show(603)[0]
  const middle = mesh.geometry.drawRange.count
  assert.equal(show(580)[0], mesh)
  assert.ok(mesh.geometry.drawRange.count < middle)
  assert.ok(mesh.geometry.drawRange.count <= 3 * 240 * 3)
  assert.ok(!show(556).includes(mesh))
  const next = promenade()
  next.group.userData.retired = true
  finishBuild(next.build)
  assert.equal(next.group.children.length, 0)
})

test('shoe soles meet the actual inclined slabs clear of counters, tables, posts and surf', () => {
  const { group, show, shade, build } = promenade()
  finishBuild(build)
  const slabs = []
  const solids = []
  const sink = {
    sheet(rows, color, material) {
      if (material === 'walls' && rows.length === 2 && rows[0].length === 2)
        slabs.push(rows.flat().map(vec))
    },
    face() {},
    box(p, w, h, d, color, yaw = 0) {
      const centre = vec(p)
      if (!group.children.some(mesh => mesh.position.distanceToSquared(centre) < 36)) return
      const box = new T.Box3().setFromCenterAndSize(new T.Vector3(), new T.Vector3(w, h, d))
      const world = new T.Matrix4().makeRotationY(-yaw).setPosition(...p)
      solids.push({ bounds: box.clone().applyMatrix4(world), box, local: world.invert() })
    },
    beam(a, b, r, t) {
      const width = 2 * Math.max(r, t)
      const centre = a.map((v, i) => (v + b[i]) / 2)
      sink.box(centre, ...a.map((v, i) => width + Math.abs(v - b[i])))
    }
  }
  landscape(sink, track)
  const plants = { bush() {}, contact() {} }
  mercato(sink, track, plants)
  marina(sink, track, { stack: p => p }, plants)
  const point = new T.Vector3()
  const target = new T.Vector3()
  const ray = new T.Ray(new T.Vector3(), new T.Vector3(0, -1, 0))
  const contacts = new Set()
  for (const mesh of group.children) {
    const s = Number(mesh.name.split(' ').at(-1))
    assert.ok(!track.branch(s) && !stormBays.some(([a, b]) => s > a - 5 && s < b + 5))
    const tiles = slabs.filter(points => points[0].distanceTo(mesh.position) < 7)
    const bounds = mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld)
    const obstacles = solids.filter(o => o.bounds.intersectsBox(bounds))
    for (const time of [0, 0.45, 1.28]) {
      assert.ok(show(s - 17, time).includes(mesh))
      for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
        mesh.getVertexPosition(i, point).applyMatrix4(mesh.matrixWorld)
        const blocked = obstacles.some(o => o.box.containsPoint(target.copy(point).applyMatrix4(o.local)))
        assert.ok(!blocked, 'obstruction at ' + s)
        if (point.y > mesh.position.y + 0.18) continue
        ray.origin.copy(point).y += 1
        const tile = tiles.find(([a, b, d, c]) =>
          ray.intersectTriangle(a, b, c, false, target) || ray.intersectTriangle(a, c, d, false, target)
        )
        assert.ok(tile && point.y >= target.y - 0.006, 'slab at ' + s)
        if (point.y > target.y + 0.006) continue
        const patch = shade.find(box => box.distanceToPoint(point) < 0.02)
        assert.ok(patch, 'foot shadow at ' + s)
        contacts.add(patch)
      }
    }
  }
  assert.equal(contacts.size, shade.length)
})
