// Share the dry-road material libraries and sky probes.
// Geometry, elevation, stationing and the timing line always use the actual circuit.
export function courseKit(id) {
  return id === 'spire' ? 'caldera' : id === 'delta' || id === 'vale' ? 'lido' : id
}
