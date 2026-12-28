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
  return `Follow the next car at ${GATE.min}–${GATE.range} m. Press ${key}, controller Y or tap the badge. Track them for ${GATE.cast} s to swap. A shield, jump or dodge can stop you.`
}
export const guide = {
  pack: [
    'Run beside a rival',
    'Stay within 12 m of another car. Keep the fins lit by matching their line through a turn, then pass on exit.',
    maximum(TUNE.pack),
    'Top speed',
    '12 m',
    'Range'
  ],
  pursuit: [
    'Chase the leader',
    'Drop more than 8 m behind first place to fill your tank faster. Save a full charge for the next straight.',
    charge(TUNE.pursuit) + '/s',
    'Extra charge',
    '8 m',
    'Gap to first'
  ],
  relay: [
    'Follow a rival’s boost',
    'Get close to a rival using boost. The nearer you are, the faster your tank fills. The closest one powers the link.',
    charge(TUNE.relay) + '/s',
    'Max extra charge',
    '19 m',
    'Range'
  ],
  sling: [
    'Draft, then pull out',
    'Sit in the slipstream for a second. When the bands pull tight, swing clear at over 115 km/h to launch.',
    ...timed(TUNE.sling)
  ],
  pass: [
    'Overtake at speed',
    'Clear a rival at over 101 km/h. Use the burst to reach the next car. Each rival pays once per lap.',
    ...timed(TUNE.pass)
  ],
  swap: ['Trade places ahead', swapTip(), seconds(GATE.exit), 'Exit boost', charge(GATE.charge), 'Tank'],
  flow: [
    'Hold a drift',
    'Steer into a bend and hold drift. A tight arc builds charge. Release clear of the barrier to fire a longer burst.',
    '×' + TUNE.flow,
    'Burst length',
    charge(TUNE.flowCharge - TUNE.driftCharge) + '/s',
    'Extra at apex'
  ],
  apex: [
    'Clip the inside',
    'Cut inside at over 86 km/h. Keep the orange arc lit by staying off the brakes and clear of the rail.',
    maximum(TUNE.apex),
    'Top speed',
    charge(TUNE.apexCharge) + '/s',
    'Extra charge'
  ],
  vault: [
    'Land a ramp jump',
    `Land a ramp jump for a second burst. Straighten out before touchdown to stretch it to ${seconds(TUNE.vault.straight)}.`,
    ...timed(TUNE.vault)
  ],
  trail: [
    'Cut across rough ground',
    'Carry full grip over loose patches. Drive through at over 101 km/h and get a burst on the way out.',
    ...timed(TUNE.trail)
  ],
  clean: [
    'Drive clean for 4 s',
    'Stay above 115 km/h and turn into bends. Braking, scraping or crashing breaks your streak.',
    maximum(TUNE.clean),
    'Top speed',
    '4 s',
    'Build time'
  ],
  rebound: [
    'Recover from a hit',
    'Recover from a hard crash or an attack to launch forward. Save your own boost for when the surge ends.',
    ...timed(TUNE.rebound)
  ],
  magnet: [
    'Sweep up pickups',
    'Collect from a wider angle. Aim just to the side of an item to grab it without leaving the fast line.',
    TUNE.reach + ' m',
    'Side reach',
    charge(TUNE.magnet),
    'Tank per pickup'
  ],
  mimic: [
    'Copy a rival’s item',
    'Keep your item slot empty. When a rival uses an original pickup within 20 m, get a copy to fire back.',
    '20 m',
    'Range',
    charge(TUNE.mimic.charge),
    'Tank'
  ],
  aegis: [
    'Take two pickups',
    'Collect two items to raise a shield. Block one attack to launch into a ' +
      seconds(TUNE.parry) +
      ' counterboost.',
    seconds(TUNE.aegis.seconds),
    'Shield',
    charge(TUNE.aegis.charge),
    'Tank'
  ],
  sting: [
    'Land an attack',
    'Hit a rival with a Bolt, Mine or Pulse. Pick a clear shot and spend the charge as you go past.',
    ...timed(TUNE.sting)
  ]
}
export function recovery(power) {
  return power === 'swap' ? GATE.cooldown : TUNE[power]?.cooldown
}
