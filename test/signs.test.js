import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { TRACKS } from '../shared/track.js'
import { chevrons, gantry, sails } from '../client/festival.js'
import { sightlines } from '../client/sightlines.js'
import { nearbyInstances } from '../client/instances.js'

test('trackside instances keep a dense, stable subset including nearby shadow casters', () => {
  const placements = [4, 2, 40, -250, -30, 28, -60].map(z => new T.Matrix4().makeTranslation(0, 0, z))
  const model = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), placements.length)
  const cam = new T.PerspectiveCamera()
  const cull = nearbyInstances(model, placements, 70)
  const shown = () => Array.from({ length: model.count }, (_, i) => model.instanceMatrix.array[i * 16 + 14])
  cull(cam)
  assert.deepEqual(shown(), [4, 2, -30, 28, -60])
  const serial = model.instanceMatrix.version
  cull(cam)
  assert.equal(model.instanceMatrix.version, serial)
  cam.position.z = -50
  cull(cam)
  assert.deepEqual(shown(), [-30, -60])
  cam.position.x = 110
  cull(cam)
  assert.equal(model.visible, false)
  cam.position.set(0, 0, 0)
  cam.rotation.y = Math.PI
  cull(cam)
  assert.equal(model.visible, true)
  assert.deepEqual(shown(), [4, 2, 40, 28])
})

test('both countdown lights and movable flags stay in sync on all three grids', t => {
  // Only CanvasTexture creation needs a DOM. Geometry and placement use Three.
  const brush = new Proxy({}, { get: () => () => brush })
  const old = globalThis.document
  globalThis.document = { createElement: () => ({ getContext: () => brush }) }
  t.after(() => {
    if (old) globalThis.document = old
    else delete globalThis.document
  })
  const cam = new T.PerspectiveCamera()
  for (const track of Object.values(TRACKS)) {
    const root = new T.Group()
    const light = gantry(root, track),
      flags = sails(root, track),
      boards = chevrons(root, track)
    const lamps = root.getObjectByName('Start lights'),
      cloth = root.getObjectByName('Course flags')
    const p = track.sample(-12),
      a = track.sample(12)
    cam.position.set(p.x, p.y + 2, p.z)
    cam.lookAt(a.x, a.y + 2, a.z)
    const state = () => {
      let red = 0,
        green = 0
      const colour = new T.Color()
      for (let i = 0; i < 6; i++) {
        lamps.getColorAt(i, colour)
        if (colour.r > 1 && colour.b < 0.5) red++
        if (colour.g > 1 && colour.r < 0.5) green++
      }
      return [red, green]
    }
    for (const [ticks, r, g] of [
      [null, 0, 0],
      [-180, 2, 0],
      [-121, 2, 0],
      [-120, 4, 0],
      [-60, 6, 0],
      [0, 0, 6],
      [239, 0, 6],
      [240, 0, 0]
    ]) {
      light(ticks, cam)
      assert.deepEqual(state(), [r, g])
    }
    flags(0, cam)
    const initial = cloth.geometry.attributes.position.array.slice()
    flags(1, cam)
    assert.ok(initial.some((p, i) => p !== cloth.geometry.attributes.position.array[i]))
    const battery = root.getObjectByName('Chevron cabinets')
    let visible = 0
    for (let s = 0; s < track.length; s += 12) {
      const p = track.sample(s),
        q = track.sample(s + 18)
      cam.position.set(p.x, p.y + 2, p.z)
      cam.lookAt(q.x, q.y + 2, q.z)
      boards(cam)
      visible = Math.max(visible, battery.count)
    }
    assert.ok(visible >= 3 && visible < battery.instanceMatrix.count, track.id + ' side markers')
    root.traverse(o => {
      if (o.geometry) {
        o.geometry.computeBoundingSphere()
        assert.ok(Number.isFinite(o.geometry.boundingSphere.radius), o.name)
      }
    })
  }
})

test('only visible racing signs claim nameplate space in wide and upright chase cameras', () => {
  const { mark, reserve } = sightlines()
  mark(new T.Matrix4().makeTranslation(0, 0, 40))
  mark(new T.Matrix4().makeTranslation(0, 0, -260), 7, 2)
  mark(new T.Matrix4().makeTranslation(90, 0, -6))
  mark(new T.Matrix4().makeTranslation(0, 0, -16).scale(new T.Vector3(7.1, 2.2, 0.1)))
  const yaw = 0.87,
    facing = new T.Matrix4().makeRotationY(yaw).setPosition(1, 1, -22)
  mark(facing, 2.48, 1.32)
  for (const [width, height] of [
    [1280, 720],
    [390, 844]
  ]) {
    const camera = new T.PerspectiveCamera(60, width / height, 0.12, 720)
    camera.updateMatrixWorld()
    const visible = []
    reserve(camera, visible, width, height)
    assert.equal(visible.length, 2)
    const span = height / (2 * Math.tan(Math.PI / 6))
    assert.equal(visible[0].x, width * 0.5)
    assert.equal(visible[0].y, height * 0.5)
    assert.ok(Math.abs(visible[0].w - (3.55 * span) / 16) < 0.001)
    assert.ok(Math.abs(visible[0].h - (1.1 * span) / 16) < 0.001)
    assert.ok(visible[1].x > width / 2 && visible[1].y < height / 2)
    assert.ok(visible[1].w < (1.24 * span) / 22)
    camera.rotation.y = Math.PI
    camera.updateMatrixWorld()
    visible.length = 0
    reserve(camera, visible, width, height)
    assert.equal(visible.length, 1)
  }
})
