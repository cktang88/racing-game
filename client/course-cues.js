// Trigger at the chase driver's approach, then let falling debris and
// sound run in race seconds even when the driver brakes. Nothing here
// modifies a vehicle, the collision map or the multiplayer timeline.
export const cues = {
  vale: [
    ['breach', 944, 1040, 1],
    ['breach', 1060, 1130, -1],
    ['breach', 1176, 1250, -1],
    ['breach', 1296, 1370, -1],
    ['breach', 1364, 1460, 1]
  ],
  lido: [['surf', 603, 681, -1], ['gulls', 1184, 1254, -1], ['surf', 2390, 2468, -1]],
  caldera: [['blast', 588, 680, 1], ['blast', 1210, 1290, -1], ['lava', 2260, 2350, 1]],
  nami: [['shells', 42, 166, 1], ['shells', 1360, 1504, -1], ['foundry', 2155, 2234, 1]],
  spire: [['slide', 1512, 1600, -1], ['condors', 2352, 2425, 1], ['surf', 3042, 3120, 1]],
  delta: [['petals', 48, 128, 1], ['spill', 2176, 2260, -1], ['starlings', 3940, 4020, 1],
    ['petals', 5960, 6040, -1]]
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
      if (reset || ages[i] < 0 || d < -35) ages[i] = d / 40
      else ages[i] += dt
    }
    previous = time
    last = s
    driver = me.id
    return ages
  }
}
