// Trigger at the chase driver's approach, then let falling debris and
// sound run in race seconds even when the driver brakes. Nothing here
// modifies a vehicle, the collision map or the multiplayer timeline.
export const cues = {
  vale: [
    ['breach', 944, 1040, 1],
    ['breach', 1060, 1130, -1],
    ['breach', 1162, 1250, -1],
    ['breach', 1309, 1370, -1],
    ['breach', 1373, 1460, -1]
  ],
  lido: [
    ['surf', 603, 681, -1],
    ['gulls', 1184, 1254, -1],
    ['surf', 2470, 2545, -1]
  ],
  caldera: [
    ['blast', 588, 680, 1],
    ['blast', 1210, 1290, -1],
    ['steam', 1964, 2040, -1]
  ],
  nami: [
    ['shells', 42, 166, 1],
    ['shells', 1456, 1578, -1],
    ['foundry', 2306, 2380, 1]
  ],
  spire: [
    ['slide', 1512, 1600, -1],
    ['condors', 2352, 2425, 1],
    ['condors', 3090, 3170, 1]
  ],
  delta: [
    ['petals', 48, 128, 1],
    ['spill', 2176, 2260, -1],
    ['starlings', 3940, 4020, 1],
    ['petals', 5960, 6040, -1]
  ]
}

export function cueClock(track) {
  const list = cues[track.id]
  const ages = new Float64Array(list.length)
  let previous, last, driver
  return (me, time) => {
    const s = track.local(me.s)
    const dt = time - previous
    const reset = !(dt >= 0 && dt <= 0.5) || driver !== me.id || Math.abs(s - last) > 55
    for (let i = 0; i < list.length; i++) {
      const d = s - list[i][1]
      // Release the incoming volley before impact. It must not freeze
      // in midair if a driver stops or spins in front of a gate.
      const lead = track.id === 'vale' ? 1.75 : 0
      if (reset || ages[i] < -lead) ages[i] = d / 40
      else ages[i] += dt
    }
    previous = time
    last = s
    driver = me.id
    return ages
  }
}
