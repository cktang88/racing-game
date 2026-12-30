import * as T from 'three'
import { leg } from './roman-costume.js'
import { tailor, gold, bronze } from './tailor.js'

// Inside paved bends, away from the ramps, aqueduct and stationary galleries.
// The first pair approaches the driver, with the outer file half a rank behind.
const bends = [872, 2774, 3267, 5810]
const level = 0.68
const stride = 1.16
const { sin, cos, PI } = Math
const { clamp, smoothstep } = T.MathUtils

export function columns(track, legion) {
  return bends.map(center => {
    const side = Math.sign(track.sample(center).curvature)
    const edge = track.edge(center, side)
    const blocks = []
    // Fit the capstones to the inside arc and its grade, including the steep
    // climb at 3267 m. Reuse the gallery's stationary stone instance buffer.
    for (let s = center - 19; s < center + 19; s += 2) {
      const x = side * (edge + 1.55)
      const p = track.sample(s, x)
      const a = track.sample(s - 1, x)
      const b = track.sample(s + 1, x)
      const slab = (w, h, y, shade) => {
        const matrix = new T.Matrix4().makeRotationY(-p.heading)
        matrix.scale(new T.Vector3(w, h, 1)).setPosition(p.x, p.y + y, p.z)
        matrix.elements[8] = (a.x - b.x) * 1.05
        matrix.elements[9] = (a.y - b.y) * 1.05
        matrix.elements[10] = (a.z - b.z) * 1.05
        return { matrix, color: new T.Color().setScalar(shade) }
      }
      blocks.push([slab(2.76, 5, -1.99, 0.61), slab(2.92, 0.18, level - 0.09, 0.82 + 0.07 * cos(s))])
    }
    const soldiers = Array.from({ length: 16 }, (_, i) => ({
      i,
      side,
      s: center - 9 + 1.65 * i,
      x: side * (edge + 0.9 + (i % 2) * 1.3),
      actor: legion[(center + i) % legion.length],
      height: 1.025 + 0.049 * cos(i * 3.84),
      shade: 0.94 + 0.05 * cos(i * 5.42),
      phase: 2.7 * sin(i * 5.42),
      base: new T.Matrix4(),
      standard: i === 1 || i === 9,
      bounds: new T.Sphere(new T.Vector3(), i === 1 || i === 9 ? 2.4 : 1.9)
    }))
    return { center, soldiers, blocks }
  })
}

// Vexillum on the outer file of each eight. The crossbar, folded cloth,
// gold sunburst and tassels use the same loom and brass as the armour.
export function vexillum() {
  const { vertex, faces, bar, ball, finish } = tailor(1.43, 0.8)
  bar([0, 0.64, 0], [0, 2.05, 0], 0.035, 0.031, bronze, 6)
  ball(0, 2.1, 0, 0.083, 0.15, 0.07, gold, 4)
  bar([-0.61, 1.94, 0], [0.61, 1.94, 0], 0.031, 0.031, gold, 6)
  for (const side of [-1, 1]) {
    const x = 0.61 * side
    ball(x, 1.94, 0, 0.049, 0.049, 0.049, gold, 5)
    bar([x, 1.94, 0], [x, 1.35, 0.06], 0.01, 0.012, gold, 4)
    bar([x, 1.35, 0.06], [x, 1.21, 0.08], 0.019, 0.049, gold, 5)
  }
  for (let j = 0; j <= 5; j++) {
    const v = [0, 0.052, 0.32, 0.73, 0.948, 1][j]
    for (let i = 0; i <= 12; i++) {
      const u = i / 12
      const ripple = sin(16 * u + 2 * v)
      const edge = i === 0 || i === 12 || j === 0 || j === 5
      const p = vertex(
        u - 0.5,
        1.93 - v + 0.028 * v * ripple,
        0.03 + v * (0.08 + 0.061 * ripple),
        edge ? gold : 0xa41123,
        0.93 + 0.13 * ripple
      )
      if (i && j) faces.push(p - 14, p - 1, p, p - 14, p, p - 13)
    }
  }
  const hub = vertex(0, 1.44, 0.149, gold)
  for (let i = 0; i <= 24; i++) {
    const angle = (PI * i) / 12
    const r = i % 2 ? 0.14 : 0.335
    const tip = vertex(r * cos(angle), 1.44 + r * sin(angle), 0.124 - 0.03 * sin(angle), gold)
    if (i) faces.push(hub, tip - 1, tip)
  }
  return finish()
}

// Displace the ankle in three axes and bend the knee independently. The
// boot stays rigid below the ankle. All 32 legs share a single draw.
export function marchingLeg(small) {
  const g = leg(small)
  const p = g.attributes.position
  const shapes = Array.from({ length: 4 }, () => new T.BufferAttribute(new Float32Array(3 * p.count), 3))
  for (let i = 0; i < p.count; i++) {
    const w = clamp(-p.getY(i) / 0.8, 0, 1)
    shapes[0].setX(i, w)
    shapes[1].setY(i, w)
    shapes[2].setZ(i, w)
    shapes[3].setZ(i, 1 - Math.abs(2 * w - 1))
  }
  g.morphTargetsRelative = true
  g.morphAttributes.position = shapes
  return g
}

export function marcher(track, submit) {
  const scale = new T.Vector3()
  const matrix = new T.Matrix4()
  const pose = { morphTargetInfluences: [0, 0, 0, 0] }
  return (spot, advance, calm, feet, frustum) => {
    const { s, x, height, phase, base, bounds } = spot
    const p = track.sample(s - advance, x)
    bounds.center.set(p.x, p.y + level + 1.44, p.z)
    if (frustum && !frustum.intersectsSphere(bounds)) return false
    const beat = advance / stride + 0.012 * phase
    const swing = calm ? 0 : sin(2 * PI * beat)
    const sink = calm ? 0 : 0.055 - 0.042 * swing * swing
    base.makeRotationY(-p.heading).scale(scale.setScalar(height))
    base.setPosition(p.x, p.y + level - height * sink, p.z)
    // During stance, advance + fore is constant. Sample that planted ankle
    // on the actual bend so it stays put as the hips turn and rise.
    for (let j = 0; j < 2; j++) {
      const hip = j ? 0.126 : -0.126
      const cycle = T.MathUtils.euclideanModulo(beat + 0.5 * j, 1)
      const fore = calm ? 0 : stride * (0.25 - cycle + smoothstep(cycle, 0.5, 1))
      const q = track.sample(s - advance - fore, x + hip * height)
      const dx = (q.x - p.x) / height
      const dz = (q.z - p.z) / height
      const weights = pose.morphTargetInfluences
      weights[0] = dx * cos(p.heading) + dz * sin(p.heading) - hip
      weights[1] = (q.y - p.y) / height + sink + (cycle > 0.5 ? 0.112 * swing * swing : 0)
      weights[2] = dz * cos(p.heading) - dx * sin(p.heading)
      weights[3] = Math.sqrt(Math.max(0, 0.16 - 0.25 * (weights[2] ** 2 + (0.8 - weights[1]) ** 2)))
      matrix.makeTranslation(hip, 0.914, 0).premultiply(base)
      submit(feet, matrix, spot.shade)
      feet.setMorphAt(feet.count - 1, pose)
    }
    return true
  }
}
