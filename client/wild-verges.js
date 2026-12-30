import { enclosure } from './old-roads.js'

// Low piles of broken stone occupy the outside edge of the lane. Leave
// room between the outcrops to see into the caldera or down to the sea.
const bank = (wall, top, pitch, leg, colour) => ({ rock: true, wall, top, pitch, leg, colour })
const shale = bank(0.17, 0.53, 2.12, 0.64, 0xc5bba6)
const scree = bank(0.11, 0.35, 2.56, 0.57, 0xafa69a)
const clinker = bank(0.19, 0.63, 1.72, 0.71, 0x8b7366)
const tephra = bank(0.14, 0.43, 2.35, 0.6, 0xaf7962)
const timber = enclosure(0.13, 0.84, 3.53, 0.265, 0xe9bb8e)
const salt = bank(0.095, 0.28, 2.93, 0.54, 0xe5c594)
const stock = enclosure(0.11, 0.69, 3.81, 0.238, 0xd69f77, 1)
const tides = enclosure(0.14, 0.77, 3.42, 0.233, 0xe7d2a8)
const cliff = { stone: true, wall: 0.46, top: 0.64, pitch: 0 }
const logging = {
  // Duff and fallen branches line both outside banks. Save the raised
  // log for the nine metre step between the road and Fir Hollow.
  dividerOnly: true,
  wall: 0.22,
  top: 0.81,
  leg: 0.225,
  pitch: 4.25,
  colour: 0xb1a493,
  wood: true
}
// A loose lip outside each wheel path. Wind moves the crest sideways
// and leaves flatter gaps where the beach has been scoured. Both toes
// meet the existing deck and dune at their original levels.
function drift(s, x, u) {
  const t = x < 0 ? 1 - u : u
  const phase = x < 0 ? s : s + 43
  const crest = 0.5 + 0.126 * Math.cos(0.59 * phase) + 0.067 * Math.sin(1.43 * phase)
  const height = 0.194 + 0.088 * Math.sin(0.27 * phase) + 0.064 * Math.sin(0.94 * phase)
  const ratio = t < crest ? t / crest : (1 - t) / (1 - crest)
  return t ** 4 * -0.15 + 0.004 * (1 - t) + height * ratio ** 2 * (3 - 2 * ratio)
}
const cove = { dune: drift }

const roads = {
  wild: {
    logging,
    hollow: logging,
    ridge: shale,
    grid: stock,
    works: timber,
    trestle: timber,
    highline: timber,
    haul: scree,
    wash: scree
  },
  volcanic: {
    grid: tephra,
    ridge: clinker,
    wash: tephra,
    ore: clinker,
    works: stock,
    mine: timber,
    trestle: timber,
    highline: clinker,
    salt
  },
  beach: { tide: tides, pontoon: tides, cliff, cove, strand: cliff, castello: cliff, town: cliff, quay: cliff }
}

export function wildVerge(setting, district) {
  return roads[setting]?.[district]
}

// Keep the gravel toe just inside the edge. All facets share the same
// height samples so even the steep drop behind a spur stays closed.
export function talus(profile, band, mat, taper) {
  const height = (level, amount) => {
    const h = profile.wall * level
    return taper ? h : (_, s) => h * (1 + amount * (0.67 * Math.sin(2.27 * s) + 0.33 * Math.sin(0.74 * s)))
  }
  const rows = [
    [-0.32, 0.007],
    [0.01, 0.034],
    [0.06, height(0.52, 0.26)],
    [0.165, height(0.87, 0.26)],
    [0.31, height(1.22, 0.42)],
    [0.445, height(0.93, 0.31)],
    [0.496, height(0.55, 0.21)],
    [0.52, 0.019]
  ]
  for (let i = 1; i < rows.length; i++) {
    const [a, h] = rows[i - 1]
    const [b, k] = rows[i]
    band(mat, a, b, h, k, 4.8, i === 1 ? 'stripe' : 'shoe', [0, 1])
  }
}
