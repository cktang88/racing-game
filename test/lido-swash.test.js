import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { TRACKS } from '../shared/track.js'
import { batches } from '../client/lido-batch.js'
import { finishBuild } from '../client/build-steps.js'
import { sandProfile } from '../client/lido-cove.js'
import { swashSteps } from '../client/lido-swash.js'
import { swellProfile } from '../client/ocean.js'

const wind = new T.Vector2(-0.94, 0.34).normalize().toArray()

test('Lido swash folds at the incoming swell, wets the beach and retreats in one bounded draw', () => {
  const track = TRACKS.lido
  const coast = Array.from({ length: 167 }, (_, i) => sandProfile(track, 722 + i * 0.82))
  const sea = finishBuild(swellProfile(wind))
  const centre = coast[84]
  const [x, , z] = centre.point(centre.shore)
  const [u, v] = sea.phase(x, z)
  for (const compact of [false, true]) {
    const group = new T.Group()
    const b = batches(group, {
      shade: new T.MeshBasicMaterial(),
      surf: new T.MeshBasicMaterial({ map: new T.Texture(), transparent: true, vertexColors: true })
    })
    finishBuild(swashSteps(b, coast, wind, compact))
    const draw = b.finish(track)
    const camera = new T.PerspectiveCamera()
    camera.position.copy(track.sample(783))
    const mesh = group.getObjectByName('Costa · Cala · run-up')
    const { position, color } = mesh.geometry.attributes
    const columns = compact ? 10 : 13
    const i = (compact ? 42 : 84) * columns
    const lip = i + columns - 4 + (compact ? 1 : 0)
    assert.ok(mesh.geometry.index.count / 3 <= (compact ? 1500 : 4000))
    let wet = 0,
      dry = 0,
      folded = 0,
      crest = 0
    const offset = k =>
      (position.getX(k) + mesh.position.x - x) * centre.dx +
      (position.getZ(k) + mesh.position.z - z) * centre.dz
    for (let k = 0; k < 100; k++) {
      const time = k * 0.1
      draw(time, 0.1, camera)
      assert.ok(mesh.visible)
      assert.equal(color.getW(i), 0)
      assert.equal(color.getW(i + columns - 1), 0)
      assert.ok(position.getY(i + 1) > centre.elevation(centre.shore + offset(i + 1)))
      if (offset(i + 1) < -3) wet++
      if (offset(i + 1) > -1) dry++
      if (offset(lip - 1) < offset(lip - 2)) folded++
      if (sea.height(u, v, time + 0.36) > 0.72) {
        assert.ok(position.getY(lip) > 0.58, 'missed incoming crest')
        crest++
      }
    }
    assert.ok(wet && dry && folded && crest)
    draw(0, 0.1, camera)
    const a = position.array.slice()
    draw(3.2, 0.1, camera)
    assert.notDeepEqual(a, position.array)
    draw(0, 0.1, camera)
    assert.deepEqual(a, position.array)
    camera.position.copy(track.sample(1))
    draw(3, 0.1, camera)
    assert.ok(!mesh.visible)
    assert.deepEqual(a, position.array)
  }
})
