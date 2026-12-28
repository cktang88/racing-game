// Node >= 22.19. Compare with one or more complete earlier checkouts.
// Named and compact packets are restored outside the time measurement.
import { strict as assert } from 'node:assert'
import { threadCpuUsage } from 'node:process'
import { pathToFileURL } from 'node:url'
import { join } from 'node:path'
import { createRace, stepRace, DT } from '../shared/sim.js'
import { compactFrame, readFrame, carValues } from '../shared/snapshot.js'
import { TRACKS } from '../shared/track.js'

const paths = process.argv.slice(2)
const modules = []
for (const root of paths.length ? paths : ['.']) {
  const { racePrediction } = await import(pathToFileURL(join(root, 'client/prediction.js')))
  modules.push({ root, racePrediction })
}
const drivers = [{ id: 'me', power: 'flow', model: 'flow' }]
function packet(race, ticks) {
  const f = compactFrame({
    type: 'frame',
    ticks,
    cars: race.cars,
    time: race.time,
    projectiles: structuredClone(race.projectiles)
  })
  const frame = readFrame(f)
  for (const car of frame.cars) for (const key of carValues) car[key] = Math.round(car[key] * 1000) / 1000
  return frame
}

function record(track) {
  const race = createRace(drivers, track.id)
  const frames = []
  let steer = 0,
    last
  for (let tick = 0; tick < 900; tick++) {
    const c = race.cars[0]
    if (tick % 18 === 0) {
      const turn = track.sample(c.s + 14, 0, c.route).curvature
      steer = Math.abs(c.x) > 3 ? -Math.sign(c.x) : Math.abs(turn) > 0.011 ? Math.sign(turn) : 0
    }
    const input = { gas: true, drift: true, steer, boost: tick % 300 < 120, use: tick % 90 === 0 }
    if (tick > 0) stepRace(race, { me: input })
    // Omit every eighth snapshot. Interpolate in fixed time with a
    // repeatable one-tick delivery delay every fifth packet.
    if (tick % 3 === 0 && tick % 24 !== 21) last = packet(race, tick)
    const delayed = last.ticks % 15 === 0 ? 1 : 0
    frames.push({ last, input, now: (tick + 4 + delayed) * DT, age: (tick - last.ticks) * DT })
  }
  return frames
}

for (const track of Object.values(TRACKS)) {
  const frames = record(track)
  const tests = modules.map(({ root, racePrediction }) => ({ root, racePrediction, times: [] }))
  const truth = []
  for (let block = -1; block < 9; block++) {
    for (let n = 0; n < tests.length; n++) {
      const test = tests[(n + block + 1) % tests.length]
      const race = createRace(drivers, track.id)
      const update = test.racePrediction()
      const start = threadCpuUsage()
      let i = 0
      for (const { last, input, now, age } of frames) {
        update(race, race.cars[0], last, input, DT, now, age, 120)
        if (block < 0 && tests.length > 1) {
          const state = JSON.stringify([race.cars, race.projectiles, race.time])
          if (!n) truth.push(state)
          else assert.ok(truth[i] === state, track.id + ' diverged at tick ' + i + ' in ' + test.root)
          i++
        }
      }
      const { user, system } = threadCpuUsage(start)
      if (block >= 0) test.times.push(+((user + system) / frames.length).toFixed(1))
    }
  }
  for (const { root, times } of tests) {
    const median = times.toSorted((a, b) => a - b)[4]
    console.log(
      JSON.stringify({ track: track.id, root, frames: frames.length, medianMicroseconds: median, times })
    )
  }
}
