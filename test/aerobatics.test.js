import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, Matrix4, PerspectiveCamera, Vector3 } from 'three'
import { TRACKS } from '../shared/track.js'
import { aerobatics } from '../client/aerobatics.js'
import { cues } from '../client/course-cues.js'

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

test('the three Spire aircraft and wing tips clear the approach and departure cables', () => {
  const { planes, props, draw } = show(false)
  const pose = new Matrix4(), point = new Vector3()
  const surface = planes.geometry.attributes.position
  const centre = track.sample(site)
  const passes = new Set()
  for (let i = 0; i <= 80; i++) {
    draw(i / 20)
    assert.equal(planes.count, 3)
    assert.equal(planes.count, props.count)
    for (let j = 0; j < 3; j++) {
      planes.getMatrixAt(j, pose)
      if (Math.abs(pose.elements[12]) > 18) continue
      passes.add(j)
      for (let k = 0; k < surface.count; k++) {
        point.fromBufferAttribute(surface, k).applyMatrix4(pose)
        if (Math.abs(point.x) > 12) continue
        // The last stays run 88 m from each tower. Allow for the deck
        // grade and the bending centreline on either side of the gap.
        const s = site - point.z
        const rise = Math.max(0, 2088 - s, s - 2110) * 57.4 / 88
        const gap = point.y + centre.y - track.sample(s).y - rise
        assert.ok(gap > 4, 'clearance ' + gap + ' m at ' + s)
      }
    }
  }
  assert.equal(passes.size, 3)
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
