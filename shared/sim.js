import { JUMP, PAD, LOOSE, gridSlots } from './surfaces.js'
import { LEVELS, RIVALS, rivalInput } from './rivals.js'
import { wheelOptions } from './styles.js'
import { CARS } from './models.js'
import { traction } from './vehicle.js'
import { TRACKS, trackFor } from './track.js'
import { resolveCars } from './contacts.js'
import { limitsAt, onBoundary, makeObstacles, contactCourse, advanceAlong, routeGuide } from './course.js'
import { modelFor, powerFor, recordEvent as emit, surroundings, drivingTrait, onLanding } from './powers.js'
import { makePickups, collect, advanceItems, useItems } from './items.js'

export const GRID = 8
export const LAPS = 2
export const DT = 1 / 60
export const COLORS = RIVALS.map(r => r.color)
export { MODELS, POWERS } from './powers.js'
export { ITEMS } from './items.js'
export const { pads: PADS, ramps: RAMPS, dirt: MUD } = TRACKS.lido
const clamp = (n, low, high) => Math.max(low, Math.min(high, n))
const decay = (n, dt) => Math.max(0, n - dt)
function standings(cars) {
  const sorted = [...cars].sort((a, b) => {
    if (a.finish === null && b.finish === null) return b.s - a.s
    // Keep the order entering the line on an exact timing tie. The cars
    // continue rolling for the camera after their finishing times freeze.
    return (a.finish ?? Infinity) - (b.finish ?? Infinity) || a.rank - b.rank
  })
  sorted.forEach((car, index) => {
    car.rank = index + 1
  })
  return sorted
}

export function createRace(players = [], trackId = 'lido', difficulty = 'sport') {
  const track = trackFor(trackId)
  const pilots = players.slice(0, GRID).map((player, i) => ({
    id: player.id,
    chassis: player.chassis,
    aero: player.aero,
    finishStyle: player.finishStyle,
    livery: player.livery,
    decal: player.decal,
    ...wheelOptions(player),
    name: player.name,
    color: player.color || COLORS[i],
    model: modelFor(player),
    power: powerFor(player),
    bot: false
  }))
  // Redirect only a paint already taken by a human. Avoid cascading
  // through the rest of the grid when their colours shift by one slot.
  const taken = new Set(pilots.map(p => String(p.color).toLowerCase()))
  const spare = COLORS.slice(0, pilots.length).filter(c => !taken.has(c))
  const grid = gridSlots(track)
  const cars = grid.map(([x, distance], i) => {
    const { name, color, model, power, chassis, aero, finishStyle, livery, decal } = RIVALS[i]
    const pilot = pilots[i] ?? {
      id: 'bot' + i,
      name,
      color: taken.has(color) ? spare.shift() : color,
      model,
      power,
      chassis,
      aero,
      finishStyle,
      livery,
      decal,
      bot: true
    }
    return {
      ...pilot,
      track: track.id,
      route: 0,
      stats: { passes: 0, pickups: 0, hits: 0, struck: 0, blocks: 0, jumps: 0, drifts: 0, cuts: 0, laps: [] },
      powerTimer: 0,
      powerCooldown: 0,
      meter: 0,
      passLap: 0,
      ahead: 0,
      passed: 0,
      borrowed: false,
      phase: 0,
      oil: 0,
      rampFlight: false,
      hopFlight: false,
      crash: 0,
      scrape: 0,
      impactCooldown: 0,
      tireS: null,
      s: -distance,
      x,
      v: 0,
      vx: 0,
      yaw: 0,
      yawRate: 0,
      lat: 0,
      long: 0,
      steer: 0,
      boost: 60,
      boosting: false,
      braking: false,
      drifting: false,
      drafting: false,
      wake: 0,
      active: false,
      item: null,
      shield: 0,
      hit: 0,
      turbo: 0,
      driftTime: 0,
      immunity: 0,
      railTime: 0,
      using: false,
      onPad: false,
      finish: null,
      air: 0,
      lift: 0,
      tilt: 0,
      vy: 0,
      muddy: false
    }
  })
  standings(cars)
  return {
    track: track.id,
    difficulty: typeof difficulty === 'string' && Object.hasOwn(LEVELS, difficulty) ? difficulty : 'sport',
    time: 0,
    cars,
    pickups: makePickups(track),
    obstacles: makeObstacles(track),
    projectiles: [],
    events: [],
    sequence: 0
  }
}

// Height and pitch are relative to the road. Use the same ballistic arc on
// sloped sections, and ease the nose level just before the wheels touch down.
function jump(car, previous, dt, track) {
  const { gap } = track
  const gravity = 22
  const slope = JUMP.height / JUMP.run
  if (car.air > 0) {
    car.air = decay(car.air, dt)
    car.lift = car.air ? Math.max(0, car.lift + (car.vy - (gravity * dt) / 2) * dt) : 0
    car.vy = car.air ? car.vy - gravity * dt : 0
    car.tilt = Math.atan2(car.vy, Math.max(30, car.v)) * Math.min(1, car.air * 7)
    return
  }

  for (const ramp of track.ramps) {
    const remaining = gap(ramp.s - car.s)
    if (
      car.route ||
      remaining > JUMP.run ||
      gap(ramp.s - previous) <= 0 ||
      Math.abs(ramp.x - car.x) > JUMP.half
    )
      continue
    car.lift = (JUMP.run - Math.max(0, remaining)) * slope
    car.tilt = Math.atan(slope)
    if (remaining > 0) return
    car.vy = clamp(car.v * slope, 7.2, 10.5)
    car.air = (car.vy + Math.sqrt(car.vy ** 2 + 2 * gravity * car.lift)) / gravity
    car.turbo = Math.max(car.turbo, 1.1)
    car.boosting = true
    car.rampFlight = true
    return 'jump'
  }
  // Leaving a ramp sideways produces a short natural drop without turbo.
  if (car.lift > 0) car.air = Math.sqrt((2 * car.lift) / gravity)
}

// Shared with client-side prediction. All car-specific timers use seconds.
// Steering requests lateral speed. The road supplies the heading, leaving
// players free to choose a line, counter outward slip and line up attacks.
export function predictCar(car, input = {}, dt = DT, context) {
  const track = trackFor(car.track)
  const { gap } = track
  const setup = CARS[car.model] || CARS.pack
  const point = track.sample(car.s, 0, car.route)
  const k = point.curvature
  const steer = clamp(Number(input.steer) || 0, -1, 1)
  car.steer += (steer - car.steer) * (1 - Math.exp(-setup.response * dt))
  car.braking = !!input.brake
  for (const timer of ['hit', 'shield', 'turbo', 'immunity', 'railTime', 'crash', 'phase', 'oil']) {
    car[timer] = decay(car[timer] || 0, dt)
  }

  const onRail = onBoundary(car, track)
  car.drifting =
    !!input.drift && !onRail && !car.air && !car.hit && !car.braking && car.v > 22 && k * steer > 0.004
  const flow = car.power === 'flow'
  if (flow) car.active = car.drifting
  const release = !car.drifting && car.driftTime >= 0.35 && !onRail && !car.hit && !car.braking
  if (release) {
    car.turbo = Math.max(car.turbo, Math.min(0.7, 0.23 + car.driftTime * 0.3) * (flow ? 1.5 : 1))
  }
  car.driftTime = car.drifting ? car.driftTime + dt : 0

  car.muddy =
    !car.air &&
    !car.route &&
    track.dirt.some(p => Math.abs(gap(p.s - car.s)) < LOOSE.span && Math.abs(p.x - car.x) < LOOSE.half)
  const bog = car.muddy && car.power !== 'trail'
  const bonus = drivingTrait(car, k, dt, context?.notify)
  const useBoost =
    !car.turbo && !car.hit && !car.braking && input.boost && car.boost >= (car.boosting ? 0.01 : 6)
  car.boosting = !!((useBoost || car.turbo) && !car.braking)
  const pursuit = car.active && car.power === 'pursuit'
  const regen =
    3.2 + (car.drafting ? 5 : 0) + (pursuit ? 4.5 : 0) + (car.active && car.power === 'relay' ? 10 : 0)
  const charge = car.drifting ? (flow ? 13 : 8) + setup.driftCharge : 0
  car.boost = clamp(car.boost + ((useBoost ? -32 : regen) + charge) * dt, 0, 100)

  const cruise = setup.cruise + (input.gas ? 1.5 : 0) + (car.drafting ? 5 : car.wake || 0) + bonus
  const pace = car.bot ? (input.pace ?? 1) : 1
  const target =
    (cruise * pace * (bog ? (track.id === 'caldera' ? 0.78 : track.id === 'nami' ? 0.83 : 0.75) : 1) +
      (car.boosting ? 15 : 0)) *
    (onRail ? 0.92 : 1) *
    (car.hit ? 0.78 : 1)
  const acceleration = car.boosting ? setup.boostAcceleration : setup.acceleration
  const oldSpeed = car.v
  car.v = car.braking
    ? decay(car.v, 36 * dt)
    : car.v + clamp(target - car.v, (bog ? -38 : -25) * dt, acceleration * dt)

  // Shorten the line on the inside edge, bounded on tight corners.
  traction(car, k, (car.v - oldSpeed) / dt, dt, track.grip * setup.grip, routeGuide(car, track))
  car.x += car.vx * dt
  const previous = car.s
  const crossing = advanceAlong(car, car.v * dt, track, point)
  const wasAir = car.air > 0
  const launched = jump(car, previous, dt, track)
  if (wasAir && !car.air) onLanding(car, context?.notify)
  contactCourse(car, track, dt, context)
  if (crossing) return crossing
  if (launched) return launched
  const wasOnPad = car.onPad
  car.onPad =
    !car.route &&
    track.pads.some(p => Math.abs(gap(p.s - car.s)) < PAD.span && Math.abs(p.x - car.x) < PAD.half)
  if (car.onPad && !wasOnPad && !car.air && car.finish === null) {
    car.turbo = Math.max(car.turbo, 1.1)
    car.boosting = true
    car.v = Math.max(60, car.v)
    return 'pad'
  }
  if (release) return 'drift'
}

export function stepRace(race, inputs = {}, dt = DT) {
  race.time += dt
  race.events = race.events.filter(event => race.time - event.time < 2)
  for (const p of race.pickups) p.cooldown = decay(p.cooldown, dt)
  const { cars, obstacles } = race
  for (const p of obstacles) p.cooldown = decay(p.cooldown, dt)
  const track = trackFor(race.track)
  const END = track.length * LAPS
  const notify = (car, event) => {
    if (car.finish !== null) return
    race.events.push({
      ...event,
      car: car.id,
      id: ++race.sequence,
      time: race.time,
      s: car.s,
      x: car.x,
      lift: car.lift,
      route: car.route
    })
  }
  const context = { obstacles, notify }
  const leader = Math.max(...cars.map(c => Math.min(c.s, END)))
  for (const car of cars) surroundings(car, cars, leader, track, dt, notify)
  const requests = []
  const controls = cars.map((car, i) => {
    const finished = car.finish !== null
    if (!car.bot && car.intent) car.intent = null
    const input = finished
      ? { steer: clamp(-car.x * 0.2, -1, 1) }
      : car.bot
        ? rivalInput(race, car, i, track, END)
        : inputs[car.id] || {}
    if (input.use && !car.using && car.item) requests.push({ car, item: car.item })
    car.using = !!input.use
    return input
  })
  if (requests.length) useItems(race, requests, notify, track)
  for (let i = 0; i < cars.length; i++) {
    const car = cars[i],
      input = controls[i]
    const finished = car.finish !== null
    const previous = car.s
    car.previousS = previous
    const reward = predictCar(car, input, dt, context)
    if (!finished && reward) {
      emit(race, reward, car)
      if (reward === 'jump') car.stats.jumps++
      if (reward === 'drift') car.stats.drifts++
      if (reward === 'merge') car.stats.cuts++
    }
    const next = (car.stats.laps.length + 1) * track.length
    if (!finished && car.s >= next) {
      const time = race.time - (dt * (car.s - next)) / Math.max(0.0001, car.s - previous)
      const preceding = car.stats.laps.reduce((acc, n) => acc + n, 0)
      car.stats.laps.push(time - preceding)
      if (next < END) emit(race, 'lap', car)
    }
    if (!finished && car.s >= END) {
      // Preserve sub-tick margins in close finishes.
      car.finish = race.time - (dt * (car.s - END)) / (car.s - previous)
      emit(race, 'finish', car)
    }
  }
  resolveCars(cars, dt, notify, limitsAt, track.length)
  collect(race, standings(cars), notify)
  advanceItems(race, dt, notify)
}
