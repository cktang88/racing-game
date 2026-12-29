import assert from 'node:assert/strict'
import test from 'node:test'
import { raceFilm } from '../client/race-film.js'
import { frame } from '../server/rooms.js'
import { cooldownMask, restoreCooldowns } from '../shared/cooldowns.js'
import { createRace } from '../shared/sim.js'
import { compactFrame, readFrame } from '../shared/snapshot.js'

test('all 53 simultaneous cooldowns survive JSON with every individual slot selectable', () => {
  const slots = Array.from({ length: 53 }, (_, id) => ({ id, cooldown: 1 }))
  assert.equal(cooldownMask(slots), Number.MAX_SAFE_INTEGER)
  for (const slot of slots) {
    slot.cooldown = 0
    const packed = JSON.parse(JSON.stringify(cooldownMask(slots)))
    const copy = structuredClone(slots)
    slot.cooldown = 1
    restoreCooldowns(slots, packed)
    assert.deepEqual(slots, copy)
    slot.cooldown = 1
  }
})

test('Delta Crown late pickups and obstacles stay independent of earlier ones in live and solo replays', () => {
  const race = createRace([{ id: 'one' }], 'delta')
  const solo = raceFilm(race)
  const multiplayer = raceFilm(race)
  race.time = 0.1
  for (const list of [race.pickups, race.obstacles]) {
    assert.ok(list.length > 33)
    list[1].cooldown = 0.1
    list[32].cooldown = 0.2
    list.at(-1).cooldown = 0.3
  }
  const packet = frame({ race, ticks: 6, deadline: 360 })
  multiplayer.record(readFrame(JSON.parse(JSON.stringify(compactFrame(packet)))))
  solo.record(race)
  for (const film of [solo, multiplayer]) {
    for (const group of ['pickups', 'obstacles']) {
      assert.deepEqual(film.read(0.1)[group].map(p => p.cooldown), race[group].map(p => +!!p.cooldown))
      assert.ok(film.read(0)[group].every(p => !p.cooldown))
    }
  }
})
