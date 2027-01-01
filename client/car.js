import { paintCanvas } from './paint-source.js'
import { raceLamps, runningLight, brakeLight } from './car-lamps.js'
import { crossmember, linkage, shock } from './trike-suspension.js'
import { aeroMount, fitTail, taper, tailX, tailY, tailZ } from './trike.js'
import { emblem } from './car-badges.js'
import { coachwork, exhaustFor } from './coachwork.js'
import { wheelOptions, LIVERY, DECAL } from '../shared/styles.js'
import { printLivery, recolour, mirroredPrint, fullPrint, printedPanel } from './car-vinyl.js'
import { customiseRim, rotor } from './car-rims.js'
import { afterburner, fire } from './afterburner.js'
import { liftedBody } from './lift-liners.js'
import { raised } from './lift-layout.js'
import { trailWheel, trailBrake } from './lift-tyres.js'
import { liftKit } from './car-lift.js'
import { suspensionLinks } from './lift-suspension.js'
import { swingarm, turbine, tandem } from './car-chassis.js'
import { skyWing, wingGeometry } from './car-aero.js'
import { reflectSky, paintDetail, shareFinish } from './car-finish.js'
import { shadeCar } from './car-occlusion.js'
import * as THREE from 'three'
import {
  lensTint,
  section,
  doorPoint,
  axles,
  radius,
  mix,
  tau,
  range,
  profile,
  deckRail,
  deep,
  carbon,
  silver,
  steel,
  tire,
  black
} from './car-curves.js'
import { buildWheel, wheelMaterial, wheelFinishes, calipers, Uprights, WheelSet } from './car-wheels.js'

// Accumulate an indexed mesh per finish. Rows share normals within a patch,
// while seams, lips and machined edges get their own normal discontinuities.
class Panels {
  batches = new Map()

  constructor(modelId) {
    this.modelId = modelId
    if (modelId) {
      const { profile, stripes, spokes } = coachwork[modelId]
      this.body = profile
      this.stripes = stripes
      this.spokes = spokes
    }
  }

  patch(finish, rows, color = carbon, smooth = false) {
    if (!this.batches.has(finish)) {
      this.batches.set(finish, { points: [], colors: [], faces: [] })
    }
    const batch = this.batches.get(finish)
    const { points, colors, faces } = batch
    const rgb = finish === 'trim' ? trimDye(color) : null
    if (rgb) batch.uv ??= []
    const stride = rows[0].length
    if (smooth) {
      batch.lofts ??= []
      batch.lofts.push({ offset: points.length / 3, width: stride, height: rows.length })
    }
    rows.forEach((row, j) =>
      row.forEach((p, i) => {
        const n = points.length / 3
        points.push(p[0], p[1], p[2])
        if (finish === 'trim') {
          colors.push(rgb.r, rgb.g, rgb.b)
          batch.uv.push(rgb.surface, 32768)
        }
        if (finish === 'canopy' && color === lensTint) colors.push(1, 0.43, 0.46, 0.224)
        else if (finish === 'canopy') {
          const [x, y, z] = p
          const height = THREE.MathUtils.smoothstep(y, 0.773, 1.283)
          const rim = THREE.MathUtils.smoothstep(Math.abs(x), 0.511, 0.781)
          const rear = THREE.MathUtils.smoothstep(z, 0.64, 1.25)
          const dim = 0.66 + 0.34 * height
          colors.push(0.87 * dim, dim, 0.96, 0.834 + height * 0.081 + rim * 0.061 + rear * 0.068)
        }
        if (finish === 'lamp') {
          const edge = stride > 2 && (i === 0 || i === stride - 1)
          if (stride === 5) {
            if (edge) colors.push(0.315, 0.195, 0.247)
            else if (i === 2) colors.push(3.24, 10.12, 4.47)
            else colors.push(1.29, 2.44, 1.11)
          } else if (edge) colors.push(0.51, 0.364, 0.47)
          else colors.push(1.12, 2.85, 1.177)
        }
        if (finish === 'paint') {
          // Diffuse occlusion below the belt line, including the wheel wells.
          const shade = Math.min(1, 0.278 + p[1] * 0.995)
          colors.push(shade, shade, shade)
        }
        if (i && j) faces.push(n - stride - 1, n - stride, n, n - stride - 1, n, n - 1)
      })
    )
  }

  // The metallic finish and shape stay fixed. Only these vertex ranges
  // take the optional rim colour, leaving the disc, caliper and tyre alone.
  rim(rows, color, tone) {
    this.patch('trim', rows, color)
    if (!tone) return
    const batch = this.batches.get('trim')
    const end = batch.colors.length
    batch.rimBands ??= []
    batch.rimBands.push([end - rows.length * rows[0].length * 3, end, tone])
  }

  // Join two ordered edges with different station counts. Sharing their
  // exact endpoints keeps the lip sealed even after plan-view deformation.
  bridge(a, b, key = p => Math.abs(p[0])) {
    const { points, faces } = this.batches.get('paint')
    const offset = points.length / 3
    this.patch('paint', [a])
    this.patch('paint', [b])
    let i = 0,
      j = 0
    while (i < a.length - 1 || j < b.length - 1) {
      const left = offset + i,
        right = offset + a.length + j
      if (j === b.length - 1 || (i < a.length - 1 && key(a[i + 1]) < key(b[j + 1]))) {
        faces.push(left, right, left + 1)
        i++
      } else {
        faces.push(left, right, right + 1)
        j++
      }
    }
    return offset
  }

  // Adjacent strips can run in different directions. Match the reflection
  // at selected edges without changing their winding, indices or UV seams.
  stitch(original, copy) {
    const joins = (this.joins ??= new Map())
    if (!joins.has(original)) joins.set(original, [original])
    joins.get(original).push(copy)
  }

  smoothRims(mesh) {
    if (!this.joins) return
    const { normal } = mesh.attributes
    const sum = new THREE.Vector3(),
      v = new THREE.Vector3()
    for (const list of this.joins.values()) {
      sum.set(0, 0, 0)
      for (const i of list) {
        v.fromBufferAttribute(normal, i)
        sum.addScaledVector(v, v.dot(sum) < 0 ? -1 : 1)
      }
      if (sum.lengthSq() < 0.01) continue
      sum.normalize()
      for (const i of list) {
        const sign = v.fromBufferAttribute(normal, i).dot(sum) < 0 ? -1 : 1
        normal.setXYZ(i, sum.x * sign, sum.y * sign, sum.z * sign)
      }
    }
  }

  solid(finish, face, offset, color) {
    const back = face.map(p => p.map((v, i) => v + offset[i]))
    for (let i = 0; i < face.length; i++) {
      const k = (i + 1) % face.length
      this.patch(
        finish,
        [
          [face[i], face[k]],
          [back[i], back[k]]
        ],
        color
      )
    }
    for (const ring of [face, back])
      this.patch(finish, [ring.slice(1), ring.slice(1).map(() => ring[0])], color)
  }

  // Factory stripes and black glass share a material. Append the optional
  // indices so both variants can render in one draw with the same buffers.
  appendStripes() {
    const glass = this.batches.get('glass'),
      stripe = this.batches.get('stock')
    const start = glass.points.length / 3
    for (const value of stripe.points) glass.points.push(value)
    for (const id of stripe.faces) glass.faces.push(start + id)
    this.batches.delete('stock')
    return start
  }

  geometry(final = true) {
    const result = new Map()
    for (const [finish, { points, colors, faces, lofts, uv, rimBands }] of this.batches) {
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
      if (colors.length)
        g.setAttribute('color', new THREE.Float32BufferAttribute(colors, finish === 'canopy' ? 4 : 3))
      if (uv) g.setAttribute('uv', new THREE.Uint16BufferAttribute(uv, 2, true))
      // Rings collapse to a point at the centre of the wheels and lamps.
      // Compact these fans before upload to avoid zero-area triangles.
      let count = 0
      const ab = new THREE.Vector3()
      const ac = new THREE.Vector3()
      for (let i = 0; i < faces.length; i += 3) {
        const a = faces[i] * 3,
          b = faces[i + 1] * 3,
          c = faces[i + 2] * 3
        ab.set(points[b] - points[a], points[b + 1] - points[a + 1], points[b + 2] - points[a + 2])
        ac.set(points[c] - points[a], points[c + 1] - points[a + 1], points[c + 2] - points[a + 2])
        if (ab.cross(ac).lengthSq() < 1e-22) continue
        faces[count++] = faces[i]
        faces[count++] = faces[i + 1]
        faces[count++] = faces[i + 2]
      }
      faces.length = count
      g.setIndex(faces)
      if (final) {
        g.computeVertexNormals()
        pack(g, finish)
      }
      if (lofts) g.userData.lofts = lofts
      if (rimBands) g.userData.rimBands = rimBands
      if (finish === 'paint') unwrap(g)
      if (finish === 'weave') {
        const uv = []
        for (let i = 0; i < points.length; i += 3) {
          uv.push(points[i] + points[i + 1] * 0.63, points[i + 2] + points[i + 1] * 0.82)
        }
        g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
      }
      result.set(finish, g)
    }
    return result
  }
}

// The shared surfaces stop changing after shaping and ambient visibility.
// Keep positions full precision so adjoining edges stay sealed. Normalized
// 16-bit attributes retain dark trim gradients and small clearcoat glints.
// Lamp emission exceeds one, so it keeps its floating-point colour channel.
function pack(g, kind) {
  const normal = g.attributes.normal.array
  const signed = new Int16Array(normal.length)
  for (let i = 0; i < normal.length; i++) signed[i] = Math.round(normal[i] * 32767)
  g.setAttribute('normal', new THREE.BufferAttribute(signed, 3, true))
  if (kind === 'lamp' || !g.attributes.color) return
  const { array, itemSize } = g.attributes.color
  const tint = new Uint16Array(array.length)
  for (let i = 0; i < array.length; i++) tint[i] = Math.round(Math.min(1, array[i]) * 65535)
  g.setAttribute('color', new THREE.BufferAttribute(tint, itemSize, true))
}

// End the bonnet and rear deck in plan-view arcs. The sides are swept
// inboard at the bottom, with a much sharper turn at the lamp corner.
function wrapCorners(mesh, model, last = mesh.attributes.position.count) {
  const { bow, stern, square } = coachwork[model]
  const pos = mesh.attributes.position
  const smooth = THREE.MathUtils.smoothstep
  for (let i = 0; i < last; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i)
    const f = THREE.MathUtils.smoothstep(Math.abs(z), 1.75, 2.35)
    const corner = f * Math.pow(Math.abs(x), 3.8)
    let depth = z - Math.sign(z) * corner * (z > 0 ? stern : bow)
    let width = x * (1 - 0.047 * f * Math.max(0, 0.8 - y))
    // Tuck the lower valance into the wheelhouse. Leave the painted shoulder
    // full width and move each outlet as a unit with the surrounding shield.
    // Square tails have their own final-space apron.
    if (z > 1.644 && y < 0.61 && !square) {
      const side = Math.abs(x)
      const roll = smooth(z, 1.71, 2.039)
      const lower = 1 - smooth(y, 0.371, 0.591)
      const corner = roll * smooth(side, 0.817, 1.063) * (1 - smooth(y, 0.181, 0.424))
      const tip = roll * smooth(side, 0.284, 0.536) * lower
      const base = roll * (1 - smooth(y, 0.116, 0.23))
      const lip = smooth(z, 1.644, 1.797) * (1 - smooth(z, 2.033, 2.235)) * smooth(side, 0.577, 0.874)
      const arch = 0.198 * (1 - smooth(y, 0.095, 0.61))
      width -= Math.sign(x) * (0.101 * tip + 0.077 * corner)
      depth -= 0.026 * tip
      pos.setY(i, y + mix(0.069 * tip + 0.061 * corner + 0.028 * base, arch, lip))
    }
    pos.setZ(i, depth)
    pos.setX(i, width)
  }
}

function finishNormals(mesh) {
  const pos = mesh.attributes.position
  mesh.computeVertexNormals()
  const normal = mesh.attributes.normal
  const seam = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    if (Math.abs(pos.getX(i)) > 0.00001) continue
    seam.set(0, normal.getY(i), normal.getZ(i))
    if (seam.lengthSq() < 0.001) continue
    seam.normalize()
    normal.setXYZ(i, 0, seam.y, seam.z)
  }
  // Equal tangent weighting across the dense arch samples keeps the sky
  // reflection continuous as the longitudinal station spacing changes.
  const a = new THREE.Vector3(),
    b = new THREE.Vector3(),
    axis = new THREE.Vector3(),
    center = new THREE.Vector3()
  for (const { offset, width, height } of mesh.userData.lofts || []) {
    for (let r = 1; r < height - 1; r++)
      for (let k = 1; k < width - 1; k++) {
        const n = offset + r * width + k
        axis.subVectors(a.fromBufferAttribute(pos, n + 1), b.fromBufferAttribute(pos, n - 1))
        center.fromBufferAttribute(pos, n)
        a.fromBufferAttribute(pos, n + width)
          .sub(center)
          .normalize()
        b.fromBufferAttribute(pos, n - width)
          .sub(center)
          .normalize()
        axis.cross(a.sub(b)).normalize()
        mesh.attributes.normal.setXYZ(n, axis.x, axis.y, axis.z)
      }
  }
}

function shell(m, side, detailed) {
  const zs = range(detailed ? 70 : 25, -2.315, 2.254)
  for (const a of axles)
    for (const d of [-0.435, -0.405, -0.384, -0.333, -0.23, 0, 0.23, 0.333, 0.384, 0.405, 0.435])
      zs.push(a + d)
  zs.sort((a, b) => a - b)
  const sections = zs
    .filter((z, i) => !i || z - zs[i - 1] > 0.008)
    .map(z => section(z, side, m.body, m.trike))
  m.patch(
    'paint',
    sections.map(row => deckRail(row, detailed)),
    carbon,
    true
  )
  m.batches.get('paint').lofts.at(-1).deck = side
  const layers = range(detailed ? 7 : 4)
  m.patch(
    'paint',
    sections.map(row => layers.map(t => doorPoint(row, t))),
    carbon,
    true
  )
  m.batches.get('paint').lofts.at(-1).door = side
  m.patch(
    'trim',
    sections.map(row => {
      const edge = doorPoint(row, 1)
      // Keep the wheel lining beneath the bonnet on lower front sections.
      const inner = doorPoint(row, 1, -0.375)
      inner[1] = Math.min(inner[1], row.arc[0][1] - 0.058)
      return [edge, inner]
    }),
    black
  )

  for (const a of axles) {
    if (m.trike && a > 0) continue
    m.patch(
      'trim',
      [-0.453, -0.31, 0.31, 0.453].map(d => [
        [side * 0.724, 0.159, a + d],
        [side * 0.724, Math.min(0.748, profile(m.body, a + d)[1] - 0.021), a + d]
      ]),
      black
    )
    // A narrow rolled lip catches a travelling highlight around the tyre.
    const arch = range(detailed ? 38 : 15, -0.508, Math.PI + 0.508)
    const edge = (q, r, pull) => {
      const y = radius + Math.sin(q) * r
      // Ease the lower return away from the steered tyre when a ramp
      // unloads the wheel. Keep the crown and upper shoulder unchanged.
      const end = a < 0 ? 0.016 * (1 - THREE.MathUtils.smoothstep(y, 0.175, 0.285)) : 0
      const z = a + (r + end) * Math.cos(q)
      // Roll the lip back into the sill below the axle instead of
      // leaving a square end suspended beyond the lower wheelhouse.
      const lower = 1 - THREE.MathUtils.smoothstep(y, 0.145, 0.407)
      return [side * (profile(m.body, z)[0] + pull - lower * 0.103), y, z]
    }
    m.patch(
      'paint',
      arch.map(q => [
        edge(q, 0.457, -0.091),
        edge(q, 0.443, -0.029),
        edge(q, 0.43, 0.012),
        edge(q, 0.415, 0.022),
        edge(q, 0.404, 0.02)
      ])
    )
    m.patch(
      'trim',
      arch.map(q => [edge(q, 0.405, 0.021), edge(q, 0.396, 0.011), edge(q, 0.39, -0.067)]),
      deep
    )
    if (detailed) {
      for (const sign of [-1, 1]) {
        const z = a + sign * 0.402
        m.patch(
          'trim',
          [
            [
              [side * 0.71, 0.164, z],
              [side * 0.71, radius, z]
            ],
            [
              [side * 0.983, 0.165, z],
              [side * 1.006, radius, z]
            ]
          ],
          black
        )
      }
    }
  }
  for (const [a, b] of m.stripes)
    m.patch(
      'stock',
      sections.map(({ arc, w, z }) =>
        [a, b].map(x => [side * x, arc[0][1] - (0.005 * x) / (0.245 * w) + 0.003, z])
      )
    )

  return sections
}

function axleLayout(chassis) {
  if (chassis === 'hover') return []
  const layout = []
  for (const sign of [-1, 1]) {
    const pair = (x, z, r = radius, depth = 0.31) => layout.push({ sign, x: sign * x, z, r, depth })
    if (chassis === 'lift') {
      for (const z of axles) {
        const wheel = z < 0 ? raised.front : raised.rear
        pair(wheel.centre, z, raised.radius, wheel.width)
      }
      continue
    }
    pair(1.038, axles[0])
    if (chassis === 'six') {
      pair(1.23, 0.702, 0.343, 0.254)
      pair(1.23, axles[1], 0.343, 0.254)
    } else if (chassis !== 'trike') pair(1.09, axles[1])
  }
  if (chassis === 'trike') layout.push({ sign: 1, x: 0.219, z: 2.05, r: 0.399, depth: 0.438 })
  return layout
}

// Shared trike and tandem running gear.
function suspension(m, s, chassis, detailed) {
  const p = (x, y, z) => [s * x, y, z]
  if (chassis === 'trike') {
    if (detailed) swingarm(m, p)
    else {
      m.solid(
        'trim',
        [p(0.246, 0.307, 2.074), p(0.246, 0.38, 0.94), p(0.246, 0.59, 1.063), p(0.246, 0.473, 2.116)],
        [s * 0.058, 0, 0],
        deep
      )
      m.patch('paint', [
        [p(0.31, 0.36, 2.041), p(0.31, 0.425, 2.092)],
        [p(0.31, 0.51, 1.003), p(0.31, 0.56, 1.017)]
      ])
    }
    // The paired stays sit outside the tyre and end in the rolled
    // fender edge. The inner support stays clear of the brake bank.
    for (const q of [1.34, 2.158]) {
      const brace = (r, d, x) =>
        p(x, 0.399 + Math.sin(q) * r + Math.cos(q) * d, 2.05 + Math.cos(q) * r - Math.sin(q) * d)
      const points = [
        [0.035, 0.041, 0.294],
        [0.125, 0.021, 0.284],
        [0.34, 0.015, 0.255],
        [0.431, 0.027, 0.239]
      ]
      m.patch(
        'trim',
        points.map(([r, d, x]) => [
          brace(r, -d, x - 0.007),
          brace(r, -d, x + 0.01),
          brace(r, d, x + 0.01),
          brace(r, d, x - 0.007),
          brace(r, -d, x - 0.007)
        ]),
        carbon
      )
      if (detailed) {
        m.patch(
          'trim',
          points.map(([r, d, x]) => [brace(r, -d * 0.81, x + 0.011), brace(r, -d * 0.28, x + 0.011)]),
          steel
        )
        m.patch(
          'trim',
          range(10, 0, tau).map(a => {
            const tip = (x, r) => brace(0.427 + r * Math.sin(a), r * Math.cos(a), x)
            return [tip(0.227, 0.023), tip(0.251, 0.023), tip(0.255, 0.016), tip(0.255, 0)]
          }),
          silver
        )
      }
    }
    m.patch(
      'trim',
      range(18, 0.32, 2.51).map(q =>
        [0.237, 0.229, 0].map((x, i) =>
          p(x, 0.399 + [0.422, 0.45, 0.46][i] * Math.sin(q), 2.05 + [0.422, 0.45, 0.46][i] * Math.cos(q))
        )
      ),
      deep
    )
    m.patch(
      'paint',
      range(16, 0.32, 2.51).map(q =>
        [0.13, 0.158].map(x => p(x, 0.399 + 0.459 * Math.sin(q), 2.05 + 0.459 * Math.cos(q)))
      )
    )
    return
  }
  if (chassis === 'six') return tandem(m, p, detailed)
}

// Turbine nacelles occupy the wheel wells and extend into side-mounted nozzles.
function hoverPods(m, s, detailed, style) {
  const p = (x, y, z) => [s * x, y, z]
  for (const z of axles) {
    const at = (r, q, x) => p(x, 0.397 + Math.sin(q) * r, z + Math.cos(q) * r)
    const ring = (mat, section, tint) =>
      m.patch(
        mat,
        range(detailed ? 32 : 16, 0, tau).map(q => section.map(([r, x]) => at(r, q, x))),
        tint
      )
    ring(
      'trim',
      [
        [0.369, 0.757],
        [0.381, 1.061],
        [0.352, 1.17],
        [0.312, 1.185],
        [0.299, 1.127],
        [0.002, 1.127]
      ],
      deep
    )
    ring(
      'paint',
      [
        [0.348, 1.177],
        [0.359, 1.181],
        [0.378, 1.119]
      ],
      deep
    )
    ring('blue', [
      [0.31, 1.19],
      [0.281, 1.18]
    ])
    ring('light', [
      [0.288, 1.184],
      [0.281, 1.179]
    ])
    if (style !== 'factory') rotor(m, at, style, detailed)
    else if (detailed) turbine(m, at)
    else {
      ring('paint', [
        [0.148, 1.132],
        [0.092, 1.21],
        [0, 1.218]
      ])
      ring('blue', [
        [0.082, 1.218],
        [0.064, 1.219],
        [0, 1.221]
      ])
      for (const a of range(12, 0, tau).slice(1)) {
        m.rim(
          [
            [at(0.136, a, 1.163), at(0.13, a + 0.168, 1.155)],
            [at(0.278, a + 0.29, 1.169), at(0.278, a + 0.517, 1.141)]
          ],
          steel,
          0.88
        )
      }
    }
    // Ground-facing jet vanes.
    m.patch(
      'blue',
      range(12, 0, tau).map(q => [
        p(0.933 + 0.236 * Math.sin(q), 0.047, z + 0.295 * Math.cos(q)),
        p(0.933 + 0.211 * Math.sin(q), -0.001, z + 0.261 * Math.cos(q))
      ])
    )
    m.patch(
      'trim',
      range(6).map(t => [
        p(0.713, 0.057, z - 0.326 + t * 0.64),
        p(1.026, 0.076, z - 0.299 + t * 0.598),
        p(1.02, 0.004, z - 0.261 + t * 0.522)
      ]),
      deep
    )
    m.patch('blue', [
      [p(0.736, -0.006, z - 0.29), p(1.024, -0.006, z - 0.251)],
      [p(0.736, -0.006, z + 0.29), p(1.024, -0.006, z + 0.251)]
    ])
  }
  m.solid(
    'trim',
    [p(1.047, 0.094, -0.988), p(1.135, 0.171, -0.735), p(1.176, 0.266, 0.781), p(1.04, 0.114, 1.088)],
    [s * -0.255, 0, 0],
    deep
  )
  m.patch('blue', [
    [p(1.053, 0.108, -0.934), p(1.078, 0.137, -0.946)],
    [p(1.154, 0.157, -0.668), p(1.155, 0.199, -0.677)],
    [p(1.19, 0.229, 0.818), p(1.19, 0.281, 0.829)]
  ])
}

// Modular rear wings are shared by all paint and chassis combinations.
const airfoils = new Map()
function spoiler(aero, modelId, detailed, deck, frame) {
  // The sky wing has a deck-matched shoe. On trikes the rear shoulder
  // narrows more than the blade, so it gets its own attachment geometry.
  const shape = coachwork[modelId]
  const id = aero === 'wing' ? deck : modelId + aero + detailed
  if (!airfoils.has(id)) {
    const m = new Panels(modelId)
    if (aero === 'wing') skyWing(m, detailed, deck, frame)
    else shape.aero(m, aero, detailed)
    airfoils.set(id, wingGeometry(m, aero))
  }
  return airfoils.get(id)
}

const platforms = new Map()
function platform(chassis, detailed, style) {
  const key = chassis + detailed + (chassis === 'hover' ? style : '')
  if (platforms.has(key)) return platforms.get(key)
  const frame = new Panels(),
    layout = axleLayout(chassis)
  for (const s of [-1, 1]) {
    if (chassis === 'hover') hoverPods(frame, s, detailed, style)
    else suspension(frame, s, chassis, detailed)
  }
  const mounts = []
  const trike = chassis === 'trike'
  const lifted = chassis === 'lift'
  const hardware = trike ? new Panels() : frame
  // The steering pair moves together. Keep its vertices contiguous
  // without changing the wheel order used by the suspension.
  for (const front of [true, false])
    for (const [i, axle] of layout.entries()) {
      if ((axle.z < 0) !== front) continue
      mounts[i] = lifted
        ? trailBrake(hardware, axle, calipers, !detailed)
        : calipers(hardware, axle, trike && axle.z > 0, !detailed)
    }
  const parts = {
    layout,
    mounts,
    body: hardware.geometry()
  }
  if (lifted) parts.raised = liftKit(Panels, detailed)
  if (trike) {
    const brace = new Panels(),
      strut = new Panels()
    crossmember(brace, detailed)
    shock(strut, detailed)
    parts.brace = brace.geometry().get('trim')
    parts.shocks = strut.geometry().get('trim')
    parts.arm = frame.geometry()
  }
  platforms.set(key, parts)
  return parts
}

// Shrink and raise the tail around a single, exposed centre-line wheel.
function narrowTail(mesh) {
  const pos = mesh.getAttribute('position')
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i)
    const t = taper(z)
    pos.setXYZ(i, tailX(x, t), mix(y, tailY(y), t), tailZ(z))
  }
}

const versions = new Map()
const rims = new Map()
function rimGeometry(modelId, single, style, traffic = '', lifted = false) {
  const key = (style === 'factory' ? modelId : style) + single + traffic + lifted
  if (!rims.has(key)) {
    const wheel = buildWheel(new Panels(modelId), single, style, traffic)
    rims.set(key, lifted ? trailWheel(wheel, new Panels(), traffic) : wheel)
  }
  return rims.get(key)
}
const doors = new Map()
const decals = printCache(decalMaterial)
function model(detailed, modelId, trike) {
  const key = modelId + detailed + trike
  if (versions.has(key)) return versions.get(key)
  const m = new Panels(modelId)
  m.trike = trike
  const shape = coachwork[modelId]
  for (const s of [-1, 1]) {
    shape.body(m, s, detailed, shell(m, s, detailed))
  }
  const floorStart = m.batches.get('trim').points.length / 3
  m.patch(
    'trim',
    [
      [
        [-0.864, 0.161, -2.31],
        [0.864, 0.161, -2.31]
      ],
      [
        [-0.904, 0.161, 2.254],
        [0.904, 0.161, 2.254]
      ]
    ],
    black
  )
  // These liners use final road-space coordinates to follow the return
  // from the rear arch to the tucked-in diffuser on each side.
  const linerStart = new Map([...m.batches].map(([name, batch]) => [name, batch.points.length / 3]))
  // An individual apron emits only trim and weave in those same coordinates.
  shape.apron(m, detailed)
  const stripeStart = m.appendStripes()
  const result = {
    // Lifted cars tuck the four corners of this sheet behind their liners.
    floorStart,
    body: m.geometry(false)
  }
  for (const [name, g] of result.body) {
    wrapCorners(g, modelId, name === 'trim' || name === 'weave' ? linerStart.get(name) : undefined)
    if (trike) narrowTail(g)
    finishNormals(g)
  }
  m.smoothRims(result.body.get('paint'))
  shadeCar(result.body, detailed)
  for (const [kind, g] of result.body) pack(g, kind)
  const stock = result.body.get('glass')
  const glass = new THREE.BufferGeometry()
  for (const [key, attribute] of Object.entries(stock.attributes)) glass.setAttribute(key, attribute)
  glass.setIndex(stock.index)
  glass.setDrawRange(
    0,
    stock.index.array.findIndex(i => i >= stripeStart)
  )
  // Let custom stock vinyl recolour the stripe independently of the
  // glazing. The factory colour keeps the original combined draw.
  result.stripes = new THREE.BufferGeometry()
  for (const [key, attribute] of Object.entries(stock.attributes)) result.stripes.setAttribute(key, attribute)
  result.stripes.setIndex(stock.index)
  result.stripes.setDrawRange(glass.drawRange.count, stock.index.count - glass.drawRange.count)
  result.body.set('stock', stock)
  result.body.set('glass', glass)
  versions.set(key, result)
  return result
}

// The transfer is allowed to race a garage selection or the start of
// a grid. Keep the first geometry installed for each shell so existing
// meshes and the garage always share the same GPU buffers.
export function cachedBody(id, trike, detailed, prepared) {
  const key = id + detailed + trike
  if (prepared && !versions.has(key)) versions.set(key, prepared)
  return versions.get(key)
}

export function prepareBody(id, trike, detailed = true) {
  return model(detailed, id, trike)
}

// The offline simplifier works from the same cached surfaces as the game.
export function rivalBody(id, trike) {
  return model(false, id, trike).body
}

function standard(color, metalness, roughness, vertexColors = false) {
  return new THREE.MeshStandardMaterial({ color, metalness, roughness, vertexColors, side: THREE.DoubleSide })
}
let weave
function carbonFibre() {
  if (weave) return weave
  const map = texture(
    ctx => {
      ctx.fillStyle = '#101016'
      ctx.fillRect(0, 0, 64, 64)
      for (let i = -1; i <= 4; i++)
        for (let j = -1; j <= 4; j++) {
          const x = i * 16,
            y = j * 16
          const strand = ctx.createLinearGradient(x, y, x + 15, y)
          strand.addColorStop(0, '#1c1d23')
          strand.addColorStop(0.5, '#353639')
          strand.addColorStop(1, '#19191e')
          ctx.fillStyle = strand
          if ((i + j) % 2 === 0) ctx.fillRect(x, y, 15, 31)
        }
    },
    64,
    64
  )
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.repeat.set(21, 21)
  map.rotation = Math.PI / 4
  weave = standard(0xc4c8cf, 0.47, 0.35)
  weave.map = map
  return weave
}
// A nearest-sampled material lookup keeps rubber, leather, powder coat and
// polished metal together in one draw per mesh. The same two PBR channels
// drive the Three.js standard lighting path on WebGPU and WebGL.
const trimTypes = [
  [0.445, 0.34],
  [0.702, 0],
  [0.62, 0.084],
  [0.481, 0.25],
  [0.293, 0.86],
  [0.187, 0.942],
  [0.284, 0.16],
  [0.134, 0.713]
]
const swatches = new Map()
function trimDye(color) {
  if (swatches.has(color)) return swatches.get(color)
  const { r, g, b } = new THREE.Color(color)
  const surface = Math.round((65535 * (trimLookup(color) + 0.5)) / trimTypes.length)
  const dye = { r, g, b, surface }
  swatches.set(color, dye)
  return dye
}
function trimLookup(color) {
  switch (color) {
    case black:
    case tire:
      return 1
    case deep:
    case 0x11131b:
    case 0x23252b:
      return 2
    case carbon:
      return 3
    case steel:
    case 0x73757b:
    case 0x91a1b2:
    case 0x896760:
      return 4
    case silver:
    case 0xffffff:
    case 0xaab6bf:
    case 0xcbd3d7:
      return 5
    case 0xc5c7c6:
    case 0xd31a0e:
    case 0xb32e1d:
    case 0xffb506:
      return 6
    case 0x85abbd:
      return 7
    default:
      return wheelFinishes.get(color) ?? 0
  }
}
const trim = standard(0xffffff, 1, 1, true)
const channels = new Uint8Array(
  trimTypes.flatMap(([r, m]) => [255, Math.round(r * 255), Math.round(m * 255), 255])
)
const finishes = new THREE.DataTexture(channels, trimTypes.length, 1)
finishes.name = 'Automotive hardware'
finishes.needsUpdate = true
trim.roughnessMap = trim.metalnessMap = finishes
shareFinish(trim)
// Non-metallic glazing. The transparent blend attenuates the whole
// fragment, including the sky reflection, so restore the specular energy
// using the same filtered local environment on both graphics paths.
const hatch = standard(0x071512, 0, 0.048)
hatch.envMapIntensity = 4.42
hatch.transparent = true
hatch.opacity = 0.602
hatch.depthWrite = false
hatch.forceSinglePass = true
// Vespro’s steep rear pane reflects the sky from the chase camera.
// Use a lighter tint to retain the seats behind that reflection.
const backlight = hatch.clone()
backlight.opacity = 0.505
backlight.envMapIntensity = 3.46
const glass = standard(0x0e1521, 0.38, 0.1)
const canopy = reflectSky(standard(0x051211, 0, 0.052, true), 1.27)
canopy.transparent = true
canopy.opacity = 0.8
canopy.depthWrite = false
canopy.forceSinglePass = true
canopy.envMapIntensity = 2.21
const light = new THREE.MeshBasicMaterial({ color: 0xf2fcff, side: THREE.DoubleSide })
light.color.multiplyScalar(1.4)
const blue = new THREE.MeshBasicMaterial({ color: 0x0cb5ff, side: THREE.DoubleSide })
const plane = new THREE.PlaneGeometry(1, 1)
let glow
const shadows = new Map()
function texture(draw, w = 512, h = 256) {
  const canvas = paintCanvas()
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d', { willReadFrequently: true }))
  const result = new THREE.CanvasTexture(canvas)
  result.colorSpace = THREE.SRGBColorSpace
  result.anisotropy = 4
  return result
}
function decalMaterial(decal) {
  const map = texture(
    ctx => {
      if (emblem(ctx, decal)) return
      const dark = '#11141a'
      ctx.fillStyle = dark
      ctx.textAlign = 'center'
      if (decal === 'check') {
        ctx.transform(1, 0, -0.19, 1, 56, 0)
        ctx.fillRect(16, 106, 910, 215)
        ctx.fillRect(16, 331, 910, 8)
        ctx.fillStyle = 'white'
        ctx.font = '900 192px Arial, sans-serif'
        ctx.fillText('PURSUIT', 462, 277, 770)
        for (let i = 0; i < 17; i++) {
          ctx.fillStyle = i % 2 ? '#f8f9ff' : dark
          ctx.fillRect(16 + i * 53, 43, 53, 53)
        }
      } else if (decal === 'flow') {
        ctx.transform(1, 0, -0.32, 1, 130, 0)
        ctx.beginPath()
        ctx.moveTo(4, 166)
        ctx.lineTo(887, 50)
        ctx.lineTo(761, 258)
        ctx.lineTo(13, 317)
        ctx.fill()
        ctx.font = '900 182px Arial, sans-serif'
        ctx.fillStyle = 'white'
        ctx.rotate(-0.103)
        ctx.fillText('FLOW', 394, 304, 692)
        for (let i = 0; i < 3; i++) {
          ctx.fillStyle = i === 0 ? '#01e9ff' : i === 1 ? '#ef57b7' : '#fff'
          ctx.fillRect(686 + i * 43, 174, 26, 148)
        }
      } else if (decal === 'spark') {
        const bolt = new Path2D('M445 41 H682 L534 153 H672 L292 335 L412 213 H286 Z')
        ctx.lineJoin = 'round'
        for (const [dy, width, ink] of [
          [12, 58, '#fffcdf'],
          [12, 42, '#151534'],
          [12, 22, '#ec245f'],
          [0, 19, '#151534']
        ]) {
          ctx.save()
          ctx.translate(0, dy)
          ctx.strokeStyle = ink
          ctx.lineWidth = width
          ctx.stroke(bolt)
          ctx.restore()
        }
        ctx.fillStyle = '#ffcd19'
        ctx.fill(bolt)
        ctx.fillStyle = '#fff8b0'
        ctx.fill(new Path2D('M445 41 H682 L394 146 Z'))
        ctx.fillStyle = '#22e9ff'
        for (const [x, y] of [
          [125, 92],
          [626, 248]
        ]) {
          ctx.save()
          ctx.translate(x, y)
          ctx.fill(new Path2D('M0 0 H202 L178 25 Z M49 48 H159 L143 65 Z'))
          ctx.restore()
        }
      } else if (decal === 'sun') {
        ctx.translate(480, 192)
        const sea = '#101339'
        const cream = '#fff1cf'
        for (const [y, color, extent] of [
          [-48, '#ff5666', 299],
          [0, '#ffad38', 345],
          [48, '#2ae0df', 299]
        ]) {
          ctx.fillStyle = color
          ctx.fillRect(-extent, y - 15, extent * 2, 30)
        }
        ctx.scale(0.92, 1)
        for (const [r, ink] of [
          [185, cream],
          [174, sea],
          [153, '#fc6477']
        ]) {
          ctx.beginPath()
          ctx.arc(0, 0, r, 0, Math.PI * 2)
          ctx.fillStyle = ink
          ctx.fill()
        }
        ctx.clip()
        const sunset = ctx.createLinearGradient(0, -153, 0, 23)
        sunset.addColorStop(0, '#e52068')
        sunset.addColorStop(1, '#ffb433')
        ctx.fillStyle = sunset
        ctx.fillRect(-160, -155, 320, 200)
        ctx.fillStyle = cream
        ctx.beginPath()
        ctx.arc(0, -12, 81, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = sea
        ctx.fill(new Path2D('M-155 -58 L-90 -21 L-43 15 H51 L161 -50 V160 H-155 Z'))
        ctx.fill(new Path2D('M-31 -65 Q-8 -78 16 -56 Q33 -81 60 -78 Q34 -69 18 -39 Q-2 -60 -31 -65'))
        ctx.fillStyle = '#28eddf'
        ctx.fill(new Path2D('M-165 32 Q-86 -3 1 36 T165 33 V70 Q85 101 0 62 T-165 71 Z'))
        ctx.fillStyle = cream
        ctx.fill(new Path2D('M-139 111 Q-64 62 9 97 T148 93 Q85 153 0 118 T-139 111'))
      } else {
        ctx.transform(1, 0, -0.2, 1, 54, 0)
        ctx.beginPath()
        ctx.roundRect(225, 22, 470, 336, 18)
        ctx.fill()
        ctx.fillStyle = '#da2229'
        ctx.fillRect(227, 22, 468, 26)
        ctx.fillStyle = dark
        ctx.fillRect(182, 28, 21, 324)
        ctx.fillStyle = 'white'
        ctx.font = '900 315px Arial, sans-serif'
        ctx.fillText('07', 456, 297)
      }
    },
    960,
    384
  )
  return new THREE.MeshStandardMaterial({
    name: 'Sticker · ' + DECAL[decal],
    map,
    roughness: 0.35,
    metalness: 0.09,
    alphaTest: 0.42,
    polygonOffset: true,
    polygonOffsetFactor: -1.5,
    polygonOffsetUnits: -2
  })
}

// Project onto the very same triangles as the recessed door. Sampling the
// analytic curve afresh clips the vinyl through the coarser opponent mesh.
// The 2 mm stand-off and a depth bias clear the wrap at grazing angles.
function doorSkin(source, heading, center = 0.398) {
  const points = source.getAttribute('position')
  // Both sides have the same ink and draw order. Keep their winding
  // and UVs independent while submitting the two patches together.
  const geometry = new THREE.BufferGeometry()
  const vertices = [],
    uv = [],
    faces = []
  for (const { door: side, offset, width, height } of source.userData.lofts) {
    if (!side) continue
    const ids = new Map()
    function vertex(k) {
      if (ids.has(k)) return ids.get(k)
      const index = vertices.length / 3
      ids.set(k, index)
      const x = points.getX(k),
        y = points.getY(k),
        z = points.getZ(k)
      vertices.push(x + 0.002 * side, y, z)
      uv.push(0.5 - ((heading || side) * (z + 0.307)) / 0.866, 0.5 + (y - center) / 0.309)
      return index
    }
    for (let row = 1; row < height; row++) {
      const start = offset + row * width
      if (points.getZ(start) < -0.75 || points.getZ(start - width) > 0.14) continue
      for (let column = 1; column < width; column++) {
        const i = start + column
        if (
          Math.min(points.getY(i - 1), points.getY(i - 1 - width)) < 0.24 ||
          Math.max(points.getY(i), points.getY(i - width)) > center + 0.162
        )
          continue
        const a = vertex(i - width - 1),
          b = vertex(i - width),
          c = vertex(i),
          d = vertex(i - 1)
        if (side > 0) faces.push(a, c, b, a, d, c)
        else faces.push(a, b, c, a, c, d)
      }
    }
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geometry.setIndex(faces)
  geometry.computeVertexNormals()
  return geometry
}

function registration(ctx, name) {
  const rectangle = (x, y, w, h, r, tint) => {
    ctx.fillStyle = tint
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, r)
    ctx.fill()
  }
  const finish = stops => {
    const g = ctx.createLinearGradient(0, 0, 36, 200)
    for (const [u, c] of stops) g.addColorStop(u, c)
    return g
  }
  ctx.fillStyle = '#0c0f16'
  ctx.fillRect(0, 0, 640, 200)
  rectangle(
    3,
    3,
    634,
    194,
    18,
    finish([
      [0, '#e9eff0'],
      [0.28, '#5a616d'],
      [0.74, '#282b34'],
      [0.96, '#bfc5c9'],
      [1, '#45454a']
    ])
  )
  rectangle(7, 8, 626, 183, 16, '#070916')
  rectangle(
    14,
    15,
    612,
    169,
    12,
    finish([
      [0, '#363d4a'],
      [0.52, '#181d2c'],
      [1, '#15181e']
    ])
  )
  ctx.textAlign = 'center'
  // Keep the driver's exact case and script. Use the real ink bounds so
  // descenders and fallback glyphs stay clear of the border and screws.
  ctx.font = '900 116px "Barlow Condensed",Arial,sans-serif'
  const metrics = ctx.measureText(name)
  const rise = metrics.actualBoundingBoxAscent
  const drop = metrics.actualBoundingBoxDescent
  const height = rise + drop
  const scale = height > 96 ? 96 / height : 1
  ctx.save()
  ctx.translate(320, 100)
  ctx.scale(1, scale)
  const baseline = height > 0 ? (rise - drop) / 2 : 40
  for (const [d, tint] of [
    [4, '#070911'],
    [0, '#f3f3eb']
  ]) {
    ctx.fillStyle = tint
    ctx.fillText(name, 0, baseline + d, 508)
  }
  ctx.restore()
  ctx.font = '900 17px Arial,sans-serif'
  ctx.fillStyle = '#c4c9d2'
  ctx.fillText('W O R L D   R A C I N G   S E R I E S', 320, 44, 326)
  for (const s of [-1, 1]) {
    const x = 320 + s * 278
    const screw = ctx.createRadialGradient(x - 3, 95, 1, x, 102, 13)
    screw.addColorStop(0, '#f8fbff')
    screw.addColorStop(0.5, '#8b9099')
    screw.addColorStop(0.76, '#303540')
    screw.addColorStop(1, '#060813')
    rectangle(x - 12, 89, 24, 24, 12, screw)
    rectangle(x - 4, 99, 8, 4, 1, '#111116')
    rectangle(320 + s * 191 - 44, 36, 88, 4, 1, '#c5ccda')
    rectangle(320 + s * 135 - 102, 161, 204, 3, 1, '#616977')
  }
  ctx.fillStyle = '#ffbf23'
  for (let i = -1; i <= 1; i++) {
    const x = 316 + i * 13
    ctx.beginPath()
    ctx.moveTo(x - 3, 169)
    ctx.lineTo(x + 4, 156)
    ctx.lineTo(x + 13, 156)
    ctx.lineTo(x + 6, 169)
    ctx.fill()
  }
}

function contactPatch(chassis) {
  if (shadows.has(chassis)) return shadows.get(chassis)
  const width = chassis === 'six' || chassis === 'lift' ? 3.37 : 2.93
  const map = texture(ctx => {
    ctx.fillStyle = 'black'
    ctx.filter = 'blur(12px)'
    ctx.globalAlpha = chassis === 'hover' ? 0.69 : 0.74
    ctx.beginPath()
    if (chassis === 'trike') {
      ctx.moveTo(46, 103)
      ctx.lineTo(265, 51)
      ctx.lineTo(454, 51)
      ctx.lineTo(454, 205)
      ctx.lineTo(265, 205)
      ctx.lineTo(46, 153)
      ctx.closePath()
    } else ctx.roundRect(55, 51, 402, 154, 45)
    ctx.fill()
    // The rotated shadow plane maps longitudinal distance to canvas X.
    // Soft contact at each actual tyre anchors the body on the road.
    ctx.filter = 'none'
    ctx.globalAlpha = 1
    for (const { x, z, r, sign, depth } of axleLayout(chassis)) {
      ctx.save()
      ctx.translate(
        256 - (z * 512) / 5.79,
        128 + ((chassis === 'lift' ? x : x - sign * depth * 0.5) * 256) / width
      )
      ctx.scale((44 * r) / 0.366, ((depth * 256) / width) * 0.796)
      const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
      grad.addColorStop(0, '#000')
      grad.addColorStop(0.318, '#000f')
      grad.addColorStop(0.492, '#000c')
      grad.addColorStop(0.718, '#0004')
      grad.addColorStop(1, '#0000')
      ctx.fillStyle = grad
      ctx.fillRect(-1, -1, 2, 2)
      ctx.restore()
    }
  })
  const mat = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, opacity: 0.969 })
  shadows.set(chassis, mat)
  return mat
}
// Share one plate across both levels of detail, the parked car and any
// matching drivers. Renaming swaps a material, never the whole shell.
const registrations = printCache(name => {
  const map = texture(ctx => registration(ctx, name), 640, 200)
  return new THREE.MeshStandardMaterial({
    map,
    metalness: 0.137,
    roughness: 0.314,
    emissive: 0xffffff,
    emissiveIntensity: 0.286,
    emissiveMap: map
  })
})

function fitPlate(car, tail, modelId, name) {
  const label = value => value?.trim() || 'TURBOLIDO'
  let current = label(name)
  const plate = new THREE.Mesh(plane, registrations.acquire(current))
  plate.name = 'Driver plate'
  car.userData.plate = plate
  plate.scale.set(0.433, 0.134, 1)
  plate.position.set(0, ...exhaustFor(modelId).plate)
  tail.add(plate)
  car.userData.setDriverName = value => {
    const next = label(value)
    if (next === current) return
    plate.material = registrations.acquire(next)
    registrations.release(current)
    current = next
    return plate.material
  }
  return () => registrations.release(current)
}

function addMarkings(car, chassis, modelId, cabin, livery, decal, body, detailed) {
  const shadow = new THREE.Mesh(plane, contactPatch(chassis))
  shadow.scale.set(5.79, 2.93, 1)
  shadow.rotation.set(-Math.PI / 2, 0, Math.PI / 2)
  shadow.position.y = 0.012
  car.add(shadow)
  car.userData.shadow = shadow
  if (decal === 'auto') {
    const stock = coachwork[modelId].decal
    decal = livery === 'stock' || livery === 'sponsor' ? stock : 'none'
  }
  if (decal !== 'none') {
    // Animal heads stay nose-first on both doors. Numbers and labels
    // retain the usual reading direction from either side.
    const heading = decal === 'koi' ? 1 : decal === 'viper' ? -1 : 0
    const key = modelId + detailed + heading + (chassis === 'lift')
    const print = decals.acquire(decal)
    if (!doors.has(key)) doors.set(key, doorSkin(body, heading, coachwork[modelId].printHeight))
    const marks = new THREE.Mesh(doors.get(key), print)
    car.userData.doorMarks = [marks]
    cabin.add(marks)
  }
  return decal
}

// One additive layer for both banks of exhaust, with no fullscreen bloom.
// The first pair of quads faces the eye, the second follows the jets. The
// fifth quad stays at tyre height, even on the raised and hovering bodies.
let spillGeometry
function makeSpill(shadow, tail, nozzle, motion) {
  if (!spillGeometry) {
    const vertices = [],
      indices = []
    for (const bank of [-1, 1, -2, 2, 0]) {
      const start = vertices.length / 3
      for (const [u, v] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1]
      ])
        vertices.push(u, v, bank)
      indices.push(start, start + 1, start + 2, start, start + 2, start + 3)
    }
    spillGeometry = new THREE.BufferGeometry()
    spillGeometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
    spillGeometry.setIndex(indices)
    spillGeometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.4, 2.56), 2.25)
  }
  const uniforms = {
    outlet: {
      value: new THREE.Vector3(
        0.5 * (nozzle.banks[0] + nozzle.banks.at(-1)) * tail.scale.x,
        0,
        tail.position.z + nozzle.z * tail.scale.z
      )
    },
    strength: { value: 1 },
    road: { value: 1 },
    roll: { value: 0 }
  }
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    forceSinglePass: true,
    blending: THREE.AdditiveBlending,
    uniforms,
    vertexShader: `
      uniform vec3 outlet;
      uniform float strength;
      uniform float road;
      uniform float roll;
      varying vec2 local;
      varying float ground;
      varying float energy;
      void main() {
        local=position.xy;
        float axis=position.z;
        ground=axis==0.?1.:0.;
        vec3 point=vec3(sign(axis)*outlet.x,outlet.y,outlet.z);
        if(axis==0.0) {
          point.x=1.33*local.x;
          point.y=.027-point.x*roll;
          point.z+=.32+local.y*(.90+.63*strength);
          energy=.21*strength*road;
        } else if(abs(axis)==2.0) {
          point.x+=.301*local.x;
          point.z+=(.29+.72*local.y)*strength;
          energy=.375*strength;
        } else {
          point.z+=.12;
          energy=.485*strength;
        }
        vec4 eye=modelViewMatrix*vec4(point,1.);
        if(abs(axis)==1.0) eye.xy+=local*vec2(.47,.269)*strength;
        gl_Position=projectionMatrix*eye;
      }
    `,
    fragmentShader: `
      varying vec2 local;
      varying float ground;
      varying float energy;
      uniform vec3 outlet;
      void main(){
        vec2 d=local;
        if(ground>.5)d.x=(abs(d.x)*1.33-outlet.x)*1.55;
        float falloff=max(0.,1.-dot(d,d));
        float core=falloff*falloff;
        vec3 colour=mix(vec3(.051,.16,.93),vec3(.082,.644,1.22),core);
        gl_FragColor=vec4(colour,energy*core);
      }
    `
  })
  const spill = new THREE.Mesh(spillGeometry, mat)
  spill.renderOrder = 2
  spill.visible = false
  spill.userData.dispose = () => {
    mat.dispose()
    if (spill.material !== mat) spill.material.dispose()
  }
  spill.onBeforeRender = () => {
    // The world updates the contact shadow after physics for the current frame.
    uniforms.road.value = shadow.visible ? motion.ground : 0
  }
  spill.userData.update = (dt, speed, boosting, roll, phase) => {
    spill.visible = !!boosting
    motion.ground = shadow.visible ? Math.min(1, motion.ground + dt * 10) : 0
    if (!boosting) return
    uniforms.outlet.value.y = tail.parent.position.y + tail.position.y + nozzle.y * tail.scale.y
    uniforms.strength.value = 0.64 + 0.36 * Math.min(1, speed / 41) + 0.035 * Math.sin(phase)
    uniforms.roll.value = roll
  }
  return spill
}

function makeGlow() {
  glow ??= texture(ctx => {
    ctx.scale(1, 0.8)
    for (const x of [109, 403]) {
      const grad = ctx.createRadialGradient(x, 160, 0, x, 160, 109)
      grad.addColorStop(0, '#ff1811')
      grad.addColorStop(0.65, '#ff0b0344')
      grad.addColorStop(1, '#ff000000')
      ctx.fillStyle = grad
      ctx.fillRect(x - 109, 51, 218, 218)
    }
  })
  const mat = new THREE.MeshBasicMaterial({
    map: glow,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: 0.25
  })
  const mesh = new THREE.Mesh(plane, mat)
  mesh.scale.set(2.3, 0.61, 1)
  mesh.position.set(0, 0.765, 2.316)
  return mesh
}

function finishPaint(color, finish, detailed) {
  if (finish === 'matte') {
    const m = standard(color, 0.135, 0.79, true)
    if (detailed) paintDetail(m, finish)
    return m
  }
  if (finish === 'chrome') {
    const m = standard(color, 0.97, 0.054, true)
    m.envMapIntensity = 1.42
    return m
  }
  if (finish === 'pearl') {
    const pearl = {
      color,
      metalness: detailed ? 0.79 : 0.61,
      roughness: detailed ? 0.344 : 0.234,
      vertexColors: true,
      side: THREE.DoubleSide
    }
    const m = detailed
      ? new THREE.MeshPhysicalMaterial({
          ...pearl,
          iridescence: 0.65,
          clearcoat: 1,
          clearcoatRoughness: 0.066
        })
      : new THREE.MeshStandardMaterial(pearl)
    m.color.lerp(new THREE.Color(0xdedcff), 0.095)
    return detailed ? paintDetail(m, finish) : m
  }
  if (!detailed) return reflectSky(standard(color, 0.48, 0.198, true), 0.75)
  return reflectSky(
    paintDetail(
      new THREE.MeshPhysicalMaterial({
        color,
        metalness: 0.736,
        roughness: 0.327,
        clearcoat: 1,
        clearcoatRoughness: 0.055,
        vertexColors: true,
        side: THREE.DoubleSide
      }),
      finish
    ),
    0.87
  )
}

// Unroll the sides along the shoulder, continuing the same graphic over
// the roof. Every chassis shares the same livery coordinates and textures.
function unwrap(g) {
  const pos = g.getAttribute('position'),
    uv = []
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i)
    const d = x + Math.sign(x) * Math.min(1, x * x * 1.3) * Math.max(0, 0.87 - y) * 1.29
    uv.push(0.5 + z / 5, 0.5 - d / 4)
  }
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
}

// Keep the prints currently on a car and one warm print for garage
// changes. One driver's colour swaps never evict another driver's map.
function printCache(build) {
  const live = new Map()
  let warm
  return {
    acquire(key) {
      if (key === warm) warm = undefined
      if (!live.has(key)) live.set(key, { material: build(key), users: 0 })
      const entry = live.get(key)
      entry.users++
      return entry.material
    },
    release(key) {
      if (--live.get(key).users) return
      if (warm) {
        const { material } = live.get(warm)
        material.map.dispose()
        material.dispose()
        live.delete(warm)
      }
      warm = key
    }
  }
}

const wraps = printCache(liveryMaterial)
function liveryMaterial(livery) {
  const mirrored = mirroredPrint(livery)
  const map = texture(
    ctx => {
      if (mirrored || fullPrint(livery)) {
        ctx.translate(640, 0)
        printLivery(ctx, livery)
        return
      }
      ctx.translate(640, 512)
      function band(color, y, w) {
        ctx.fillStyle = color
        ctx.fillRect(-638, y, 1276, w)
      }
      function star(x, y, r) {
        ctx.beginPath()
        for (let i = 0; i < 10; i++) {
          const a = (i * Math.PI) / 5 - Math.PI / 2,
            d = i % 2 ? 0.44 * r : r
          ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d)
        }
        ctx.closePath()
        ctx.stroke()
        ctx.fill()
      }
      for (const s of [-1, 1]) {
        ctx.save()
        ctx.scale(1, s)
        if (livery === 'stripes') {
          for (const y of [0, 212, 320]) {
            band('#111424', y, 79)
            band('#f7f3ed', y + 5, 40)
            band('#fb3d2d', y + 56, 16)
          }
        }
        if (livery === 'flame') {
          const fill = ctx.createLinearGradient(-600, 0, 550, 0)
          fill.addColorStop(0, '#ffda18')
          fill.addColorStop(0.34, '#ff5614')
          fill.addColorStop(0.7, '#ea1e36')
          fill.addColorStop(1, '#a70c4c')
          ctx.fillStyle = fill
          for (const [x, y, w] of [
            [-633, 0, 1.19],
            [-623, 145, 0.95],
            [-322, 247, 0.88],
            [-245, 317, 0.77],
            [197, 56, 0.73],
            [184, 219, 0.86]
          ]) {
            ctx.save()
            ctx.translate(x, y)
            ctx.scale(w, w)
            ctx.beginPath()
            ctx.moveTo(0, 11)
            ctx.bezierCurveTo(116, 33, 168, 89, 290, 15)
            ctx.bezierCurveTo(227, 101, 131, 43, 103, 97)
            ctx.bezierCurveTo(157, 145, 243, 64, 348, 99)
            ctx.bezierCurveTo(287, 74, 404, 31, 474, 6)
            ctx.bezierCurveTo(384, 98, 425, 160, 208, 137)
            ctx.bezierCurveTo(211, 170, 304, 167, 322, 215)
            ctx.bezierCurveTo(177, 146, 169, 251, 0, 166)
            ctx.closePath()
            ctx.lineJoin = 'round'
            ctx.lineWidth = 13
            ctx.strokeStyle = '#661126'
            ctx.stroke()
            ctx.lineWidth = 7
            ctx.strokeStyle = '#ffe768'
            ctx.stroke()
            ctx.fill()
            ctx.restore()
          }
        }
        if (livery === 'wave') {
          for (const shift of [-18, 161, 302]) {
            let y = shift
            for (const [color, width] of [
              ['#160b39', 9],
              ['#812ee8', 20],
              ['#ff42a9', 24],
              ['#ffe3b2', 11],
              ['#03ffff', 26],
              ['#191e50', 12]
            ]) {
              ctx.beginPath()
              ctx.moveTo(-660, y)
              ctx.bezierCurveTo(-275, y + 186, 21, y - 58, 267, y + 51)
              ctx.bezierCurveTo(381, y + 83, 511, y + 28, 655, y + 16)
              ctx.strokeStyle = color
              ctx.lineWidth = width
              ctx.stroke()
              y += width * 0.95
            }
          }
        }
        if (livery === 'stars') {
          band('#171332', 5, 33)
          band('#ffbe2d', 38, 6)
          for (let i = 0; i < 9; i++) {
            ctx.strokeStyle = '#171332'
            ctx.lineWidth = 9
            ctx.fillStyle = i % 2 ? '#fffaf0' : '#ffc029'
            star(-546 + i * 134, 121 + ((i * 29) % 65), i % 2 ? 43 : 65)
            star(-533 + i * 128, 268 + ((i * 54) % 141), i % 3 ? 52 : 76)
          }
        }
        if (livery === 'sponsor') {
          band('#12131d', 0, 67)
          band('#fff6ef', 67, 11)
          for (const x of [-561, -491, 113, 192, 271, 350]) {
            ctx.fillStyle = x > 0 ? '#141823' : '#fc4738'
            ctx.beginPath()
            ctx.moveTo(x, 76)
            ctx.lineTo(x + 54, 76)
            ctx.lineTo(x - 174, 514)
            ctx.lineTo(x - 231, 514)
            ctx.fill()
          }
          for (let i = 0; i < 12; i++)
            for (let j = 0; j < 3; j++) {
              ctx.fillStyle = (i + j) % 2 ? '#fbfbfb' : '#151621'
              ctx.fillRect(-525 + i * 26, 174 + j * 26, 26, 26)
            }
        }
        ctx.restore()
      }
      if (livery === 'sponsor') {
        ctx.rotate(-Math.PI / 2)
        ctx.fillStyle = 'white'
        ctx.textAlign = 'center'
        ctx.font = 'italic 900 66px Arial,sans-serif'
        ctx.fillText('TL', 0, 56)
      }
    },
    1280,
    mirrored ? 512 : 1024
  )
  if (mirrored) {
    // The custom art is symmetric about the vehicle centre. Mirror the
    // texture after filtering to save half the canvas and mip storage.
    map.wrapT = THREE.MirroredRepeatWrapping
    map.repeat.y = 2
  }
  const material = new THREE.MeshStandardMaterial({
    map,
    vertexColors: mirrored,
    side: THREE.DoubleSide,
    alphaTest: 0.39,
    metalness: 0.24,
    roughness: 0.32,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  })
  material.name = 'Vinyl · ' + LIVERY[livery]
  return material
}

let hoverLight
function reflectedLight() {
  if (!hoverLight) {
    const map = texture(ctx => {
      for (const x of [98, 414])
        for (const y of [61, 195]) {
          const g = ctx.createRadialGradient(x, y, 0, x, y, 60)
          g.addColorStop(0, '#67ffff')
          g.addColorStop(0.43, '#0e9fff88')
          g.addColorStop(1, '#0055ff00')
          ctx.fillStyle = g
          ctx.fillRect(x - 76, y - 76, 152, 152)
        }
    })
    hoverLight = new THREE.MeshBasicMaterial({
      map,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.89
    })
  }
  const glow = new THREE.Mesh(plane, hoverLight)
  glow.renderOrder = 1
  return glow
}

export function createCar(
  color,
  detailed = true,
  modelId = 'pack',
  chassis = 'street',
  aero = 'sport',
  finish = 'gloss',
  livery = 'stock',
  decal = 'auto',
  options = {}
) {
  if (!coachwork[modelId]) modelId = 'pack'
  if (typeof livery !== 'string' || !Object.hasOwn(LIVERY, livery)) livery = 'stock'
  if (typeof decal !== 'string' || !Object.hasOwn(DECAL, decal)) decal = 'auto'
  const car = new THREE.Group()
  const trike = chassis === 'trike'
  const hover = chassis === 'hover'
  const lifted = chassis === 'lift'
  const standardBody = model(detailed, modelId, trike)
  const data = lifted ? liftedBody(standardBody) : standardBody
  const { wheelStyle, rims: rimPaint, accent } = wheelOptions(options)
  const frame = platform(chassis, detailed, wheelStyle)
  const tintStock = livery === 'stock' && accent !== 'factory'
  const vinyl =
    livery === 'stock'
      ? tintStock
        ? standard(accent, 0.37, 0.245)
        : null
      : recolour(wraps.acquire(livery), livery, accent)
  const finishes = new Map()
  const rim = geometry => customiseRim(geometry, rimPaint, finishes)
  const lamp = new THREE.MeshBasicMaterial({ color: runningLight, side: THREE.DoubleSide, vertexColors: true })
  const materials = {
    paint: shareFinish(finishPaint(color, finish, detailed)),
    trim,
    weave: carbonFibre(),
    canopy,
    hatch: modelId === 'pack' ? backlight : hatch,
    glass,
    stock: glass,
    lamp,
    light,
    blue
  }
  const combined = !detailed && livery !== 'stock'
  const shellPaint = combined ? printedPanel(finishPaint(color, finish, false), vinyl) : materials.paint
  car.userData.polished = [materials.paint, canopy, glass, materials.hatch]
  if (combined) car.userData.polished.push(shellPaint)
  const cabin = new THREE.Group()
  const rearWing = new THREE.Group()
  const tail = new THREE.Group()
  const lift = lifted ? raised.rise : hover ? 0.289 : 0
  car.add(cabin)
  cabin.position.y = lift
  cabin.add(rearWing, tail)
  if (trike) fitTail(tail)
  const mount = aeroMount(coachwork[modelId], aero, trike)
  if (mount) {
    rearWing.scale.set(mount.width, mount.height, mount.length)
    rearWing.position.set(0, mount.rise, mount.offset)
  }

  const wheels = []
  let uprights
  function assemble(target, parts, wrapped = false) {
    for (const [name, g] of parts) {
      if (name === 'stock' && vinyl) continue
      if (name === 'glass' && parts.has('stock') && !vinyl) continue
      if (combined && name === 'paint' && wrapped) {
        target.add(new THREE.Mesh(g, shellPaint))
        continue
      }
      if (parts === frame.body && name === 'trim' && frame.mounts.length) {
        uprights = new Uprights(g, trim, frame.mounts, wheels)
        target.add(uprights)
      } else target.add(new THREE.Mesh(name === 'trim' && parts === frame.body ? rim(g) : g, materials[name]))
      if (name === 'paint' && wrapped && livery !== 'stock') {
        target.add(new THREE.Mesh(g, vinyl))
      }
    }
  }
  assemble(cabin, data.body, true)
  if (tintStock) cabin.add(new THREE.Mesh(data.stripes, vinyl))
  assemble(rearWing, spoiler(aero, modelId, detailed, data.body.get('paint'), rearWing), true)
  assemble(hover ? cabin : car, frame.body)
  if (detailed) car.userData.coachwork = { body: data.body, id: modelId, trike }
  else car.userData.shell = { body: data.body, id: modelId, trike }
  car.userData.cabin = cabin
  car.userData.wheels = wheels
  car.userData.rideHeight = lift
  for (const { sign, x, z, r, depth } of frame.layout) {
    const single = trike && z > 0
    const mesh = detailed
      ? new THREE.Mesh(
          rim(rimGeometry(modelId, single, wheelStyle, '', lifted)),
          wheelMaterial(trim, texture)
        )
      : new THREE.Object3D()
    mesh.scale.set((sign * depth) / (single ? 0.62 : 0.31), r / radius, (sign * r) / radius)
    mesh.position.set(x, r, z)
    mesh.rotation.order = 'YXZ'
    if (single) mesh.userData.opposite = depth
    if (single && detailed) {
      const inside = new THREE.Mesh(mesh.geometry, mesh.material)
      inside.position.x = -0.62
      inside.scale.x = inside.scale.z = -1
      mesh.add(inside)
    }
    wheels.push(mesh)
    if (detailed) car.add(mesh)
  }
  const struts = lifted ? suspensionLinks(car, cabin, frame.raised, trim, wheels) : null
  if (struts) {
    assemble(struts.frame, frame.raised.skirt)
    car.userData.updateLinkage = struts.update
  }
  const trailing = trike ? linkage(car, cabin, frame, trim, wheels) : null
  if (trailing) {
    assemble(trailing.arm, frame.arm)
    car.userData.updateLinkage = trailing.update
  }
  if (!detailed && wheels.length) {
    const gear = new WheelSet(wheels, trike, wheelMaterial(trim, texture), tier =>
      rim(rimGeometry(modelId, false, wheelStyle, tier, lifted))
    )
    car.add(gear)
    car.userData.runningGear = gear
  }
  const releasePlate = fitPlate(car, tail, modelId, options.name)
  const sticker = addMarkings(car, chassis, modelId, cabin, livery, decal, data.body.get('paint'), detailed)
  if (chassis === 'lift' || chassis === 'six') car.userData.shadow.scale.y = 3.37
  if (hover) {
    const ground = reflectedLight()
    // Parent it to the road shadow so ramps and jumps move both together.
    ground.scale.set(4.57 / 5.79, 3.8 / 2.93, 1)
    ground.position.set(0, 0, 0.005)
    car.userData.shadow.add(ground)
  }
  const brakeGlow = makeGlow()
  const nozzle = exhaustFor(modelId)
  if (nozzle.glow) brakeGlow.position.set(0, ...nozzle.glow)
  const exhaust = afterburner(nozzle, !detailed)
  tail.add(brakeGlow, exhaust)
  const motion = { phase: 0, ground: 1 }
  car.userData.motion = motion
  const spill = makeSpill(car.userData.shadow, tail, nozzle, motion)
  car.add(spill)
  let lamps
  car.userData.batchLamps = () => {
    lamps ??= raceLamps(cabin, rearWing, materials, struts?.frame)
  }
  car.userData.setColor = hex => {
    materials.paint.color.set(hex)
    if (finish === 'pearl') materials.paint.color.lerp(new THREE.Color(0xdedcff), 0.095)
    if (combined) shellPaint.color.copy(materials.paint.color)
  }
  car.userData.update = (dt, speed, steer, boosting, braking) => {
    if (!car.userData.chassis)
      for (const wheel of wheels) {
        wheel.rotation.x -= (speed * dt) / wheel.position.y
        if (wheel.position.z < 0) wheel.rotation.y = -steer * 0.23
      }
    if (lamps) lamps(braking)
    else lamp.color.setHex(braking ? brakeLight : runningLight)
    brakeGlow.material.opacity = braking ? 0.83 : 0.24
    const phase = (motion.phase += dt * 39)
    if (hover) cabin.position.y = lift + 0.034 * Math.sin(phase * 0.095)
    spill.userData.update(dt, speed, boosting, car.userData.roadPitch == null ? car.rotation.z : 0, phase)
    fire(exhaust, boosting, phase, speed)
  }
  let disposed = false
  car.userData.dispose = () => {
    if (disposed) return
    disposed = true
    uprights?.dispose()
    trailing?.dispose()
    struts?.dispose()
    car.userData.runningGear?.dispose()
    for (const geometry of finishes.values()) geometry.dispose()
    if (accent !== 'factory') vinyl.dispose()
    if (livery !== 'stock') wraps.release(livery)
    if (sticker !== 'none') decals.release(sticker)
    releasePlate()
    if (combined) shellPaint.dispose()
    materials.paint.dispose()
    lamp.dispose()
    brakeGlow.material.dispose()
    spill.userData.dispose()
  }
  return car
}
