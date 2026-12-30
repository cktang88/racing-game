import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { TRACKS } from '../shared/track.js'
import { signs } from '../client/signs.js'
import { roadSetting } from '../client/road-setting.js'

test('the 15 country and historic shortcut signs preserve the approach, destination and distance saved', t => {
  // Record the text and arrow handedness on each canvas. Placement, culling,
  // support geometry and the reservation for HUD labels all use the real scene.
  const original = globalThis.document
  globalThis.document = {
    createElementNS() {
      // The country signs share the verge batch with textured boulders.
      return { addEventListener() {}, removeEventListener() {} }
    },
    createElement() {
      const labels = []
      const brush = new Proxy(
        {
          fillText(text) {
            labels.push(text)
          },
          scale(x) {
            this.direction = x
          }
        },
        { get: (target, key) => target[key] ?? (() => brush) }
      )
      return { getContext: () => brush, labels, brush }
    }
  }
  t.after(() => {
    if (original) globalThis.document = original
    else delete globalThis.document
  })
  const camera = new T.PerspectiveCamera(55, 16 / 9, 0.1, 700)
  const ray = new T.Raycaster()
  let total = 0
  for (const track of Object.values(TRACKS)) {
    const scene = new T.Group()
    signs(scene, track)
    const boards = scene.children.filter(o => o.material?.map?.image?.labels?.[0]?.startsWith('SHORTCUT'))
    assert.equal(boards.length, track.cuts.length)
    const frames = scene.children.filter(o => o.name === 'Shortcut post')
    for (const { name, side, start, end, length } of track.cuts) {
      const s = start - (track.id === 'vale' && name === 'Belfry' ? 70 : 41)
      const setting = roadSetting(track, s)
      const board = boards.find(o => o.material.map.image.labels[1].toUpperCase() === name.toUpperCase())
      const { labels, brush } = board.material.map.image
      assert.ok(labels[0].endsWith('−' + Math.round(end - start - length) + ' m'))
      assert.equal(brush.direction, side)
      if (!setting) {
        assert.ok(board.material.isMeshBasicMaterial)
        continue
      }
      total++
      assert.ok(!brush.font.includes('Arial'))
      assert.equal(board.material.metalness, 0)
      const p = track.sample(s, side * 6.6)
      const centre = new T.Vector3(p.x, p.y + 6.9, p.z)
      const matrix = new T.Matrix4()
      const mounted = o => {
        o.getMatrixAt(0, matrix)
        return new T.Vector3().setFromMatrixPosition(matrix).distanceTo(centre) < 0.001
      }
      const frame = frames.find(mounted)
      assert.equal(frame.userData.roadSetting, setting)
      const geometry = frame.geometry
      geometry.computeBoundingBox()
      assert.ok(geometry.boundingBox.min.y < -6.9)
      const v = geometry.attributes.position
      for (let i = 0; i < v.count; i++)
        if (v.getY(i) < -1.3) {
          assert.ok(side * v.getX(i) + 6.6 > 9, name + ' post in the lane')
        }
      for (const distance of [22, 60, 100]) {
        const q = track.sample(s - distance)
        camera.position.set(q.x, q.y + 3.6, q.z)
        camera.lookAt(centre)
        camera.updateMatrixWorld()
        scene.userData.signals(null, camera, 0, null, 0, true)
        assert.ok(mounted(board) && frame.count === 1 && board.count === 1)
        ray.setFromCamera({ x: 0, y: 0 }, camera)
        const hit = ray.intersectObjects([board, frame], false)[0]
        assert.ok(hit?.object === board, name + ' covered at ' + distance + ' m')
        const occupied = []
        scene.userData.reserveSigns(camera, occupied, 1280, 720)
        assert.ok(
          occupied.some(b => Math.abs(b.x - 640) < b.w && Math.abs(b.y - 360) < b.h),
          name + ' missing sightline'
        )
      }
    }
  }
  assert.equal(total, 15)
})
