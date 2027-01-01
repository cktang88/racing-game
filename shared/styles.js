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
  shark: 'Pole lap',
  apex: 'Pole 24',
  pop: 'GT grid',
  circuit: 'Electric',
  stars: 'Pit lane',
  flame: 'Qualifier',
  magma: 'Works split',
  vortex: 'Slipstream',
  camo: 'Test car',
  ridge: 'Hill climb',
  sunset: 'Sunset',
  shard: 'Time attack',
  sponsor: 'Cup stripe',
  deco: 'Club sport',
  topo: 'Evo R',
  orbit: 'Velocity',
  hive: 'GT hex',
  rally: 'Rally1',
  strip: 'Super Stock',
  oval: 'Speedway'
}

export const DECAL = {
  auto: 'Factory',
  four: 'Number 4',
  spark: 'Lightning',
  sun: 'Riviera',
  seven: 'Number 07',
  check: 'Checkers',
  flow: 'Flow',
  none: 'None',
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
  turbo: 'Turbo',
  pistons: 'Pistons',
  dial: 'Redline',
  crown: 'Royal',
  rose: 'Rose',
  atom: 'Atomic',
  planet: 'Saturn',
  peaks: 'Summit',
  eight: 'Eight ball',
  twentyfour: 'Number 24',
  shift: 'Shift',
  boost: 'Boost',
  panel: 'Pit board 88',
  roundel: 'Roundel 6',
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
