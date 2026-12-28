// Compare saved and interpolated states before reporting timings.
// Node 22.19+. Pass any earlier checkouts with identical race rules first.
import assert from 'node:assert/strict'
import { threadCpuUsage } from 'node:process'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createRace, stepRace } from '../shared/sim.js'
import { TRACKS } from '../shared/track.js'
import { compactFrame, readFrame } from '../shared/snapshot.js'

const roots = process.argv.slice(2)
const readers = await Promise.all(
  (roots.length ? roots : ['.']).map(async root => ({
    root,
    ...(await import(pathToFileURL(join(root, 'client/race-film.js'))))
  }))
)

const median = samples => samples.toSorted((a, b) => a - b)[Math.floor(samples.length / 2)]
const cpu = before => {
  const { user, system } = threadCpuUsage(before)
  return user + system
}
function frames(grid) {
  const race = structuredClone(grid)
  const data = []
  for (let i = 1; i <= 21600; ++i) {
    stepRace(race)
    if (i % 3) continue
    data.push(
      readFrame(
        compactFrame({
          type: 'frame',
          time: race.time,
          cars: race.cars,
          events: race.events.slice(),
          hidden: race.pickups.reduce((mask, p) => (p.cooldown ? mask | (1 << p.id) : mask), 0),
          cleared: race.obstacles.reduce((mask, p) => (p.cooldown ? mask | (1 << p.id) : mask), 0),
          projectiles: race.projectiles.map(p => ({ ...p }))
        })
      )
    )
  }
  return data
}

for (const track of Object.keys(TRACKS)) {
  const grid = createRace([], track)
  const packets = frames(grid)
  const tests = readers.map(r => ({ ...r, record: [], read: [] }))
  for (let block = -1; block < 7; block++) {
    let truth
    for (let n = 0; n < tests.length; n++) {
      const test = tests[(block + 1 + n) % tests.length]
      const film = test.raceFilm(grid)
      const t = threadCpuUsage()
      for (const frame of packets) film.record(frame)
      const record = cpu(t)
      assert.equal(film.samples, 7201)
      const t2 = threadCpuUsage()
      for (let j = 1; j <= 21600; j++) film.read(j / 60)
      const read = cpu(t2)
      if (block < 0) {
        // Exact equality also covers sub-frame gate jumps, every flag,
        // masks, projectile spawns and official finish times.
        if (truth) {
          for (let j = 0; j <= 21600; j++) {
            const a = truth.read(j / 60),
              b = film.read(j / 60)
            if (JSON.stringify(a.cars) !== JSON.stringify(b.cars)) assert.deepEqual(a, b)
            assert.deepEqual(a.projectiles, b.projectiles)
            assert.deepEqual(a.pickups, b.pickups)
            assert.deepEqual(a.obstacles, b.obstacles)
          }
          assert.deepEqual(film.events, truth.events)
        } else truth = film
      } else {
        test.record.push(record / packets.length)
        test.read.push(read / 21600)
        test.bytes = film.carBytes
      }
    }
  }
  for (const test of tests)
    console.log(
      JSON.stringify({
        track,
        root: test.root,
        frames: packets.length,
        carBytes: test.bytes,
        recordUs: +median(test.record).toFixed(2),
        readUs: +median(test.read).toFixed(2)
      })
    )
}
