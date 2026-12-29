import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, Matrix4, PerspectiveCamera, StreamDrawUsage, Vector3 } from 'three'
import { TRACKS } from '../shared/track.js'
import { createRace } from '../shared/sim.js'
import { chaseCamera } from '../client/chase-camera.js'
import { cues, cueClock, monarchGrove } from '../client/course-cues.js'
import { monarchs } from '../client/monarch.js'

const track = TRACKS.spire
const index = cues.spire.findIndex(c => c[0] === 'monarchs')
const [kind, , site, side] = cues.spire[index]

function setup(t, phone) {
  const ctx = new Proxy({}, { get: () => () => {} })
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) }
  t.after(() => delete globalThis.document)
  const group = new Group()
  const draw = monarchs(group, track, phone)
  const camera = new PerspectiveCamera(55, 16 / 9, 0.12, 720)
  const rig = chaseCamera(camera, new Vector3())
  const me = createRace([{ id: 'me' }], 'spire', 'tour', 0, false).cars[0]
  me.x = 0
  me.v = 85
  const clock = cueClock(track)
  assert.equal(group.children.length, 1)
  const [mesh] = group.children
  return {
    mesh,
    camera,
    draw,
    tick(t) {
      me.s = monarchGrove + t * me.v
      rig.aim(track, me, 1 / 30, 10 + t, 1000, false, 'chase')
      draw(kind, site, side, clock(me, t)[index], camera, phone ? 0.7 : 1)
    }
  }
}

test('monarch wings fold in pairs in a single reusable draw and restore after a camera cut', t => {
  const { mesh, camera, draw, tick } = setup(t, false)
  assert.equal(mesh.visible, false)
  tick(0)
  const matrices = mesh.instanceMatrix
  assert.ok(mesh.visible && mesh.count > 0 && mesh.count % 2 === 0)
  for (const a of [matrices, mesh.instanceColor]) {
    assert.equal(a.usage, StreamDrawUsage)
    assert.equal(a.updateRanges[0].count, mesh.count * a.itemSize)
    assert.ok(a.array.every(Number.isFinite))
  }
  const left = new Matrix4(),
    right = new Matrix4()
  for (let i = 0; i < mesh.count; i += 2) {
    mesh.getMatrixAt(i, left)
    mesh.getMatrixAt(i + 1, right)
    assert.deepEqual(left.elements.slice(8), right.elements.slice(8))
    assert.ok(left.determinant() > 0 && right.determinant() > 0)
  }
  const start = matrices.array.slice(0, mesh.count * 16)
  tick(0.2)
  assert.notDeepEqual(matrices.array.slice(0, start.length), start)
  tick(0)
  assert.deepEqual(matrices.array.slice(0, mesh.count * 16), start)
  draw(null)
  assert.equal(mesh.visible, false)
  camera.position.addScalar(400)
  draw(kind, site, side, 1.6, camera, 1)
  assert.equal(mesh.visible, false)
})

for (const phone of [false, true]) {
  test('the monarchs cross the chase view at 85 m/s on ' + (phone ? 'phone' : 'desktop'), t => {
    const { mesh, camera, tick } = setup(t, phone)
    const matrix = new Matrix4(),
      clip = new Matrix4(),
      p = new Vector3()
    const position = mesh.geometry.attributes.position
    const height = phone ? 360 : 450
    let frames = 0
    for (let f = -58; f <= 14; f++) {
      tick(f / 30)
      if (!mesh.visible) continue
      clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      let large = 0
      for (let i = 0; i < mesh.count; i += 2) {
        let x = 2,
          y = 2,
          r = -2,
          b = -2
        for (let j = 0; j < 2; j++) {
          mesh.getMatrixAt(i + j, matrix)
          matrix.premultiply(clip)
          for (let k = 0; k < position.count; k++) {
            p.fromBufferAttribute(position, k).applyMatrix4(matrix)
            if (Math.abs(p.z) > 1) {
              x = -2
              break
            }
            x = Math.min(x, p.x)
            y = Math.min(y, p.y)
            r = Math.max(r, p.x)
            b = Math.max(b, p.y)
          }
        }
        if (x < -1 || y < -1 || r > 1 || b > 1) continue
        const pixels = Math.hypot(((r - x) * 8) / 9, (b - y) * 0.5) * height
        if (pixels >= 14 && ++large === 3) break
      }
      if (large === 3) frames++
    }
    assert.ok(frames >= (phone ? 9 : 15), frames + ' frames')
  })
}
