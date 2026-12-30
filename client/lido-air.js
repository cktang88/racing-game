import * as T from 'three'
import { randomSource, tau } from './lido-batch.js'
import { texture } from './textures.js'
import { formation } from './formation.js'

const { sin, cos, abs } = Math
const { smoothstep } = T.MathUtils
const bone = 0xfff7e6,
  ink = 0x101b36,
  jet = 0x17416d,
  alloy = 0xa8bed0,
  orange = 0xff6218
const smoke = [0x0097ab, 0xfffaf1, 0xff301b]

// Stations measured along the display aircraft's spine. X is forward,
// Z starboard. Each wing aircraft trails the leader by just over a length.
function plane(b, flank) {
  const x = -abs(flank) * 13,
    y = flank * 1.7,
    z = flank * 15
  const pos = (u, v, w) => [x + u, y + v, z + w]
  const paint = flank < 0 ? 0x0089ee : flank > 0 ? 0xe82113 : bone
  function skin(rings, colour, sides = 12) {
    b.sheet(
      rings.map(([x, y, z, ry, rz = ry]) =>
        Array.from({ length: sides + 1 }, (_, i) => {
          const a = (i * tau) / sides
          return pos(x, y + ry * cos(a), z + rz * sin(a))
        })
      ),
      colour
    )
  }
  skin(
    [
      [-5.85, 0.04, 0, 0.39],
      [-4.3, 0.05, 0, 0.56],
      [-2.1, 0.03, 0, 0.76, 0.74],
      [0.1, 0, 0, 0.81, 0.72],
      [2, 0.08, 0, 0.72, 0.67],
      [3.4, 0, 0, 0.54, 0.52],
      [4.35, -0.03, 0, 0.4],
      [5.65, -0.18, 0, 0.086]
    ],
    jet
  )
  skin(
    [
      [-6.07, 0.04, 0, 0.34],
      [-5.85, 0.04, 0, 0.4]
    ],
    alloy
  )
  skin(
    [
      [-6.1, 0.04, 0, 0.013],
      [-6.1, 0.04, 0, 0.34]
    ],
    ink
  )
  skin(
    [
      [5.61, -0.18, 0, 0.1],
      [5.83, -0.21, 0, 0.012]
    ],
    orange
  )
  skin(
    [
      [-1.29, 0.64, 0, 0.035],
      [-0.32, 0.82, 0, 0.43, 0.49],
      [1.27, 0.9, 0, 0.39, 0.44],
      [2.37, 0.78, 0, 0.3, 0.39],
      [3.29, 0.49, 0, 0.06]
    ],
    ink
  )
  skin(
    [
      [0.61, 0.85, 0, 0.46, 0.51],
      [0.71, 0.86, 0, 0.46, 0.51]
    ],
    bone
  )
  for (const side of [-1, 1]) {
    const p = (u, v, w) => pos(u, v, w * side)
    const face = (pts, c) =>
      b.face(
        pts.map(v => p(...v)),
        c
      )
    // Paint wraps from the intakes onto the two tapered wing panels.
    skin(
      [
        [-2.83, -0.08, side * 0.46, 0.21],
        [-0.9, -0.16, side * 0.82, 0.54, 0.47],
        [0.43, -0.12, side * 0.87, 0.48, 0.41]
      ],
      paint,
      9
    )
    skin(
      [
        [0.46, -0.12, side * 0.88, 0.42, 0.35],
        [0.48, -0.12, side * 0.88, 0.01]
      ],
      ink,
      9
    )
    face(
      [
        [-4.64, 0.13, 0.57],
        [-2.43, 0.31, 0.74],
        [1.63, 0.23, 0.72],
        [3.8, 0.12, 0.49],
        [2.25, 0.45, 0.62],
        [-1, 0.58, 0.63]
      ],
      bone
    )
    face(
      [
        [-2.43, 0.01, 0.79],
        [0.36, 0.12, 0.84],
        [2.12, 0.21, 0.68],
        [0.33, 0.14, 0.87],
        [-2.36, 0.23, 0.79]
      ],
      orange
    )
    const wing = [
      [0.56, -0.16, 0.76],
      [0.38, -0.12, 2.34],
      [-0.78, 0.04, 5.28],
      [-1.92, 0.03, 5.25],
      [-2.51, -0.18, 0.43]
    ]
    const upper = wing.map(([u, v, w]) => [u, v + 0.115, w])
    face(wing, paint)
    face(upper, paint)
    for (let i = 0; i < 4; i++) face([wing[i], wing[i + 1], upper[i + 1], upper[i]], i < 2 ? alloy : ink)
    for (const level of [-0.01, 0.129]) {
      face(
        [
          [-2.17, -0.07 + level, 3.3],
          [-0.05, -0.05 + level, 3.38],
          [-0.32, -0.02 + level, 4.02],
          [-2.04, -0.03 + level, 4.02]
        ],
        flank ? bone : orange
      )
      face(
        [
          [-2.04, -0.03 + level, 4.02],
          [-0.32, -0.02 + level, 4.02],
          [-0.42, 0.01 + level, 4.32],
          [-2, 0.01 + level, 4.32]
        ],
        ink
      )
    }
    skin(
      [
        [-2.66, 0.11, 5.27 * side, 0.04],
        [-2.04, 0.1, 5.27 * side, 0.19],
        [-0.48, 0.11, 5.27 * side, 0.19],
        [0.44, 0.11, 5.27 * side, 0.025]
      ],
      jet,
      7
    )
    face(
      [
        [-5.77, 0.31, 0.08],
        [-3.75, 0.31, 0.08],
        [-5.2, 0.54, 2.38],
        [-6.04, 0.54, 2.31]
      ],
      paint
    )
    face(
      [
        [-4.86, 0.41, 0.08],
        [-2.14, 0.58, 0.08],
        [-4.49, 2.87, 0.04],
        [-5.43, 2.87, 0.04]
      ],
      jet
    )
    face(
      [
        [-5.18, 1.73, 0.09],
        [-3.29, 1.73, 0.09],
        [-4.01, 2.37, 0.09],
        [-5.33, 2.37, 0.09]
      ],
      paint
    )
    face(
      [
        [-5.39, 2.58, 0.09],
        [-4.22, 2.58, 0.09],
        [-4.49, 2.9, 0.09],
        [-5.44, 2.9, 0.09]
      ],
      orange
    )
  }
}

export function airPass(t, out) {
  const pose = (out.userData.flight ??= {})
  const live = formation(t, pose)
  out.rotation.set(pose.roll, pose.yaw, pose.pitch, 'YZX')
  out.position.set(pose.x, pose.y, pose.z)
  out.updateMatrix()
  return live
}

const segments = 60,
  count = 3 * (segments + 1) * 2

// A seamless bank of billows. The incoming edge of each trail is narrow
// and dense. Crosswind lifts older smoke and reveals its turbulent edge.
function haze(ctx, w, h) {
  const random = randomSource(24958)
  const data = ctx.createImageData(w, h)
  const gain = t => t * t * (3 - 2 * t)
  const noise = Array.from({ length: 5 }, (_, index) => {
    const stride = 8 << index
    const values = Float32Array.from({ length: stride * (stride + 1) }, () => random() - 0.5)
    return (x, y) => {
      const u = x * stride,
        v = y * stride
      const i = Math.floor(u),
        j = Math.floor(v)
      const r = gain(u - i),
        s = gain(v - j),
        k = i + stride * j,
        n = ((i + 1) % stride) + stride * j
      return (
        (values[k] * (1 - r) + values[n] * r) * (1 - s) +
        (values[k + stride] * (1 - r) + values[n + stride] * r) * s
      )
    }
  })
  for (let i = 0; i < w * h; i++) {
    const u = ((i % w) + 0.5) / w,
      v = (Math.floor(i / w) + 0.5) / h
    let f = 0
    for (let j = 0; j < noise.length; j++) f += noise[j](u, v) * 0.46 ** j
    const p = (v - 0.5) * 2
    const a = (1 - smoothstep(abs(p) + 0.36 * f, 0.15, 0.84)) * (1 - smoothstep(abs(p), 0.82, 0.99))
    const shade = 225 + f * 70 + p * 27
    data.data[i * 4] = data.data[i * 4 + 1] = data.data[i * 4 + 2] = shade
    data.data[i * 4 + 3] = 255 * a * (0.93 + 0.27 * f)
  }
  ctx.putImageData(data, 0, 0)
}

function smokeTrail(group) {
  const geometry = new T.BufferGeometry()
  const attribute = (key, n) => {
    const data = new T.BufferAttribute(new Float32Array(count * n), n)
    data.setUsage(T.DynamicDrawUsage)
    geometry.setAttribute(key, data)
    return data
  }
  const position = attribute('position', 3),
    color = attribute('color', 4),
    uv = attribute('uv', 2)
  const indices = new Uint16Array(segments * 3 * 6)
  for (let w = 0; w < 3; w++)
    for (let j = 0; j < segments; j++) {
      const k = 2 * (w * (segments + 1) + j)
      indices.set([k, k + 1, k + 2, k + 2, k + 1, k + 3], (w * segments + j) * 6)
    }
  geometry.setIndex(new T.BufferAttribute(indices, 1))
  const mat = new T.MeshBasicMaterial({
    map: texture(384, 96, haze),
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true
  })
  const trail = new T.Mesh(geometry, mat)
  trail.name = 'Costa · high smoke'
  trail.visible = false
  trail.frustumCulled = false
  group.add(trail)
  const dye = smoke.map(c => new T.Color(c).multiplyScalar(1.38))
  const width = new T.Vector3(),
    axis = new T.Vector3(),
    point = new T.Vector3()
  const past = new T.Object3D()
  return (time, camera, age, flight) => {
    trail.visible = false
    if (!camera || !flight) return
    const now = camera.position
    // For a seek near the transition, sample only points that were
    // released by this flight. Earlier wings may be on the far coast.
    if (age < -6.85) return
    airPass(time - 1.65, past)
    if (now.distanceToSquared(past.position) > 590 * 590) return
    // The whole column is separated from its centre by less than 220 m
    // at normal flight height. Cull it as a unit in the driver's blind spot.
    if (camera.isPerspectiveCamera) {
      const centerZ = point.copy(past.position).applyMatrix4(camera.matrixWorldInverse).z
      if (centerZ > 232) return
    }
    let visible = false
    for (let j = 0; j <= segments; j++) {
      const f = j / segments
      const lag = 3.7 * (0.48 * f + 0.52 * f * f)
      const tt = Math.max(-8.8, age - lag)
      airPass(time - age + tt, past)
      const travel = now.distanceTo(past.position)
      axis.setFromMatrixColumn(past.matrix, 0)
      width.subVectors(now, past.position).cross(axis).normalize()
      const spread = 1.98 + lag * 3.1
      const alpha =
        (1 - smoothstep(f, 0.26, 1)) * (1 - smoothstep(travel, 255, 411)) * smoothstep(tt, -6.85, -5.25)
      if (alpha > 0) visible = true
      const side = sin(tt * 17)
      for (let wing = -1; wing <= 1; wing++) {
        point.set(-6.07 - abs(wing) * 13, 1.7 * wing, 15 * wing).applyMatrix4(past.matrix)
        point.y += lag * (0.56 + 0.46 * sin(tt * 6 + wing) + 0.1 * side)
        point.x += lag * 1.6
        point.z += lag * (0.9 + cos(tt * 7 + wing) * 0.34)
        const tint = dye[wing + 1]
        const r = spread * (1 + 0.041 * side + 0.11 * sin(tt * 11 + wing))
        const a = alpha * (1 - 0.29 * f + 0.08 * side)
        const u = (age - lag) * 1.42 + wing * 0.29
        const k = 2 * ((wing + 1) * (segments + 1) + j)
        for (let i = 0; i < 2; i++) {
          const d = i ? r : -r
          position.setXYZ(k + i, point.x + width.x * d, point.y + width.y * d, point.z + width.z * d)
          color.setXYZW(k + i, tint.r, tint.g, tint.b, a)
          uv.setXY(k + i, u, i)
        }
      }
    }
    if (!visible) return
    trail.visible = true
    position.needsUpdate = color.needsUpdate = uv.needsUpdate = true
  }
}

export function airShow(group, b) {
  const smoke = smokeTrail(group)
  b.rig(
    'Faro',
    'pearl',
    body => {
      for (const flank of [-1, 0, 1]) plane(body, flank)
    },
    (mesh, t, camera, live, ages) => {
      // Direct flight-path inspections pass a path coordinate. Races pass
      // the shared encounter state, including an explicit null off course.
      const phase = ages === undefined ? t : ages?.faro
      const flight = live && phase != null && airPass(phase, mesh)
      smoke(phase, camera, flight ? mesh.userData.flight.age : 0, flight)
      return flight
    },
    520
  )
}
