import { traction } from './vehicle.js'
import { LENGTH, HALF_WIDTH, sample } from './track.js'

export const GRID = 8
export const LAPS = 2
export const DT = 1 / 60
export const COLORS = ['#ffad05', '#f33936', '#00b9f2', '#ab62ff', '#e9eeef', '#8fd520', '#fe4185', '#1c283b']
export const POWERS = {
  pack: { name: 'Pack Leader', description: 'Gain speed near other racers.' },
  pursuit: { name: 'Pursuit', description: 'Recharge boost faster when behind.' },
  flow: { name: 'Flow', description: 'Earn stronger boosts from drifting.' }
}
export const ITEMS = {
  bolt: { name: 'Bolt', color: '#ff4b47', description: 'Fire a tracking shot down your lane.' },
  mine: { name: 'Mine', color: '#b66bff', description: 'Drop a trap behind you.' },
  shield: { name: 'Shield', color: '#19dcff', description: 'Block one hit for 4 seconds.' },
  turbo: { name: 'Turbo', color: '#ddff39', description: 'Get 1.6 seconds of free boost.' }
}
// Each strip is 8 m by 3.2 m. Mix late apexes with wider exit lines.
export const PADS = [
  { s: 66, x: 4.8 },
  { s: 392, x: -4.8 },
  { s: 661, x: -5.8 },
  { s: 1068, x: 4.7 },
  { s: 1444, x: -5.1 }
]
// s is the lip of each ramp and the centre of each mud patch. Three ramps
// clear mud on the same line. The others leave room for a clean inside pass.
export const RAMPS = [
  { s: 207, x: 3.8 },
  { s: 570, x: -4.6 },
  { s: 826, x: -1.2 },
  { s: 1238, x: 4.4 }
]
export const MUD = [
  { s: 234, x: 3.8 },
  { s: 461, x: 4.5 },
  { s: 599, x: -4.8 },
  { s: 872, x: 4.6 },
  { s: 1265, x: 4.5 }
]

const EDGE = HALF_WIDTH - 1.05
const END = LENGTH * LAPS
const LANES = [-5.25, 0, 5.25]
const PILOTS = ['Luca', 'Nova', 'Jett', 'Remi', 'Sol', 'Kira', 'Enzo', 'Aya']
const clamp = (n, low, high) => Math.max(low, Math.min(high, n))
const decay = (n, dt) => Math.max(0, n - dt)
// s is unwrapped for standings. Interactions use the shortest signed distance.
const gap = d => d - LENGTH * Math.round(d / LENGTH)

function makePickups() {
  const types = Object.keys(ITEMS)
  const pickups = []
  // Each crossing offers a reproducible choice. Rotate the missing type and
  // which lane carries each pickup, independently of players' positions.
  for (let row = 0; row < 8; row++) {
    LANES.forEach((x, lane) => {
      const type = types[(row + lane * (row % 2 ? 3 : 1)) % types.length]
      pickups.push({ id: pickups.length, s: (LENGTH * (row + 0.64)) / 8, x, type, cooldown: 0 })
    })
  }
  return pickups
}

function standings(cars) {
  const sorted = [...cars].sort((a, b) => (a.finish ?? Infinity) - (b.finish ?? Infinity) || b.s - a.s)
  sorted.forEach((car, index) => {
    car.rank = index + 1
  })
  return sorted
}

export function createRace(players = []) {
  const pilots = players.slice(0, GRID).map((player, i) => ({
    id: player.id,
    chassis: player.chassis,
    aero: player.aero,
    finishStyle: player.finishStyle,
    livery: player.livery,
    decal: player.decal,
    name: player.name,
    color: player.color || COLORS[i],
    power: Object.hasOwn(POWERS, player.power) ? player.power : 'pack',
    bot: false
  }))
  const paints = COLORS.filter(color => !pilots.some(p => p.color === color))
  // Put the first humans in the middle row, with rivals in view.
  const grid = [
    [0, 12],
    [-5, 12],
    [5, 12],
    [2.5, 19],
    [-2.5, 19],
    [-5, 5],
    [5, 5],
    [0, 5]
  ]
  const cars = grid.map(([x, distance], i) => {
    const pilot = pilots[i] ?? {
      id: 'bot' + i,
      name: PILOTS[i],
      color: paints.shift(),
      power: Object.keys(POWERS)[i % 3],
      bot: true
    }
    return {
      ...pilot,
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
  return { time: 0, cars, pickups: makePickups(), projectiles: [], events: [], sequence: 0 }
}

function emit(race, type, car, item, attacker) {
  race.events.push({ id: ++race.sequence, time: race.time, type, car: car.id, item, attacker })
}

function proximity(car, rivals, leader) {
  let near = false
  car.drafting = false
  for (const other of rivals) {
    if (other === car || other.finish !== null) continue
    const ds = gap(other.s - car.s)
    const dx = Math.abs(other.x - car.x)
    if (ds * ds + dx * dx < 12 * 12) near = true
    if (car.v > 14 && ds > 3 && ds < 45 && dx < 3.6) car.drafting = true
  }
  if (car.power === 'pack') car.active = near
  if (car.power === 'pursuit') car.active = leader - car.s > 8
}

// Height and pitch are relative to the road. Use the same ballistic arc on
// sloped sections, and ease the nose level just before the wheels touch down.
function jump(car, previous, dt) {
  const gravity = 22
  const slope = 1.7 / 12
  if (car.air > 0) {
    car.air = decay(car.air, dt)
    car.lift = car.air ? Math.max(0, car.lift + (car.vy - (gravity * dt) / 2) * dt) : 0
    car.vy = car.air ? car.vy - gravity * dt : 0
    car.tilt = Math.atan2(car.vy, Math.max(30, car.v)) * Math.min(1, car.air * 7)
    return
  }

  for (const ramp of RAMPS) {
    const remaining = gap(ramp.s - car.s)
    if (remaining > 12 || gap(ramp.s - previous) <= 0 || Math.abs(ramp.x - car.x) > 2.1) continue
    car.lift = (12 - Math.max(0, remaining)) * slope
    car.tilt = Math.atan(slope)
    if (remaining > 0) return
    car.vy = clamp(car.v * slope, 7.2, 10.5)
    car.air = (car.vy + Math.sqrt(car.vy ** 2 + 2 * gravity * car.lift)) / gravity
    car.turbo = Math.max(car.turbo, 1.1)
    car.boosting = true
    return 'jump'
  }
  // Leaving a ramp sideways produces a short natural drop without turbo.
  if (car.lift > 0) car.air = Math.sqrt((2 * car.lift) / gravity)
}

// Shared with client-side prediction. All car-specific timers use seconds.
// Steering requests lateral speed. The road supplies the heading, leaving
// players free to choose a line, counter outward slip and line up attacks.
export function predictCar(car, input = {}, dt = DT) {
  const k = sample(car.s).curvature
  const steer = clamp(Number(input.steer) || 0, -1, 1)
  car.steer += (steer - car.steer) * (1 - Math.exp(-16 * dt))
  car.braking = !!input.brake
  for (const timer of ['hit', 'shield', 'turbo', 'immunity', 'railTime']) {
    car[timer] = decay(car[timer], dt)
  }

  const onRail = Math.abs(car.x) > EDGE - 0.1
  car.drifting =
    !!input.drift && !onRail && !car.air && !car.hit && !car.braking && car.v > 22 && k * steer > 0.004
  const flow = car.power === 'flow'
  if (flow) car.active = car.drifting
  const release = !car.drifting && car.driftTime >= 0.35 && !onRail && !car.hit && !car.braking
  if (release) {
    car.turbo = Math.max(car.turbo, Math.min(0.7, 0.23 + car.driftTime * 0.3) * (flow ? 1.5 : 1))
  }
  car.driftTime = car.drifting ? car.driftTime + dt : 0

  const useBoost =
    !car.turbo && !car.hit && !car.braking && input.boost && car.boost >= (car.boosting ? 0.01 : 6)
  car.boosting = !!((useBoost || car.turbo) && !car.braking)
  const pursuit = car.active && car.power === 'pursuit'
  const regen = 3.2 + (car.drafting ? 5 : 0) + (pursuit ? 4.5 : 0)
  const charge = car.drifting ? (flow ? 13 : 8) : 0
  car.boost = clamp(car.boost + ((useBoost ? -32 : regen) + charge) * dt, 0, 100)

  const cruise =
    50 + (input.gas ? 1.5 : 0) + (car.drafting ? 5 : 0) + (car.power === 'pack' && car.active ? 2.4 : 0)
  const pace = car.bot ? (input.pace ?? 1) : 1
  car.muddy = !car.air && MUD.some(p => Math.abs(gap(p.s - car.s)) < 9 && Math.abs(p.x - car.x) < 2.5)
  const target =
    (cruise * pace * (car.muddy ? 0.75 : 1) + (car.boosting ? 15 : 0)) *
    (onRail ? 0.92 : 1) *
    (car.hit ? 0.78 : 1)
  const acceleration = car.boosting ? 40 : 17
  const oldSpeed = car.v
  car.v = car.braking
    ? decay(car.v, 36 * dt)
    : car.v + clamp(target - car.v, (car.muddy ? -38 : -25) * dt, acceleration * dt)

  // Shorten the line on the inside edge, bounded on tight corners.
  traction(car, k, (car.v - oldSpeed) / dt, dt)
  car.x += car.vx * dt
  if (Math.abs(car.x) > EDGE) {
    car.x = Math.sign(car.x) * EDGE
    if (!car.railTime && Math.abs(car.vx) > 1) {
      car.v *= 0.91
      car.long = Math.min(car.long, -18)
      car.vx *= -0.3
    } else car.vx = 0
    car.railTime = 0.45
    car.driftTime = 0
  }
  const previous = car.s
  car.s += (car.v * dt) / clamp(1 - k * car.x, 0.94, 1.06)
  const launched = jump(car, previous, dt)
  if (launched) return launched
  const wasOnPad = car.onPad
  car.onPad = PADS.some(p => Math.abs(gap(p.s - car.s)) < 4 && Math.abs(p.x - car.x) < 1.6)
  if (car.onPad && !wasOnPad && !car.air && car.finish === null) {
    car.turbo = Math.max(car.turbo, 1.1)
    car.boosting = true
    car.v = Math.max(60, car.v)
    return 'pad'
  }
  if (release) return 'drift'
}

function useItem(race, car) {
  const type = car.item
  car.item = null
  emit(race, 'use', car, type)
  if (type === 'turbo') car.turbo = 1.6
  if (type === 'shield') car.shield = 4
  if (type === 'mine' || type === 'bolt') {
    const bolt = type === 'bolt'
    race.projectiles.push({
      id: ++race.sequence,
      type,
      owner: car.id,
      s: car.s + (bolt ? 2.8 : -3.5),
      x: car.x,
      v: bolt ? 102 : 0,
      life: bolt ? 2.3 : 7
    })
  }
}

function collect(race, sorted) {
  for (const car of sorted) {
    if (car.item || car.air || car.finish !== null) continue
    const pickup = race.pickups.find(
      p => !p.cooldown && Math.abs(gap(p.s - car.s)) < 2.1 && Math.abs(p.x - car.x) < 1.85
    )
    if (pickup) {
      pickup.cooldown = 0.55
      car.item = pickup.type
      emit(race, 'pickup', car, pickup.type)
    }
  }
}

function projectiles(race, dt) {
  race.projectiles = race.projectiles.filter(p => {
    p.life -= dt
    if (p.life <= 0) return false
    let closest = 95
    let target = null
    for (const car of race.cars) {
      if (car.id === p.owner || car.air || car.finish !== null) continue
      const ds = gap(car.s - p.s)
      const dx = car.x - p.x
      if (Math.abs(ds) < 2.5 && Math.abs(dx) < 1.65) {
        // A second attack during hit recovery is absorbed. Never stun-lock.
        if (car.immunity) return false
        if (car.shield) {
          car.shield = 0
          car.immunity = 0.7
          emit(race, 'block', car, p.type, p.owner)
        } else {
          car.v *= 0.73
          car.long = -36
          car.hit = 0.55
          car.immunity = 1.55
          car.turbo = 0
          car.boosting = false
          emit(race, 'hit', car, p.type, p.owner)
        }
        return false
      }
      if (ds > 0 && ds < closest && Math.abs(dx) < 5.5) {
        closest = ds
        target = car
      }
    }
    if (p.type === 'bolt' && target) {
      // Less lateral authority than a car so a late sidestep works.
      p.x += clamp(target.x - p.x, -6 * dt, 6 * dt)
    }
    p.s += p.v * dt
    return true
  })
}

function bump(cars) {
  for (let i = 0; i < cars.length; i++) {
    const a = cars[i]
    if (a.air || a.finish !== null) continue
    for (let j = i + 1; j < cars.length; j++) {
      const b = cars[j]
      if (b.air || b.finish !== null) continue
      const ds = gap(b.s - a.s)
      const dx = b.x - a.x
      if (Math.abs(ds) >= 4.45 || Math.abs(dx) >= 2.08) continue
      // Ease cars into neighboring lanes. A car caught behind a slower one
      // can slide by without losing all its speed or pushing it off course.
      const push = (Math.sign(dx) || 1) * Math.min(0.12, (2.08 - Math.abs(dx)) / 2)
      a.x = clamp(a.x - push, -EDGE, EDGE)
      b.x = clamp(b.x + push, -EDGE, EDGE)
      if (Math.abs(dx) < 1.3) {
        const [rear, front] = ds > 0 ? [a, b] : [b, a]
        if (rear.v > front.v) rear.v -= (rear.v - front.v) * 0.08
      }
    }
  }
}

function botInput(race, car, i) {
  const { time } = race
  const k = sample(car.s + car.v * 0.25).curvature
  const preferred = LANES[i % LANES.length]
  let aim = preferred * 0.62 + Math.sin(i + time * 0.85) * 2 + clamp(k * 165, -3, 3)
  // Some drivers stick to their own lanes, others chase an open pickup.
  if (!car.item) {
    let best = 12
    for (const p of race.pickups) {
      const ds = gap(p.s - car.s)
      if (p.cooldown || ds < -1 || ds > 55) continue
      const cost = Math.abs(p.x - car.x) + Math.abs(p.x - preferred) * 0.32
      if (cost < best) {
        best = cost
        aim = p.x
      }
    }
  }
  for (const p of race.projectiles) {
    const ds = gap(p.s - car.s)
    if (i % 3 && p.type === 'mine' && ds > 0 && ds < 28 && Math.abs(p.x - aim) < 2) {
      aim += p.x > 0 ? -3 : 3
    }
  }
  const steer = clamp((aim - car.x) * 0.34 + k * 22, -1, 1)
  const window = (time + i * 1.7) % 5
  return {
    steer,
    // Fixed pace per driver. No lap, finishing position or player-speed input.
    pace: [0.96, 0.99, 0.94, 0.95, 1, 0.87, 0.96, 0.925][i],
    gas: i % 2 === 0,
    boost: (time < 1.65 && i === 6) || ((window < 1.1 || END - car.s < 95) && car.v > 30),
    drift: i % 2 === 0 && (i === 4 || window > 3) && Math.abs(k) > 0.01,
    use: !!car.item && window > 1.6 && !car.hit
  }
}

export function stepRace(race, inputs = {}, dt = DT) {
  race.time += dt
  race.events = race.events.filter(event => race.time - event.time < 2)
  for (const p of race.pickups) p.cooldown = decay(p.cooldown, dt)
  const { cars } = race
  const leader = Math.max(...cars.map(c => Math.min(c.s, END)))
  for (const car of cars) proximity(car, cars, leader)
  for (const [i, car] of cars.entries()) {
    const finished = car.finish !== null
    const input = finished
      ? { steer: clamp(-car.x * 0.2, -1, 1) }
      : car.bot
        ? botInput(race, car, i)
        : inputs[car.id] || {}
    if (input.use && !car.using && car.item) useItem(race, car)
    car.using = !!input.use
    const previous = car.s
    const reward = predictCar(car, input, dt)
    if (reward) emit(race, reward, car)
    if (!finished && car.s >= END) {
      // Preserve sub-tick margins in close finishes.
      car.finish = race.time - (dt * (car.s - END)) / (car.s - previous)
      emit(race, 'finish', car)
    }
  }
  bump(cars)
  collect(race, standings(cars))
  projectiles(race, dt)
}
