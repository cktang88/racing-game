import { GATE } from '../shared/shiftgate.js'
import { TUNE } from '../shared/tuning.js'

// Left and right lanes pair different ways to win the same situation.
// Durations are nominal. The race instruments report the amount actually
// earned after the tank limit and any remaining free thrust are applied.
const seconds = n => n + ' s'
const charge = n => '+' + n + '%'
const maximum = n => '+' + Math.round(3.6 * n) + ' km/h'
const timed = ({ seconds: t, charge: n }) => [seconds(t), 'Free boost', charge(n), 'Tank']
export function swapTip(key = 'Q') {
  return `When a car is up to ${GATE.range} m ahead, press ${key}, controller Y or tap the badge. Stay behind it for ${GATE.cast} s and you swap places. It can escape by dodging, jumping or using a shield.`
}
// Say what to do, then what you get. One idea per sentence.
export const guide = {
  pack: [
    'Drive near other cars',
    `If you are within ${TUNE.packRange} m of another car, you go faster. This works on top of Turbo.`,
    maximum(TUNE.pack),
    'Extra speed',
    TUNE.packRange + ' m',
    'Range'
  ],
  pursuit: [
    'Chase first place',
    `If you are more than ${TUNE.pursuitGap} m behind first place, your boost tank fills faster.`,
    charge(TUNE.pursuit) + '/s',
    'Extra charge',
    TUNE.pursuitGap + ' m',
    'Behind first'
  ],
  relay: [
    'Drive near boosting cars',
    `If a car within ${TUNE.relayRange} m is boosting, your tank fills faster. The closer it is, the faster you fill.`,
    'Up to ' + charge(TUNE.relay) + '/s',
    'Extra charge',
    TUNE.relayRange + ' m',
    'Range'
  ],
  swap: ['Swap with the car ahead', swapTip(), seconds(GATE.exit), 'Free boost', charge(GATE.charge), 'Tank'],
  flow: [
    'Drift a lot',
    'The free boost you get after a drift lasts longer. Your tank also fills faster while you drift.',
    '×' + TUNE.flow,
    'Drift boost',
    charge(TUNE.flowCharge - TUNE.driftCharge) + '/s',
    'Extra charge'
  ],
  vault: [
    'Take the ramps',
    `Landing a ramp jump gives you free boost. If the car points straight when it lands, you get ${seconds(TUNE.vault.straight)}.`,
    ...timed(TUNE.vault)
  ],
  trail: [
    'Cut across rough ground',
    'Mud, sand and water do not slow you down. If you leave them at over 100 km/h, you get free boost.',
    ...timed(TUNE.trail)
  ],
  clean: [
    'Drive without mistakes',
    'Stay above 120 km/h for 4 s and you go faster. This works on top of Turbo. Braking, crashing or touching a wall resets it.',
    maximum(TUNE.clean),
    'Extra speed',
    '4 s',
    'To start'
  ],
  rebound: [
    'Bounce back from hits',
    'When you recover from an attack or a hard crash, you get free boost.',
    ...timed(TUNE.rebound)
  ],
  magnet: [
    'Grab every pickup',
    'Every pickup also fills your tank. If you hold no item, you can grab pickups from further to the side.',
    TUNE.reach + ' m',
    'Side reach',
    charge(TUNE.magnet),
    'Tank per pickup'
  ],
  aegis: [
    'Take two pickups',
    `Every second pickup gives you a shield. If it blocks an attack, you get ${seconds(TUNE.parry)} of free boost.`,
    seconds(TUNE.aegis.seconds),
    'Shield',
    charge(TUNE.aegis.charge),
    'Tank'
  ],
  sting: [
    'Hit your rivals',
    'If your Bolt, Mine or Pulse hits a rival, you get free boost and your tank fills.',
    ...timed(TUNE.sting)
  ]
}
export function recovery(power) {
  return power === 'swap' ? GATE.cooldown : TUNE[power]?.cooldown
}
