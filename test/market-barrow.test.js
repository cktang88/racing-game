import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { TRACKS } from '../shared/track.js'
import { finishBuild } from '../client/build-steps.js'
import { readGallery } from '../client/gallery-data.js'
import { marketBarrows } from '../client/market-barrow.js'
import { marketPeople } from '../client/market-people.js'
import { valeGround } from '../client/vale.js'

const bytes = readFileSync(new URL('../public/people/gallery.bin', import.meta.url))
const cast = readGallery(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength))

for (const small of [true, false]) {
  test('market wheels, tracks, stock and shoes follow the Bellfort grade, software=' + small, t => {
    t.mock.method(T.TextureLoader.prototype, 'load', () => new T.Texture())
    const track = TRACKS.vale
    const { soil } = finishBuild(valeGround(new T.Group(), track, small))
    let triangles = 0,
      wheels = 0,
      ruts = 0
    const check = ([x, y, z]) => y - soil(x, z)
    const b = {
      box() {
        triangles += 12
      },
      beam(p, q, r, t, c, n) {
        triangles += 2 * n
      },
      face(points, c, kind) {
        triangles += points.length - 2
        if (kind === 'shade') for (const p of points) assert.ok(Math.abs(check(p)) < 0.01)
      },
      sheet(rows, c, kind) {
        triangles += 2 * (rows.length - 1) * (rows[0].length - 1)
        if (kind === 'shade') {
          for (const row of rows) for (const p of row) assert.ok(Math.abs(check(p)) < 0.01)
          if (rows[0].length === 3) ruts++
        } else if (rows[0].length > 12) {
          const clearance = rows[0].map(check)
          assert.ok(Math.abs(Math.min(...clearance)) < 0.009)
          assert.ok(Math.max(...clearance) > 1.04)
          wheels++
        }
      }
    }
    const carts = marketBarrows(b, track, soil, small)
    assert.equal(wheels, 4)
    assert.equal(ruts, 4)
    assert.ok(triangles < (small ? 3880 : 4480), triangles + ' static triangles')
    const group = new T.Group()
    const update = marketPeople(group, carts, small)
    const material = new T.MeshLambertMaterial({ map: new T.Texture() })
    finishBuild(group.userData.fillBystanders(cast, material))
    const camera = new T.PerspectiveCamera()
    const v = new T.Vector3()
    for (const [i, cart] of carts.entries()) {
      camera.position.set(...cart.origin)
      const mesh = group.children[i]
      for (const time of [0, 0.78, 1.64]) {
        update(time, camera, null, 1, true)
        group.updateMatrixWorld()
        assert.ok(mesh.visible)
        const foot = cart.workers.map(() => Infinity)
        const hands = new Set()
        for (let j = 0; j < mesh.geometry.attributes.position.count; j++) {
          mesh.getVertexPosition(j, v)
          if (v.y > 0.71 && v.y < 0.91 && Math.abs(v.z) < 0.466) assert.ok(Math.abs(v.x) > 1.09)
          if (Math.abs(v.x) < 0.3 && v.z < -0.12 && v.z > -0.4 && Math.abs(v.y - 0.925) < 0.012)
            hands.add(Math.sign(v.x))
          if (v.y > 0.12) continue
          const place = cart.workers.findIndex(([, , x, z]) => Math.hypot(v.x - x, v.z - z) < 0.47)
          if (place < 0) continue
          v.applyMatrix4(mesh.matrixWorld)
          foot[place] = Math.min(foot[place], v.y - soil(v.x, v.z))
        }
        for (const d of foot) assert.ok(Math.abs(d) < 0.022, 'sole offset ' + d)
        if (cart.workers.some(([, pose]) => pose === 'lean')) assert.equal(hands.size, 2)
      }
    }
  })
}
