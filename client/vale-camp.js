import * as T from 'three'
import { MID, tau } from './lido-batch.js'
import { bench, cobalt, gold, crimson, ivory } from './vale-tilt.js'

const { sin, cos, PI, max } = Math
const oak = 0x8c512e,
  cord = 0xdab985,
  flax = 0xf5e0b9,
  claret = 0x82172a,
  navy = 0x153471

// Leave a tied-back entrance in each pavilion. Top loops pick up the
// pitched roof and wall from one ring. The guy ropes land on the bank.
function* tent(b, f, z, r, blue, software) {
  const x = -7.62,
    height = r * 1.85,
    shoulder = 2.54
  const main = blue ? navy : claret
  const edge = blue ? gold : ivory
  const arm = (a, h, rad) => f(x + cos(a) * rad, h, z + sin(a) * rad)
  const sides = 16
  for (let j = 0; j < sides; j++) {
    if (j % 4 === 0) yield
    const panel = j % 4 === 0 ? main : flax
    const a = (tau * j) / sides
    const canopy = [[], [], [], [], []],
      wall = [[], [], [], []],
      skirt = [[], [], [], []]
    const count = software ? 3 : 6
    for (let k = 0; k <= count; k++) {
      const t = k / count,
        angle = a + (tau * t) / sides
      const curve = sin(t * PI)
      const fall = 0.066 * curve
      const seam = 0.83 + 0.12 * cos(t * tau + 0.2)
      for (let m = 0; m <= 4; m++) {
        const u = m / 4
        const h = shoulder + (height - shoulder) * u - 0.41 * sin(PI * u) - fall * (1 - u)
        const rad = r * (1 - u * 0.97) - 0.062 * curve * (1 - u)
        canopy[m].push([...arm(angle, h, rad), angle, u, seam * (0.76 + 0.24 * u)])
        if (m === 4) continue
        const v = m / 3
        const fold = 0.071 * sin(angle * 31 + v * 0.97) + 0.045 * sin(angle * 13 + v * 2.79)
        const door = j === 1 ? -1 : j === 14 ? 1 : 0
        const pull = door * (0.1 + 0.31 * sin(v * PI)) * (door > 0 ? t : 1 - t)
        wall[m].push([
          ...arm(angle - pull, (shoulder - fall) * v - 0.028, r * (0.99 - 0.084 * v) + fold),
          angle,
          v,
          (0.52 + 0.34 * sin(PI * v)) * (0.81 + 0.15 * cos(angle * 31 + v))
        ])
        const fringe = [0, 0.058, 0.19 + curve * 0.194, 0.223 + curve * 0.194][m]
        skirt[m].push([
          ...arm(angle, shoulder - fall - fringe, r - 0.062 * curve + fringe * 0.139),
          angle,
          m,
          seam
        ])
      }
    }
    b.sheet(canopy, panel, 'canvas')
    if (j !== 0 && j !== 15) b.sheet(wall, j % 2 === 0 ? (blue ? 0x244d87 : 0x9c3137) : 0xe3c9a3, 'canvas')
    for (let m = 0; m < 3; m++) b.sheet([skirt[m], skirt[m + 1]], m === 1 ? main : edge, 'trim')
    if (j % 2 === 0 || j === 1 || j === 15) {
      b.beam(arm(a, -0.05, r * 0.96), arm(a, shoulder, r * 0.932), 0.052, 0.049, oak, 5, 'trim', MID)
      // Keep anchors on the same level as the tent even on its far side.
      if (cos(a) < -0.55 || cos(a) > 0.72) continue
      const tip = arm(a, shoulder, r)
      const foot = arm(a, 0.116, r + 1.31)
      b.beam(foot, tip, 0.019, 0.016, cord, 4, 'trim', MID)
      b.beam(arm(a, -0.04, r + 1.27), arm(a, 0.198, r + 1.34), 0.036, 0.044, oak, 5, 'trim', MID)
    }
  }
  b.beam(f(x, 0, z), f(x, height + 1.79, z), 0.105, 0.054, oak, 7)
  b.beam(f(x, height - 0.2, z), f(x, height + 0.31, z), 0.268, 0.044, gold, 9)
  b.beam(f(x, height + 1.67, z), f(x, height + 2.1, z), 0.13, 0, gold, 8)
  return [x, height + 1.71, z, 3.03, blue]
}

// Four swallow-tails share one draw and one wind phase. Bake the travelling
// wave into two quadrature poses so a seam stays pinned to each ridge pole.
function pennons(b, base, yaw, flags) {
  const sinPose = [],
    cosPose = []
  function draw(cloth) {
    for (const [x, y, z, length, blue] of flags) {
      const silk = blue ? cobalt : crimson,
        braid = blue ? gold : ivory
      for (const side of [-1, 1]) {
        const row = h => {
          const points = []
          for (let k = 0; k <= 18; k++) {
            const u = k / 18,
              p = u * length * (1 - (0.52 - h) * max(0, u - 0.61))
            const phase = z * 0.21 + p * 3.34 + h * side
            const ripple = 0.067 * sin(phase)
            const drift = 0.68 * p
            const lift = side * h * (1 - 0.53 * u) - 0.36 * sin(u * 2.24)
            points.push([
              x + drift + ripple * u,
              y - 0.52 + lift,
              z - 0.71 * p + ripple * u,
              u,
              side * h,
              0.9 + 0.095 * cos(phase)
            ])
            const wave = 0.19 * u
            const pitch = 0.078 * u
            sinPose.push(wave * cos(phase), pitch * sin(phase), wave * cos(phase))
            cosPose.push(wave * sin(phase), -pitch * cos(phase), wave * sin(phase))
          }
          return points
        }
        // Duplicate each seam so no dye bleeds into the adjacent stripe.
        const cuts = [0, 0.37, 0.46, 0.52]
        for (let j = 0; j < 3; j++) cloth.sheet([row(cuts[j]), row(cuts[j + 1])], j === 1 ? braid : silk)
      }
    }
  }
  b.rig(
    'Bellfort · pennons',
    'canvas',
    draw,
    (mesh, t, camera, live) => {
      if (!mesh.morphTargetInfluences) {
        mesh.position.set(...base)
        mesh.rotation.y = yaw
        mesh.geometry.morphTargetsRelative = true
        mesh.geometry.morphAttributes.position = [sinPose, cosPose].map(
          data => new T.Float32BufferAttribute(data, 3)
        )
        mesh.geometry.boundingSphere.radius += 0.45
        mesh.updateMorphTargets()
      }
      const now = live ? t : 0
      const wave = now * 3.97 + 0.61 * sin(now * 2.23)
      mesh.morphTargetInfluences[0] = sin(wave)
      mesh.morphTargetInfluences[1] = cos(wave)
    },
    173
  )
}

export function* campSteps(b, f, yaw, software, rematch = false) {
  const flags = []
  for (const side of [-1, 1]) {
    flags.push([-7.77, 7.76, bench + side * 4.15, 2.45, side < 0])
  }
  // The market hosts the return bout under the opposite colours.
  flags.push(yield* tent(b, f, rematch ? -27 : -24.6, 3.12, !rematch, software))
  flags.push(yield* tent(b, f, rematch ? 28.5 : -7.7, 2.86, rematch, software))
  pennons(b, f(0, 0), yaw, flags)
}
