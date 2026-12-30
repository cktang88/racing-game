import assert from 'node:assert/strict'
import test from 'node:test'
import { finishBuild } from '../client/build-steps.js'
import { sailingSteps } from '../client/lido-sailing.js'
import { swellProfile } from '../client/ocean.js'
import { TRACKS } from '../shared/track.js'

const wind = [-0.94, 0.34].map(n => n / Math.hypot(-0.94, 0.34))
const fleet = finishBuild(sailingSteps(wind))
const sea = finishBuild(swellProfile(wind))

test('each sloop follows its bow through the tack and responds to the projected swell', () => {
  let largest = 0
  for (const boat of fleet) {
    for (let t = 0; t < 160; t += 0.47) {
      boat.pose(t)
      const { x, z, speed, heading, heave, pitch, heel, radius, scale, turn } = boat
      const cross = wind[1] * Math.cos(heading) - wind[0] * Math.sin(heading)
      assert.ok(heel * cross >= 0 && Math.abs(heel) < 0.23)
      assert.ok(Math.abs(pitch) < 0.05)
      // Compare the cached coordinates with direct bank samples along
      // the wake, at the same 6.4 m lever arm on either side of the mast.
      const a = heading - Math.sign(turn) * Math.PI * 0.5
      function sample(d) {
        const angle = a + (Math.sign(turn) * d * scale) / radius
        const px = x + radius * (Math.cos(angle) - Math.cos(a))
        const pz = z + radius * (Math.sin(angle) - Math.sin(a))
        return sea.height(...sea.phase(px, pz), t) - 0.5
      }
      const bow = sample(6.4)
      const stern = sample(-6.4)
      assert.ok(Math.abs(heave - 0.155 * (bow + 2 * sample(0) + stern)) < 0.004)
      assert.ok(Math.abs(Math.tan(pitch) - (0.62 * (bow - stern)) / (12.8 * scale)) < 0.0006)
      largest = Math.max(largest, Math.abs(heave))
      boat.pose(t + 0.001)
      assert.ok(Math.abs((boat.x - x) * 1000 - speed * Math.cos(heading)) < 0.001)
      assert.ok(Math.abs((boat.z - z) * 1000 - speed * Math.sin(heading)) < 0.001)
    }
  }
  assert.ok(largest > 0.1)
})

test('the courses keep the fleet apart and clear of the road over a full turn', () => {
  const shore = []
  const track = TRACKS.lido
  for (let s = 0; s < track.length; s += 6) {
    shore.push(track.sample(s))
    const branch = track.branch(s)
    if (branch) shore.push(track.sample(s, 0, branch.route))
  }
  for (let t = 0; t <= 145; t += 0.5) {
    for (const [i, boat] of fleet.entries()) {
      boat.pose(t)
      const distance = p => (boat.x - p.x) ** 2 + (boat.z - p.z) ** 2
      for (let j = 0; j < i; j++) assert.ok(distance(fleet[j]) > (10 * (boat.scale + fleet[j].scale)) ** 2)
      for (const p of shore) assert.ok(distance(p) > (20 + 10 * boat.scale) ** 2)
    }
  }
})
