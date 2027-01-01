// Accessories that belong to a team design. Only the sticker in Factory
// mode follows the team number. Drivers can always clear or replace it.
// Reuse the same two wheel meshes across every palette and body style.
export const liveryTrim = {
  stripes: { glass: true, floor: 'edge' },
  wave: { tyres: 'arcs', floor: 'outlet' },
  blossom: { sticker: 'four', tyres: 'ring', floor: 'edge' },
  tag: { glass: true, floor: 'clip' },
  slalom: { sticker: 'twentyfour', floor: 'clip' },
  pop: { floor: 'clip' },
  hive: { sticker: 'sixtythree', glass: true, floor: 'clip' },
  camo: { sticker: 'rally38', floor: 'clip' },
  ridge: { floor: 'edge' },
  stars: { floor: 'edge' },
  shark: { sticker: 'seven', floor: 'edge' },
  vortex: { sticker: 'lm51', floor: 'clip' },
  deco: { sticker: 'roundel', floor: 'clip' },
  topo: { sticker: 'gt12', glass: true, floor: 'edge' },
  orbit: { sticker: 'sixtythree', floor: 'edge' },
  apex: { sticker: 'twentyfour', tyres: 'ring', floor: 'clip' },
  sponsor: { sticker: 'gt12', floor: 'edge' },
  flame: { glass: true, floor: 'clip' },
  circuit: { tyres: 'arcs', floor: 'outlet' },
  magma: { floor: 'clip' },
  rally: { sticker: 'rally38', floor: 'edge' },
  sunset: { floor: 'edge' },
  shard: { sticker: 'seven', glass: true, tyres: 'arcs', floor: 'edge' }
}

// Masks under an aftermarket sticker and cuts over roof intakes belong
// to the sheet itself. Cache each combination once across all colours.
export function sheetKey(livery, sticker, model) {
  const open = model === 'prototype' || model === 'formula'
  const added = sticker !== 'none' && sticker !== 'auto'
  if (livery === 'pop') return livery + (added ? '/clear' : '') + (open ? '/open' : '')
  if (livery === 'apex') {
    const show24 = !open && (sticker === 'auto' || sticker === 'twentyfour')
    return show24 ? livery : livery + '/clear'
  }
  if (livery === 'oval') {
    if (sticker !== 'auto') return livery + '/clear'
    return open ? livery + '/open' : livery
  }
  if ((livery === 'tag' || livery === 'flame') && added) return livery + '/clear'
  return livery
}
