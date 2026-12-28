// Synthetic controls only, no direct changes to game state.
const abs = Math.abs,
  sign = Math.sign
const bound = (v, l = -1, h = 1) => Math.min(h, Math.max(l, v))
function dice(seed) {
  let r = seed >>> 0
  return () => (r = (Math.imul(r, 1664525) + 1013904223) >>> 0) / 4294967296
}
export const levels = ['coast', 'straight', 'sloppy', 'novice', 'keys', 'apex', 'sprint', 'hunter']
export function driver(style, track, seed, delay = 0) {
  let choose = 0,
    steer = 0,
    boost = 0,
    at = 0,
    use = 0
  const poor = style === 'sloppy',
    weak = poor || style === 'novice'
  const expert = style === 'apex' || style === 'sprint' || style === 'hunter'
  const gather = style === 'hunter',
    digital = !expert
  const scan = dice(30877 * seed + 17),
    roll = dice(95171 * seed + 800),
    fire = dice(65497 * seed + 71)
  const lane = (scan() - 0.5) * (expert ? 0.8 : 2.1)
  const queue = []
  function command(i, c, race) {
    const v = c.v
    if (style === 'coast') return {}
    if (style === 'straight') return { gas: true, boost: true, drift: true, use: i % 80 === 0 }
    if (i >= choose) {
      const n = poor ? 41 : weak ? 26 : digital ? 14 : gather ? 5 : 7
      choose = i + Math.floor(n * (0.77 + 0.5 * scan()))
      const lead = expert ? Math.max(11, v * 0.24) : 14
      const k = track.sample(c.s + lead, 0, c.route).curvature
      const turn = track.sample(c.s + lead + 12, 0, c.route).curvature
      let aim = c.route ? 0 : bound((k * 0.7 + turn * 0.3) * (weak ? 182 : 328), -4.1, 4.1) + lane
      if (!c.route && gather) {
        let mind = 60
        for (const entry of [track.pads, track.ramps]) {
          for (const o of entry) {
            const dist = track.gap(o.s - c.s) - (entry === track.ramps ? 9 : 0)
            if (dist > -4 && dist < mind && abs(o.x - c.x) < 2.0 + dist * 0.16) {
              aim = o.x
              mind = dist
            }
          }
        }
        // Set up to avoid the divider unless a shortcut is directly on line.
        for (const cut of track.cuts) {
          const dist = track.gap(cut.start - c.s)
          if (dist < 36 && dist > 0 && aim * cut.side > 1.4) aim = cut.side * 5.6
        }
      }
      if (expert && !c.route && style !== 'apex') {
        let front = 24
        for (const o of race.cars) {
          if (o === c || o.route || o.phase || o.finish || c.phase || o.lift > 1.3) continue
          const ds = o.s - c.s
          if (ds < -0.5 || ds > front || o.v - c.v > 3) continue
          const ahead = o.x + bound(0.18 * o.vx, -1.3, 1.3)
          if (abs(c.x - ahead) > 3.5 || abs(aim - ahead) > 3.2) continue
          const side = abs(ahead) > 3.6 ? -sign(ahead) : sign(c.x - ahead) || sign(lane)
          front = ds
          aim = bound(ahead + side * 3.08, -5.4, 5.4)
        }
        for (const p of race.obstacles) {
          if (p.route || p.cooldown || c.air || c.phase) continue
          const dist = track.gap(p.s - c.s)
          if (dist > 0 && dist < 32 && abs(aim - p.x) < p.radius + 1.34)
            aim = p.x - sign(p.x) * (p.radius + 1.65)
        }
      }
      let request =
        (aim - c.x) * (expert ? 0.315 : 0.27) +
        k * (c.route ? 6 : expert ? 32 : 26) -
        c.vx * (expert ? 0.018 : 0.009)
      if (weak) {
        const error = scan()
        request += scan() - 0.5
        if (error < (poor ? 0.22 : 0.07)) request = error < (poor ? 0.11 : 0.035) ? 1 : -1
        if (error > 0.9) request = 0
      }
      steer = digital ? (abs(request) > 0.26 ? sign(request) : 0) : Math.round(bound(request) * 64) / 64
    }
    if (i >= at) {
      boost = i + Math.floor(42 + roll() * 42)
      at = boost + Math.floor(85 + roll() * 122)
    }
    if (c.item && use === 0) use = i + Math.floor((weak ? 27 : 8) + fire() * (weak ? 56 : 20))
    if (!c.item) use = 0
    const deploy = use === i && i !== 0
    if (deploy) use = 0
    return { steer, gas: true, boost: !weak || i < boost, drift: style !== 'novice', use: deploy }
  }
  return (i, c, race) => {
    const val = command(i, c, race)
    if (!delay) return val
    queue.push(val)
    return i >= delay ? queue.shift() : {}
  }
}
