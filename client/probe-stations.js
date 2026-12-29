// The vault spans 3580–3712 m. A uniform 24-row atlas misses it entirely.
// Keep a pair of samples on each side of the portals so paint catches
// the window light quickly, even with the compact street atlas.
export function probeStations(id, length, count) {
  if (id !== 'vale' || count < 29) return null
  const stations = [3574, 3590, 3650, 3704, 3718]
  const regular = count - stations.length
  for (let i = 0; i < regular; i++) stations.push((length * i) / regular)
  return stations.sort((a, b) => a - b)
}
