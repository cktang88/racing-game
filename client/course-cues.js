import { faroClock } from './formation.js'
import { tournaments, tournament } from './tournaments.js'
import { scoopClock } from './lido-scoop.js'

// Trigger at the chase driver's approach, then let falling debris and
// sound run in race seconds even when the driver brakes. Nothing here
// modifies a vehicle, the collision map or the multiplayer timeline.
export const abbeyGate = 3580
export const fountainStation = 2265
export const monarchGrove = 496
export const bellStrokes = [0.63, 0.96, 1.22, 2.14, 2.26, 2.43]
export const slideBeats = [0.06, 0.59, 1.51, 1.83, 2.17, 2.58]
export const blastBeats = [0, 0.17, 0.51, 1.02]
// The first small firebrand precedes the main stone by up to 0.71 s.
export const breachFlight = 1.75
const breachLaunch = -breachFlight - 0.71
export const armRelease = 0.65
export const towerFlight = 3.28
// The mounted charge, field spectators and sound share this instant.
export const joustStrike = 2.87
export function joustContact(pace, narrow = 0, station = tournaments[0].station) {
  // Leave the driver enough road to see the gauntlet land 0.73 s
  // after the hit. Keep a wider angle between the helmets at a crawl.
  const wide = Math.max(37, 16 + pace * 0.73)
  const { portraitLead, minLead } = tournament(station)
  const phone = Math.max(minLead, portraitLead + pace * 0.44)
  return station - (wide + narrow * (phone - wide))
}
const [joustCue, returnTilt] = tournaments.map(({ station, side }) => [
  'joust', joustContact(40, 0, station) - 40 * joustStrike, station, side, joustStrike
])
export { joustCue }
// A bank spans two or three pairs of racks on every fourth suspender.
// The interval preserves the fastest cadence when a boost closes the gap.
export const hibanaSpacing = (260 * 4) / 32
function salute(row, interval, beats) {
  const rack = 1932 + (260 * 5) / 32 + row * hibanaSpacing
  return ['salute', 1886 + row * hibanaSpacing, rack, -1, 1.66, { interval, beats }]
}

export const cues = {
  vale: [
    ['breach', 944, 1040, 1],
    ['breach', 1060, 1130, -1],
    ['breach', 1162, 1250, -1],
    ['breach', 1309, 1370, -1],
    ['breach', 1373, 1460, -1],
    ['harvest', 2194, 2266, -1],
    joustCue,
    ['bells', 3486, abbeyGate, -1],
    // These machines hit the towers. The wall volleys above come from
    // across the road. Frame each arm before its tip leaves the lens.
    // The last station is the landing site for the opposite-side report.
    ['cast', 699, 824, -1, armRelease, 1040],
    ['cast', 752, 900, 1, armRelease, 1040],
    ['cast', 814, 975, -1, armRelease, 1058],
    ['cast', 1466, 1604, 1, armRelease, 1460],
    returnTilt
  ],
  lido: [
    ['surf', 603, 681, -1],
    ['gulls', 1184, 1254, -1],
    ['surf', 2470, 2545, -1]
  ],
  caldera: [
    ['blast', 588, 680, 1],
    ['blast', 1210, 1290, -1],
    ['steam', 1964, 2040, -1],
    // First the upper lake, then the far side of the rim viaduct.
    ['eruption', 2460, 2600, 1, 2.25],
    ['eruption', 2524, 2664, 1, 2.25]
  ],
  nami: [
    ['shells', 42, 166, 1],
    ['shells', 1456, 1578, -1],
    salute(0, 0, [0.14, 0.68]),
    salute(2, 1.06, [0.14, 0.64]),
    salute(4, 0.98, [0.14, 0.58, 1]),
    ['foundry', 2306, 2380, 1]
  ],
  spire: [
    ['monarchs', 416, monarchGrove, -1, 1.57],
    ['slide', 1278, 1394, 1, 1.9],
    ['flypast', 1956, 2101, 1, 1.78],
    ['condors', 2352, 2425, 1],
    ['condors', 3090, 3170, 1]
  ],
  delta: [
    ['petals', 48, 128, 1],
    ['spill', 2133, fountainStation, -1, 2.32],
    ['starlings', 3940, 4020, 1],
    ['petals', 5960, 6040, -1]
  ]
}

// One timeline per local game. Only the player attached to the grid owns
// it. Changing the camera to a rival never transfers that ownership.
// The renderer can skip a busy frame while the sound mix keeps ticking.
// Both consumers read the same launch times, even during acceleration.
export function driverShow(owns = () => true, aspect) {
  let circuit, read
  return (track, car, time) => {
    if (!car || !owns(car)) return null
    if (circuit !== track) {
      circuit = track
      read = cueClock(track)
    }
    return read(car, time, aspect?.())
  }
}

export function cueClock(track, list = cues[track.id]) {
  const ages = new Float64Array(list.length)
  const flight = track.id === 'lido' && faroClock()
  const takeoff = flight && scoopClock()
  let previous, last, driver, lap
  return (me, time, aspect = 16 / 9) => {
    // Cars line up on negative stations behind the timing bridge.
    const s = me.s < 0 ? me.s : track.local(me.s)
    const currentLap = Math.max(0, Math.floor(me.s / track.length))
    const dt = time - previous
    const reset = !(dt >= 0 && dt <= 0.5) || driver !== me.id || currentLap !== lap || Math.abs(s - last) > 55
    // Stations were framed at 40 m/s. Predict arrival only until launch,
    // then run on race time so a brake tap cannot rewind a projectile.
    const speed = Math.min(88, me.v ?? 40)
    // The continuous smoke trail and Doppler emitter need an earlier
    // history than the short particle cues. Share their path parameter.
    if (flight) {
      ages.faro = flight(s, speed, dt, reset)
      // The gulls can still be crossing when the flying boat takes off.
      ages.scoop = takeoff(s, speed, dt, reset)
    }
    for (let i = 0; i < list.length; i++) {
      // A breach is keyed to the impact. Other cues start at age zero,
      // even if they share a circuit with the incoming projectiles.
      const siege = list[i][0] === 'breach'
      if (list[i][0] === 'joust') {
        const pace = Math.max(12, speed)
        const u = Math.max(0, Math.min(1, (aspect - 0.65) / 0.62))
        const narrow = 1 - u * u * (3 - 2 * u)
        const prediction = joustStrike + (s - joustContact(pace, narrow, list[i][2])) / pace
        if (reset || ages[i] < 0) ages[i] = prediction
        else if (ages[i] < joustStrike && speed >= 12) {
          // Vary the horses' cadence a little during the run-up. The
          // last fraction of a stride, splinters and fall run freely.
          const remaining = joustStrike - ages[i]
          const gain = Math.max(0, Math.min(1, (remaining - 0.17) * 3))
          const correction = (prediction - ages[i] - dt) * Math.min(1, dt * 4)
          const brake = dt * (0.27 + 0.32 * narrow)
          ages[i] += dt + gain * Math.max(-brake, Math.min(dt * 0.31, correction))
        } else ages[i] += dt
      } else if (reset || ages[i] < (siege ? breachLaunch : 0)) {
        const trigger = list[i][1]
        const pace = Math.max(12, speed)
        if (siege) {
          // At a crawl wait until the driver is close enough to reach
          // the falling masonry before the dust has settled.
          const hit = Math.max(trigger, list[i][2] - pace * 2.65)
          ages[i] = (s - hit) / pace
        } else {
          const peak = list[i][4] ?? 1.24
          // Keep the first grid sequence clear of the countdown. Other
          // effects need time to rise or cross into the driver's sightline.
          const offset = Math.min(trigger - 5, (pace - 40) * peak)
          ages[i] = (s - trigger + offset) / pace
          // Wait for the driver AND the preceding bank. A stopped car
          // cannot spend the far racks. An airborne comet never pauses.
          if (list[i][0] === 'salute' && list[i - 1]?.[0] === 'salute')
            ages[i] = Math.min(ages[i], ages[i - 1] - list[i][5].interval)
        }
      } else ages[i] += dt
    }
    previous = time
    last = s
    driver = me.id
    lap = currentLap
    return ages
  }
}
