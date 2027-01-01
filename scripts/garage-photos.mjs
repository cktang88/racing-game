// Use the same cars in garage exports and on-track comparisons.
import { buildParts, raceBuilds } from '../client/race-builds.js'
import { palettes } from '../client/livery-palettes.js'

// Start from a normal build. Choose an optional replacement livery and
// match its paint, then orbit the indicated lens by (dx, dy) screen pixels.
export const albumCars = {
  offset: ['offset', null, 'nose', -85, -69],
  track: ['track', null, 'hero', -12, -16],
  sprint: ['sprint', null, 'side', -2, -9],
  sport: ['sport', null, 'side', -36, 2],
  cup24: ['sprint', 'apex', 'nose', 30, 16],
  papaya: ['track', 'sunset', 'nose', 19, -42],
  rosa: ['sport', 'pop', 'side', -23, 26],
  touring: ['wagon', 'hive', 'side', -30, 14],
  carbon: ['offset', 'shark', 'nose', -7, -37],
  attack: ['ev', 'shard', 'hero', 7, 34],
  sunburst: ['stint', 'vortex', 'nose', 27, -28],
  aurora: ['hyper', 'orbit', 'side', 29, 20],
  cobalt: ['sprint', 'topo', 'nose', 29, -43],
  verde: ['track', 'deco', 'side', -34, 19],
  rally: ['gravel', 'rally', 'side', -35, 32],
  wind: ['sprint', 'camo', 'hero', 0, 69],
  gold: ['sport', 'stars', 'hero', -17, -14],
  hill: ['ring', 'ridge', 'nose', 16, 0],
  twin: ['strip', 'sponsor', 'nose', -7, 8],
  works: ['sprint', 'magma', 'hero', 23, 68],
  electric: ['concept', 'circuit', 'hero', -6, 18],
  team: ['sport', 'flame', 'side', -23, 10],
  wagon: ['wagon', null, 'nose', 25, 14],
  oval: ['oval', null, 'hero', 12, 82],
  strip: ['strip', null, 'nose', -4, -78],
  stint: ['stint', null, 'nose', -7, -49],
  groupa: ['groupa', null, 'hero', -6, 7],
  fuji: ['fuji', null, 'hero', 13, 53],
  formula: ['formula', null, 'nose', -7, -3]
}

export const photos = {
  ...albumCars,
  casting: ['track', null, 'wheel', 0, 0],
  swan: ['track', null, 'aero', -53, 30]
}

export function photoParts([build, livery]) {
  const parts = buildParts(raceBuilds[build])
  if (livery) Object.assign(parts, { livery, decal: 'auto' }, palettes[livery])
  return parts
}
