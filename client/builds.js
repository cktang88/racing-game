import { CHASSIS, AERO, FINISH, LIVERY, DECAL, WHEELS, customColour, wheelOptions } from '../shared/styles.js'
import { modelFor, POWERS } from '../shared/powers.js'
import { CARS, MODELS } from '../shared/models.js'
import { TUNE } from '../shared/tuning.js'

export const models = Object.fromEntries(Object.entries(CARS).map(([key, car]) => [key, car.name]))
export const options = {
  model: models,
  chassis: CHASSIS,
  aero: AERO,
  wheelStyle: WHEELS,
  finishStyle: FINISH,
  livery: LIVERY,
  decal: DECAL
}
export const titles = {
  model: 'Model',
  chassis: 'Chassis',
  aero: 'Aero',
  wheelStyle: 'Wheels',
  finishStyle: 'Finish',
  livery: 'Livery',
  decal: 'Sticker'
}
export const channels = { color: 'Body', accent: 'Vinyl', rims: 'Rims' }
export const paintChips = [
  ['Volcano', '#f33936'],
  ['Aperitivo', '#ff5108'],
  ['Mandarin', '#ffad05'],
  ['Citron', '#fcdf17'],
  ['Tennis', '#cbfa22'],
  ['Reef', '#00bc75'],
  ['Raspberry', '#cc075d'],
  ['Peony', '#ff82ae'],
  ['Amethyst', '#ab62ff'],
  ['Bleu', '#224cf1'],
  ['Marina', '#00b9f2'],
  ['Glacier', '#42efe0'],
  ['Amarone', '#73092f'],
  ['Copper', '#bd6436'],
  ['Aubergine', '#311844'],
  ['Midnight', '#102249'],
  ['Lagoon', '#006370'],
  ['Pine', '#034335'],
  ['Obsidian', '#090b11'],
  ['Carbon', '#3b4551'],
  ['Pewter', '#8997a4'],
  ['Silver', '#d2d6da'],
  ['Ivory', '#f3e6c4'],
  ['Chalk', '#faf9f5']
]
export function readBuild(data) {
  const input = data ?? {}
  const build = wheelOptions(input)
  for (const [key, choices] of Object.entries(options)) {
    const selected = input[key]
    build[key] =
      typeof selected === 'string' && Object.hasOwn(choices, selected) ? selected : Object.keys(choices)[0]
  }
  // Legacy profiles stored the car in the power field.
  build.model = modelFor(input)
  build.power =
    input.model && typeof input.power === 'string' && Object.hasOwn(POWERS, input.power)
      ? input.power
      : 'factory'
  const base = customColour(input.color)
  build.color = base === 'factory' ? '#ffad05' : base
  return build
}
export function readSlots(raw) {
  let data
  try {
    data = JSON.parse(raw)
  } catch {}
  return Array.from({ length: 4 }, (_, i) => {
    const entry = Array.isArray(data) && data[i]
    return typeof entry?.model === 'string' && Object.hasOwn(models, entry.model) ? readBuild(entry) : null
  })
}
export const sameBuild = (a, b) => !!a && !!b && Object.keys(a).every(key => a[key] === b[key])
export function handling(model) {
  const spec = CARS[model]
  return {
    sprint: (100 / 3.6 / spec.acceleration).toFixed(2),
    boosted: Math.round((spec.cruise + TUNE.push + spec.pull) * 3.6),
    top: Math.round((spec.cruise + TUNE.push) * 3.6),
    // Time to reach 90% of a step in steering input.
    response: Math.round((1000 * Math.log(10)) / spec.response)
  }
}

// Compare the stock cars before powers, track conditions and slipstream.
const metrics = [
  ['0–100 km/h', 's', c => 100 / 3.6 / c.acceleration, 2, true],
  ['Top speed', 'km/h', c => (c.cruise + TUNE.push) * 3.6],
  ['On boost', 'km/h', c => (c.cruise + TUNE.push + c.pull) * 3.6],
  ['Boost time', 's', c => c.tank, 2],
  ['Steering', 'ms', c => (1000 * Math.log(10)) / c.response, 0, true],
  ['Corner grip', '%', c => c.grip * 100],
  ['Lane change', 'm/s', c => c.turn, 2],
  ['Drift turn', 'm/s', c => c.driftTurn, 2],
  ['Drift angle', '°', c => (c.slide * 180) / Math.PI, 1],
  ['Drift charge', '%/s', c => c.driftCharge + TUNE.driftCharge, 2],
  ['Boost pull', 'm/s²', c => c.boostAcceleration, 1],
  ['100–0 km/h', 's', c => 100 / 3.6 / c.brake, 2, true]
]
// Leave room at the short end so that the active bar always has a tip.
// Time-based scores put quicker responses to the right.
export function performanceSheet(model, reference = model) {
  return metrics.map(([label, unit, get, digits = 0, shorter = false]) => {
    const rates = MODELS.map(id => get(CARS[id]))
    const min = Math.min(...rates)
    const max = Math.max(...rates)
    const bar = n => Math.round(20 + 80 * ((shorter ? max - n : n - min) / (max - min || 1)))
    const value = get(CARS[model])
    const base = get(CARS[reference])
    return {
      label,
      unit,
      value: value.toFixed(digits),
      base: base.toFixed(digits),
      level: bar(value),
      rank: 1 + rates.filter(n => (shorter ? n < value : n > value)).length,
      mark: bar(base)
    }
  })
}

// Photos are optional. Validate them independently of the builds so a full
// storage quota, damaged picture or stale write cannot lose a car.
export const portraitVersion = 5
export function readPortrait(raw, build) {
  if (!build || typeof raw !== 'string' || raw.length > 102400) return null
  try {
    const { model, image, version } = JSON.parse(raw)
    if (version !== portraitVersion) return null
    if (typeof image !== 'string' || !sameBuild(build, model)) return null
    return /^data:image\/(webp|png);base64,[a-zA-Z0-9+/]{150,}={0,2}$/.test(image) ? image : null
  } catch {
    return null
  }
}

// These six readings fit the smallest garage. Use the same measurements
// and directions as the full comparison, including lower-is-better times.
const overview = {
  '0–100 km/h': 'Full throttle from a standing start',
  'Top speed': 'Full throttle on level pavement',
  'On boost': 'Top speed with manual boost',
  'Corner grip': 'Tyre grip relative to the neutral 100% rating',
  Steering: 'Time to reach 90% steering input. Lower is quicker',
  'Drift charge': 'Boost gained from a clean inside drift, excluding passive recharge and powers'
}
export function stockStats(model) {
  const sheet = performanceSheet(model)
  return Object.entries(overview).map(([label, hint]) => ({
    ...sheet.find(row => row.label === label),
    hint
  }))
}
