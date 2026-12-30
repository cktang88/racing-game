import * as T from 'three'
import { tau } from './lido-batch.js'
import { scoop } from './lido-scoop.js'

const { sin, cos } = Math
const gold = 0xffb200,
  red = 0xf3220b,
  cream = 0xfff6d9,
  ink = 0x101929,
  steel = 0x8ba7b7
const nacelle = 5.2,
  shaft = 2.84,
  disc = 3.57

// Keel up to roof, in local metres. X is forward. The flared chine
// narrows above the step, then rises to meet the high, flat stern.
const stations = [
  [-12.6, 0.48, 2.25, 0.07],
  [-12.2, 0.33, 2.25, 0.42],
  [-8, -0.1, 2.21, 0.85],
  [-3, -0.94, 2.18, 1.46],
  [-1.5, -1.08, 2.18, 1.54],
  [-1.48, -1.49, 2.18, 1.54],
  [3.2, -1.49, 2.19, 1.54],
  [5.4, -1.32, 2.13, 1.42],
  [6.25, -1.14, 1.94, 1.25],
  [7.26, -0.85, 1.01, 0.97],
  [8.39, -0.17, 0.69, 0.48],
  [8.68, 0.21, 0.56, 0.03]
]
function airframe(b) {
  function pod(rings, paint, count = 10) {
    b.sheet(
      rings.map(([x, y, z, h, w = h]) =>
        Array.from({ length: count + 1 }, (_, j) => {
          const a = (tau * j) / count
          return [x, y + h * cos(a), z + w * sin(a)]
        })
      ),
      paint
    )
  }
  for (const side of [-1, 1]) {
    function face(vertices, paint) {
      b.face(
        vertices.map(([x, y, z]) => [x, y, side * z]),
        paint
      )
    }
    function line(level, width, shade = 1) {
      return stations.map(([x, bottom, top, beam]) => [
        x,
        bottom + level * (top - bottom),
        side * width * beam,
        0,
        0,
        shade
      ])
    }
    const rail = line(0.32, 1)
    b.sheet([line(0, 0, 0.6), line(0.16, 0.9, 0.87), line(0.24, 1.03), rail], red)
    b.sheet([rail, line(0.61, 1)], gold)
    b.sheet([line(0.61, 1), line(0.65, 1)], ink)
    b.sheet([line(0.65, 1), line(0.706, 1)], cream)
    b.sheet([line(0.706, 1), line(0.86, 0.97), line(0.98, 0.7), line(1, 0)], gold)
    // The deep blue windscreen wraps across the nose and up to the
    // angular white mullions. A dark glare shield runs down to the bow.
    face(
      [
        [4, 1.1, 1.53],
        [7.26, 0.79, 0.99],
        [6.18, 1.94, 1.07],
        [4, 1.93, 1.36]
      ],
      ink
    )
    face(
      [
        [7.34, 0.86, 1],
        [7.54, 0.96, 0],
        [6.26, 2, 0],
        [6.18, 1.94, 1.08]
      ],
      0x193755
    )
    b.beam([7.31, 0.82, side * 0.98], [6.22, 1.96, side * 1.05], 0.053, 0.057, gold)
    b.beam([5.73, 0.95, side * 1.3], [5.42, 1.96, side * 1.27], 0.05, 0.046, cream)
    face(
      [
        [7.24, 0.78, 1],
        [8.61, 0.45, 0.18],
        [8.71, 0.61, 0],
        [7.5, 1, 0]
      ],
      ink
    )
    face(
      [
        [7.32, 0.97, 1.01],
        [7.5, 1.08, 0],
        [7.27, 1.21, 0],
        [7.08, 1.14, 1.03]
      ],
      0x5086a0
    )
    // Cabin ports and the pennant-shaped seven on either bow.
    for (const x of [2.9, -0.95]) b.box([x, 1.38, side * 1.5], 0.54, 0.5, 0.078, ink)
    const mark = (u, v) => [5.3 + side * u, -0.21 + v, 1.45 - 0.083 * side * u]
    b.face([mark(-0.45, 0.61), mark(0.45, 0.61), mark(0.45, 0.82), mark(-0.45, 0.82)], ink)
    b.face([mark(-0.45, 0.63), mark(-0.2, 0.63), mark(0.19, 0), mark(-0.09, 0)], ink)
    // Each panel has a round leading edge, thin trailing flap and a
    // contrasting outboard band above the float.
    function section(z) {
      const sweep = z * 0.045
      return [
        [-2.9 + sweep, 2.02],
        [-1.55, 2.16],
        [1.27, 2.31],
        [2.07 - sweep, 2.22],
        [2.29 - sweep, 1.98],
        [2.05 - sweep, 1.82],
        [-1.66, 1.76],
        [-2.9 + sweep, 1.95],
        [-2.9 + sweep, 2.02]
      ].map(([x, y]) => [x, y + z * 0.027, side * z])
    }
    let last = section(0)
    for (const [z, paint] of [
      [11, gold],
      [11.42, ink],
      [12.08, cream],
      [15.75, red]
    ]) {
      const next = section(z)
      b.sheet([last, next], paint)
      last = next
    }
    face(
      [
        [-2.33, 2.26, 15.75],
        [1.64, 2.27, 15.75],
        [0.6, 3.53, 15.96],
        [-2.71, 3.53, 15.96]
      ],
      red
    )
    for (const z of [7, 10.93, 13.5]) b.box([-1.48, 1.92 + z * 0.027, side * z], 1.69, 0.15, 0.11, ink)
    const float = side * 14.55
    b.box([-0.24, 1.21, float], 1.14, 2.04, 0.26, gold)
    pod(
      [
        [-1.96, 0.23, float, 0.09],
        [-0.92, 0.13, float, 0.39],
        [0.96, 0.16, float, 0.42],
        [1.77, 0.34, float, 0.04]
      ],
      gold,
      7
    )
    b.box([-0.19, -0.14, float], 2.13, 0.19, 0.55, red)
    const z = nacelle * side
    pod(
      [
        [-3.21, 2.46, z, 0.16],
        [-0.9, 2.71, z, 0.69],
        [1.95, shaft, z, 0.96],
        [3.4, shaft, z, 0.71]
      ],
      gold
    )
    pod(
      [
        [3.4, shaft, z, 0.71],
        [3.41, shaft, z, 0.06]
      ],
      ink
    )
    pod(
      [
        [disc - 0.24, shaft, z, 0.43],
        [disc + 0.34, shaft, z, 0.32],
        [disc + 0.64, shaft, z, 0.03]
      ],
      steel
    )
    pod(
      [
        [1.55, 1.99, z, 0.38, 0.56],
        [3.22, 2.13, z, 0.34, 0.51]
      ],
      gold
    )
    pod(
      [
        [3.22, 2.13, z, 0.32, 0.46],
        [3.24, 2.13, z, 0.03]
      ],
      ink
    )
    // Tall rudder, short stabilizers and inset wing fences.
    face(
      [
        [-12.51, 1.6, 0.16],
        [-6.83, 1.84, 0.37],
        [-10.4, 8.03, 0.14],
        [-12.75, 8.03, 0.09]
      ],
      gold
    )
    face(
      [
        [-12.73, 6.14, 0.21],
        [-9.22, 6.15, 0.25],
        [-9.58, 6.78, 0.23],
        [-12.74, 6.78, 0.2]
      ],
      cream
    )
    face(
      [
        [-12.76, 6.77, 0.21],
        [-9.58, 6.77, 0.21],
        [-10.36, 8.1, 0.17],
        [-12.78, 8.1, 0.13]
      ],
      red
    )
    b.box([-11.37, 4.61, side * 2.94], 2.86, 0.19, 5.94, red)
    face(
      [
        [-12.74, 4.53, 4.83],
        [-10, 4.55, 4.83],
        [-11.14, 5.92, 4.83],
        [-12.67, 5.91, 4.83]
      ],
      gold
    )
  }
  b.beam([7.57, 0.93, 0], [6.34, 2.04, 0], 0.059, 0.064, gold)
  b.beam([-7, 1.86, 0], [-10.51, 7.99, 0], 0.37, 0.14, red)
}

// A shutter sweeps each blade through an arc. At race distance a
// translucent disc with four darker lobes avoids harsh strobing.
function propellers() {
  const vertices = [],
    colour = [],
    index = []
  for (let j = 0; j <= 48; j++) {
    const a = (j * tau) / 48
    const alpha = 0.08 + 0.57 * (0.5 + 0.5 * cos(4 * a)) ** 3
    for (const r of [0.29, 2.32, 2.51]) {
      const i = vertices.length / 3
      vertices.push(0, r * cos(a), r * sin(a))
      if (r === 2.51) colour.push(1, 0.75, 0.2, alpha * 0.85)
      else colour.push(0.009, 0.016, 0.032, alpha)
      if (j && i % 3) index.push(i - 4, i - 3, i, i - 4, i, i - 1)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colour, 4))
  g.setIndex(index)
  const m = new T.MeshBasicMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    transparent: true,
    forceSinglePass: true,
    depthWrite: false
  })
  return new T.InstancedMesh(g, m, 2)
}

export function marea(b) {
  const props = propellers()
  const axis = new T.Matrix4()
  const p = {}
  b.rig('Marea 7', 'pearl', airframe, (mesh, time, camera, live, ages) => {
    if (!props.parent) mesh.add(props)
    const t = ages?.scoop
    if (!live || t == null) return false
    scoop(t, p)
    mesh.position.set(p.x, p.y, p.z)
    mesh.rotation.set(p.roll, p.yaw, p.pitch, 'YZX')
    for (let i = 0; i < 2; i++) {
      axis.makeRotationX(t * (i ? 13.4 : 14.7)).setPosition(disc, shaft, (i * 2 - 1) * nacelle)
      props.setMatrixAt(i, axis)
    }
    props.instanceMatrix.needsUpdate = true
    return true
  })
}
