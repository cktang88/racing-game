import { createRace, DT, stepRace } from '../shared/sim.js'
import { SOLO_ID } from './solo.js'

// Learn manual boost on the launch straight. The first bend then gives
// enough room to use the whole drift burst without moving the car back.
const launch = 12
const entry = 71
const turnTime = 0.15
const bank = 0.44
const burn = 0.65

export function trainingRace(driver) {
  const race = createRace([{ ...driver, id: SOLO_ID }], 'lido', 'tour', 0, false)
  race.id = 'training-' + Date.now().toString(36)
  race.pickups.length = race.obstacles.length = 0
  const me = race.cars[0]
  const start = me.s
  const controls = { [SOLO_ID]: {} }
  const training = {
    step: 'gas',
    direction: 'right',
    scale: 0,
    held: 0,
    progress: 0,
    burst: false,
    reward: 0,
    releaseBoost: false
  }
  let ticks = 0,
    paused = false,
    elapsed = 0
  const previous = {}
  let interpolate = false
  // Only interpolate the presentation pose. A tick at half speed spans
  // two paints at 60 Hz. The coach and controls always read real physics.
  const pose = { ...me }
  const cars = [pose]
  const view = { ...race, cars }
  const fields = ['s', 'x', 'v', 'vx', 'yaw', 'steer', 'yawRate', 'lat', 'long']

  function enter(step) {
    training.step = step
    training.held = training.progress = 0
  }

  // Hold the current pose while a driver reads, changes buttons or
  // recentres a thumb. Never consume an incomplete command as a mistake.
  function scale(input) {
    if (input.brake) return 0
    switch (training.step) {
      case 'gas':
        return input.gas ? 1 : 0
      case 'boost':
        if (training.releaseBoost) return input.gas && !input.boost ? 0.8 : 0
        return input.boost ? 0.52 : 0
      case 'steer':
        return input.gas && input.steer >= 0.24 ? 0.45 : 0
      case 'drift':
        return input.drift && input.steer >= 0.24 ? 0.5 : 0
      case 'release':
        if (training.burst) return input.gas ? 0.65 : 0
        return !input.drift && Math.abs(input.steer || 0) < 0.1 ? 0.5 : 0
      default:
        return 0
    }
  }

  function tick(input) {
    const { step, releaseBoost } = training
    const control = controls[SOLO_ID]
    control.steer = step === 'steer' || step === 'drift' ? input.steer : 0
    control.gas = !!input.gas
    control.drift = step === 'drift' && !!input.drift
    control.boost = step === 'boost' && !releaseBoost && !!input.boost
    interpolate = true
    for (const field of fields) previous[field] = me[field]
    stepRace(race, controls)
    ticks++
    switch (step) {
      case 'gas':
        training.progress = Math.min(1, (me.s - start) / (launch - start))
        if (me.s >= launch) enter('boost')
        break
      case 'boost':
        if (releaseBoost) {
          if (me.s >= entry) {
            training.releaseBoost = false
            enter('steer')
          }
        } else {
          if (me.manualBurn) training.held += DT
          training.progress = Math.min(1, training.held / burn)
          if (training.held + 1e-9 >= burn) training.releaseBoost = true
        }
        break
      case 'steer':
        training.held += DT
        training.progress = Math.min(1, training.held / turnTime)
        if (training.progress >= 1) enter('drift')
        break
      case 'drift':
        training.held = me.driftTime
        training.progress = Math.min(1, me.driftTime / bank)
        if (training.progress >= 1) enter('release')
        break
      case 'release':
        if (!training.burst) {
          training.reward = race.events.findLast(event => event.type === 'drift').burst
          training.burst = true
        }
        training.progress = Math.min(1, 1 - me.turbo / training.reward)
        if (!me.turbo) {
          enter('done')
          training.burst = false
          training.progress = 1
        }
        break
    }
  }

  return {
    race,
    me,
    training,
    cup: null,
    difficulty: race.difficulty,
    complete: false,
    get ticks() {
      return ticks
    },
    get paused() {
      return paused
    },
    pause(value) {
      paused = value
    },
    fire() {},
    swap() {},
    skipFinish() {},
    presentation() {
      const fraction = interpolate ? Math.max(0, Math.min(1, elapsed / DT)) : 1
      Object.assign(view, race)
      view.cars = cars
      view.time -= (1 - fraction) * DT
      Object.assign(pose, me)
      if (fraction < 1)
        for (const field of fields) pose[field] = previous[field] + fraction * (me[field] - previous[field])
      return view
    },
    advance(seconds, input = {}) {
      if (paused || !(seconds > 0) || !Number.isFinite(seconds)) return
      const speed = scale(input)
      // A stopped frame already shows the exact tick. Never interpolate
      // back toward its predecessor when the player resumes.
      if (!speed && training.scale) {
        interpolate = false
        elapsed = 0
      }
      training.scale = speed
      if (!speed) return
      elapsed += Math.min(seconds, 0.25) * speed
      while (elapsed + 1e-10 >= DT) {
        elapsed -= DT
        const step = training.step
        const burst = training.burst
        const release = training.releaseBoost
        tick(input)
        if (training.step !== step || burst !== training.burst || release !== training.releaseBoost) {
          elapsed = 0
          interpolate = false
          break
        }
      }
      training.scale = scale(input)
    }
  }
}
