// Drive identical authoritative snapshots through one or more predictors.
// Usage: node scripts/stall-replay.mjs [previous-checkout] [current-checkout]
// Node 22.13+. Synthetic stalls are deterministic. No network timing or
// GPU rendering is involved, and the room never accepts predicted poses.
import { pathToFileURL } from 'node:url'
import { join } from 'node:path'
import { createRace, stepRace, DT } from '../shared/sim.js'
import { frame } from '../server/rooms.js'
import { readFrame, compactFrame } from '../shared/snapshot.js'
import { TRACKS } from '../shared/track.js'
import { advanceAlong } from '../shared/course.js'
import { RIVALS } from '../shared/rivals.js'
import { chaseCamera } from '../client/chase-camera.js'
import { PerspectiveCamera, Vector3 } from 'three'
import { strict as assert } from 'node:assert'

const directories = process.argv.slice(2)
const versions = await Promise.all(
  (directories.length ? directories : ['.']).map(async root => {
    const module = await import(pathToFileURL(join(root, 'client/prediction.js')))
    return { root, predict: module.racePrediction }
  })
)

const step = DT
const net = 3 * step
const start = 0.9
const seconds = 2.35
const local = 'me'
const grid = RIVALS.map((d, i) => ({ id: i ? 'p' + i : local, ...d }))
const flat = { gas: true, steer: 0, boost: false, drift: false }
function fixture(mode, course, uplink) {
  const track = TRACKS[course]
  const players = mode === 'pack' ? [{ ...grid[0], model: 'flow', power: 'vault' }] : grid
  const race = createRace(players, course)
  const end = seconds / step
  const [me, other] = race.cars
  if (mode !== 'pack') {
    for (const [i, c] of race.cars.entries())
      Object.assign(c, { s: 100 + 79 * i, v: 76, x: 0, vx: 0, turbo: 2, steer: 0, rank: 8 - i })
  }
  let control = t => flat
  if (mode === 'turn') {
    control = t => ({
      ...flat,
      steer: t < 0.82 || t > 1.24 ? 0.1 : t < 1.02 ? -1 : 1,
      drift: true,
      boost: t >= 1.02
    })
    Object.assign(me, { s: 435, v: 72, turbo: 1.32, x: 0 })
  } else if (mode === 'ramp') {
    const ramp = track.ramps[0]
    Object.assign(me, { s: ramp.s - 87, x: ramp.x, v: 74 })
  } else if (mode === 'fork' || mode === 'merge') {
    const cut = track.cuts[0],
      entry = mode === 'fork'
    Object.assign(me, {
      s: (entry ? cut.start : cut.end) - 83,
      x: entry ? 5.75 * cut.side : 0,
      v: 71,
      route: entry ? 0 : cut.route
    })
    for (let j = 1; j < race.cars.length; j++) race.cars[j].s += 620
  } else if (mode === 'smash') {
    Object.assign(me, { s: 5, x: -1, v: 71 })
    Object.assign(other, { s: 53, x: -1, v: 49, turbo: 0 })
  } else if (mode === 'brake') {
    control = t => ({ ...flat, brake: t >= 0.81 && t <= 1.71 })
  } else if (mode === 'pack') {
    control = t => ({
      ...flat,
      boost: t % 4 < 2.2,
      steer: Math.sin(t * 4) * 0.42,
      drift: true,
      use: t % 1.7 < 0.12
    })
  }
  const first = structuredClone(race)

  const packets = []
  const initialTick = mode === 'pack' ? 0 : 720
  race.time = initialTick * step
  for (let tick = 0; tick <= end + 3; tick++) {
    if (tick > 0) {
      const inputs = Object.fromEntries(
        race.cars.filter(c => !c.bot).map(c => [c.id, c === me ? control(tick * step - uplink) : flat])
      )
      if (mode === 'smash') inputs[other.id] = { gas: false, brake: tick * step < 0.93, steer: 0 }
      stepRace(race, inputs)
    }
    if (tick % 3) continue
    const named = frame({ race, ticks: initialTick + tick, phase: 'racing', deadline: 360 })
    packets.push(readFrame(JSON.parse(JSON.stringify(compactFrame(named)))))
  }
  return { first, track, uplink, control, packets }
}

function replay(clip, plan, predict) {
  const { first, track, uplink, control, packets } = clip
  const { hz, phase, gap, worker, downstream, uneven } = plan
  const race = structuredClone(first)
  const me = race.cars[0]
  const lens = new PerspectiveCamera(58, 16 / 9, 0.1, 1800)
  const camera = chaseCamera(lens, new Vector3())
  const update = predict()
  const lastEye = new Vector3()
  let worst = 0,
    side = 0,
    held = 0,
    rewinds = 0
  // The sender recovers at most 150 ms. A network-only stall leaves the
  // server running the entire time. Vary whether the first queued frame
  // reaches the UI one paint before the worker posts its newest one.
  let previous = -Infinity
  const timeline = packets.map((packet, k) => {
    const sent = k * net
    const first = sent < start - 1e-6
    const arrival = sent + uplink
    const correction = downstream ? 0 : Math.max(0, gap - 0.15)
    const t = first ? arrival : Math.max(arrival + correction, start + gap + uplink)
    const wait = worker && sent > start + 1e-6 && t <= start + gap + uplink + 1e-6 ? 1 / hz : 0
    previous = Math.max(previous, t + wait)
    return { packet, arrival: t, deliver: previous }
  })
  let k = -1,
    t = uplink + phase / hz,
    lastPaint = t - 1 / hz
  const past = {}
  for (let i = 0; t < seconds - 1e-5; i++) {
    const old = k
    while (k + 1 < timeline.length && timeline[k + 1].deliver <= t + 1e-6) k++
    const { packet, arrival } = timeline[k]
    const dt = t - lastPaint
    if (old !== k) {
      race.time = packet.time
      for (const o of race.obstacles) o.cooldown = packet.cleared & (1 << o.id) ? 1 : 0
      for (const item of race.pickups) item.cooldown = packet.hidden & (1 << item.id) ? 1 : 0
    }
    const before = me.s
    past.s = me.s
    past.x = me.x + me.vx * dt
    past.route = me.route
    advanceAlong(past, me.v * dt, track)
    const ticks = update(
      race,
      me,
      packet,
      control(t),
      Math.min(0.1, dt),
      t,
      Math.max(0, t - arrival),
      uplink * 2000
    )
    assert.equal(me.rank, packet.cars[0].rank)
    assert.equal(me.finish, packet.cars[0].finish)
    camera.aim(track, me, dt, race.time, ticks, false, 'default', race.cars)
    if (t - uplink - start >= -1e-7 && t - uplink - start < 1.14 + 1e-7) {
      worst = Math.max(worst, lens.position.distanceTo(lastEye))
      const p = track.sample(past.s, past.x, past.route)
      const q = track.sample(me.s, me.x, me.route)
      const lateral = (q.x - p.x) * Math.cos(p.heading) + (q.z - p.z) * Math.sin(p.heading)
      side = Math.max(side, Math.abs(lateral))
      if (me.s - before <= 0.001 && me.v > 20) held += dt * 1000
      if (me.s - before < -0.05) rewinds++
    }
    lastEye.copy(lens.position)
    lastPaint = t
    t += uneven ? (1 + Math.sin(i * 3.712) * 0.45 + Math.cos(i * 1.735) * 0.2) / hz : 1 / hz
  }
  return { worst, side, held, rewinds }
}

function sample(seed, uneven, downstream) {
  let random = seed
  const choose = values => {
    random = (random * 16807) % 2147483647
    return values[Math.floor((random / 2147483647) * values.length)]
  }
  const delays = uneven
    ? [120, 155, 175, 200, 245, 250, 275, 300, 335, 350]
    : [130, 140, 175, 200, 240, 250, 275, 300, 350]
  const clips = new Map()
  const result = new Map()
  for (let i = 0; i < (uneven ? 256 : 175); i++) {
    const mode = choose(['cruise', 'turn', 'fork', 'merge', 'ramp', 'smash', 'brake', 'pack'])
    const course = choose(['lido', 'caldera', 'nami'])
    const rtt = choose([10, 60, 120, 200, 320])
    const hz = choose([30, 60, 120])
    const gap = choose(delays) / 1000
    const flow = choose(downstream ? ['sender', 'ack', 'wire', 'burst'] : ['sender', 'ack'])
    const phase = choose([0, 0.08, 0.47, 0.84])
    const plan = {
      gap,
      hz,
      phase,
      uneven,
      downstream: flow === 'wire' || flow === 'burst',
      worker: flow === 'ack' || flow === 'burst'
    }
    const id = [mode, course, rtt].join('-')
    if (!clips.has(id)) clips.set(id, fixture(mode, course, rtt / 2000))
    const clip = clips.get(id)
    for (const { root, predict } of versions) {
      const run = replay(clip, plan, predict)
      for (const group of uneven ? [flow] : [String(hz) + ' Hz', 'all']) {
        const key = root + ' ' + group
        const stats = result.get(key) ?? { root, group, n: 0, worst: 0, side: 0, held: 0, rewinds: 0 }
        stats.n++
        for (const k of Object.keys(run)) stats[k] += run[k]
        result.set(key, stats)
      }
    }
  }
  for (const s of result.values())
    console.log(
      JSON.stringify({
        root: s.root,
        group: s.group,
        n: s.n,
        meanPeakCameraM: +(s.worst / s.n).toFixed(3),
        meanPeakLateralM: +(s.side / s.n).toFixed(3),
        meanHoldMs: +(s.held / s.n).toFixed(1),
        rewinds: s.rewinds
      })
    )
}

sample(7281, false, false)
sample(318561, true, true)
