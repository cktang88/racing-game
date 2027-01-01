// Cosmetics are independent of the server's driving model and collision bounds.
export const CHASSIS = {
  street: 'Street',
  circuit: 'Circuit',
  formula: 'Formula',
  trike: 'Trike',
  six: 'Six wheels',
  lift: 'Raised',
  hover: 'Hover'
}

export const AERO = {
  sport: 'Sport',
  fin: 'Fins',
  wing: 'Sky wing',
  clean: 'Clean',
  duck: 'Ducktail',
  whale: 'Whale tail',
  bridge: 'Hoop',
  split: 'Twin arcs',
  swan: 'Swan neck',
  vector: 'Chevron',
  rally: 'Rally box',
  drag: 'Drag lip'
}

export const FINISH = {
  gloss: 'Gloss',
  matte: 'Matte',
  chrome: 'Chrome',
  pearl: 'Pearl'
}

// Save slots and multiplayer still use the original catalogue IDs.
export const LIVERY = {
  stock: 'Stock',
  stripes: 'GT offset',
  wave: 'Track spec',
  blossom: 'Sprint',
  tag: 'Lido Sport',
  groupa: 'Group A',
  endurance: 'Night stint',
  slalom: 'Touring Cup',
  tide: 'Hypercar',
  shark: 'RS Carbon',
  apex: 'Cup 24',
  pop: 'Rosa Sport',
  circuit: 'E-Prix',
  stars: 'Gold Rush',
  flame: 'Sport R',
  magma: 'Works split',
  vortex: 'Sunburst',
  camo: 'Wind tunnel',
  ridge: 'Hill sprint',
  sunset: 'Papaya',
  shard: 'Time attack',
  sponsor: 'GT twin',
  deco: 'Verde Oro',
  topo: 'Cobalt GT',
  orbit: 'Aurora',
  hive: 'Touring RS',
  rally: 'Rally1',
  strip: 'Super Stock',
  oval: 'Speedway'
}

export const DECAL = {
  auto: 'Factory',
  none: 'None',
  four: 'Number 4',
  sixtythree: 'Sprint 63',
  seven: 'Number 07',
  gt12: 'GT 12',
  lm51: 'LM 51',
  panel: 'Pit board 88',
  rally38: 'Rally 38',
  twentyfour: 'Number 24',
  roundel: 'Roundel 6',
  tlsport: 'TL Sport',
  veloce: 'Veloce',
  tealflag: 'Teal flag',
  check: 'Checkers',
  flow: 'Flow',
  shift: 'Shift',
  boost: 'Boost',
  turbo: 'Turbo',
  pistons: 'Pistons',
  dial: 'Redline',
  spark: 'Lightning',
  sun: 'Riviera',
  peaks: 'Summit',
  koi: 'Koi',
  ray: 'Manta',
  tiger: 'Wildcat',
  viper: 'Cobra',
  fox: 'Kitsune',
  skull: 'Crossbones',
  moth: 'Luna',
  ghost: 'Phantom',
  mecha: 'Mecha',
  kraken: 'Kraken',
  dice: 'Lucky dice',
  cherry: 'Cherries',
  tape: 'Mixtape',
  crown: 'Royal',
  rose: 'Rose',
  atom: 'Atomic',
  planet: 'Saturn',
  eight: 'Eight ball',
  popart: 'Pow!'
}

export const WHEELS = {
  factory: 'Factory',
  mono: 'Monoblock',
  sabre: 'Sabre',
  lace: 'Cross lace',
  aero: 'Turbofan',
  delta: 'Triad',
  rally: 'Snow stage',
  star: 'Gold star',
  moon: 'Moon disc',
  cross: 'Crosscut',
  scythe: 'Scythe',
  baja: 'Bead lock',
  twin: 'Twinjet',
  wire: 'Wire',
  clover: 'Clover',
  prism: 'Prism'
}

// Both optional colours can return to the authored palette. Keep names,
// partial hex values, objects and CSS functions out of saves and grids.
export function customColour(value) {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : 'factory'
}

export function wheelOptions(options) {
  const { accent, rims, wheelStyle } = options ?? {}
  return {
    accent: customColour(accent),
    rims: customColour(rims),
    wheelStyle: typeof wheelStyle === 'string' && Object.hasOwn(WHEELS, wheelStyle) ? wheelStyle : 'factory'
  }
}
