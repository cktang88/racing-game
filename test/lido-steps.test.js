import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { TRACKS } from '../shared/track.js'
import { batches, frame } from '../client/lido-batch.js'
import { shoreSteps } from '../client/lido-steps.js'

test('every coastal entrance keeps a continuous path from the threshold down to a sloping plot', () => {
  const land = { ground: (x, z) => ({ d: 20 - z, y: 0.075 * x - 0.03 * z }) }
  const p = [0, 2.91, 0]
  for (const shop of [false, true]) {
    const profiles = new Set()
    for (let i = 0; i < 4; i++) {
      const group = new T.Group()
      const material = new T.MeshBasicMaterial({ side: T.DoubleSide })
      const b = batches(group, { trim: material, masonry: material, leaf: material })
      const width = shop ? 3.14 : 1.19
      const { end } = shoreSteps(b, land, frame(p, 0), 0, width, shop, i)
      b.finish(TRACKS.lido)
      const down = new T.Raycaster(undefined, new T.Vector3(0, -1, 0))
      const into = new T.Raycaster(undefined, new T.Vector3(0, 0, -1), 0, 0.3)
      // Even the narrow landings have room for someone with a basket.
      for (const x of [-0.56, 0.56]) {
        let y = p[1]
        const breaks = []
        for (let z = 0.01; z < end; z += 0.06) {
          down.ray.origin.set(x, p[1] + 1.5, z)
          const [hit] = down.intersectObjects(group.children, false)
          assert.ok(hit, 'a tread or the landing covers the whole walk')
          const fall = y - hit.point.y
          assert.ok(fall >= -0.0001 && fall < 0.24, 'no high riser, wall or planter in the path')
          if (fall > 0.1) breaks.push(z)
          y = hit.point.y
        }
        assert.ok(breaks.length > 10)
        profiles.add(breaks[0])
        const grade = land.ground(x, end).y
        assert.ok(y > grade - 0.01 && y < grade + 0.22)
        into.ray.origin.set(x, grade - 0.07, end + 0.2)
        assert.ok(into.intersectObjects(group.children, false).length > 0, 'last riser embedded in the hill')
      }
    }
    if (!shop) assert.equal(profiles.size, 4, 'adjacent homes have distinct landings')
  }
})
