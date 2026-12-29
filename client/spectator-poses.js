// Walk a 10 m bay in small groups. Leave the two end stairways empty.
// The back row is behind the 1.42 m riser and ahead of the canopy poles.
export function audience(rand, side, front, period) {
  const groups = front ? [3, 2, 4, 3] : [3, 4, 2, 2]
  const seats = []
  let x = 0
  for (let k = groups.length; k; k--) {
    const count = groups.splice(Math.floor(rand() * k), 1)[0]
    const speaker = k === 2 ? Math.floor(rand() * (count - 1)) : -2
    const supporter = Math.floor(rand() * count)
    const direction = side * (0.24 + rand() * 0.54)
    const depth = (front ? -0.64 : -1.98) + 0.18 * (rand() - 0.5)
    for (let j = 0; j < count; j++) {
      const partner = j === speaker ? 1 : j === speaker + 1 ? -1 : 0
      const pose = partner
        ? 'talk'
        : j === supporter
          ? k % 2
            ? 'flag'
            : 'wave'
          : front && (j === 0 || rand() < 0.27)
            ? 'lean'
            : rand() < 0.3
              ? 'clap'
              : !period && rand() < 0.37
                ? 'phone'
                : rand() < 0.21
                  ? 'shade'
                  : 'watch'
      const z = pose === 'lean' ? -0.365 : depth + 0.41 * (rand() - 0.5)
      const turn = partner ? partner * 0.75 : pose === 'lean' ? 0 : direction * (0.1 + rand() * 0.85)
      const gaze = partner ? partner * 1.23 : direction + 0.43 * (rand() - 0.5)
      seats.push({ x, z, turn, gaze, pose })
      x += j === count - 1 ? 1.25 + rand() * 0.52 : 0.58 + rand() * 0.163
    }
  }
  const occupied = seats.at(-1).x
  const shift = 0.21 * (rand() - 0.5)
  for (const seat of seats) seat.x = shift + 9.64 * (seat.x / occupied - 0.5)
  return seats
}
