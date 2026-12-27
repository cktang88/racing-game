import { emblem } from './car-badges.js'
import { wheelOptions, LIVERY, DECAL } from '../shared/styles.js'
import { printLivery, recolour, mirroredPrint } from './car-vinyl.js'
import { customiseRim, projectRim, rotor } from './car-rims.js'
import { afterburner, fire } from './afterburner.js'
import { damper, swingarm, turbine, tandem } from './car-chassis.js'
import { sport, endBlade, skyPlate } from './car-aero.js'
import { reflectSky, paintDetail } from './car-finish.js'
import { shadeCar } from './car-occlusion.js'
import * as THREE from 'three'
import {
  bodyFor,
  section,
  doorPoint,
  axles,
  radius,
  mix,
  tau,
  range,
  profile,
  loft,
  deckRail,
  deep,
  carbon,
  silver,
  steel,
  tire,
  black
} from './car-curves.js'
import { outlet, rear, nose, lensTint } from './car-fascia.js'
import { interior, windscreenTrim } from './car-interior.js'
import { buildWheel, wheelMaterial, wheelFinishes, calipers, Uprights } from './car-wheels.js'

// Accumulate an indexed mesh per finish. Rows share normals within a patch,
// while seams, lips and machined edges get their own normal discontinuities.
class Panels {
  batches = new Map()

  constructor(modelId) {
    this.modelId = modelId
    this.body = bodyFor(modelId)
    this.stripes =
      modelId === 'pack'
        ? [
            [0.019, 0.161],
            [0.184, 0.198]
          ]
        : modelId === 'pursuit'
          ? [[0, 0.25]]
          : [
              [0.119, 0.175],
              [0.21, 0.245]
            ]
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

  // Join two X-ordered edges with different station counts. Sharing their
  // exact endpoints keeps the lip sealed even after plan-view deformation.
  bridge(a, b) {
    const { points, faces } = this.batches.get('paint')
    const offset = points.length / 3
    this.patch('paint', [a])
    this.patch('paint', [b])
    let i = 0,
      j = 0
    while (i < a.length - 1 || j < b.length - 1) {
      const left = offset + i,
        right = offset + a.length + j
      if (j === b.length - 1 || (i < a.length - 1 && Math.abs(a[i + 1][0]) < Math.abs(b[j + 1][0]))) {
        faces.push(left, right, left + 1)
        i++
      } else {
        faces.push(left, right, right + 1)
        j++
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
  const stern = model === 'flow' ? 0.18 : model === 'pursuit' ? 0.322 : 0.267
  const bow = model === 'flow' ? 0.203 : model === 'pursuit' ? 0.31 : 0.328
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
    if (z > 1.644 && y < 0.61) {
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
      const z = a + r * Math.cos(q)
      return [side * (profile(m.body, z)[0] + pull), radius + Math.sin(q) * r, z]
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

  const path = range(detailed ? 18 : 8, -0.969, 0.969)
  const door = (z, v, offset) => doorPoint(section(z, side, m.body, m.trike), v, offset)
  const skirt = (z, w, h) => [side * (profile(m.body, z)[0] + w), h, z]
  m.patch(
    'weave',
    path.map(z => [
      door(z, 0.814 - 0.275 * Math.max(0, z) ** 2, -0.004),
      skirt(z, -0.031, 0.213 + 0.116 * Math.max(0, z) ** 2),
      skirt(z, 0.034, 0.136),
      skirt(z, 0.032, 0.108),
      skirt(z, -0.166, 0.142)
    ]),
    deep
  )
  m.patch(
    'paint',
    path.map(z => [skirt(z, 0.034, 0.131), skirt(z, 0.038, 0.145)])
  )

  // Close each sill against the rubber wheel lining. The carbon panel's
  // open ends otherwise show a triangular patch of brightly lit road.
  for (const end of [-1, 1]) {
    if (m.trike && end > 0) continue
    const bridge = range(3).map(t => {
      const z = end * (0.969 + t * 0.048)
      return [
        skirt(z, -0.166, 0.142),
        skirt(z, 0.032 - 0.044 * t, 0.108 + 0.036 * t),
        skirt(z, 0.034 - 0.031 * t, 0.136 + 0.038 * t),
        skirt(z, -0.031, 0.239)
      ]
    })
    m.patch('trim', bridge, deep)
    m.patch(
      'trim',
      bridge.map(row => [row[0], row[3]]),
      black
    )
    const rim = bridge.at(-1)
    m.patch('trim', [rim, rim.map(() => rim[0])], black)
  }
  // Raised intake rim and a curved duct. Its base follows the inset door skin.
  const intake =
    m.modelId === 'flow'
      ? [
          [-0.925, 0.176, 0.381],
          [-0.904, 0.149, 0.514],
          [-0.868, 0.134, 0.53],
          [-0.806, 0.108, 0.347],
          [-0.718, 0.097, 0.205],
          [-0.645, 0.109, 0.112]
        ]
      : m.modelId === 'pursuit'
        ? [
            [0.129, 0.66, 0.672],
            [0.305, 0.426, 0.691],
            [0.554, 0.131, 0.787],
            [0.69, 0.072, 0.819],
            [0.78, 0.095, 0.802],
            [0.846, 0.229, 0.706],
            [0.864, 0.511, 0.516]
          ]
        : [
            [0.09, 0.8, 0.81],
            [0.26, 0.536, 0.821],
            [0.475, 0.276, 0.789],
            [0.684, 0.063, 0.683],
            [0.807, 0.043, 0.485],
            [0.851, 0.075, 0.231],
            [0.86, 0.156, 0.16]
          ]
  const aperture = loft(intake, detailed ? 5 : 2)
  const rim = aperture.map(([z, v1, v2]) => {
    const Pt = t => door(z, mix(v1, v2, t), 0.018)
    const high = Pt(0),
      low = Pt(1)
    const raised = (pt, dy, dx) => [pt[0] + side * dx, pt[1] + dy, pt[2]]
    const f = Math.max(0, (v2 - v1) * 1.76)
    const depth =
      m.modelId === 'pursuit'
        ? (0.023 + 0.079 * z) * Math.min(f, 1.06)
        : (m.modelId === 'flow' ? 0.047 : 0.036 + 0.124 * z) * f
    return {
      wall: range(detailed ? 7 : 4).map(t => Pt(t)),
      top: [
        raised(high, -0.014 * f, 0.018),
        raised(high, -0.008 * f, depth),
        raised(high, 0.01 * f, depth + 0.009),
        raised(high, 0.035 * f, depth * 0.51),
        raised(high, 0.056 * f, -0.029)
      ],
      foot: [
        raised(low, -0.041 * f, -0.028),
        raised(low, -0.022 * f, depth + 0.019),
        raised(low, 0.014 * f, depth + 0.019),
        raised(low, 0.027 * f, 0.016)
      ]
    }
  })
  m.patch(
    'trim',
    rim.map(r => r.wall),
    black
  )
  m.patch(
    m.modelId === 'pursuit' ? 'weave' : 'paint',
    rim.map(r => r.top.slice(1))
  )
  m.patch(
    'trim',
    rim.map(r => r.top.slice(0, 2)),
    deep
  )
  m.patch(
    'paint',
    rim.map(r => r.foot.slice(0, 3))
  )
  m.patch(
    'trim',
    rim.map(r => r.foot.slice(2)),
    carbon
  )
  if (m.modelId === 'pursuit') {
    // A forward-swept guide vane stands clear of the shadowed intake.
    m.patch(
      'paint',
      loft(
        [
          [0.157, 0.643, 0.015, 0],
          [0.467, 0.492, 0.082, 0.76],
          [0.748, 0.431, 0.089, 1],
          [0.843, 0.431, 0.061, 0.86],
          [0.864, 0.512, 0.014, 0]
        ],
        3
      ).map(([z, v, d, f]) => [
        door(z, v - 0.029 * f, d - 0.061),
        door(z, v, d),
        door(z, v + 0.032 * f, d - 0.004),
        door(z, v + 0.041 * f, 0.003)
      ])
    )
  }
  if (detailed) {
    for (let i = 1; i < 5; i++)
      m.patch(
        'trim',
        rim.map(r => [
          r.wall[i],
          r.wall[i].map((x, k) => (k === 0 ? x + 0.013 * side : k === 1 ? x + 0.005 : x))
        ]),
        carbon
      )
    m.patch(
      'trim',
      loft(
        [
          [-0.789, 0],
          [-0.819, 0.433],
          [-0.753, 0.811],
          [-0.592, 0.926],
          [-0.145, 0.926],
          ...(m.modelId === 'flow'
            ? [
                [0.264, 0.925],
                [0.401, 0.838],
                [0.464, 0.382],
                [0.488, 0]
              ]
            : [
                [0.072, 0.866],
                [0.195, 0.613],
                [0.332, 0.31],
                [0.422, 0]
              ])
        ],
        6
      ).map(([z, v]) => [door(z, v, 0.006), door(z + 0.0085, v, 0.006)]),
      deep
    )
    m.patch(
      'trim',
      loft(
        [
          [0.069, 0.09, 0.09],
          [0.091, 0.055, 0.12],
          [0.204, 0.049, 0.123],
          [0.224, 0.076, 0.076]
        ],
        3
      ).map(([z, t, b]) => [door(z, t, 0.011), door(z, b, 0.011)]),
      deep
    )
    m.patch(
      'trim',
      [
        [door(0.096, 0.065, 0.018), door(0.198, 0.065, 0.018)],
        [door(0.096, 0.084, 0.02), door(0.202, 0.084, 0.02)]
      ],
      silver
    )
  }
  // Chamfered plate returns the front tray into the wheel well.
  {
    const z0 = 1.87
    const endplate = range(detailed ? 10 : 6, z0, 2.315).map(z => {
      const at = -z
      const w = profile(m.body, at)[0]
      const lip = (z - z0) * 0.235
      return [
        [side * (w - 0.132), 0.208 + lip * 0.59, at],
        [side * (w - 0.014), 0.162 + lip * 0.59, at],
        [side * (w + 0.009), 0.148 + lip * 0.24, at],
        [side * (w + 0.012), 0.119, at],
        [side * (w - 0.226), 0.111, at],
        [side * (w - 0.132), 0.208 + lip * 0.59, at]
      ]
    })
    m.patch('weave', endplate)
    for (const edge of [endplate[0], endplate.at(-1)]) m.patch('trim', [edge, edge.map(() => edge[0])], deep)
  }
  if (detailed && m.modelId !== 'flow') {
    const deck = (z, u, d) => {
      const cross = section(z, side, m.body)
      const heights = cross.arc.map(([x, y]) => [Math.abs(x) / cross.w, y])
      return [side * cross.w * u, profile(heights, u)[0] + d, z]
    }
    for (const z of m.modelId === 'pursuit' ? [-1.614, -1.516, -1.418] : [1.369, 1.458, 1.547, 1.636]) {
      const u = z < 0 ? 0.718 : 0.671 + 0.044 * (z - 1.369)
      m.patch(
        'trim',
        range(10, u, u + 0.15).map(t => {
          const h = 0.054 * Math.max(0, Math.sin((Math.PI * (t - u)) / 0.15)) ** 0.5
          return [deck(z - h * 0.8, t, 0.006), deck(z + h * 0.43, t, 0.006)]
        }),
        deep
      )
      m.patch(
        'paint',
        range(10, u, u + 0.15).map(t => {
          const h = 0.054 * Math.max(0, Math.sin((Math.PI * (t - u)) / 0.15)) ** 0.5
          return [deck(z - h, t, 0.003), deck(z - h * 0.728, t, 0.017)]
        })
      )
    }
  }
  return sections
}

// Continue the door shut lines up and over the shoulder. All of these
// fittings follow the actual fender station, including the fuel filler.
function fittings(m, s) {
  const coupe = m.modelId === 'flow',
    jet = m.modelId === 'pursuit'
  const skin = (z, t, lift = 0) => {
    const rail = deckRail(section(z, s, m.body, m.trike), true)
    const k = t * (rail.length - 1)
    const i = Math.min(rail.length - 2, Math.floor(k))
    const a = rail[i],
      b = rail[i + 1]
    return [mix(a[0], b[0], k - i) + s * lift, mix(a[1], b[1], k - i) + lift, z]
  }
  for (const [z, run] of [
    [-0.789, 0.092],
    [coupe ? 0.488 : 0.422, coupe ? 0.033 : 0.169]
  ]) {
    const line = range(16).map(t => {
      const d = z + run * t * t
      return [
        skin(d, 1 - (coupe ? 0.397 : 0.452) * t, 0.004),
        skin(d + 0.008, 1 - (coupe ? 0.397 : 0.452) * t, 0.004)
      ]
    })
    m.patch('trim', line, deep)
  }
  if (s < 0 || m.trike) return
  const z0 = jet ? 1.857 : 1.801
  const y0 = coupe ? 0.864 : jet ? 0.897 : 0.831
  const radius = jet ? 0.06 : 0.071
  const point = (q, r, d) => {
    const y = y0 + r * Math.cos(q),
      z = z0 + r * Math.sin(q)
    const rail = deckRail(section(z, s, m.body), true)
    let i = rail.length - 1
    while (i > rail.length - 8 && rail[i - 1][1] < y) i--
    const a = rail[i],
      b = rail[i - 1]
    const t = Math.min(1, Math.max(0, (y - a[1]) / (b[1] - a[1])))
    return [mix(a[0], b[0], t) + d, y, z]
  }
  const rim = range(22, 0, tau).map(q => [
    point(q, radius + 0.005, 0.005),
    point(q, radius, 0.006),
    point(q, radius - 0.001, 0.007),
    point(q, radius - 0.003, 0.007)
  ])
  m.patch(
    'trim',
    rim.map(r => r.slice(0, 2)),
    deep
  )
  m.patch(
    'trim',
    rim.map(r => r.slice(1)),
    coupe ? steel : 0x494644
  )
  if (coupe) {
    const shell = range(20, 0, tau).map(q => [
      point(q, radius - 0.003, 0.008),
      point(q, radius - 0.014, 0.012),
      point(q, radius - 0.017, 0.012),
      point(q, radius - 0.021, 0.008),
      point(q, 0, 0.017)
    ])
    m.patch(
      'trim',
      shell.map(r => r.slice(0, 3)),
      steel
    )
    m.patch(
      'trim',
      shell.map(r => r.slice(2)),
      deep
    )
    m.patch(
      'trim',
      range(4, -0.246, 0.246).map(a => [
        point(a + 0.7, radius * 0.566, 0.021),
        point(Math.PI + 0.7 - a, radius * 0.566, 0.021)
      ]),
      steel
    )
    for (const a of range(6, 0, tau).slice(1))
      m.patch(
        'trim',
        [-0.055, 0.055].map(d => [point(a + d, radius - 0.009, 0.015), point(a + d, radius - 0.014, 0.015)]),
        silver
      )
  }
}

const cabin = [
  // Z, centre, roof width, waist width, waist height
  [-1.31, 0.686, 0.625, 0.742, 0.687],
  [-1.06, 0.827, 0.646, 0.778, 0.764],
  [-0.61, 1.1, 0.598, 0.79, 0.773],
  [-0.29, 1.241, 0.557, 0.787, 0.779],
  [0.14, 1.297, 0.535, 0.772, 0.786],
  [0.47, 1.284, 0.515, 0.766, 0.795],
  [0.88, 1.189, 0.502, 0.787, 0.814],
  [1.34, 1.002, 0.492, 0.795, 0.81],
  [1.79, 0.836, 0.492, 0.766, 0.822]
]

// The Falco's windscreen starts farther forward. Its roof runs into a narrow
// spine. The Sirena carries the occupants farther aft under a taller roof.
const interceptorCabin = [
  [-1.49, 0.578, 0.534, 0.641, 0.575],
  [-1.24, 0.726, 0.598, 0.718, 0.695],
  [-0.955, 0.873, 0.639, 0.769, 0.735],
  [-0.607, 1.052, 0.569, 0.78, 0.747],
  [-0.29, 1.176, 0.497, 0.78, 0.747],
  [0, 1.211, 0.451, 0.761, 0.765],
  [0.334, 1.196, 0.419, 0.743, 0.777],
  [0.728, 1.119, 0.398, 0.726, 0.795],
  [1.149, 0.985, 0.423, 0.768, 0.805],
  [1.605, 0.884, 0.451, 0.797, 0.791],
  [1.86, 0.843, 0.458, 0.816, 0.83]
]
const driftCabin = [
  [-0.998, 0.774, 0.671, 0.744, 0.796],
  [-0.78, 0.93, 0.664, 0.81, 0.817],
  [-0.415, 1.193, 0.648, 0.834, 0.826],
  [-0.171, 1.328, 0.619, 0.825, 0.842],
  [0.147, 1.38, 0.591, 0.808, 0.853],
  [0.48, 1.381, 0.563, 0.804, 0.867],
  [0.78, 1.331, 0.536, 0.801, 0.889],
  [1.126, 1.166, 0.509, 0.787, 0.904],
  [1.435, 0.989, 0.523, 0.788, 0.917],
  [1.59, 0.926, 0.554, 0.791, 0.919]
]

// The upper curve rolls into the roof. Reflected trees and signs skim
// this section of the glass at chase height. Keep every edge on its panel.
function backlight(m, rows, detailed, engine) {
  const rise = engine ? 0.184 : 0.117
  const at = (row, u, t, inset = 0) => {
    const [, h, z] = row[0]
    const roll = rise * u * (1 - u) ** 4
    const x = row[3][0] * t
    const bowed = mix(h + roll, row[3][1], t ** 3)
    // Match the three straight segments across the trailing roof edge.
    const k = t < 0.59 ? 0 : t < 0.86 ? 1 : 2
    const a = row[k],
      b = row[k + 1]
    const roof = mix(a[1], b[1], (x - a[0]) / (b[0] - a[0]))
    return [x, mix(roof, bowed, Math.min(1, u * 16)) - inset, z]
  }
  const rails = detailed ? [0, 0.16, 0.314, 0.464, 0.59, 0.69, 0.78, 0.86, 0.931, 1] : [0, 0.59, 0.86, 1]
  const surface = rows.map((row, i) => rails.map(t => at(row, i / (rows.length - 1), t)))
  m.patch(engine ? 'hatch' : 'canopy', surface, carbon, true)
  if (!detailed) return surface

  // The dark ceramic border sits under the surface. Specular reflection
  // continues over the seal as it curves into the two upper corners.
  const sill = rows.map((row, i) => {
    const u = i / (rows.length - 1)
    const edge = 0.957 - 0.087 * (1 - u) ** 12
    return [edge - 0.011, edge, 1].map(t => at(row, u, t, 0.006))
  })
  m.patch(
    'trim',
    sill.map(r => r.slice(0, 2)),
    carbon
  )
  m.patch(
    'trim',
    sill.map(r => r.slice(1)),
    black
  )
  m.patch(
    'trim',
    [0, 0.61].map(f =>
      surface[0].map((a, i) => a.map((v, j) => mix(v, surface[1][i][j], f) - (j === 1 ? 0.007 : 0)))
    ),
    black
  )
  return surface
}
// The hatch looks through to an engine tray. All the castings sit beneath the
// same curved glass used for the outer surface of the Vespro.
function engineBay(m, s, shape, hatch, detailed) {
  const p = (x, z, drop) => [s * x, Math.min(1.054 - 0.152 * (z - 0.64), profile(shape, z)[0]) - drop, z]
  const rail = (x1, x2, z1, z2, h, mat, col) =>
    m.patch(
      mat,
      range(detailed ? 13 : 6, z1, z2).map(z => [p(x1, z, h), p(x2, z, h)]),
      col
    )
  backlight(m, hatch, detailed, true)
  m.patch(
    'trim',
    hatch.map(r => [r[3], [r[3][0], 0.696, r[3][2]]]),
    black
  )
  m.patch(
    'trim',
    [
      [p(0, 0.546, 0), p(0.494, 0.546, 0.059)],
      [
        [0, 0.69, 0.546],
        [s * 0.516, 0.69, 0.546]
      ]
    ],
    black
  )

  if (detailed) {
    // Rolled return and two stiffening ribs on the cockpit heat shield.
    const wall = (x, h, z) => [s * x, h - 0.052 * (x / 0.46) ** 3, z]
    const across = range(10, 0, 0.476)
    const flange = (a, b, col) =>
      m.patch(
        'trim',
        across.map(x => [wall(x, ...a), wall(x, ...b)]),
        col
      )
    flange([1.244, 0.549], [1.205, 0.566], deep)
    flange([1.205, 0.566], [1.196, 0.566], steel)
    for (const y of [1.153, 1.105]) {
      flange([y + 0.021, 0.546], [y + 0.004, 0.557], carbon)
      flange([y + 0.004, 0.557], [y, 0.557], steel)
      flange([y, 0.557], [y - 0.014, 0.546], black)
    }

    // Rotate the charge pipe section through the elbow. Keep the two
    // hose clamps tangent to the flat section, inside the cover glass.
    const hose = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.348, 1.095, 0.541),
      new THREE.Vector3(0.348, 1.095, 0.62),
      new THREE.Vector3(0.31, 1.078, 0.685),
      new THREE.Vector3(0.224, 1.033, 0.711),
      new THREE.Vector3(0.209, 0.966, 0.711)
    ])
    const segments = 12
    const frame = hose.computeFrenetFrames(segments, false)
    const rings = hose.getSpacedPoints(segments).map((c, i) => {
      const radius = i < 4 ? 0.041 : 0.036
      return range(10, 0, tau).map(a => {
        const p = c
          .clone()
          .addScaledVector(frame.normals[i], radius * Math.sin(a))
          .addScaledVector(frame.binormals[i], radius * Math.cos(a))
        return [s * p.x, p.y, p.z]
      })
    })
    m.patch('trim', rings, carbon)
    for (const z of [0.56, 0.595]) {
      m.patch(
        'trim',
        [z, z + 0.014].map(v =>
          range(10, 0, tau).map(a => [s * (0.348 + 0.044 * Math.cos(a)), 1.095 + 0.044 * Math.sin(a), v])
        ),
        silver
      )
    }
  }

  rail(0, 0.55, 0.54, 1.772, 0.174, 'trim', black)
  rail(0, 0.096, 0.58, 1.32, 0.072, 'trim', steel)
  rail(0.077, 0.086, 0.625, 1.285, 0.069, 'trim', silver)
  if (detailed) {
    // Cast centre cover with a recessed insert. The rolled edges show
    // through the canopy as bright lines on either side of the V.
    const cover = z => {
      const edge = ((z - 0.918) / 0.312) ** 8
      const w = 0.093 - 0.027 * edge
      return [
        [0, 0.043],
        [0.842, 0.043],
        [0.961, 0.05],
        [1, 0.069]
      ].map(([t, d]) => p(t * w, z, d + 0.004 * edge))
    }
    const stations = range(16, 0.606, 1.23).map(cover)
    m.patch('trim', stations, 0xaab6bf)
    for (const cap of [stations[0], stations.at(-1)])
      m.patch('trim', [cap, cap.map(([x, , z]) => p(s * x, z, 0.074))], steel)
    const slot = range(10, 0.651, 1.185)
    m.patch(
      'trim',
      slot.map(z => [p(0, z, 0.041), p(0.054 - 0.014 * ((z - 0.918) / 0.267) ** 6, z, 0.041)]),
      deep
    )
    for (const z of [0.692, 0.744, 0.796, 1.031, 1.083, 1.135]) {
      m.patch(
        'trim',
        [
          [p(0.017, z, 0.04), p(0.047, z + 0.014, 0.04)],
          [p(0.017, z + 0.013, 0.035), p(0.047, z + 0.027, 0.035)]
        ],
        steel
      )
    }
    m.patch(
      'trim',
      [
        [p(0, 0.972, 0.037), p(0.009, 0.972, 0.037)],
        [p(0.033, 0.865, 0.037), p(0.044, 0.865, 0.037)]
      ],
      0xffb506
    )
    m.patch(
      'trim',
      [
        [p(0, 0.933, 0.037), p(0.007, 0.933, 0.037)],
        [p(0.018, 0.865, 0.037), p(0.025, 0.865, 0.037)]
      ],
      silver
    )
  }

  // A pair of satin metal manifolds with longitudinal accent strips.
  m.patch(
    'trim',
    range(detailed ? 12 : 8, 0.626, 1.376).map(z => {
      const t = Math.max(0, Math.sin(((z - 0.626) * Math.PI) / 0.75))
      return [
        [0.119, 0.136],
        [0.126, 0.077],
        [0.148, 0.061],
        [0.273, 0.061],
        [0.287, 0.094],
        [0.301, 0.133]
      ].map(([x, d]) => p(x, z, d + 0.052 * (1 - t) ** 6))
    }),
    0xb32e1d
  )
  rail(0.158, 0.252, 0.712, 1.282, 0.058, 'trim', deep)
  for (const x of [0.163, 0.196, 0.225, 0.247]) rail(x, x + 0.006, 0.736, 1.251, 0.056, 'trim', silver)
  // Four runners per bank, consistent with the eight-pulse sound.
  for (const z of range(3, 0.684, 1.261)) {
    const pipe = [
      [0.274, 0.103],
      [0.297, 0.076],
      [0.332, 0.068],
      [0.381, 0.087],
      [0.412, 0.146]
    ]
    m.patch(
      'trim',
      pipe.map(([x, d]) =>
        range(detailed ? 7 : 4, 0, Math.PI).map(t => p(x, z + 0.037 * Math.cos(t), d - 0.024 * Math.sin(t)))
      ),
      steel
    )
    rail(0.041, 0.117, z - 0.028, z + 0.028, 0.068, 'trim', steel)
  }
  if (detailed) {
    // Tubular braces and cast fasteners around the visible intake banks.
    m.patch(
      'trim',
      range(10, 0.641, 1.369).map(z =>
        range(9, 0, tau).map(a =>
          p(0.437 - (z - 0.641) * 0.47 + 0.013 * Math.cos(a), z, 0.031 + 0.014 * Math.sin(a))
        )
      ),
      0xcbd3d7
    )
    for (const z of [0.714, 0.849, 0.984, 1.119, 1.254]) {
      m.patch(
        'trim',
        range(8, 0, tau).map(q => [
          p(0.191 + 0.013 * Math.cos(q), z + 0.014 * Math.sin(q), 0.043),
          p(0.191 + 0.017 * Math.cos(q), z + 0.019 * Math.sin(q), 0.064)
        ]),
        silver
      )
    }
  }
  for (const z of [1.417, 1.51, 1.603]) {
    m.patch(
      'trim',
      [
        [p(0, z, 0.018), p(0.464, z, 0.05)],
        [p(0, z + 0.038, 0.013), p(0.464, z + 0.038, 0.038)]
      ],
      deep
    )
    m.patch(
      'trim',
      [
        [p(0, z + 0.038, 0.013), p(0.464, z + 0.038, 0.038)],
        [p(0, z + 0.04, 0.029), p(0.464, z + 0.04, 0.065)]
      ],
      steel
    )
  }
}

// Black ceramic perimeter, demister traces and a central stop lamp on
// the backlight of the front-engined coupe.
function rearWindow(m, side, hatch, detailed) {
  const surface = backlight(m, hatch, detailed, false)
  // Sample the same surface as the rear pane. The heater wires stay on
  // the inside of the glass, even where it rolls into the roof.
  const line = (z, inset) => {
    const u = ((z - surface[0][0][2]) / (surface.at(-1)[0][2] - surface[0][0][2])) * (surface.length - 1)
    const i = Math.floor(u)
    return surface[i].map(([x, y], j) => {
      const b = surface[i + 1][j]
      return [mix(x, b[0], u - i), mix(y, b[1], u - i) - inset, z]
    })
  }
  m.patch('trim', [line(1.408, 0.006), line(1.481, 0.006)], black)
  if (detailed) {
    for (const z of range(7, 0.903, 1.354))
      m.patch('trim', [line(z, 0.004), line(z + 0.003, 0.004)], 0x896760)
  }
  m.patch('lamp', [
    [
      [0, 1.006, 1.434],
      [side * 0.196, 1.001, 1.434]
    ],
    [
      [0, 0.99, 1.458],
      [side * 0.19, 0.986, 1.458]
    ]
  ])
}

// On the interceptor, a central keel and swept aluminium vanes split
// the roof into two pressure outlets between suspended flying buttresses.
function coolingSpine(m, s, shape, hatch, detailed) {
  m.patch(
    'glass',
    hatch.map(row => loft(row.slice(0, 4), detailed ? 3 : 1))
  )
  const point = (x, z, y) => {
    const [height, w, , low] = profile(shape, z)
    return [s * x, height + y - (height - low) * 0.165 * (x / w) ** 3, z]
  }
  const run = range(detailed ? 24 : 9, 0.328, 1.825)
  m.patch(
    'paint',
    run.map(z => {
      const x = mix(0.127, 0.041, (z - 0.328) / 1.497)
      return [point(0, z, 0.026), point(x * 0.8, z, 0.024), point(x, z, 0.018), point(x, z, 0)]
    })
  )
  for (const z of range(6, 0.494, 1.625)) {
    // Flare each blade over the glass, then drop it into its two mounts.
    // Three separate faces preserve the carbon-to-alloy crease and give
    // the metal lip thickness even at a low viewing angle.
    const blade = range(detailed ? 10 : 4).map(t => {
      const x = mix(0.124 - 0.052 * (z - 0.4), profile(shape, z)[1] * 0.984, t)
      const d = z + 0.112 * (1 - t) - 0.012 * Math.sin(t * Math.PI)
      const h = 0.016 + 0.025 * (1 - (2 * t - 1) ** 4)
      return [
        point(x, d - 0.067, -0.006),
        point(x, d - 0.028, h * 0.69),
        point(x, d + 0.002, h),
        point(x, d + 0.017, h - 0.002),
        point(x, d + 0.021, h - 0.007),
        point(x, d + 0.016, h - 0.018)
      ]
    })
    m.patch(
      'weave',
      blade.map(row => (detailed ? row.slice(0, 3) : [row[0], row[2]]))
    )
    m.patch(
      'trim',
      blade.map(row => (detailed ? row.slice(2, 5) : [row[2], row[4]])),
      steel
    )
    m.patch(
      'weave',
      blade.map(row => row.slice(4))
    )
  }

  m.patch(
    'paint',
    loft(
      [
        [0.414, 1.136, 0.283, 0.024],
        [0.498, 1.146, 0.488, 0.062],
        [0.576, 1.12, 0.752, 0.073],
        [0.659, 1.071, 1.064, 0.068],
        [0.746, 1.013, 1.487, 0.08],
        [0.812, 0.974, 1.781, 0.081]
      ],
      detailed ? 5 : 2
    ).map(([x, y, z, w]) => [
      [s * (x - w), y - 0.055, z],
      [s * (x - w), y - 0.016, z],
      [s * (x - w * 0.617), y, z],
      [s * (x + w * 0.662), y - 0.004, z],
      [s * (x + w), y - 0.023, z],
      [s * (x + w), y - 0.064, z],
      [s * (x - w), y - 0.055, z]
    ])
  )
}

function cockpit(m, side, detailed) {
  const coupe = m.modelId === 'flow'
  const jet = m.modelId === 'pursuit'
  const shape = coupe ? driftCabin : jet ? interceptorCabin : cabin
  const screenEnd = coupe ? -0.124 : jet ? -0.335 : -0.26
  const hatchStart = coupe ? 0.72 : jet ? 0.324 : 0.54
  function cross(z) {
    const [h, w, base, low] = profile(shape, z)
    const bend = (h - low) * 0.165
    const pt = (x, y) => [side * x, y, z]
    return [
      pt(0, h),
      pt(w * 0.59, h - bend * 0.18),
      pt(w * 0.86, h - bend * 0.5),
      pt(w, h - bend),
      pt(w + 0.046, h - 1.6 * bend),
      pt(mix(w, base, 0.76), mix(low, h, 0.35)),
      pt(base, low - 0.023)
    ]
  }
  const windscreen = range(detailed ? 16 : 6, shape[0][0], screenEnd).map(cross)
  const roof = range(detailed ? 11 : 4, screenEnd, hatchStart).map(cross)
  const hatch = range(detailed ? 17 : 7, hatchStart, shape.at(-1)[0]).map(cross)
  if (detailed)
    m.patch(
      'trim',
      hatch.map(r => [r[3], r[3].map((v, i) => (i === 0 ? v - side * 0.012 : i === 1 ? v + 0.006 : v))]),
      black
    )
  m.patch(
    'canopy',
    windscreen.map(r => loft(r.slice(0, 4), detailed ? 3 : 1))
  )
  if (side > 0) interior(m, shape, screenEnd, detailed)
  windscreenTrim(m, side, windscreen, cross, screenEnd, detailed)
  if (jet) coolingSpine(m, side, shape, hatch, detailed)
  else if (coupe) rearWindow(m, side, hatch, detailed)
  else engineBay(m, side, shape, hatch, detailed)
  m.patch(
    jet ? 'weave' : 'paint',
    windscreen.map(r => r.slice(3, 5))
  )
  m.patch(
    'paint',
    roof.map(r => r.slice(0, 5))
  )
  for (const [a, b] of m.stripes) {
    m.patch(
      'stock',
      roof.map(r =>
        [a, b].map(x => [side * x, mix(r[0][1], r[1][1], x / Math.abs(r[1][0])) + 0.002, r[0][2]])
      )
    )
  }
  // The two surfaces share their window edge to eliminate depth fighting.
  const pillar = hatch.map(r => {
    const cut = Math.min(1, (r[0][2] - hatchStart) / (jet ? 0.312 : coupe ? 0.509 : 0.392))
    const point = r[4].map((x, i) => mix(x, r[6][i], cut))
    return [r[3], r[4], point]
  })
  m.patch(jet ? 'weave' : 'paint', pillar)
  const sideGlass = windscreen
    .slice(0, -1)
    .concat(roof)
    .map(r => r.slice(4))
  for (let i = 1; i < pillar.length; i++) {
    const edge = pillar[i][2],
      base = hatch[i][6]
    sideGlass.push([edge, edge.map((v, k) => mix(v, base[k], 0.57)), base])
    if (edge[1] <= base[1]) break
  }
  m.patch('canopy', detailed ? sideGlass.map(row => loft(row, 2)) : sideGlass)
  const belt = sideGlass
    .filter(r => r[1][1] > r[2][1] + 0.012 && r[0][2] > shape[0][0] + 0.141)
    .map(row => {
      const [x, y, z] = row[2]
      return [
        [x - side * 0.047, y - 0.005, z],
        [x - side * 0.006, y + 0.024, z],
        [x + side * 0.007, y + 0.019, z],
        [x + side * 0.006, y + 0.006, z]
      ]
    })
  m.patch('trim', belt, black)
  if (detailed)
    m.patch(
      'trim',
      belt.map(row => {
        const [x, y, z] = row[2]
        return [
          [x + side * 0.001, y, z],
          [x + side * 0.0015, y - 0.005, z]
        ]
      }),
      steel
    )
  if (detailed) {
    // Thin rubber bead and a bright metal edge below the rain channel.
    const bead = (a, b, color) =>
      m.patch(
        'trim',
        sideGlass.map(row =>
          [a, b].map(t => row[0].map((v, i) => mix(v, row[1][i], t) + (i === 0 ? side * 0.003 : 0)))
        ),
        color
      )
    bead(0, 0.068, black)
    bead(0.068, 0.087, steel)
  }
  if (coupe || detailed) {
    const frame = (a, b, mat, tint) =>
      m.patch(
        mat,
        range(detailed ? 8 : 3, a, b).map(z => {
          const [, , , , p, q, r] = cross(z)
          return [p, q, r].map(([x, y, z]) => [x + side * 0.006, y, z])
        }),
        tint
      )
    if (coupe) {
      frame(0.445, 0.533, 'trim', black)
      frame(0.517, 0.526, 'trim', steel)
    } else if (jet) {
      frame(0.208, 0.268, 'trim', deep)
    } else {
      frame(0.365, 0.397, 'trim', deep)
    }
    // Narrow brushed roof rail running around the coupe's black quarter glass.
    if (coupe)
      m.patch(
        'trim',
        windscreen
          .slice(0, -1)
          .concat(roof.slice(0, -1), hatch)
          .map(row =>
            [0, 0.42, 0.84].map(t => row[3].map((v, i) => mix(v, row[4][i], t) + (i === 1 ? 0.006 : 0)))
          ),
        steel
      )
  }
  // Side mirrors on short dark brackets.
  m.solid(
    'trim',
    [
      [0.7, 0.85, -0.68],
      [0.7, 0.878, -0.68],
      [1.023, 0.917, -0.72],
      [1.0, 0.862, -0.72]
    ].map(([x, y, z]) => [side * x, y, z]),
    [0, 0, 0.052],
    deep
  )
  m.patch(
    'paint',
    range(detailed ? 19 : 9, 0, Math.PI * 2).map(q => [
      [side * 0.936, 0.924 + 0.042 * Math.sin(q), -0.687 + 0.062 * Math.cos(q)],
      [side * 1.072, 0.93 + 0.057 * Math.sin(q), -0.706 + 0.089 * Math.cos(q)],
      [side * 1.121, 0.95 + 0.026 * Math.sin(q), -0.69 + 0.061 * Math.cos(q)],
      [side * 1.129, 0.955, -0.69]
    ])
  )
  const mirrors = range(detailed ? 19 : 8, 0, tau).map(q => {
    const c = Math.cos(q),
      a = Math.sin(q)
    return [
      [1, -0.047],
      [0.916, 0.002],
      [0.783, 0.003],
      [0.72, -0.003],
      [0, -0.002]
    ].map(([r, d]) => [
      side * (1.028 + 0.097 * c * r),
      0.93 + 0.048 * a * r + 0.01 * c * r,
      -0.587 - 0.013 * c * r + d
    ])
  })
  m.patch(
    'trim',
    mirrors.map(r => r.slice(0, 4)),
    deep
  )
  m.patch(
    'trim',
    mirrors.map(r => r.slice(3)),
    steel
  )
  if (detailed)
    m.patch(
      'light',
      range(8).map(t => {
        const x = 0.984 + 0.123 * t
        const y = 0.916 + 0.018 * t * t
        const z = -0.781 - 0.018 * t + 0.035 * t ** 5
        return [
          [side * x, y, z],
          [side * x, y + 0.006, z]
        ]
      })
    )
}

function ducktail(m, detailed) {
  const ribs = range(22, -1, 1).map(t => {
    const x = 0.949 * t
    const sweep = 0.241 * Math.abs(t) ** 3.8
    const rise = t * t * 0.064
    return [
      [x, 0.842 + rise, 1.965 - sweep * 0.4],
      [x, 0.906 + rise, 2.091 - sweep * 0.58],
      [x, 0.952 + rise, 2.262 - sweep * 0.77],
      [x, 1.001 + rise, 2.344 - sweep],
      [x, 1.007 + rise, 2.363 - sweep],
      [x, 0.988 + rise, 2.366 - sweep],
      [x, 0.967 + rise, 2.356 - sweep],
      [x, 0.935 + rise * 0.8, 2.307 - sweep],
      [x, 0.85 + rise, 2.178 - sweep * 0.82],
      [x, 0.842 + rise, 1.965 - sweep * 0.4]
    ]
  })
  m.patch(
    'paint',
    ribs.map(row => row.slice(0, 4))
  )
  m.patch(
    'trim',
    ribs.map(row => row.slice(3, 6)),
    deep
  )
  // The turned lip sits above a pressed alloy return with a dark gasket.
  m.patch(
    'paint',
    ribs.map(row => row.slice(detailed ? 6 : 5))
  )
  if (detailed) {
    const returnEdge = ribs.map(row => {
      const [x, y, z] = row[5],
        [, h, d] = row[6]
      return [
        [x, y, z],
        [x, mix(y, h, 0.32), z + 0.002],
        [x, h + 0.003, d + 0.006],
        [x, h, d]
      ]
    })
    m.patch(
      'trim',
      returnEdge.map(row => row.slice(0, 2)),
      steel
    )
    m.patch(
      'trim',
      returnEdge.map(row => row.slice(1)),
      carbon
    )
    for (const i of [1, 5, 17, 21]) {
      const [x, y, z] = returnEdge[i][2]
      const cap = (r, d) =>
        range(7, 0, tau).map(a => [
          x + r * Math.sin(a),
          y + 0.007 + r * Math.cos(a),
          z + d - 0.39 * x * r * Math.sin(a)
        ])
      m.patch('trim', [cap(0.007, 0.005), cap(0, 0.005)], silver)
      m.patch('trim', [cap(0.003, 0.006), cap(0, 0.006)], black)
    }
  }
  for (const rib of [ribs[0], ribs.at(-1)]) m.patch('trim', [rib, rib.map(() => rib[0])], deep)
}

// Shallow, swept roof beacon. The lens has two segmented banks suspended
// over soft rubber feet instead of a solid rectangular block.
function interceptor(m, side, detailed) {
  const pt = (x, y, z) => [side * x, 1.206 + y - 0.093 * x * x, z + 0.185 * x * x]
  const xs = range(detailed ? 20 : 10, 0, 0.549)
  m.patch(
    'weave',
    xs.map(x => {
      const taper = THREE.MathUtils.smoothstep(x, 0.464, 0.549)
      return [
        pt(x, -0.001, -0.064 + taper * 0.081),
        pt(x, 0.031, -0.057 + taper * 0.079),
        pt(x, 0.087, -0.032 + taper * 0.061),
        pt(x, 0.092, 0.031),
        pt(x, 0.08, 0.123 - taper * 0.075),
        pt(x, -0.001, 0.136 - taper * 0.075),
        pt(x, -0.009, 0.109 - taper * 0.06),
        pt(x, -0.001, -0.064 + taper * 0.081)
      ]
    })
  )
  m.solid(
    'trim',
    [pt(0.196, -0.089, -0.058), pt(0.196, 0.019, -0.027), pt(0.196, 0.019, 0.103), pt(0.196, -0.089, 0.118)],
    [0.169 * side, 0, 0],
    black
  )
  for (let i = 0; i < 6; i++) {
    const start = 0.095 + 0.064 * i
    for (const face of [-1, 1]) {
      const point = (x, y, d) => pt(x, y, 0.038 + face * d)
      m.patch(
        side < 0 ? 'lamp' : 'blue',
        [start, start + 0.006, start + 0.053, start + 0.059].map((x, j) => {
          const f = j === 0 || j === 3 ? 0.005 : 0
          return [
            point(x, 0.012 + f, 0.084),
            point(x, 0.016 + f, 0.102),
            point(x, 0.048 - f, 0.099),
            point(x, 0.056 - f, 0.075)
          ]
        })
      )
    }
  }
}

function driftKit(m, s, detailed) {
  const p = (x, y, z) => [s * x, y, z]
  for (const z of axles) {
    if (m.trike && z > 0) continue
    // Riveted overfenders.
    const arch = (q, r, offset) => {
      const at = z + Math.cos(q) * r
      return p(profile(m.body, at)[0] + offset, radius + Math.sin(q) * r, at)
    }
    m.patch(
      'trim',
      range(detailed ? 34 : 15, z > 0 ? -0.327 : 0, Math.PI).map(q => [
        arch(q, 0.385, 0.041),
        arch(q, 0.419, 0.063),
        arch(q, 0.457, 0.045),
        arch(q, 0.486, -0.022)
      ]),
      deep
    )
    if (detailed)
      for (const a of range(7, 0.108, Math.PI - 0.108)) {
        m.patch(
          'trim',
          [-0.019, 0.019].map(d => [arch(a + d, 0.429, 0.066), arch(a + d, 0.447, 0.063)]),
          silver
        )
      }
  }
  for (const [y, span] of [
    [0.263, 0.077],
    [0.343, 0.055]
  ]) {
    const foil = range(detailed ? 10 : 5).map(t => {
      const z = -2.296 + t * 0.351
      const body = section(z, s, m.body)
      const h = y + 0.072 * t * t
      const root = doorPoint(body, (body.h - h) / (body.h - body.bottom))
      const x = Math.abs(root[0])
      const tip = x + span * t * (2 - t)
      return [
        p(x - 0.032, h + 0.007, z),
        p(tip, h + 0.019 * t, z - 0.033 * t),
        p(tip + 0.006, h + 0.011 * t, z - 0.029 * t),
        p(x - 0.031, h - 0.007, z)
      ]
    })
    m.patch('weave', foil)
    const edge = foil.at(-1)
    m.patch('trim', [edge, edge.map(() => edge[0])], deep)
  }
}

// Chassis parts share the same hard points. Wheel coordinates are in world
// metres while the body floats above them on the raised and hover builds.
function axleLayout(chassis) {
  if (chassis === 'hover') return []
  const layout = []
  for (const sign of [-1, 1]) {
    const pair = (x, z, r = radius, depth = 0.31) => layout.push({ sign, x: sign * x, z, r, depth })
    if (chassis === 'lift') {
      for (const z of axles) pair(1.246, z, 0.465, 0.39)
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

// Angular skid plates, separate lower control arms and uprights.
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
      m.solid(
        'trim',
        [p(0.271, 0.388, 1.94), p(0.271, 0.957, 1.625), p(0.271, 0.88, 1.44), p(0.271, 0.346, 1.788)],
        [s * 0.014, 0, 0],
        steel
      )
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
  if (chassis !== 'lift') return
  m.solid(
    'trim',
    [p(0.834, 0.242, -1.862), p(0.834, 0.272, 1.911), p(0.834, 0.571, 1.973), p(0.834, 0.545, -1.924)],
    [s * -0.796, 0, 0],
    deep
  )
  m.solid(
    'trim',
    [p(0.741, 0.33, -0.9), p(1.073, 0.33, -0.704), p(1.103, 0.33, 0.602), p(0.721, 0.33, 0.87)],
    [0, 0.077, 0],
    carbon
  )
  for (const z of axles) {
    m.patch(
      'trim',
      range(14, 0.05, Math.PI - 0.05).map(q =>
        [
          [1.23, 0.502],
          [1.27, 0.503],
          [1.28, 0.545],
          [0.95, 0.578]
        ].map(([x, r]) => p(x, 0.473 + Math.sin(q) * r, z + Math.cos(q) * r))
      ),
      deep
    )
    for (const dir of [-1, 1]) {
      m.solid(
        'trim',
        [
          p(0.4, 0.32, z + dir * 0.4),
          p(0.95, 0.393, z),
          p(0.97, 0.401, z + dir * 0.13),
          p(0.521, 0.341, z + dir * 0.461)
        ],
        [0, 0.062, 0],
        steel
      )
    }
    if (detailed) damper(m, p, 0.793, 0.386, z, 0.81, z, 0.072)
  }
  m.patch(
    'trim',
    [
      [p(0.004, 0.222, 1.93), p(0.004, 0.326, 2.171)],
      [p(0.819, 0.247, 1.93), p(0.82, 0.329, 2.12)]
    ],
    steel
  )
  m.solid(
    'trim',
    [p(0.034, 0.314, 2.122), p(0.804, 0.334, 2.077), p(0.746, 0.477, 2.163), p(0.031, 0.493, 2.183)],
    [0, 0, 0.039],
    deep
  )
  m.patch('paint', [
    [p(0.021, 0.385, 2.199), p(0.021, 0.428, 2.222)],
    [p(0.782, 0.379, 2.144), p(0.74, 0.429, 2.18)]
  ])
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
function fins(m, s, detailed) {
  const p = (z, y, d = 0) => [s * (0.803 + d + 0.245 * (y - 0.86)), y, z]
  const blade = [
    [0.921, 0.826],
    [1.256, 1.109],
    [2.136, 1.653],
    [2.273, 1.632],
    [2.228, 0.897]
  ]
  endBlade(m, p, blade, detailed)
  m.patch(
    'trim',
    [
      [p(1.294, 1.038, 0.068), p(1.638, 0.946, 0.068)],
      [p(2.218, 1.557, 0.068), p(2.218, 1.019, 0.068)]
    ],
    deep
  )
  for (const y of [1.095, 1.175, 1.255])
    m.patch('light', [
      [p(1.964, y, 0.073), p(1.964, y + 0.037, 0.073)],
      [p(2.194, y + 0.101, 0.073), p(2.194, y + 0.146, 0.073)]
    ])
  m.patch('lamp', [
    [p(2.245, 0.962), p(2.245, 0.962, 0.06)],
    [p(2.282, 1.6), p(2.282, 1.6, 0.06)]
  ])
  m.patch(
    'trim',
    [
      [p(0.991, 0.948), p(1.025, 0.924)],
      [p(2.124, 1.661), p(2.273, 1.639)]
    ],
    deep
  )
}
function skyWing(m, s, detailed) {
  const p = (x, y, z) => [x * s, y, z]
  for (const z of [1.566, 2.038]) {
    m.solid(
      'trim',
      [p(0.526, 0.825, z), p(0.526, 0.838, z + 0.105), p(0.826, 1.683, 2.128), p(0.8, 1.685, 1.984)],
      [s * 0.048, 0, 0],
      deep
    )
  }
  for (const [width, h] of [
    [1.206, 1.572],
    [1.279, 1.724]
  ]) {
    m.patch(
      h > 1.6 ? 'paint' : 'trim',
      range(9).map(t => {
        const y = h + 0.074 * t * t,
          z = 2.043 - 0.179 * t
        return [
          [-0.161, 0.024],
          [-0.148, 0.069],
          [0.041, 0.078],
          [0.264, 0.132],
          [0.247, 0.063],
          [0.113, 0.032],
          [-0.161, 0.024]
        ].map(([v, u]) => p(width * t, y + u, z + v))
      }),
      deep
    )
    skyPlate(m, p, width, h, detailed)
    for (let i = 0; i < 3; i++) {
      const z = 1.817 + 0.092 * i
      m.patch('paint', [
        [p(width + 0.026, h + 0.198, z), p(width + 0.026, h + 0.198, z + 0.053)],
        [p(width + 0.026, h + 0.019, z - 0.084), p(width + 0.026, h + 0.019, z - 0.028)]
      ])
    }
  }
  m.patch(
    'lamp',
    range(10).map(t => [
      p(t * 1.222, 1.822 + 0.074 * t * t, 2.308 - 0.179 * t),
      p(t * 1.222, 1.851 + 0.074 * t * t, 2.314 - 0.179 * t)
    ])
  )
}

const airfoils = new Map()
function spoiler(aero, modelId, detailed) {
  const id = (aero === 'sport' ? modelId : aero) + detailed
  if (!airfoils.has(id)) {
    const m = new Panels(modelId)
    if (aero === 'sport' && modelId === 'pursuit') ducktail(m, detailed)
    else
      for (const s of [-1, 1]) {
        if (aero === 'fin') fins(m, s, detailed)
        else if (aero === 'wing') skyWing(m, s, detailed)
        else if (aero === 'sport') sport(m, s, detailed)
      }
    airfoils.set(id, m.geometry())
  }
  return airfoils.get(id)
}

function bakeWheels(m, layout, style) {
  for (const { sign, x, z, r, depth } of layout) {
    const point = (dx, rad, a) => [x + sign * dx, r + rad * Math.sin(a), z + rad * Math.cos(a)]
    const angles = range(22, 0, tau)
    m.patch(
      'trim',
      angles.map(a => [
        point(-depth, 0, a),
        point(-depth, r, a),
        point(-0.017, r, a),
        point(0, 0.89 * r, a),
        point(0, 0, a)
      ]),
      tire
    )
    face(point)
    // A three-wheeler has a fully exposed rear face on both sides.
    if (x * 2 === depth) face((dx, rad, a) => point(-depth - dx, rad, -a))
    function face(point) {
      m.rim(
        angles.map(a => [point(0.003, 0.79 * r, a), point(0.003, 0.762 * r, a)]),
        silver,
        1
      )
      m.patch(
        'trim',
        angles.map(a => [point(0.003, 0.632 * r, a), point(0.003, 0.336 * r, a)]),
        steel
      )
      m.patch(
        'trim',
        angles.map(a => [point(0.006, 0.075 * r, a), point(0.006, 0, a)]),
        0xffb506
      )
      m.patch(
        'trim',
        range(7, -0.42, 0.42).map(a => [point(0.004, 0.632 * r, a), point(0.004, 0.42 * r, a)]),
        0xcc1e10
      )
      if (style !== 'factory') {
        projectRim(m, (q, a, dx) => point(dx, r * q, a), style)
        return
      }
      for (const a of range(7, 0, tau).slice(1)) {
        for (const d of [-1, 1]) {
          m.rim(
            [
              [point(0.005, 0.102 * r, a - 0.188), point(0.005, 0.102 * r, a + 0.188)],
              [point(0.008, 0.38 * r, a + d * 0.04 - 0.081), point(0.005, 0.38 * r, a + d * 0.04 + 0.081)],
              [point(0.006, 0.768 * r, a + d * 0.175 - 0.043), point(0.005, 0.768 * r, a + d * 0.175 + 0.043)]
            ],
            0x89929a,
            0.88
          )
        }
      }
    }
  }
}

function tread() {
  const m = new Panels()
  for (const a of range(23, 0, tau).slice(1)) {
    for (const i of [0, 1]) {
      const p = (x, q) => [-0.147 * i - x, 0.376 * Math.sin(q + a), 0.376 * Math.cos(q + a)]
      const d = i ? 0.047 : -0.048
      m.solid(
        'trim',
        [p(0.015, 0), p(0.15, d), p(0.15, d + 0.139), p(0.015, 0.114)],
        [0, -0.029 * Math.sin(a), -0.029 * Math.cos(a)],
        carbon
      )
    }
  }
  return m.geometry().get('trim')
}

const platforms = new Map()
function platform(chassis, detailed, style) {
  const key = chassis + detailed + (detailed && chassis !== 'hover' ? '' : style)
  if (platforms.has(key)) return platforms.get(key)
  const frame = new Panels(),
    layout = axleLayout(chassis)
  for (const s of [-1, 1]) {
    if (chassis === 'hover') hoverPods(frame, s, detailed, style)
    else suspension(frame, s, chassis, detailed)
  }
  const mounts = []
  if (!detailed) bakeWheels(frame, layout, style)
  else for (const axle of layout) mounts.push(calipers(frame, axle, chassis === 'trike' && axle.z > 0))
  const parts = {
    layout,
    mounts,
    body: frame.geometry(),
    tread: chassis === 'lift' && detailed ? tread() : null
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
    const t = THREE.MathUtils.smoothstep(z, 0.49, 1.951)
    pos.setXYZ(i, x * (1 - 0.34 * t), mix(y, 0.715 + 0.565 * y, t), z - Math.max(0, z - 0.6) * 0.255)
  }
}

const versions = new Map()
const rims = new Map()
function rimGeometry(modelId, single, style) {
  const key = (style === 'factory' ? modelId : style) + single
  if (!rims.has(key)) rims.set(key, buildWheel(new Panels(modelId), single, style))
  return rims.get(key)
}
const doors = new Map()
const decals = printCache(decalMaterial)
function model(detailed, modelId, trike) {
  const key = modelId + detailed + trike
  if (versions.has(key)) return versions.get(key)
  const m = new Panels(modelId)
  m.trike = trike
  for (const s of [-1, 1]) {
    const skin = shell(m, s, detailed)
    if (detailed) fittings(m, s)
    cockpit(m, s, detailed)
    rear(m, s, detailed, skin.at(-1))
    if (modelId === 'pursuit') interceptor(m, s, detailed)

    if (modelId === 'flow') driftKit(m, s, detailed)
    nose(m, s, detailed, skin[0])
  }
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
  if (!trike)
    for (const s of [-1, 1]) {
      const edges = loft(
        [
          [1.801, 0.997, 0.289],
          [1.849, 0.961, 0.256],
          [1.935, 0.914, 0.224],
          [2.023, 0.859, 0.198],
          [2.121, 0.818, 0.187],
          [2.194, 0.74, 0.181],
          [2.247, 0.685, 0.196]
        ],
        detailed ? 2 : 1
      ).map(([z, x, y]) => [
        [s * 0.38, 0.156, z],
        [s * (x - 0.052), y, z],
        [s * (x - 0.013), y + 0.011, z],
        [s * x, y + 0.033, z],
        [s * (x - 0.015), y + 0.102, z],
        [s * (x - 0.062), y + 0.169, z]
      ])
      m.patch(
        'trim',
        edges.map(row => row.slice(0, 3)),
        black
      )
      m.patch(
        'weave',
        edges.map(row => row.slice(2))
      )
      if (detailed)
        for (const t of [0.43, 0.65]) {
          m.patch(
            'trim',
            edges.slice(2, -1).map(row => {
              const a = row[3],
                b = row[4]
              return [t, t + 0.11].map(v => [mix(a[0], b[0], v) + s * 0.002, mix(a[1], b[1], v), a[2]])
            }),
            deep
          )
        }
      m.patch(
        'trim',
        edges.map(row => row.slice(1, 3).map(([x, y, z]) => [x, y - 0.0015, z])),
        carbon
      )
      m.patch('trim', [edges[0], edges[0].map(() => edges[0][0])], black)
      const cap = edges.at(-1).slice(1)
      m.patch('weave', [cap, cap.map(([x, y, z]) => [x * 0.887, y * 0.61 + 0.069, z - 0.095])])
    }
  const stripeStart = m.appendStripes()
  const result = {
    body: m.geometry(false)
  }
  for (const [name, g] of result.body) {
    wrapCorners(g, modelId, name === 'trim' || name === 'weave' ? linerStart.get(name) : undefined)
    if (trike) narrowTail(g)
    finishNormals(g)
  }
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
  [0.842, 0.049],
  [0.62, 0.084],
  [0.481, 0.25],
  [0.338, 0.694],
  [0.239, 0.835],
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
// Non-metallic glazing. The transparent blend attenuates the whole
// fragment, including the sky reflection, so restore the specular energy
// using the same filtered local environment on both graphics paths.
const hatch = standard(0x060d12, 0, 0.062)
hatch.envMapIntensity = 4.42
hatch.transparent = true
hatch.opacity = 0.487
hatch.depthWrite = false
hatch.forceSinglePass = true
const glass = standard(0x0e1521, 0.38, 0.1)
const canopy = reflectSky(standard(0x0a1721, 0, 0.058, true), 1.27)
canopy.transparent = true
canopy.opacity = 0.732
canopy.depthWrite = false
canopy.forceSinglePass = true
canopy.envMapIntensity = 2.79
const light = new THREE.MeshBasicMaterial({ color: 0xf2fcff, side: THREE.DoubleSide })
light.color.multiplyScalar(1.4)
const blue = new THREE.MeshBasicMaterial({ color: 0x0cb5ff, side: THREE.DoubleSide })
const plane = new THREE.PlaneGeometry(1, 1)
let badge, glow
const shadows = new Map()
function texture(draw, w = 512, h = 256) {
  const canvas = document.createElement('canvas')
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
function doorSkin(source, heading) {
  const points = source.getAttribute('position')
  return source.userData.lofts
    .filter(l => l.door)
    .map(({ door: side, offset, width, height }) => {
      const geometry = new THREE.BufferGeometry()
      const vertices = [],
        uv = [],
        faces = []
      const ids = new Map()
      function vertex(k) {
        if (ids.has(k)) return ids.get(k)
        const index = vertices.length / 3
        ids.set(k, index)
        const x = points.getX(k),
          y = points.getY(k),
          z = points.getZ(k)
        vertices.push(x + 0.002 * side, y, z)
        uv.push(0.5 - ((heading || side) * (z + 0.307)) / 0.866, 0.5 + (y - 0.398) / 0.309)
        return index
      }
      for (let row = 1; row < height; row++) {
        const start = offset + row * width
        if (points.getZ(start) < -0.75 || points.getZ(start - width) > 0.14) continue
        for (let column = 1; column < width; column++) {
          const i = start + column
          if (
            Math.min(points.getY(i - 1), points.getY(i - 1 - width)) < 0.24 ||
            Math.max(points.getY(i), points.getY(i - width)) > 0.56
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
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
      geometry.setIndex(faces)
      geometry.computeVertexNormals()
      return geometry
    })
}

function registration(ctx) {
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
  ctx.font = 'italic 900 105px "Barlow Condensed",Arial,sans-serif'
  for (const [d, tint] of [
    [4, '#070911'],
    [0, '#f3f3eb']
  ]) {
    ctx.fillStyle = tint
    ctx.fillText('TURBOLIDO', 315, 140 + d, 502)
  }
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
      ctx.translate(256 - (z * 512) / 5.79, 128 + ((x - sign * depth * 0.5) * 256) / width)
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
function addMarkings(car, chassis, modelId, cabin, tail, livery, decal, body, detailed) {
  const shadow = new THREE.Mesh(plane, contactPatch(chassis))
  shadow.scale.set(5.79, 2.93, 1)
  shadow.rotation.set(-Math.PI / 2, 0, Math.PI / 2)
  shadow.position.y = 0.012
  car.add(shadow)
  car.userData.shadow = shadow
  if (decal === 'auto') {
    const stock = modelId === 'pursuit' ? 'check' : modelId === 'flow' ? 'flow' : 'seven'
    decal = livery === 'stock' || livery === 'sponsor' ? stock : 'none'
  }
  if (decal !== 'none') {
    // Animal heads stay nose-first on both doors. Numbers and labels
    // retain the usual reading direction from either side.
    const heading = decal === 'koi' ? 1 : decal === 'viper' ? -1 : 0
    const key = modelId + detailed + heading
    const print = decals.acquire(decal)
    if (!doors.has(key)) doors.set(key, doorSkin(body, heading))
    for (const skin of doors.get(key)) cabin.add(new THREE.Mesh(skin, print))
  }
  if (!badge) {
    const map = texture(registration, 640, 200)
    badge = new THREE.MeshStandardMaterial({
      map,
      metalness: 0.137,
      roughness: 0.314,
      emissive: 0xffffff,
      emissiveIntensity: 0.286,
      emissiveMap: map
    })
  }
  const plate = new THREE.Mesh(plane, badge)
  plate.scale.set(0.433, 0.134, 1)
  plate.position.set(0, ...outlet[modelId].plate)
  tail.add(plate)
  return decal
}

// One additive layer for both banks of exhaust, with no fullscreen bloom.
// The first pair of quads faces the eye, the second follows the jets. The
// fifth quad stays at tyre height, even on the raised and hovering bodies.
let spillGeometry
function makeSpill(shadow, tail, nozzle) {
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
  let ground = 1
  spill.onBeforeRender = () => {
    // The world updates the contact shadow after physics for the current frame.
    uniforms.road.value = shadow.visible ? ground : 0
  }
  spill.userData.update = (dt, speed, boosting, roll, phase) => {
    spill.visible = !!boosting
    ground = shadow.visible ? Math.min(1, ground + dt * 10) : 0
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
    const m = standard(color, 0.11, 0.91, true)
    if (detailed) paintDetail(m, finish)
    return m
  }
  if (finish === 'chrome') {
    const m = standard(color, 0.935, 0.075, true)
    m.envMapIntensity = 1.42
    return m
  }
  if (finish === 'pearl') {
    const pearl = {
      color,
      metalness: detailed ? 0.68 : 0.51,
      roughness: detailed ? 0.238 : 0.183,
      vertexColors: true,
      side: THREE.DoubleSide
    }
    const m = detailed
      ? new THREE.MeshPhysicalMaterial({
          ...pearl,
          iridescence: 0.82,
          clearcoat: 1,
          clearcoatRoughness: 0.135
        })
      : new THREE.MeshStandardMaterial(pearl)
    m.color.lerp(new THREE.Color(0xdedcff), 0.19)
    return detailed ? paintDetail(m, finish) : m
  }
  if (!detailed) return reflectSky(standard(color, 0.31, 0.158, true), 0.75)
  return reflectSky(
    paintDetail(
      new THREE.MeshPhysicalMaterial({
        color,
        metalness: 0.521,
        roughness: 0.192,
        clearcoat: 0.98,
        clearcoatRoughness: 0.079,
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
      if (mirrored) {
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
  if (modelId !== 'flow' && modelId !== 'pursuit') modelId = 'pack'
  if (typeof livery !== 'string' || !Object.hasOwn(LIVERY, livery)) livery = 'stock'
  if (typeof decal !== 'string' || !Object.hasOwn(DECAL, decal)) decal = 'auto'
  const car = new THREE.Group()
  const trike = chassis === 'trike'
  const hover = chassis === 'hover'
  const data = model(detailed, modelId, trike)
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
  const lamp = new THREE.MeshBasicMaterial({ color: 0xff1d2a, side: THREE.DoubleSide, vertexColors: true })
  const materials = {
    paint: finishPaint(color, finish, detailed),
    trim,
    weave: carbonFibre(),
    canopy,
    hatch,
    glass,
    stock: glass,
    lamp,
    light,
    blue
  }
  car.userData.polished = [materials.paint, canopy, glass, hatch]
  const cabin = new THREE.Group()
  const rearWing = new THREE.Group()
  const tail = new THREE.Group()
  const lift = chassis === 'lift' ? 0.31 : hover ? 0.289 : 0
  car.add(cabin)
  cabin.position.y = lift
  cabin.add(rearWing, tail)
  if (trike) {
    rearWing.scale.set(0.793, 0.77, 0.745)
    rearWing.position.set(0, 0.495, 0.153)
    tail.scale.set(0.66, 0.565, 0.745)
    tail.position.set(0, 0.715, 0.153)
  }
  const wheels = []
  let uprights
  function assemble(target, parts, wrapped = false) {
    for (const [name, g] of parts) {
      if (name === 'stock' && vinyl) continue
      if (name === 'glass' && parts.has('stock') && !vinyl) continue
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
  assemble(rearWing, spoiler(aero, modelId, detailed), true)
  assemble(hover ? cabin : car, frame.body)
  car.userData.cabin = cabin
  car.userData.wheels = wheels
  car.userData.rideHeight = lift
  if (detailed)
    for (const { sign, x, z, r, depth } of frame.layout) {
      const single = trike && z > 0
      const mesh = new THREE.Mesh(rim(rimGeometry(modelId, single, wheelStyle)), wheelMaterial(trim, texture))
      mesh.scale.set((sign * depth) / (single ? 0.62 : 0.31), r / radius, (sign * r) / radius)
      mesh.position.set(x, r, z)
      mesh.rotation.order = 'YXZ'
      if (single) {
        const inside = new THREE.Mesh(mesh.geometry, mesh.material)
        inside.position.x = -0.62
        inside.scale.x = inside.scale.z = -1
        mesh.add(inside)
      }
      if (frame.tread) mesh.add(new THREE.Mesh(frame.tread, trim))
      wheels.push(mesh)
      car.add(mesh)
    }
  const sticker = addMarkings(
    car,
    chassis,
    modelId,
    cabin,
    tail,
    livery,
    decal,
    data.body.get('paint'),
    detailed
  )
  if (chassis === 'lift' || chassis === 'six') car.userData.shadow.scale.y = 3.37
  if (hover) {
    const ground = reflectedLight()
    // Parent it to the road shadow so ramps and jumps move both together.
    ground.scale.set(4.57 / 5.79, 3.8 / 2.93, 1)
    ground.position.set(0, 0, 0.005)
    car.userData.shadow.add(ground)
  }
  const brakeGlow = makeGlow()
  const nozzle = outlet[modelId]
  const exhaust = afterburner(nozzle)
  tail.add(brakeGlow, exhaust)
  const spill = makeSpill(car.userData.shadow, tail, nozzle)
  car.add(spill)
  let phase = 0
  car.userData.setColor = hex => {
    materials.paint.color.set(hex)
    if (finish === 'pearl') materials.paint.color.lerp(new THREE.Color(0xdedcff), 0.19)
  }
  car.userData.update = (dt, speed, steer, boosting, braking) => {
    if (!car.userData.chassis)
      for (const wheel of wheels) {
        wheel.rotation.x -= (speed * dt) / wheel.position.y
        if (wheel.position.z < 0) wheel.rotation.y = -steer * 0.23
      }
    lamp.color.setHex(braking ? 0xff8269 : 0xff1d2a)
    brakeGlow.material.opacity = braking ? 0.83 : 0.24
    phase += dt * 39
    if (hover) cabin.position.y = lift + 0.034 * Math.sin(phase * 0.095)
    spill.userData.update(dt, speed, boosting, car.userData.roadPitch == null ? car.rotation.z : 0, phase)
    fire(exhaust, boosting, phase, speed)
  }
  let disposed = false
  car.userData.dispose = () => {
    if (disposed) return
    disposed = true
    uprights?.dispose()
    for (const geometry of finishes.values()) geometry.dispose()
    if (accent !== 'factory') vinyl.dispose()
    if (livery !== 'stock') wraps.release(livery)
    if (sticker !== 'none') decals.release(sticker)
    materials.paint.dispose()
    lamp.dispose()
    brakeGlow.material.dispose()
    spill.userData.dispose()
  }
  return car
}
