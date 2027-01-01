// Cosmetics are independent of the server's driving model and collision bounds.
export const CHASSIS = {
  street: 'Street',
  trike: 'Trike',
  six: 'Six wheels',
  lift: 'Raised',
  hover: 'Hover'
}

export const AERO = {
  sport: 'Sport',
  fin: 'Fins',
  wing: 'Sky wing',
  clean: 'Clean'
}

export const FINISH = {
  gloss: 'Gloss',
  matte: 'Matte',
  chrome: 'Chrome',
  pearl: 'Pearl'
}

export const LIVERY = {
  stock: 'Stock',
  stripes: 'Stripes',
  flame: 'Flames',
  sponsor: 'Sponsor',
  wave: 'Waves',
  stars: 'Stars',
  rally: 'Rallye',
  tide: 'Undertow',
  topo: 'Faultline',
  shard: 'Dazzle',
  circuit: 'Ion circuit'
}

export const DECAL = {
  auto: 'Factory',
  spark: 'Lightning',
  sun: 'Riviera',
  seven: 'Number 07',
  check: 'Checkers',
  flow: 'Flow',
  none: 'None',
  koi: 'Koi',
  ray: 'Manta',
  tiger: 'Wildcat',
  viper: 'Cobra'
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
