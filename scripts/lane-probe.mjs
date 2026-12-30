// Run with node scripts/lane-probe.mjs [lido|caldera|nami]. Each output
// line describes one deterministic cell. This is an obstacle and reward
// placement sweep. Its simple lane follower does not model a human driver.
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRace, DT, stepRace } from '../shared/sim.js'
import { TRACKS } from '../shared/track.js'
import { cornerLimit } from '../shared/vehicle.js'
import { CARS } from '../shared/models.js'
import { makePickups } from '../shared/items.js'
import { PAD, padSpan } from '../shared/surfaces.js'

const models = Object.keys(CARS)
const speeds = [47, 55, 65, 77, 84]
const offsets = [-1.65, -0.9, 0, 0.9, 1.65]
const clamp = (x, lo = -1, hi = 1) => Math.max(lo, Math.min(hi, x))
const rounded = x => Math.round(x * 100) / 100

// Only the player moves. Preserve the authority's handling of contact,
// item pickup, air time, cooldowns and burst accounting at each tick.
export function drive(track, { model, v, x, s, end, route = 0, aim, driftUntil = 0 }) {
  const race = createRace([{ id: 'test', name: 'Test', model, power: 'factory' }], track.id)
  race.cars.length = 1
  const car = race.cars[0]
  const branch = track.branch(s)
  if (branch && !route) {
    const side = branch.side
    const limit = track.edge(s, side) - 1.05
    x = side * Math.min(x * side, limit)
  }
  Object.assign(car, { x, s, route, v })
  let latest = 0
  const result = { model, v, pads: [], impacts: [], crossings: [], air: [], mud: false, rail: false }
  const controls = { test: { gas: true, boost: v >= 65 } }
  for (let i = 0; car.s < end; i++) {
    if (i > 900) throw Error(`Stalled at ${track.id} ${car.s}`)
    let target = aim(car)
    if (target !== null) {
      for (const p of race.obstacles) {
        if (p.route !== car.route || p.cooldown || p.s < car.s - 2 || p.s > car.s + 35) continue
        if (Math.abs(p.x - target) < p.radius + 1.55) target = p.x - Math.sign(p.x) * (p.radius + 1.55)
      }
    }
    const curve = car.route ? track.sample(car.s, 0, car.route).curvature : track.bend(car.s)
    const tight = Math.abs(curve) > 0.013
    const correction = !tight
      ? clamp(curve * car.v * car.v * 0.016, -0.45, 0.45)
      : clamp(
          (curve * car.v * car.v * (car.route ? 0.004 : 0.012)) / (CARS[model].grip * track.grip),
          -0.55,
          0.55
        )
    controls.test.steer =
      target === null ? 0 : clamp((target - car.x - car.vx * 0.1) * (tight ? 0.52 : 0.58) + correction)
    controls.test.drift = car.s < driftUntil
    // Preserve each launch speed. Judge obstacle placement with a driver
    // who brakes for the next bend and accelerates back out of it.
    const setup = CARS[model]
    const limit = cornerLimit(track, setup, car.route)
    let safe = Infinity
    for (let distance = 0; distance <= 80; distance += 4) {
      const at = car.s + distance
      const bend = car.route ? track.sample(at, 0, car.route).curvature : track.bend(at)
      safe = Math.min(safe, (0.89 * limit) / Math.abs(bend) + 2 * setup.brake * distance * 0.86)
    }
    controls.test.brake = !car.air && car.v * car.v > safe
    // A held brake declines a strip. Lift for the contact tick on a
    // lined-up approach, then brake for the bend at the new speed.
    if (controls.test.brake && !car.route && !car.padCharge) {
      const next = car.s + car.v * DT
      if (track.pads.some(p => Math.abs(p.s - next) < padSpan(p) && Math.abs(p.x - car.x) < PAD.half))
        controls.test.brake = false
    }
    const flying = car.air > 0
    stepRace(race, controls, DT)
    result.rail ||= car.railTime > 0
    result.mud ||= car.muddy
    if (flying && !car.air) result.landing ??= rounded(car.s)
    for (const event of race.events) {
      if (event.id <= latest) continue
      latest = event.id
      const at = rounded(car.s)
      switch (event.type) {
        case 'pad':
          result.pads.push(at)
          break
        case 'jump':
          result.air.push(at)
          break
        case 'split':
        case 'merge':
          result.crossings.push(event.type)
          break
        case 'pickup':
          result.pickup = { s: at, type: event.item }
          break
        case 'impact':
        case 'scrape':
          result.impacts.push({
            source: event.source,
            s: at,
            hard: event.type === 'impact' && event.strength >= 0.6
          })
      }
    }
  }
  result.time = rounded(race.time - (car.s - end) / Math.max(1, car.v))
  return result
}

export function approach(track, ramp, { model, v, dx, style = 'center', direct = false }) {
  const lane = ramp.x + dx
  const pad = track.pads.find(p => p.s > ramp.s && p.s < ramp.s + 108)
  const cut = track.cuts.find(c => c.start > ramp.s && c.start <= ramp.s + 165)
  const fork = style === 'cut' || style === 'main'
  return drive(track, {
    model,
    v,
    x: lane,
    s: ramp.s - (direct ? 12.5 : 52),
    end: fork ? cut.start + 34 : ramp.s + 118,
    aim(car) {
      if (car.s < ramp.s + 0.4) return direct ? null : lane
      if (fork) return car.route ? 0 : cut.side * (style === 'cut' ? 5.75 : -2.5)
      if (style === 'release') return null
      if (style === 'hold') return ramp.x
      if (style === 'pad' && pad) return pad.x
      return 0
    }
  })
}

export function sequence(track, a, b, { model, v, dx = 0, hold = false }) {
  return drive(track, {
    model,
    v,
    x: a.x + dx,
    s: a.s - 34,
    end: b.s + 18,
    aim(car) {
      if (car.route) return 0
      return hold || car.s <= a.s - 5 ? a.x : b.x
    }
  })
}

export function merge(track, cut, { model, v, dx, route, style }) {
  const pad = track.pads.find(p => p.s > cut.start && p.s < cut.end)
  const start = route || !pad ? cut.end - 60 : pad.s - 8
  const lane = (at, x, width) => clamp(x, width - track.edge(at, -1), track.edge(at, 1) - width)
  return drive(track, {
    model,
    v,
    route,
    x: route ? dx : lane(start, (pad?.x ?? 0) + dx, 1.4),
    s: start,
    end: cut.end + 40,
    aim(car) {
      if (!route && pad && car.s <= pad.s + 0.15) return pad.x
      if (style === 'release') return null
      const gap = cut.end - car.s
      if (car.route) return style === 'center' && gap < 15 ? -1.2 * cut.side : 0
      if (style === 'center') return 0
      const outside = cut.side * 5.25
      if (gap <= 0 || style === 'early') return outside
      if (style === 'guide' && gap < 18) return 0
      return lane(car.s + Math.min(gap - 0.01, car.v * 0.32), outside, 1.55)
    }
  })
}

function sample(delta, fn) {
  return delta.flatMap(dx => speeds.flatMap(v => models.map(model => fn({ dx, model, v }))))
}

function summarize(rows) {
  const count = predicate => rows.filter(predicate).length
  const hard = rows.filter(r => r.impacts.some(e => e.hard))
  const lands = rows.filter(r => r.landing).map(r => r.landing)
  const hits = {}
  for (const { impacts } of rows) {
    for (const e of impacts) {
      if (!e.hard) continue
      const k = e.source + ' ' + Math.round(e.s)
      hits[k] = (hits[k] || 0) + 1
    }
  }
  return {
    n: rows.length,
    launches: count(r => r.air.length),
    landing: lands.length ? [Math.min(...lands), Math.max(...lands)] : null,
    pad: count(r => r.pads.length),
    pickup: count(r => r.pickup),
    crossing: count(r => r.crossings.length),
    mud: count(r => r.mud),
    rail: count(r => r.rail),
    hard: hard.length,
    hits
  }
}

function features(track) {
  return [
    ...track.pads.map(p => ({ ...p, kind: 'pad' })),
    ...track.ramps.map(p => ({ ...p, kind: 'jump' })),
    ...makePickups(track).map(p => ({ ...p, kind: 'pickup' }))
  ].sort((a, b) => a.s - b.s)
}

function touched(run, target) {
  if (target.kind === 'pickup')
    return run.pickup?.type === target.type && Math.abs(run.pickup.s - target.s) < 2.2
  if (target.kind === 'pad') return run.pads.some(s => Math.abs(s - target.s) <= padSpan(target) + 1.6)
  return run.air.some(s => Math.abs(s - target.s) < 5)
}

function sweep(track) {
  const write = (cell, runs) => console.log(JSON.stringify({ track: track.id, ...cell, ...summarize(runs) }))
  for (const ramp of track.ramps) {
    const s = ramp.s
    for (const direct of [true, false]) {
      for (const style of ['release', 'hold', 'center', 'pad']) {
        const profile = direct ? 'direct' : 'runup'
        write(
          { profile, s, style },
          sample(offsets, p => approach(track, ramp, { ...p, direct, style }))
        )
      }
    }
    if (track.cuts.some(c => c.start > s && c.start <= s + 165)) {
      for (const style of ['cut', 'main'])
        write(
          { profile: 'fork', s, style },
          sample(offsets, p => approach(track, ramp, { ...p, style }))
        )
    }
    const pad = track.pads.find(p => p.s > s && p.s < s + 108)
    for (const style of ['hold', 'center', 'pad', 'neutral']) {
      const passive = style === 'neutral'
      const lanes = passive ? [-5.25, -3.25, -1.25, 0, 1.25, 3.25, 5.25] : [-5.25, -3.25, 0, 3.25, 5.25]
      const runs = sample(lanes, ({ dx, model, v }) =>
        drive(track, {
          model,
          v,
          x: dx,
          s: s - 52,
          end: s + 118,
          aim(car) {
            if (passive) return null
            if (car.s < s + 0.4 || style === 'hold') return dx
            return style === 'pad' && pad ? pad.x : 0
          }
        })
      )
      write({ profile: 'flat', s, style }, runs)
    }
  }
  for (const cut of track.cuts) {
    for (const route of [0, cut.route]) {
      for (const style of ['center', 'outer', 'release', 'early', 'guide']) {
        const runs = sample([-0.55, 0, 0.55], p => merge(track, cut, { ...p, route, style }))
        write({ profile: 'merge', s: cut.end, route, style }, runs)
      }
    }
  }
  const points = features(track)
  for (const a of points) {
    for (const b of points) {
      if (a.s >= b.s || b.s - a.s > 165 || (a.kind === 'pickup' && b.kind === 'pickup')) continue
      for (const hold of [false, true]) {
        if (hold && b.kind === 'pickup' && Math.abs(a.x - b.x) > 2.7) continue
        const runs = sample([-0.9, 0, 0.9], p => sequence(track, a, b, { ...p, hold }))
        const first = runs.filter(r => touched(r, a))
        write(
          {
            profile: 'link',
            s: a.s,
            x: a.x,
            to: b.s,
            lane: b.x,
            hold,
            first: first.length,
            both: first.filter(r => touched(r, b)).length,
            late: first.filter(r => a.kind === 'jump' && r.landing > b.s + 2.1).length
          },
          runs
        )
      }
    }
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const names = process.argv.slice(2)
  for (const id of names.length ? names : Object.keys(TRACKS)) {
    if (!Object.hasOwn(TRACKS, id)) throw Error('Unknown track ' + id)
    sweep(TRACKS[id])
  }
}
