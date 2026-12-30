// Share the dry-road material libraries and sky probes.
// Geometry, elevation, stationing and the timing line always use the actual circuit.
export function courseKit(id) {
  return id === 'spire' ? 'caldera' : id === 'delta' || id === 'vale' ? 'lido' : id
}

// Spire lights the road from its own sunset panorama on every renderer.
export function courseProbe(id) {
  return id === 'spire' ? null : '/light/' + courseKit(id) + '.webp'
}
