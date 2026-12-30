const groupGap = 1.25

// Walk a 10 m bay in small groups. Leave the two end stairways empty.
// The back row is behind the 1.42 m riser and ahead of the canopy poles.
export function audience(rand, side, front, period) {
  const groups = front ? [3, 2, 4, 3] : [3, 4, 2, 2]
  const seats = []
  // Put flags in opposite halves so they won't obscure one another.
  // A conversation can start in any other group, not always centre right.
  const banner = Math.floor(rand() * 2) + (front ? 3 : 1)
  const pair = 1 + ((banner + Math.floor(rand() * 3)) % 4)
  let x = 0
  for (let k = groups.length; k; k--) {
    const count = groups.splice(Math.floor(rand() * k), 1)[0]
    const speaker = k === pair ? Math.floor(rand() * (count - 1)) : -2
    const supporter = rand() < 0.5 ? 0 : count - 1
    const direction = side * (0.24 + rand() * 0.54)
    const depth = (front ? -0.64 : -1.98) + 0.18 * (rand() - 0.5)
    for (let j = 0; j < count; j++) {
      const partner = j === speaker ? 1 : j === speaker + 1 ? -1 : 0
      let pose = 'watch'
      if (partner) pose = partner > 0 ? 'talk' : 'listen'
      else if (j === supporter) pose = k === banner ? 'flag' : 'wave'
      else if (front && (j === 0 || rand() < 0.27)) pose = 'lean'
      else if (rand() < 0.34) pose = 'clap'
      else if (!period && rand() < 0.3) pose = 'phone'
      else if (rand() < 0.19) pose = 'shade'
      if (pose !== 'watch' && seats.at(-1)?.pose === pose) pose = 'watch'
      const raisedSide = pose === 'flag' || pose === 'wave' ? (j === 0 ? -1 : 1) : 0
      const z = pose === 'lean' ? -0.365 : depth + 0.41 * (rand() - 0.5)
      const twist = pose === 'flag' ? 0.25 : 0.85
      const turn = partner
        ? partner * (0.65 + rand() * 0.24)
        : pose === 'lean'
          ? 0
          : direction * (0.1 + rand() * twist)
      const gaze = partner ? partner * (1.15 + rand() * 0.3) : direction + 0.43 * (rand() - 0.5)
      seats.push({ x, z, turn, gaze, pose, raisedSide })
      x += j === count - 1 ? groupGap + rand() * 0.52 : 0.58 + rand() * 0.163
    }
  }
  const occupied = seats.at(-1).x
  const shift = 0.21 * (rand() - 0.5)
  for (const seat of seats) seat.x = shift + 9.64 * (seat.x / occupied - 0.5)
  return seats
}

// Each face recurs in a stand. Prefer another gesture the next time it
// appears and keep at least a group's gap between lookalikes in either row.
// Draw one tie-breaker per face so the clothing and next row stay seeded.
export function spectatorSlot(rand, id, seat, played) {
  let best = Infinity
  let choice
  for (let slot = 0; slot < 8; slot++) {
    let cost = rand()
    if (slot === 4 && (id === 'lido' || id === 'delta')) cost += 8
    for (const other of played) {
      if (other.slot !== slot) continue
      const gap = Math.abs(seat.x - other.x)
      cost += 1 + Math.max(0, 3 - gap) * 4
      if (other.pose === seat.pose || gap < groupGap) cost += 8
    }
    if (cost < best) {
      choice = slot
      best = cost
    }
  }
  return choice
}
