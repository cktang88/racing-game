import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { TRACKS } from '../shared/track.js'
import { finishBuild } from '../client/build-steps.js'
import { roadVisibility } from '../client/road-culling.js'
import { spireCoast } from '../client/spire-coast.js'

test('distant Spire stacks keep their waterline and ridge, then restore full detail on approach', t => {
  t.mock.method(T.TextureLoader.prototype, 'load', () => new T.Texture())
  const group = new T.Group()
  group.userData.spireGround = () => 0
  const tree = new T.Mesh()
  tree.name = 'Spire · subalpine firs'
  group.add(tree)
  const visibility = roadVisibility()
  const name = 'Spire · Pacific sea stacks'
  const register = visibility.registerSteps
  let ends
  visibility.registerSteps = (mesh, offsets, ...rest) => {
    if (mesh.name === name) ends = offsets.slice()
    return register(mesh, offsets, ...rest)
  }
  finishBuild(spireCoast(group, TRACKS.spire, visibility, false))
  const g = group.getObjectByName(name).geometry
  const fine = g.index.array.slice()
  const camera = new T.PerspectiveCamera(85, 16 / 9, 0.1, 4000)
  camera.up.set(0, 0, -1)
  camera.position.set(-400, 1500, 0)
  camera.lookAt(-400, 0, 0)
  function view(scale) {
    visibility.update(camera, false, scale)
    const { start, count } = g.drawRange
    return g.index.array.subarray(start, start + count)
  }
  const low = view(0.5)
  assert.ok(low.length < 0.65 * fine.length)
  const version = g.index.version
  view(0.5)
  assert.equal(g.index.version, version)

  // Every stack has ten vertical spans. The first wooded point and
  // the continuous strips of beach must remain at full detail.
  let offset = 0, start = 0, sample
  for (const end of ends) {
    const rock = fine.subarray(start, end)
    const next = fine[end] ?? g.attributes.position.count
    let stop = offset
    while (stop < low.length && low[stop] < next) stop++
    const part = low.subarray(offset, stop)
    const segments = rock.length / 60
    if (!start || !Number.isInteger(segments)) assert.deepEqual(part, rock)
    else {
      const summit = next - segments - 1
      assert.deepEqual(part.subarray(0, segments * 6), rock.subarray(0, segments * 6))
      assert.deepEqual(part.filter(k => k >= summit), rock.filter(k => k >= summit))
      if (part.length < rock.length) sample ??= { rock, next }
    }
    start = end
    offset = stop
  }
  assert.equal(offset, low.length)
  assert.deepEqual(view(1), fine)

  const { rock: original, next } = sample
  const box = new T.Box3(), point = new T.Vector3()
  for (const k of original) box.expandByPoint(point.fromBufferAttribute(g.attributes.position, k))
  const center = box.getCenter(new T.Vector3())
  for (const [height, fov, full] of [[600, 85, false], [600, 14, true], [50, 85, true]]) {
    camera.position.copy(center)
    camera.position.y = box.max.y + height
    camera.lookAt(center)
    camera.fov = fov
    camera.updateProjectionMatrix()
    const rock = view(0.5).filter(k => k >= original[0] && k < next)
    if (full) assert.deepEqual(rock, original)
    else assert.ok(rock.length > 0 && rock.length < original.length)
  }
  visibility.update(null, false, 0.5)
  assert.deepEqual(g.index.array, fine)
})
