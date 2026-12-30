import * as T from 'three'
import { cloudSheet } from './caldera-clouds.js'
import { eruptionIndices, eruptionLife, fissure, flight, pour, pressure, streamSize } from './caldera-fissure.js'

const { min, max, cos, sin, exp } = Math
const clamp = x => min(1, max(0, x))

// Reuse the program already drawing blowing dust along the opening
// straight. Grid warmup finds both maps on the hidden meshes.
function sheet(group, name, map, count, order) {
  const material = new T.MeshBasicMaterial({
    map,
    vertexColors: true,
    transparent: true,
    depthWrite: false
  })
  const layer = cloudSheet(group, 'Caldera · ' + name, count, material)
  layer.mesh.renderOrder = order
  return layer
}

export function eruption(group, software, fallback) {
  const count = software ? streamSize : 2 * streamSize
  const ash = sheet(group, 'tephra', group.userData.calderaDust || fallback, 32 * fissure.length, -1)
  const lava = sheet(group, 'spatter', group.userData.calderaSpatter || fallback, (count * 5 + 96) * fissure.length, 1)
  const vents = fissure.map(vent => ({
    ...vent,
    c: cos(vent.bearing),
    s: sin(vent.bearing),
    lean: 2.65 * sin(vent.x),
    index: eruptionIndices[vent.bank],
    parcels: pour(vent, software)
  }))
  const position = new T.Vector3()
  function smoke(vent, age, compact) {
    const time = age - vent.delay
    if (time <= 0) return
    const { x, z, lift, radius, parcels } = vent
    const n = compact ? 16 : 32
    for (let i = 0; i < n; i++) {
      const p = parcels[(i * 23) % streamSize]
      const t = time - p.start + vent.delay
      if (t <= 0 || t >= 6) continue
      // Heavier ash hugs the lake. The rising plume rolls out behind
      // the fountain and shears eastwards in the prevailing wind.
      const high = i % 4 !== 0
      const roll = p.phase + p.spin * t * 0.63
      const growth = 1 - exp(-t)
      const h = high ? lift * (1.76 * growth + t * 0.17) : 3.4 * growth + t * 1.24
      const spread = radius * (0.66 + 1.38 * growth) + 1.2 * t
      const dx = spread * cos(roll)
      const dz = spread * sin(roll)
      const size = spread * (0.56 + 0.92 * p.heat)
      const light = 0.022 + 0.16 * clamp(0.31 - 0.034 * (dx + dz))
      const glow = (high ? 0.12 : 0.63) * (1 - growth) * clamp(4.6 - time)
      const alpha = clamp(t * 3.1) * clamp((6 - t) * 0.63) * (compact ? 0.94 : 0.69)
      ash.puff(
        i, x + dx + 1.7 * t, p.y + h + 0.38 * dz, z + dz + radius,
        size, size * (high ? 1.2 : 0.79), roll, light + glow,
        light * 0.88 + 0.16 * glow, light * 0.92 + 0.026 * glow, alpha
      )
    }
  }

  // Continuous gas-rich jets feed the spray. Each slice retains the
  // launch pressure it had at the lip, bulging as it slows and tears.
  function jet(vent, age) {
    const { lift, x, z, c, s, lean, radius, parcels } = vent
    const time = age - vent.delay
    if (time >= 7.6) return
    const tip = Math.floor(time / 0.109)
    for (let j = -1; j <= 1; j++) {
      for (let i = 0; i < 32; i++) {
        const launch = 0.109 * (tip - i)
        const t = time - launch
        if (launch < 0) break
        const gas = pressure(launch)
        if (!gas) continue
        const fold = sin(5.31 * launch + z + j)
        const v = lift * (0.96 - 0.09 * j * j + 0.036 * fold) * (0.71 + 0.29 * gas)
        if (t > v / 9.81 + 0.11) continue
        const h = t * (v - 4.905 * t)
        const a = j * radius * 0.79 + (lean + 1.72 * j + 0.96 * fold) * t
        const b = (0.61 + 0.34 * cos(x + 3.7 * launch)) * t + j * 0.73
        const heat = max(0.11, 1 - 0.23 * t + 0.124 * fold) * (1 - 0.18 * j * j)
        const r = 6.1 * heat
        const w = radius * (0.68 + 0.15 * t + 0.085 * fold)
        const fade = clamp(launch * 5) * clamp((4 - launch) * 2.7) * clamp((v / 9.81 + 0.11 - t) * 3.8)
        lava.puff(
          2 + (tip - i) % 2, x + c * a - s * b, parcels[0].y + h, z + s * a + c * b,
          w, w * 1.52, -0.32 * fold, r, 0.144 * r * heat, 0.012 * r * heat, fade
        )
      }
    }
  }

  function fountain(vent, age, compact, lens) {
    const n = compact ? streamSize : count
    const density = compact ? 1.19 : 1
    for (let i = 0; i < n; i++) {
      const p = vent.parcels[i]
      const t = age - p.start
      if (t <= 0 || t > 7.6) continue
      const split = clamp((t - p.split) * 1.7)
      const heat = p.heat * (1 - 0.74 * clamp(t * 0.29))
      const spin = p.phase + t * p.spin
      const size = density * p.size
      const { x, y, z } = flight(position, p, t)
      if (y >= p.y) {
        // The throat is thick and nearly continuous. As the gas expands
        // its thin skin shreds and leaves a much darker falling crust.
        const k = size * (1.09 - 0.61 * split)
        const stretch = 1.16 + 0.023 * Math.abs(p.vy - 9.81 * t)
        const r = 4.2 * heat
        lava.puff(
          i % 2, x, y, z, k, k * stretch, 0.38 * sin(spin),
          r, 0.14 * r * heat, 0.008 * r * heat, clamp((y - p.y) * 0.9)
        )
      }
      if (!split) continue
      for (let f = -1; f <= 1; f += 2) {
        const { x, y, z } = flight(position, p, t, f)
        if (y > p.y) {
          const k = size * split * (0.57 + 0.29 * sin(p.phase + f))
          const r = heat * (i % 3 ? 4.28 : 0.16)
          lava.puff(f > 0 ? 0 : 1, x, y, z, k, k * 1.37, f * spin, r, 0.14 * r * heat, 0.022 * r, split)
        }
        // Faster droplets break off the tips. Orient their short streaks
        // along the projection of the velocity into the driver's view.
        flight(position, p, t, 2 * f)
        if (position.y <= p.y) continue
        const vx = p.vx + 2 * f * p.dx, vz = p.vz + 2 * f * p.dz
        const vy = p.vy + 2 * f * p.dy - 9.81 * t
        const across = vx * lens[0] + vy * lens[1] + vz * lens[2]
        const up = vx * lens[4] + vy * lens[5] + vz * lens[6]
        const turn = Math.atan2(-across, up)
        const w = size * (0.08 + 0.06 * heat)
        const h = w + 0.018 * Math.sqrt(across * across + up * up)
        const hot = i % 4 ? 12 * heat : 0.087
        lava.puff(
          2 + i % 2, position.x, position.y, position.z,
          w, h, turn, hot, 0.28 * hot * heat, 0.021 * hot, split
        )
      }
    }
  }

  return (camera, scale, ages) => {
    lava.mesh.visible = ash.mesh.visible = false
    if (!ages || !camera) return
    const compact = software || scale < 0.8
    const lens = camera.matrixWorld.elements
    let active = false
    for (let j = vents.length - 1; j >= 0; j--) {
      const vent = vents[j]
      const age = ages[vent.index]
      if (!(age > vent.delay && age < eruptionLife)) continue
      const dx = vent.x - camera.position.x, dz = vent.z - camera.position.z
      if (dx * dx + dz * dz > 340 ** 2) continue
      const dy = vent.parcels[0].y + 40 - camera.position.y
      if (dx * lens[8] + dy * lens[9] + dz * lens[10] > 95) continue
      if (!active) {
        ash.begin(camera)
        lava.begin(camera)
        active = true
      }
      smoke(vent, age, compact)
      jet(vent, age)
      fountain(vent, age, compact, lens)
    }
    if (active) {
      ash.finish()
      lava.finish()
    }
  }
}
