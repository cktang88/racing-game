const { min, max, sin, cos, hypot } = Math
const mix = (a, b, t) => a + (b - a) * t
const ease = t => {
  t = min(1, max(0, t))
  return t * t * (3 - 2 * t)
}

// Each support needs the ground beneath its own footing. Adjacent pipe
// saddles can differ by several metres where the bank falls into a wash.
export function foundation(here, ground, x, z = 0) {
  const [u, y, v] = here(x, 0, z)
  return ground(u, v) - y - 1.5
}

// Travertine grows in broad white shelves where the spring water cools.
// The pools have a flat waterline. The skin of each lip overflows onto
// the next terrace. Positions are [x,z,waterline,east,north,rotation].
export const springs = [
  [-21, 270, 5.2, 28, 17, 0.19],
  [-39, 296, 6.7, 27, 14, -0.26],
  [-60, 317, 7.1, 23, 11, -0.77],
  [-86, 349, 6.24, 24, 14, -0.52],
  [-127, 360, 5.8, 14, 15, 0.2],
  [-72, 222, 7.71, 21, 18, -0.8],
  [-98, 243, 8.26, 27, 17, -0.58],
  [-123, 271, 7.25, 19, 21, -0.19],
  [-153, 286, 9.5, 17, 13, 0.4],
  [-347, 164, 40.36, 10, 21, -0.36],
  [-363, 151, 44.02, 14, 18, -0.34],
  [-365, 120, 47.4, 16, 26, 0.14],
  [-367, 92, 52.1, 18, 22, 0.27],
  [-375, 154, 49.08, 16, 28, -0.41],
  [-382, 102, 55.13, 12, 27, 0.1]
]

// Spill from the main crater feeds a second, lower basin under the
// cable crossing. Both surfaces are recessed into a continuous mesh.
export const pools = [
  [-236, 130, 29.3, 66, 58, -0.18],
  [-172, 186, 13.25, 43, 46, 0.64],
  [-112, 207, 10.25, 44, 32, -0.23],
  [-209, 311, 8.41, 47, 23, 0.11]
]

export function thermal(x, z) {
  return x < -21 && z > 18 && (x < -42 || z > 210)
}

function radial(x, z, cx, cz, rx, rz) {
  return hypot((x - cx) / rx, (z - cz) / rz)
}
const ledges = [...pools, ...springs].map(([x, z, y, u, v, a], i) => ({
  x,
  z,
  y,
  u,
  v,
  c: cos(a),
  s: sin(a),
  r: max(u, v) + 10,
  rim: i < pools.length ? 7.7 : 4.9
}))
export function volcanicFloor(x, z, floor, d) {
  if (x > 14 || z < -71 || d < 0.45) return floor
  // Keep the sloping rock apron at the road edge. The thin hot-spring
  // terraces extend all the way to their lips above this foundation.
  const weight = ease((d - 0.45) / 9.6)
  const noise = 1.73 * sin(0.093 * x + 0.059 * z) + 1.53 * cos(0.124 * z - 0.18 * x) + 0.62 * cos(0.34 * z)
  let base = floor
  if (x < -54) {
    const rim = radial(x, z, -255, 120, 171, 146)
    const fault = radial(x, z, -203, 255, 68, 58)
    const spine = radial(x, z, -305, 10, 139, 107)
    base = max(
      base,
      (35 + noise) * ease((1.3 - rim) / 0.58),
      (15 + noise) * ease((1.1 - fault) / 0.64),
      (38 + noise) * ease((1.13 - spine) / 0.48)
    )
  }
  if (x > -170 && z > 200) {
    const flats = ease((x + 170) / 33) * ease((z - 200) / 24) * ease((385 - z) / 30)
    base = mix(base, min(base, 7.55 + 0.32 * noise + 0.31 * cos(0.06 * x)), flats)
  }
  for (const q of ledges) {
    const dx = x - q.x,
      dz = z - q.z
    if (dx > q.r || dx < -q.r || dz > q.r || dz < -q.r) continue
    const distance = hypot((dx * q.c + dz * q.s) / q.u, (dz * q.c - dx * q.s) / q.v)
    const delta = (1 - distance) * min(q.u, q.v)
    if (delta < -q.rim) continue
    base = mix(base, q.y - 1.32 + 0.23 * noise, ease((delta + q.rim) / (q.rim + 1.22)))
  }
  return mix(floor, base, weight)
}

export function tephra(x, z, tint) {
  if (x > 12 || z < -52) return tint
  const wave = sin(x * 0.16 - z * 0.27) + 0.45 * cos(0.33 * x) + 0.6 * cos(0.12 * z)
  const light = wave > 0.68
  if (
    (x > -155 + wave * 5 && z > 238 + 0.53 * (-100 - x) + wave * 4) ||
    (x < -313 + 6 * wave && z > 75 && z < 178)
  ) {
    if (z < 394 && x < 12) return light ? 0xffe8bb : wave < -0.4 ? 0xcaa47d : 0xe8d9ba
  }
  if (!thermal(x, z) && x > -126) return tint
  return light ? 0x82665d : wave < -0.23 ? 0x504b51 : 0x67585a
}
