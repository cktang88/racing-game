import * as T from 'three'

// The core, compression zones, turbulent boundary and incandescent streaks
// are one mesh. Two displacement fields travel out of phase. They are zero
// at the nozzle, including across a trike's narrowed tail.
const { sin, cos } = Math
const cache = new Map()
const distant = new Map()
function build({ width, height, banks }, compact) {
  const p = [],
    rgba = [],
    faces = [],
    left = [],
    right = []
  function point(x, y, z, tint, shift, phase, frame = z) {
    p.push(x, y, z)
    rgba.push(...tint)
    const k = phase + frame * 5.3
    left.push(shift * sin(k), shift * cos(k * 1.227), shift * 0.93 * sin(k * 0.79))
    right.push(shift * cos(k * 1.084), shift * sin(k + 1.7), shift * 0.87 * cos(phase))
  }
  const flame = [
    [0, 0.051, [2.7, 4.1, 4.9, 1]],
    [0.052, 0.061, [2.38, 3.6, 4.4, 0.97]],
    [0.148, 0.047, [0.55, 2.5, 4, 0.81]],
    [0.255, 0.019, [0.34, 1.6, 4, 0.78]],
    [0.318, 0.036, [0.75, 2.13, 4, 0.89]],
    [0.433, 0.021, [0.17, 0.81, 3.43, 0.64]],
    [0.487, 0.008, [0.16, 0.33, 1.73, 0.44]],
    [0.585, 0.024, [0.28, 0.93, 2.86, 0.46]],
    [0.74, 0.004, [0.42, 0.51, 2.93, 0]]
  ]
  for (const sign of [-1, 1])
    for (const x of banks) {
      const center = x * sign
      const seed = x * 43 + sign * 9
      // Pressure rises and falls in the expanding column.
      const sides = compact ? 6 : 12
      for (let i = 0; i <= sides; i++) {
        const a = (2 * Math.PI * i) / sides
        for (const [j, [z, r, c]] of flame.entries()) {
          const n = p.length / 3,
            m = flame.length
          point(center + width * r * cos(a), height * r * sin(a), z, c, z * z * 0.023, seed)
          if (i && j) faces.push(n - m - 1, n - m, n, n - m - 1, n, n - 1)
        }
      }
      // Thin, twisting ribbons peel off the core, then fade into the wake.
      const steps = compact ? 4 : 8
      for (let i = 0; i < (compact ? 5 : 17); i++) {
        const a = i * 2.401 + seed
        const length = 0.68 + 0.39 * (1 + sin(a * 11.44))
        const spread = 0.46 + 0.164 * sin(a * 7.3)
        for (let j = 0; j <= steps; j++) {
          const t = j / steps,
            z = t * length
          const vapor = (0.51 + 0.54 * t) * (1 - t) ** 1.35
          const r = 0.056 + 0.048 * sin(3.2 * t) + 0.081 * t * t + 0.022 * sin(t * 9 + seed) * t
          const fade = (0.27 + 0.19 * sin(a * 3.21)) * (1 - t) ** 1.4
          for (const [side, c] of [
            [-1, 0],
            [0, 1],
            [1, 0]
          ]) {
            const n = p.length / 3
            const v = a + side * spread + z * 0.87
            const rx = r * (1 + t * 0.21 * cos(3.62 * a + 6 * t))
            point(
              center + width * rx * cos(v),
              height * rx * sin(v) + 0.034 * z * z,
              z,
              [0.021 + 0.16 * t, 0.17 + vapor * 0.89, 2.6 - 0.89 * t, fade * c],
              0.024 * z * z,
              a
            )
            if (j && side > -1) faces.push(n - 4, n - 3, n, n - 4, n, n - 1)
          }
        }
      }

      for (let i = 0; i < 10; i++) {
        const a = seed + i * 2.4,
          z = 0.49 + 0.31 * (1 + sin(a * 3.63))
        const radius = 0.122 + 0.062 * sin(a * 0.36)
        const k = 0.298 + 0.11 * sin(a * 4.8)
        const n = p.length / 3
        for (const [along, side, b] of [
          [-0.18, 0, 0],
          [0, -0.007, 1],
          [0, 0.007, 1],
          [k, 0, 0]
        ]) {
          const d = radius * (1 + 0.78 * along)
          point(
            center + (d * cos(a) - side * sin(a)) * width,
            (d * sin(a) + side * cos(a)) * height,
            z + along,
            [0.43, 1.38, 3.75, b * 0.35 * (1.52 - z)],
            0.045,
            a,
            z
          )
        }
        faces.push(n, n + 1, n + 2, n + 1, n + 2, n + 3)
      }
    }
  const g = new T.BufferGeometry()
  const attr = values => new T.Float32BufferAttribute(values, 3)
  g.setAttribute('position', attr(p))
  g.setAttribute('color', new T.Float32BufferAttribute(rgba, 4))
  g.setIndex(faces)
  g.morphTargetsRelative = true
  g.morphAttributes.position = [attr(left), attr(right)]
  const mat = new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    blending: T.AdditiveBlending,
    fog: false
  })
  return new T.Mesh(g, mat)
}

export function afterburner(nozzle, compact = false) {
  const templates = compact ? distant : cache
  if (!templates.has(nozzle)) templates.set(nozzle, build(nozzle, compact))
  const mesh = templates.get(nozzle).clone()
  mesh.name = 'Afterburner'
  mesh.position.set(0, nozzle.y, nozzle.z)
  mesh.visible = false
  return mesh
}

export function fire(mesh, on, phase, speed) {
  mesh.visible = !!on
  if (!on) return
  mesh.scale.z =
    (0.72 + 0.28 * Math.min(1, speed / 49)) * (0.984 + 0.059 * sin(phase) + 0.056 * cos(phase * 2.61))
  mesh.morphTargetInfluences[0] = sin(0.863 * phase)
  mesh.morphTargetInfluences[1] = cos(phase * 0.961)
}
