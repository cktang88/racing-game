import test from 'node:test'
import assert from 'node:assert/strict'
import { Group } from 'three'
import { TRACKS } from '../shared/track.js'
import { weaponSteps } from '../client/weapon-effects.js'
import { finishBuild } from '../client/build-steps.js'

test('item effects publish as one set and reuse the finished oil film on a reselected circuit', () => {
  const group = new Group()
  const first = weaponSteps(group, TRACKS.lido)
  let steps = 0
  for (; ; steps++) {
    const step = first.next()
    if (step.done) {
      step.value.dispose()
      break
    }
    assert.equal(group.children.length, 0)
  }
  assert.ok(steps > 10)
  assert.equal(group.children.length, 0)
  const interrupted = weaponSteps(group, TRACKS.vale)
  interrupted.next()
  interrupted.next()
  interrupted.return()
  assert.equal(group.children.length, 0)
  const replay = finishBuild(weaponSteps(group, TRACKS.spire))
  assert.equal(group.getObjectByName('Iridescent oil').material.map.image.data.length, 192 * 256 * 4)
  replay.dispose()
  assert.equal(group.children.length, 0)
})
