import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as T from 'three'
import { TRACKS } from '../shared/track.js'
import { airPass, airShow } from '../client/lido-air.js'
import { formation, showPeriod } from '../client/formation.js'
import { batches } from '../client/lido-batch.js'

test('two swept passes repeat on the room clock, climbing clear of the sea stacks', () => {
  const jet = new T.Object3D(),
    p = {},
    q = {}
  const nose = new T.Vector3(),
    speed = new T.Vector3()
  for (const center of [5.33, 33.1]) {
    for (let i = -528; i <= 528; i++) {
      const t = center + i / 60
      airPass(t, jet)
      const f = jet.userData.flight
      formation(t + showPeriod, p)
      for (const axis of ['x', 'y', 'z', 'roll', 'pitch', 'yaw'])
        assert.ok(Math.abs(p[axis] - f[axis]) < 1e-8)
      formation(t - 0.0001, p)
      formation(t + 0.0001, q)
      for (const axis of ['x', 'y', 'z'])
        assert.ok(Math.abs((q[axis] - p[axis]) / 0.0002 - f['v' + axis]) < 0.001)
      nose.setFromMatrixColumn(jet.matrix, 0)
      speed.set(f.vx, f.vy, f.vz).normalize()
      assert.ok(nose.dot(speed) > 0.99999)
      if (Math.abs(i) === 528) {
        // Nearest road at appearance or wrap stays outside the draw radius.
        for (let s = 0; s < TRACKS.lido.length; s += 5) {
          const r = TRACKS.lido.sample(s)
          assert.ok(jet.position.distanceTo(r) > 551)
        }
      }
    }
  }
  airPass(6.5, jet)
  const wing = new T.Vector3(-13, 1.7, 15).applyMatrix4(jet.matrix)
  assert.ok(wing.y > 48 && wing.x > 126 && wing.z > -244)
})

test('Faro is one body draw and one plume, with exact replay seeks and no calm or menu pass', t => {
  const mock = {
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    putImageData() {}
  }
  const previous = globalThis.document
  globalThis.document = { createElement: () => ({ getContext: () => mock }) }
  t.after(() => {
    if (previous) globalThis.document = previous
    else delete globalThis.document
  })
  const group = new T.Group()
  const basic = () => new T.MeshBasicMaterial({ map: new T.Texture() })
  const b = batches(group, { pearl: basic(), shade: basic(), surf: basic() })
  airShow(group, b)
  assert.equal(group.children.length, 2)
  const team = group.getObjectByName('Costa · Faro'),
    smoke = group.getObjectByName('Costa · high smoke')
  const update = b.finish(TRACKS.lido)
  assert.ok(!team.visible && !smoke.visible)
  const camera = new T.PerspectiveCamera(52, 16 / 9, 0.1, 650)
  const r = TRACKS.lido.sample(68)
  camera.position.set(r.x, r.y + 3, r.z)
  camera.lookAt(31, 30, -231)
  camera.updateMatrixWorld()
  const draw = (t, live = true) => update(t, 1 / 60, camera, 1, false, live)
  draw(5.25)
  assert.ok(team.visible && smoke.visible)
  const { position, color, uv } = smoke.geometry.attributes
  const original = [position, color, uv].map(x => x.array.slice())
  assert.ok(color.getW(0) > 0.75 && color.getW(color.count - 1) === 0)
  const rows = position.count / 6
  for (let i = 0; i < 3; i++) {
    const a = 2 * i * rows
    const center = new T.Vector3()
      .fromBufferAttribute(position, a)
      .lerp(new T.Vector3().fromBufferAttribute(position, a + 1), 0.5)
    const nozzle = new T.Vector3(-6.07 - (i === 1 ? 0 : 13), 1.7 * (i - 1), 15 * (i - 1)).applyMatrix4(
      team.matrix
    )
    assert.ok(center.distanceTo(nozzle) < 0.0001)
  }
  draw(30.25)
  assert.ok(!team.visible && !smoke.visible)
  draw(5.25 + showPeriod)
  for (const [i, x] of [position, color, uv].entries()) assert.deepEqual(x.array, original[i])
  draw(5.25, false)
  assert.ok(!team.visible && !smoke.visible)
  draw(22)
  assert.ok(!team.visible && !smoke.visible)
})
