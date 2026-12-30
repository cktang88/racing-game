import { trackFor } from '../shared/track.js'
import {
  armRelease, bellStrokes, blastBeats, cues, driverShow, joustStrike, slideBeats, towerFlight
} from './course-cues.js'
import { hoofBeats, joustSound } from './joust-sound.js'
import { sceneTime } from './scene-time.js'

// Ages in scenery seconds. Wait for each fall of stone as the race advances,
// rather than queuing a fixed volley on the audio clock through slow motion.
const beats = {
  cast: [0.03, armRelease, armRelease + towerFlight],
  breach: [-0.84, -0.39, 0, 0.17, 0.42, 0.82, 1.19],
  bells: bellStrokes,
  joust: hoofBeats,
  harvest: [0.22, 0.81, 1.22, 1.48, 1.82],
  blast: blastBeats,
  slide: slideBeats,
  // The bridge and quay fireworks share four flash times in harbour-show.
  shells: [0.43, 0.86, 1.48, 2.12],
  foundry: [0.09, 0.25, 0.47, 1.19],
  surf: [0.32, 0.74, 1.18, 1.72],
  spill: [0, 0.2, 0.46, 1.37, 2.22, 2.7, 2.79, 3.57, 4.35],
  eruption: [0.19, 0.54, 0.93, 1.38, 1.81, 2.44, 2.83, 3.19, 3.87, 4.28, 4.91],
  steam: [0.12, 0.54, 1.16],
  petals: [1.3],
  condors: [1.15, 1.51],
  monarchs: [0.49, 1.16, 1.73, 2.1],
  flypast: [0.25, 0.91, 1.55, 1.89, 2.24],
  gulls: [0.98, 1.25, 1.59],
  starlings: [1.1, 1.29, 1.53, 1.71]
}

function strike(tone, kind, n, side, site, distance) {
  if (kind === 'joust') return joustSound(tone, n, distance)
  const pan = side * 0.55
  const bend = 1 + 0.07 * Math.sin(site * 7 + n * 2)
  if (kind === 'breach' && n < 2) {
    // Wind rush leads the falling whistle across the cockpit.
    const from = n ? 0.12 : -0.7
    tone('noise', 1900, 440, 0.72, 0.31, 0, side * from, 0.13)
    tone('sine', (n ? 990 : 1620) * bend, n ? 355 : 830, 0.54, n ? 0.061 : 0.033, 0, side * from, 0.1)
  } else if (kind === 'cast') {
    // Timber takes the strain, the sling snaps free, then pitch bursts
    // against the opposite tower. Keep distant impacts below the wall.
    const gain = Math.min(1, 72 / Math.hypot(distance, 25))
    if (n === 0) {
      tone('triangle', 129 * bend, 240, 0.51, 0.093 * gain, 0, pan, 0.08)
      tone('noise', 420, 810, 0.38, 0.26 * gain, 0.03, pan, 0.07)
    } else if (n === 1) {
      tone('noise', 1360 * bend, 175, 0.53, 0.39 * gain, 0, pan)
      tone('triangle', 109 * bend, 57, 0.39, 0.23 * gain, 0.026, pan)
    } else {
      tone('noise', 1130 * bend, 86, 0.81, 0.38 * gain, 0, -pan)
      tone('sine', 88 * bend, 36, 0.71, 0.22 * gain, 0.018, -pan)
    }
  } else if (kind === 'slide') {
    // Far above the bend the first two reports are cracks. As the car
    // draws alongside, the thumps and loose gravel move to the right ear.
    const range = Math.hypot(distance, 17)
    const bank = side * (0.24 + 0.65 * 17 / range)
    const near = Math.min(1, 57 / range)
    if (n < 2) {
      tone('noise', 3400 * bend, 690, 0.21, 0.29 * near, 0, bank)
      tone('noise', 800, 120, 1.32, 0.41 * near, 0.029, bank, 0.12)
    } else {
      const gain = near * (n === 3 ? 1 : 0.74)
      tone('noise', 1230 * bend, 97, 0.48, 0.53 * gain, 0, bank)
      tone('sine', 125 * bend, 38, 0.65, 0.26 * gain, 0.014, bank * 0.68)
      tone('noise', 4350 * bend, 1230, 0.46, 0.28 * gain, 0.079, bank, 0.035)
    }
  } else if (kind === 'blast') {
    // Short reports travel along the quarry shelf. The lower roll under
    // each one is strongest beside the second or third release.
    const range = Math.hypot(distance + n * 4, 18)
    const bank = side * (0.27 + 11 / range)
    const gain = Math.min(1, 81 / range) * (site === n - 1 ? 1 : 0.77)
    tone('noise', 2870 * bend, 162, 0.4, 0.57 * gain, 0, bank)
    tone('sine', 125 * bend, 34, 0.83, 0.28 * gain, 0.019, bank * 0.52)
    tone('noise', 507, 87, 1.15, 0.41 * gain, 0.056, bank, 0.076)
  } else if (kind === 'breach') {
    if (n === 2) {
      tone('noise', 2870 * bend, 93, 0.82, 0.57, 0, pan)
      tone('sine', 128 * bend, 32, 1.19, 0.32, 0.012, pan * 0.4)
      tone('noise', 408, 71, 1.42, 0.54, 0.03, pan, 0.09)
    } else {
      // Stagger the low knock, chips and gravel off the wall.
      tone('triangle', 147 * bend, 55, 0.33, 0.14, 0, pan)
      tone('noise', 1530 * bend, 270, 0.51, 0.41, 0, pan)
      tone('noise', 3950 * bend, 1310, 0.12, 0.21, 0.063, pan * 0.7)
    }
  } else if (kind === 'monarchs') {
    // Soft canopy rustle from the boughs the butterflies leave.
    const bank = n === 1 ? -pan : pan
    tone('noise', 2490 * bend, 890, 0.87, 0.061, 0, bank, 0.21)
    tone('noise', 4720 * bend, 1760, 0.38, 0.034, 0.067, bank, 0.11)
  } else if (kind === 'harvest') {
    // Dry husks whistle off the stooks and cross into the sails.
    const bank = side * (0.83 - 0.42 * n)
    tone('noise', 840 * bend, 233, 1.23, n === 2 ? 0.29 : 0.16, 0, bank, 0.24)
    tone('noise', 3750 * bend, 920, 0.69, 0.072, 0.05, bank, 0.1)
  } else if (kind === 'bells') {
    // Inharmonic bronze partials with a short reflected strike under the vault.
    const index = n % 3
    const bank = [0, -0.47, 0.47][index]
    const hum = [68, 99, 116][index]
    const gain = (n < 3 ? 1 : 0.51) * (index ? 0.71 : 1)
    tone('noise', 1700, 720, 0.17, 0.18 * gain, 0, bank)
    tone('sine', hum, hum, 1.97, 0.13 * gain, 0, bank)
    tone('sine', hum * 2.04, hum * 2.04, 1.81, 0.2 * gain, 0, bank)
    tone('sine', hum * 2.46, hum * 2.46, 1.39, 0.12 * gain, 0, bank)
    tone('sine', hum * 4.1, hum * 4.1, 1.18, 0.1 * gain, 0, bank)
    tone('sine', hum * 4.12, hum * 4.12, 1.29, 0.061 * gain, 0.073, -bank)
    if (n === 1 || n === 2) {
      tone('noise', 2670, 660, 0.65, 0.12, 0, bank, 0.16)
      tone('noise', 1270, 380, 0.83, 0.15, 0.09, -bank, 0.28)
    }
  } else if (kind === 'flypast') {
    // Propeller harmonics approach on the right. Drop the pitch as
    // the wingmen peel across the deck and recede on the left.
    const bank = side * [0.83, 0.49, 0, -0.42, -0.84][n]
    const hz = [137, 149, 153, 123, 102][n]
    const next = [149, 153, 113, 101, 82][n]
    const gain = [0.12, 0.22, 0.32, 0.23, 0.13][n]
    tone('triangle', hz, next, 0.96, gain * 0.48, 0, bank, 0.12)
    tone('sine', hz * 2.02, next * 2, 0.82, gain * 0.21, 0.01, bank, 0.14)
    tone('noise', 1060, 245, 1.14, gain, 0, bank, 0.16)
  } else if (kind === 'shells') {
    const bank = n % 2 ? -pan : pan
    tone('noise', 2580, 137, 0.43, 0.32, 0, bank)
    tone('sine', 111 * bend, 42, 0.6, 0.18, 0.012, bank)
    tone('noise', 5120, 1400, 0.24, 0.12, 0.081, bank)
  } else if (kind === 'salute') {
    // Paired lifts answer across the span before the next row lights.
    const bank = n % 2 ? -pan : pan
    tone('noise', 1640 * bend, 172, 0.32, 0.18, 0, bank)
    tone('noise', 1870 * bend, 205, 0.36, 0.17, 0.063, -bank)
    tone('noise', 3720 * bend, 630, 0.73, 0.12, 0.03, bank * 0.28, 0.13)
  } else if (kind === 'foundry') {
    tone('noise', 4900 * bend, 990, 0.62, 0.21, 0, pan, 0.036)
    tone('triangle', 811 * bend, 345, 0.12, 0.057, 0, pan)
  } else if (kind === 'eruption') {
    // The hiss spreads out as the car rounds the fissure. A deeper
    // pressure roll arrives under it, followed by falling clinker.
    const range = Math.hypot(distance, 34)
    const gain = Math.min(1, 108 / range)
    const bank = side * (0.16 + 24 / range)
    if (n < 8) {
      const punch = n === 1 || n === 3 || n === 5
      tone('noise', (punch ? 580 : 320) * bend, 67, 1.87, 0.51 * gain, 0, bank * 0.69, punch ? 0.039 : 0.17)
      tone('noise', (punch ? 1730 : 1020) * bend, 286, 1.52, 0.26 * gain, 0.047, bank, 0.21)
      if (punch) tone('sine', 95 * bend, 32, 1.26, 0.19 * gain, 0.018, bank * 0.46, 0.043)
    } else {
      tone('noise', 3260 * bend, 320, 0.57, 0.17 * gain, 0, bank)
      tone('noise', 1170 * bend, 142, 1.53, 0.24 * gain, 0.078, bank, 0.13)
    }
  } else if (kind === 'steam') {
    tone('noise', 6900 * bend, 1760, 1.24, 0.3, 0, pan, 0.095)
    tone('noise', 1410, 430, 1.13, 0.23, 0, pan, 0.14)
  } else if (kind === 'spill') {
    // Alternating bronze outlets send the water into the opposite
    // basins. Broader low impacts lag the narrow hiss by a full arc.
    const bank = pan * [1, -1, 1, 0, -1, 1, -1, 0.6, -0.4][n]
    tone('noise', (n < 3 ? 2320 : 1130) * bend, 235, 1.37, n < 4 ? 0.26 : 0.33, 0, bank, 0.13)
    tone('noise', 4320 * bend, 1860, 1.08, 0.11, 0.04, bank, 0.09)
  } else if (kind === 'surf') {
    // The lip folds out at sea. The impact then drives a thinner sheet
    // over the coping, and the wash runs back out under the rail.
    const bank = side * [0.86, 0.75, 0.65, 0.24][n]
    const spray = side * [0.78, 0.7, 0.47, 0.24][n]
    tone(
      'noise',
      [1020, 1180, 658, 1530][n] * bend,
      n === 3 ? 360 : 114,
      n === 2 ? 1.48 : 1.12,
      [0.25, 0.34, 0.48, 0.22][n],
      0,
      bank,
      n === 2 ? 0.046 : 0.21
    )
    tone('noise', (n === 3 ? 5420 : 3350) * bend, 1300, n === 3 ? 1.54 : 0.98, 0.16, 0.04, spray, 0.17)
    if (n === 2) {
      tone('noise', 263 * bend, 63, 0.63, 0.32, 0, bank, 0.018)
      tone('sine', 97 * bend, 36, 0.45, 0.13, 0.012, bank * 0.71, 0.03)
    } else if (n === 3) {
      tone('noise', 3910, 887, 1.83, 0.073, 0.071, side * 0.61, 0.43)
    }
  } else {
    // Brief pressure beats and feather flutter. Leave the engine in front.
    const hz = kind === 'condors' ? 650 : kind === 'petals' ? 3400 : 2060
    tone('noise', hz * bend, hz * 0.26, 0.58, kind === 'condors' ? 0.35 : 0.17, 0, pan * (1 - n * 0.8), 0.058)
  }
}

export function actionAudio(tone, silence, encounters = driverShow()) {
  let track, driver, previous, last, lap, high
  return (me, race, calm) => {
    const audible = me && race?.time && !calm && (!race.replay || race.watchScene?.car === me.id)
    const next = audible && trackFor(race.track)
    const time = next && sceneTime(race, 0, 0)
    const ages = next && encounters(next, me, time)
    if (!ages) {
      // Cut tails once when the camera leaves home. Keep the heard
      // beats until the race actually ends, even if the local pose is
      // corrected backwards while the camera follows a different car.
      if (previous !== undefined) silence()
      previous = undefined
      if (!race?.time) track = null
      return null
    }
    const s = me.s < 0 ? me.s : next.local(me.s)
    const currentLap = Math.max(0, Math.floor(me.s / next.length))
    const fresh = next !== track || me.id !== driver || currentLap !== lap
    const reset =
      fresh || previous === undefined || time < previous || time - previous > 0.5 || Math.abs(s - last) > 55
    const list = cues[next.id]
    if (reset) {
      if (previous !== undefined) silence()
      if (fresh) high = new Float64Array(list.length).fill(-Infinity)
      track = next
      driver = me.id
      lap = currentLap
    }
    previous = time
    last = s
    for (let i = 0; i < list.length; i++) {
      const age = ages[i]
      // Keep the furthest heard position through network corrections.
      if (age <= high[i]) continue
      const cue = list[i]
      const times = cue[0] === 'salute' ? cue[5].beats : beats[cue[0]]
      if (!reset && times && age >= times[0] && high[i] < times.at(-1)) {
        // Catch at most one beat per site on a late frame.
        // A dropped frame must not replace the lance impact with a footstep.
        const impact = times === hoofBeats && high[i] < joustStrike && age >= joustStrike
        const latest = impact ? times.indexOf(joustStrike) : times.length - 1
        for (let n = latest; n >= 0 && times[n] > high[i]; n--) {
          if (age < times[n]) continue
          if (age - times[n] < 0.18) {
            const station = cue[0] === 'cast' && n === 2 ? cue[5] : cue[2]
            strike(tone, cue[0], n, cue[3], i, station - s)
          }
          break
        }
      }
      high[i] = age
    }
    return ages
  }
}
