import { createRace, DT, stepRace } from '../shared/sim.js'
import { CARS } from '../shared/models.js'
import { TUNE, driftBurst } from '../shared/tuning.js'
import { SOLO_ID } from './solo.js'

// The first right on Costa Lido is a long, shallow bend. Enter just
// beyond the first boost strip so a free drift burst is unambiguous.
const entry = 71
const turnTime = 0.15
const bank = 0.44
const burn = 0.95

export function trainingRace(driver) {
  const race = createRace([{ ...driver, id: SOLO_ID }], 'lido', 'tour', 0, false)
  race.id = 'training-' + Date.now().toString(36)
  race.pickups.length = race.obstacles.length = 0
  const me = race.cars[0]
  const start = structuredClone(me)
  const controls = { [SOLO_ID]: {} }
  const training = {
    step: 'gas',
    direction: 'right',
    scale: 1,
    held: 0,
    progress: 0,
    retries: 0,
    retry: '',
    cut: 0,
    burst: false,
    reward: 0,
    releaseBoost: false
  }
  let ticks = 0,
    paused = false,
    elapsed = 0,
    checkpoint,
    age = 0

  function enter(step) {
    training.step = step
    training.retry = ''
    training.held = training.progress = age = 0
  }

  // Keep the race and car references used by the renderer, HUD and
  // audio. Event IDs and the world clock never go backwards on a cut.
  function restore(frame) {
    Object.assign(me, structuredClone(frame))
    me.previousS = me.s
    race.events.length = race.projectiles.length = 0
    training.cut++
    training.burst = false
    training.releaseBoost = false
    elapsed = 0
  }

  function rollingStart(held) {
    // The free burst must never look like it spent the charge gained in
    // the bend, even as the car jumps back onto the practice straight.
    const charge = me.boost
    restore(start)
    me.boost = charge
    me.v = (CARS[me.model].cruise + TUNE.push) * 0.86
    enter('boost')
    training.releaseBoost = held
  }

  function retry(reason = '') {
    if (training.step === 'boost') rollingStart(false)
    else {
      if (training.step === 'done') checkpoint = null
      restore(checkpoint || start)
      enter(checkpoint ? 'steer' : 'gas')
      training.reward = 0
    }
    training.retries++
    training.retry = reason
  }

  // Spend real time at a different rate around each decision. A short
  // input window slows to a stop before a novice can lose the line while
  // reading. Never inject steering, throttle, drift or a burst.
  function scale(input) {
    switch (training.step) {
      case 'gas':
        if (!me.v && !input.gas) return 0
        return me.s > 57 ? 0.53 : 1
      case 'steer':
        return input.steer >= 0.24 ? 0.2 : age < 0.095 ? 0.055 : 0
      case 'drift':
        if (input.drift && input.steer >= 0.24) return 0.32
        return age < 0.075 ? 0.047 : 0
      case 'release':
        if (training.burst) return input.gas && !input.brake ? 0.48 : 0
        if (!input.drift && Math.abs(input.steer || 0) < 0.1) return 0.3
        return me.drifting && input.drift && input.steer >= 0.1 && age < 0.08 ? 0.045 : 0
      case 'boost':
        return !training.releaseBoost && input.boost && !input.brake ? 0.44 : 0
      default:
        return 0
    }
  }

  function tick(input) {
    // The same boost button can be bound to both actions. Let it request
    // a drift here, but reserve manual tank consumption for the last task.
    const turn = training.step !== 'gas' && training.step !== 'boost' && !training.burst
    const control = controls[SOLO_ID]
    control.steer = turn ? input.steer : 0
    control.gas = !!input.gas
    control.brake = !!input.brake
    control.drift = turn && !!input.drift && training.step !== 'steer'
    control.boost = training.step === 'boost' && !!input.boost
    const wasDrifting = me.drifting
    const earned = me.stats.drifts
    stepRace(race, controls)
    ticks++
    age += DT
    if (me.railTime || me.crash || me.scrape) return retry('Keep clear of the wall.')
    switch (training.step) {
      case 'gas':
        training.progress = Math.min(1, (me.s - start.s) / (entry - start.s))
        if (!me.v && me.s > start.s + 1) return retry('Hold Gas all the way to the bend.')
        if (me.s >= entry) {
          if (me.v < 27) return retry('Build more speed before the bend.')
          checkpoint = structuredClone(me)
          enter('steer')
        }
        break
      case 'steer':
        training.held = control.steer >= 0.24 ? training.held + DT : 0
        training.progress = Math.min(1, training.held / turnTime)
        if (training.progress >= 1) enter('drift')
        break
      case 'drift':
        training.held = me.driftTime
        training.progress = Math.min(1, me.driftTime / bank)
        if (training.progress >= 1) {
          enter('release')
          training.progress = 1
        } else if (wasDrifting && !me.drifting) {
          return retry('Hold the slide until the release cue.')
        }
        break
      case 'release':
        if (training.burst) {
          training.progress = Math.min(1, 1 - me.turbo / training.reward)
          if (!me.turbo) rollingStart(!!input.boost)
        }
        break
      case 'boost':
        if (me.manualBurn) training.held += DT
        training.progress = Math.min(1, training.held / burn)
        if (training.held + 1e-9 >= burn) {
          enter('done')
          training.progress = 1
        }
        break
    }

    if (me.stats.drifts > earned) {
      enter('release')
      training.reward = race.events.findLast(event => event.type === 'drift').burst
      training.burst = true
    } else if (training.step === 'release' && !training.burst) {
      if (!me.drifting) return retry('Release before reaching the shoulder.')
      training.reward = driftBurst(me.driftTime) * (me.power === 'flow' ? TUNE.flow : 1)
    }
    if (turn && !training.burst && (me.v < 16 || me.s > 150 || Math.abs(me.x) > 6.2))
      retry('Keep the car on the road through the bend.')
  }

  return {
    race,
    me,
    training,
    retry,
    cup: null,
    difficulty: race.difficulty,
    // Completion belongs to the coach. Never record a lap or finish.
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
    advance(seconds, input = {}) {
      if (paused || !(seconds > 0) || !Number.isFinite(seconds)) return
      // Letting go early is a real missed slide, even after the slow
      // input window has frozen. Return to turn-in rather than banking
      // a partial slide across several separate presses.
      if (training.step === 'drift' && me.drifting && !input.drift)
        retry('Hold the slide until the release cue.')
      if (!input.boost) training.releaseBoost = false
      training.scale = scale(input)
      elapsed += Math.min(seconds, 0.25) * training.scale
      while (elapsed + 1e-10 >= DT) {
        elapsed -= DT
        const previous = training.step
        const burst = training.burst
        tick(input)
        // Always present the next instruction before consuming its input.
        if (training.step !== previous || burst !== training.burst || !scale(input)) {
          elapsed = 0
          break
        }
      }
      training.scale = scale(input)
    }
  }
}
