import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, Matrix4, PerspectiveCamera, Texture, TextureLoader, Vector3 } from 'three'
import { TRACKS } from '../shared/track.js'
import { aerobatics } from '../client/aerobatics.js'
import { cues } from '../client/course-cues.js'
import { addSpire } from '../client/spire.js'

const track = TRACKS.spire
const [kind, , site, side] = cues.spire.find(([id]) => id === 'flypast')

function show(software) {
  const group = new Group()
  const camera = new PerspectiveCamera()
  camera.position.copy(track.sample(site - 75))
  const display = aerobatics(group, track, software)
  const [planes, props, smoke] = group.children
  const draw = age => display(kind, site, side, age, camera)
  return { camera, draw, group, planes, props, smoke }
}

test('the three Spire aircraft and wing tips clear the approach and departure cables', t => {
  t.mock.method(TextureLoader.prototype, 'load', () => new Texture())
  const scene = new Group()
  addSpire(scene, track, true)
  const beams = scene.getObjectByName('Spire · high crossing')
  const stays = scene.getObjectByName('Spire · cable stays')
  assert.equal(stays.count, 64)
  // Use each rendered member's own axes. Remove the instance scale from
  // the inverse transform so distances to the angled stays are in metres.
  const members = [beams, stays].flatMap(bridge =>
    Array.from({ length: bridge.count }, (_, i) => {
      const world = new Matrix4()
      bridge.getMatrixAt(i, world)
      const size = new Vector3().setFromMatrixScale(world)
      const scale = new Matrix4().makeScale(size.x, size.y, size.z)
      const box = bridge.geometry.boundingBox.clone().applyMatrix4(scale)
      return { box, local: world.invert().premultiply(scale) }
    })
  )
  const { planes, props, draw, group } = show(false)
  const pose = new Matrix4(), local = new Matrix4(), point = new Vector3()
  const surface = planes.geometry.attributes.position
  planes.geometry.computeBoundingSphere()
  const sphere = planes.geometry.boundingSphere
  const clearance = [Infinity, Infinity, Infinity]
  for (let i = 0; i <= 240; i++) {
    draw(i / 60)
    group.updateMatrixWorld()
    assert.equal(planes.count, 3)
    assert.equal(planes.count, props.count)
    for (let j = 0; j < 3; j++) {
      planes.getMatrixAt(j, pose)
      pose.premultiply(planes.matrixWorld)
      for (const member of members) {
        local.multiplyMatrices(member.local, pose)
        point.copy(sphere.center).applyMatrix4(local)
        if (member.box.distanceToPoint(point) > sphere.radius + clearance[j]) continue
        for (let k = 0; k < surface.count; k++) {
          point.fromBufferAttribute(surface, k).applyMatrix4(local)
          clearance[j] = Math.min(clearance[j], member.box.distanceToPoint(point))
        }
      }
    }
  }
  for (const [i, gap] of clearance.entries())
    assert.ok(Number.isFinite(gap) && gap > 4, 'plane ' + i + ' clearance ' + gap + ' m')
})

test('airshow smoke follows race time, uses the compact mesh on software and clears on cuts', () => {
  const { smoke, planes, draw, camera, group } = show(false)
  const { geometry: g } = smoke
  const { position, color } = g.attributes
  assert.ok(g.index.count > show(true).smoke.geometry.index.count)
  assert.ok(g.index.array.every(i => i < position.count))
  draw(1.87)
  const pose = planes.instanceMatrix.array.slice()
  const trail = position.array.slice()
  for (let i = 0; i < 50; i++) {
    draw(i / 10)
    assert.ok(position.array.every(Number.isFinite))
    assert.ok(color.array.every((v, j) => Number.isFinite(v) && (j % 4 !== 3 || (v >= 0 && v <= 1))))
  }
  draw(1.87)
  assert.deepEqual(position.array, trail)
  assert.deepEqual(planes.instanceMatrix.array, pose)
  for (const t of [-1, 5]) {
    draw(t)
    assert.ok(group.children.every(m => !m.visible))
  }
  camera.position.addScalar(520)
  draw(2)
  assert.ok(group.children.every(m => !m.visible))
})
