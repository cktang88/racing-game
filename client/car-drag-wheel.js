// Pro Street fitment on the original 732 mm rolling envelope. An 18-inch
// front clears the steering, a 15-inch rear leaves a tall wrinkle wall.
// The rotor and its stationary caliper follow the centre of the dish.
import { mix, range, silver, tau } from './car-curves.js'

const bead = 0.294
const shoulder = 0.318
const fits = {
  front: { scale: (18 * 0.0127) / bead, depth: 0.024, lip: 0.006 },
  rear: { scale: (15 * 0.0127) / bead, depth: 0.074, lip: 0.016 }
}
export const dragFit = axle => fits[axle]

const clip = t => Math.min(1, Math.max(0, t))

// Form the rubber and barrel before computing normals. The original
// coordinates still index the sidewall lettering and drilled rotor atlas.
// Preserve the tread, its continuous 318 mm shoulder and the inner seam
// so a hidden wheel face stays screened at oblique chase-camera angles.
export function dishWheel(m, axle, detailed) {
  const { points } = m.batches.get('trim')
  const original = points.slice()
  const { scale, depth, lip } = fits[axle]
  const metal = bead * scale
  for (let i = 0; i < points.length; i += 3) {
    const x = points[i],
      y = points[i + 1],
      z = points[i + 2]
    const r = Math.hypot(y, z)
    if (r >= shoulder || x < -0.275) continue
    const side = clip((r - bead) / (shoulder - bead))
    const k = r > bead ? mix(metal, shoulder, side) / r : scale
    const roll = x > -0.03 ? clip((r - 0.238) / 0.015) : 0
    points[i] = x - mix(depth, lip, roll) * (1 - side) + 0.008 * Math.sin(Math.PI * side)
    points[i + 1] = y * k
    points[i + 2] = z * k
  }
  if (detailed && axle === 'rear') {
    raisedLetters(m, metal)
    // A second circle of socket bolts clamps the softer rear casing.
    // Keep this hardware bright if the driver tints the centres.
    for (let i = 0; i < 5; i++)
      for (const d of [-0.488, 0.488]) {
        const a = (tau * i) / 5 + d
        const bolt = range(6, 0, tau).map(t => {
          const r = metal * 0.884 + Math.cos(t) * 0.006
          const q = a + Math.sin(t) * 0.035
          return [
            [-lip + 0.003, r * Math.sin(q), r * Math.cos(q)],
            [-lip + 0.009, r * Math.sin(q), r * Math.cos(q)],
            [-lip + 0.009, metal * 0.884 * Math.sin(a), metal * 0.884 * Math.cos(a)]
          ]
        })
        m.patch('trim', bolt, silver)
      }
  }
  return original
}

// Raised white displacement marks on the two flat bands of the rear
// casing. Use the machined parts' neutral atlas tile so every letter
// rotates with the tyre and leaves the recolourable lip untouched.
function raisedLetters(m, metal) {
  for (const top of [tau / 4, (3 * tau) / 4]) {
    const p = (u, v) => {
      const r = mix(metal, shoulder, 0.543 + 0.205 * v)
      const a = top + (u + 0.16 * v) * 0.113
      return [0.0065, r * Math.sin(a), r * Math.cos(a)]
    }
    const stroke = (x, y, w, h) =>
      m.patch(
        'trim',
        [
          [p(x, y), p(x + w, y)],
          [p(x, y + h), p(x + w, y + h)]
        ],
        0xc5c7c6
      )
    for (const u of [-1.347, -0.393]) {
      stroke(u, 0.306, 0.209, 0.694)
      stroke(u + 0.209, 0.306, 0.579, 0.214)
      stroke(u + 0.461, 0, 0.198, 0.306)
      stroke(u + 0.461, 0.52, 0.198, 0.48)
    }
    stroke(0.572, 0, 0.777, 0.206)
    stroke(0.572, 0.794, 0.777, 0.206)
    for (const u of [0.572, 1.145]) stroke(u, 0.206, 0.204, 0.588)
    for (const d of [-1, 1]) {
      stroke(1.598 * d, 0.32, 0.946 * d, 0.183)
      stroke(1.598 * d, 0.62, 0.638 * d, 0.091)
    }
  }
}
