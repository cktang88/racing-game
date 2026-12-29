import { finishBuild } from './build-steps.js'
import { courseKit } from './course-kit.js'
import * as T from 'three'
import { raceColours } from './festival.js'
import { prints, uv, panel } from './trackside-print.js'

const { sin, cos, sqrt, PI } = Math
const bands = panel(2)
const plain = uv(7, 0.078, 0.08)
const v = p => new T.Vector3(...p)
const white = 0xffffff
const charcoal = 0x182331
const aluminium = 0xc4d2d6
const colours = new Map()
const shade = c => {
  if (c.isColor) return c
  if (!colours.has(c)) colours.set(c, new T.Color(c))
  return colours.get(c)
}

// Local metres. The front rail is at z = 0. Positive z points at the racers.
// Every gallery has one rigid structure and one continuous crowd mesh. Two
// independent pairs of relative pose channels animate every arm and pennant.
function section(moving = false) {
  const xyz = [],
    rgb = [],
    st = [],
    index = []
  const poses = moving ? [[], [], [], []] : []
  let tint = 1
  function vertex(p, c, ao = 1, tex = plain) {
    const offset = xyz.length / 3
    const color = shade(c),
      k = ao * tint
    xyz.push(p[0], p[1], p[2])
    rgb.push(k * color.r, k * color.g, k * color.b)
    st.push(tex[0], tex[1])
    for (let i = 0; i < poses.length; i++) {
      const delta = p[3 + i]
      if (delta) poses[i].push(delta[0], delta[1], delta[2])
      else poses[i].push(0, 0, 0)
    }
    return offset
  }
  function face(points, c, ao = 1, tex = null) {
    const first = xyz.length / 3
    for (let i = 0; i < points.length; i++) {
      const n = vertex(
        points[i],
        c,
        Array.isArray(ao) ? ao[i] : ao,
        tex ? [tex[2 * i], tex[2 * i + 1]] : plain
      )
      if (i >= 2) index.push(first, n - 1, n)
    }
  }
  function strip(a, b) {
    for (let i = 1; i < a.length; i++) index.push(a[i - 1], a[i], b[i], a[i - 1], b[i], b[i - 1])
  }
  function block(x, y, z, w, h, d, c, ao = 0.65) {
    function level(k) {
      return [
        [x - w / 2, y + k, z - d / 2],
        [x + w / 2, y + k, z - d / 2],
        [x + w / 2, y + k, z + d / 2],
        [x - w / 2, y + k, z + d / 2]
      ]
    }
    const a = level(-h / 2),
      b = level(h / 2)
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      face([a[j], a[i], b[i], b[j]], c, [ao, ao, 1, 1], bands)
    }
    face([b[3], b[2], b[1], b[0]], c, 1, bands)
    face(a, c, ao * 0.58, bands)
  }
  function tube(a, b, r, c, sides = 5) {
    const axis = v(b).sub(v(a)).normalize()
    const u = new T.Vector3(0, Math.abs(axis.y) > 0.9 ? 0 : 1, Math.abs(axis.y) > 0.9 ? 1 : 0)
      .cross(axis)
      .normalize()
    const w = new T.Vector3().crossVectors(axis, u)
    const rings = [a, b].map((p, j) => {
      const verts = []
      for (let i = 0; i < sides; i++) {
        const angle = (i * 2 * PI) / sides
        const q = v(p)
          .addScaledVector(u, r * cos(angle))
          .addScaledVector(w, r * sin(angle))
          .toArray()
        verts.push(vertex(q.concat(p.slice(3)), c, j ? 1 : 0.72))
      }
      verts.push(verts[0])
      return verts
    })
    strip(...rings)
  }
  function attach(root, name, mat) {
    const g = new T.BufferGeometry()
    const attr = a => new T.Float32BufferAttribute(a, 3)
    g.setAttribute('position', attr(xyz))
    g.setAttribute('color', attr(rgb))
    g.setAttribute('uv', new T.Float32BufferAttribute(st, 2))
    g.setIndex(index)
    if (!mat.isMeshBasicMaterial) g.computeVertexNormals()
    if (moving) {
      g.morphTargetsRelative = true
      g.morphAttributes.position = poses.map(attr)
    }
    g.computeBoundingBox()
    g.computeBoundingSphere()
    const mesh = new T.Mesh(g, mat)
    mesh.name = name
    mesh.receiveShadow = !mat.isMeshBasicMaterial
    root.add(mesh)
    return mesh
  }
  return { vertex, face, block, strip, tube, attach, tint: value => (tint = value) }
}

const skin = [0xf3c59f, 0x915035, 0xdf9d70, 0xffd8b7, 0x714332, 0xc17b59]
const hair = [0x251b1e, 0x38232a, 0xb17137, 0x131421, 0xe9bf75, 0x69291c, 0x766350]
const jeans = [0x162639, 0x302535, 0x315471, 0x574e46]

function spectator(mesh, rand, x, floor, z, night, team, prop, role, side, front, previous) {
  const { face, strip, vertex, tube } = mesh
  const pick = list => list[Math.floor(rand() * list.length)]
  const small = rand() < 0.44
  const tall = (small ? 0.893 : 0.95) + rand() * 0.129
  const wide = (small ? 0.826 : 0.943) + rand() * 0.164
  const turn = side * (rand() * 0.842 - 0.13),
    c = cos(turn),
    s = sin(turn)
  const headTurn = turn - 0.225 + rand() * 0.45
  const filming = !prop && role === 0,
    clapping = !prop && role === 1,
    resting = !prop && role === 2
  const printed = rand() > 0.3
  const shirt = pick(team),
    pants = pick(jeans),
    faceTone = pick(skin),
    locks = pick(hair)
  const hat = rand() < 0.357
  const phase = rand() * PI * 2,
    pair = rand() < 0.53 ? 3 : 5
  const profile = sin(x * 47 + z * 7),
    torso = profile > 0.21 ? 4 : 7
  const bounce = 0.005 + rand() * (filming ? 0.005 : resting ? 0.012 : 0.036)
  const sway = (rand() - 0.5) * (filming ? 0.017 : 0.092)
  const half = 0.185 * wide
  const shift = (rand() - 0.5) * 0.173,
    lean = (rand() - 0.24) * 0.091
  function point(px, py, pz, boneY = 0, boneX = 0, boneZ = 0, lag = 0, angle = turn) {
    const k = Math.min(1, py * py * 0.61)
    const q = [
      x + cos(angle) * px + sin(angle) * pz + shift * k,
      floor + py * tall,
      z + cos(angle) * pz - sin(angle) * px + lean * k
    ]
    const dx = sway * k + c * boneX + s * boneZ,
      dy = bounce * k + boneY,
      dz = c * boneZ - s * boneX
    const a = cos(phase + lag),
      b = sin(phase + lag)
    q[pair] = [dx * a, dy * a, dz * a]
    q[pair + 1] = [dx * b, dy * b, dz * b]
    return q
  }
  // Local cross-sections of garments and skin. The seam of a printed
  // island gets its own copy of the UV, located behind the wearer.
  function loft(rings, sides, color, tile, angle = turn) {
    let prev
    for (const [y, w, d, ao, dx = 0, dz = 0, v = 0, tilt = 0] of rings) {
      const row = []
      for (let i = 0; i < sides + (tile ? 1 : 0); i++) {
        const a = (i * 2 * PI) / sides - PI
        row.push(
          vertex(
            point(dx + w * sin(a), y + tilt * cos(a), dz + d * cos(a), 0, 0, 0, 0, angle),
            color,
            ao,
            tile ? uv(tile, i / sides, v) : plain
          )
        )
      }
      if (!tile) row.push(row[0])
      if (prev) strip(prev, row)
      prev = row
    }
  }
  for (const sign of [-1, 1]) {
    const stride = sign * (0.095 + rand() * 0.024),
      step = sign * (0.016 + rand() * 0.078)
    loft(
      [
        [0, 0.074, 0.121, 0.26, stride * 1.34, step + 0.047],
        [0.46, 0.076, 0.094, 0.56, stride, step],
        [0.9, 0.096, 0.098, 0.65, stride * 0.81]
      ],
      front ? 4 : 3,
      pants
    )
  }
  loft(
    [
      [0.851, 0.237 * wide, 0.166, 0.47, 0, 0, 1],
      [1.105, (small ? 0.164 : 0.193) * wide, 0.119, 0.73, 0, 0, 0.71],
      [1.38, half + 0.047, 0.136, 0.98, 0, 0.012, 0.26],
      [1.47, half + 0.009, 0.103, 1, 0, 0, 0.078],
      [1.503, 0.087, 0.074, 0.8, 0, 0.015, 0]
    ],
    front ? 6 : 5,
    shirt,
    printed ? torso : null
  )
  loft(
    [
      [1.469, 0.065, 0.056, 0.48, 0, 0.011],
      [1.584, 0.053, 0.056, 0.58, 0, 0.024]
    ],
    4,
    faceTone
  )
  let cap = hat ? pick(team) : locks
  if (previous.cap === cap)
    cap = hat ? (cap === team[0] ? team[1] : team[0]) : hair[(hair.indexOf(locks) + 3) % hair.length]
  previous.cap = cap
  const base = hat ? 1.681 : 1.663,
    tilt = hat ? 0.013 : 0.041
  const temple = [base, 0.094, 0.112, 0.87, 0, 0.023, 0.184, tilt]
  const round = front ? 8 : 6
  const shades = rand() < (night ? 0.161 : 0.385) && !previous.shades
  previous.shades = shades
  loft(
    [[1.525, 0.048, 0.067, 0.65, 0, 0.059, 1], [1.604, 0.089, 0.107, 1, 0, 0.031, 0.642], temple],
    round,
    faceTone,
    shades ? 6 : 5,
    headTurn
  )
  const full = small && rand() < 0.83
  loft(
    [
      temple,
      [1.715, 0.102, 0.114, 0.87, 0, 0.021, 0.563, 0.016],
      [hat ? 1.765 : 1.764 + 0.021 * profile, 0.086, 0.094, 1, hat ? 0 : profile * 0.031, 0.012, 0.227],
      [hat ? 1.789 : 1.788 + 0.027 * profile, 0.004, 0.005, 1, hat ? 0 : profile * 0.067, 0.012, 0.007]
    ],
    round,
    cap,
    2,
    headTurn
  )
  if (hat) {
    const brim = (u, v, y) => point(u, y, v, 0, 0, 0, 0, headTurn)
    face(
      [
        brim(-0.081, 0.074, 1.699),
        brim(-0.067, 0.185, 1.687),
        brim(0.067, 0.185, 1.687),
        brim(0.081, 0.074, 1.699)
      ],
      cap,
      [0.66, 1, 1, 0.66]
    )
  } else if (full) {
    loft(
      [
        [1.391, 0.088, 0.053, 0.54, 0, -0.134],
        [1.503, 0.123, 0.088, 0.73, 0, -0.095],
        [1.682, 0.093, 0.074, 1, 0, -0.039]
      ],
      6,
      locks,
      null,
      headTurn
    )
  }
  if (front) {
    const nose = (u, y, d) => point(u, y, d, 0, 0, 0, 0, headTurn)
    const tip = nose(0, 1.62, 0.162)
    for (const side of [-1, 1])
      face([nose(0, 1.655, 0.13), nose(0.018 * side, 1.608, 0.133), tip], faceTone, [0.95, 0.72, 0.98])
    for (const side of [-1, 1]) {
      face(
        [
          nose(side * 0.083, 1.588, 0.011),
          nose(side * 0.097, 1.609, 0.029),
          nose(side * 0.099, 1.633, 0.018),
          nose(side * 0.085, 1.647, 0.005)
        ],
        faceTone,
        [0.68, 0.73, 0.88, 0.96]
      )
    }
    if (!hat && !full && profile > 0.51)
      loft(
        [
          [1.727, 0.041, 0.046, 0.72, 0, -0.073],
          [1.795, 0.058, 0.053, 0.82, 0, -0.096],
          [1.841, 0.008, 0.009, 0.97, 0, -0.089]
        ],
        5,
        locks,
        null,
        headTurn
      )
  }
  const active = rand() < 0.5 ? 1 : -1
  const both = rand() < 0.37
  for (const sign of [-1, 1]) {
    const raised = !resting && (sign === active || both)
    const high = raised && ((prop && sign === active) || rand() < 0.621)
    const reach = rand(),
      held = filming || clapping
    const ex = half + 0.038 + 0.058 * reach
    const ey = held ? 1.234 : high ? 1.591 + 0.103 * reach : raised ? 1.409 + 0.151 * reach : 1.151
    const ez = held ? 0.197 : high ? 0.23 - 0.109 * reach : raised ? 0.282 : 0.026 + 0.066 * reach
    const wx = filming
      ? 0.105
      : clapping
        ? 0.081
        : high
          ? ex - 0.111 + 0.094 * reach
          : raised
            ? half - 0.098 + 0.1 * reach
            : half * 0.488
    const wy = filming
      ? 1.504
      : clapping
        ? 1.336
        : high
          ? ey + 0.274
          : raised
            ? ey + 0.23
            : 1.041 + 0.23 * reach
    const wz = filming ? 0.332 : clapping ? 0.336 : high ? 0.235 - 0.106 * reach : raised ? 0.346 : 0.322
    const lag = held ? 0 : sign === active ? 0.1 : 0.61
    const pump = filming ? 0.003 : clapping ? 0.019 : high ? 0.049 : raised ? 0.078 : 0.011
    const wave = filming ? 0 : clapping ? 0.028 : high ? 0.073 : raised ? 0.047 : 0.018
    const forward = held ? 0.001 : high ? -0.063 : raised ? -0.024 : -0.008
    const elbow = [ex, ey, ez, pump, sign * wave * 0.33, held ? 0.001 : high ? -0.049 : 0.003, lag]
    const wrist = [wx, wy, wz, pump * 1.19, wave * sign, forward, lag]
    const shoulder = [half - 0.038, 1.417, 0, 0, 0, 0, lag]
    const bicep = shoulder.map((n, i) => n + (elbow[i] - n) * 0.551)
    const center = ([u, y, v, by, bx, bz, delay]) => point(sign * u, y, v, by, bx, bz, delay)
    const fist = wrist.slice()
    fist[1] += held ? 0.091 : raised ? 0.095 : 0.026
    fist[2] += held ? 0.016 : raised ? 0.021 : 0.072
    const tip = fist.slice()
    tip[1] += held ? 0.026 : raised ? 0.031 : 0.021
    tip[2] += held ? 0.009 : raised ? 0.011 : 0.026
    const arm = [shoulder, bicep, elbow, wrist, fist, tip].map(center)
    const n = front ? 5 : 4
    let prev
    for (let j = 0; j < arm.length; j++) {
      const a = arm[j],
        r = [0.096, 0.082, 0.058, 0.04, 0.057, 0.029][j]
      const direction = v(arm[Math.min(j + 1, arm.length - 1)])
        .sub(v(arm[Math.max(j - 1, 0)]))
        .normalize()
      const radial = new T.Vector3(c, 0, -s).cross(direction).normalize()
      const tangent = new T.Vector3().crossVectors(direction, radial)
      const row = [],
        tipRing = []
      const sleeve = []
      for (let i = 0; i < n; i++) {
        const isHand = j > 3
        const co = r * cos((i * 2 * PI) / n + 0.6) * (isHand ? 0.801 : 1),
          si = r * sin((i * 2 * PI) / n + 0.6) * (isHand ? 1.057 : 1)
        const p = [
          a[0] + radial.x * co + tangent.x * si,
          a[1] + radial.y * co + tangent.y * si,
          a[2] + radial.z * co + tangent.z * si,
          a[3],
          a[4],
          a[5],
          a[6]
        ]
        if (j === arm.length - 1) tipRing.push(p)
        row.push(vertex(p, j === 0 ? shirt : faceTone, [0.78, 0.64, 0.91, 0.94, 1, 0.97][j]))
        if (j === 1) sleeve.push(vertex(p, shirt, 0.92))
      }
      row.push(row[0])
      if (j === 1) {
        sleeve.push(sleeve[0])
        strip(prev, sleeve)
      } else if (prev) strip(prev, row)
      if (j === arm.length - 1) face(tipRing, faceTone, 0.92)
      prev = row
    }
    if (front) {
      const thumb = (du, h, d) =>
        point(
          sign * (wx + du),
          wy + (held || raised ? h : d),
          wz + (held || raised ? d : h),
          pump * 1.19,
          wave * sign,
          forward,
          lag
        )
      const base = thumb(-0.017, 0.015, 0.014),
        ridge = thumb(-0.062, 0.046, 0.033),
        nail = thumb(-0.041, 0.089, 0.037)
      face([base, ridge, nail, thumb(0.005, 0.075, 0.041)], faceTone, [0.64, 0.78, 1, 0.74])
      face([ridge, nail, thumb(-0.023, 0.076, 0.001), thumb(-0.014, 0.018, 0.009)], faceTone, 0.79)
    }
    if (front && sign === active && raised) {
      const band = k =>
        point(
          sign * (wx + k * (ex - wx)),
          wy + k * (ey - wy),
          wz + k * (ez - wz),
          pump * 1.19,
          wave * sign,
          forward,
          lag
        )
      tube(band(0.081), band(0.182), 0.052, active === -1 ? team[1] : white, 5)
    }
    if (filming && sign === 1) {
      const corner = (u, y, z) => point(u, y, z, pump * 1.19, 0, 0.001)
      face(
        [
          corner(-0.092, 1.544, 0.385),
          corner(0.092, 1.544, 0.385),
          corner(0.092, 1.629, 0.385),
          corner(-0.092, 1.629, 0.385)
        ],
        charcoal
      )
      face(
        [
          corner(0.052, 1.599, 0.388),
          corner(0.074, 1.599, 0.388),
          corner(0.074, 1.619, 0.388),
          corner(0.052, 1.619, 0.388)
        ],
        aluminium
      )
    }
    if (prop && sign === active) {
      function pennant(u, y, d = 0) {
        return point(
          sign * (wx - u),
          wy + y,
          wz + d,
          pump * 1.19,
          sign * (wave + 0.15 * y),
          forward + 0.071 * u * sin(phase + u * 14),
          lag
        )
      }
      if (night) {
        const glow = shade(pick([team[0], team[1]]))
          .clone()
          .multiplyScalar(5.3)
        tube(pennant(0, 0.089), pennant(0, 0.477), 0.027, glow)
      } else {
        tube(pennant(0, -0.018), pennant(0, 0.62), 0.013, charcoal, 4)
        const flag = rand() < 0.41 ? white : pick(team)
        for (let k = 0; k < 4; k++) {
          const f = (j, h) => pennant(j * 0.118, h - j * 0.016, 0.048 * sin(phase + 2 * j))
          face(
            [f(k, 0.343), f(k + 1, 0.343), f(k + 1, 0.611), f(k, 0.611)],
            flag,
            [0.78, 0.8, 1, 1],
            flag === white ? panel(3, k / 4, 0, 0.25, 1) : null
          )
        }
      }
    }
  }
}

// Timber decks stand on the desert soil. Cantilevered marine trusses tie
// the night galleries to the outside web of the bridge, below the railing.
function deck(frame, lights, base, night, desert, team, pier) {
  const { face, block, tube } = frame
  const [primary, contrast] = team
  const rail = desert ? 0x534337 : night ? 0x8793ac : aluminium
  const floor = desert ? 0x874624 : night ? 0x38314a : 0x938170
  const riser = desert ? 0x713821 : night ? 0x302f48 : 0x134766
  for (const y of [0, 1]) {
    block(0, base + 0.61 * y - 0.077, -0.69 - 1.42 * y, 12.08, 0.154, 1.42, floor)
    block(0, base + 0.61 * y - 0.315, -0.052 - 1.42 * y, 12.08, 0.472, 0.086, riser)
  }
  for (const x of [-5.31, -2.11, 2.11, 5.31]) {
    if (pier) {
      const shaft = 12.61
      block(x, -shaft * 0.5, -1.24, 0.59, shaft, 1.02, 0x788e9d)
      block(x, -0.36, -1.24, 0.86, 0.613, 2.93, rail)
      for (const sign of [-1, 1]) tube([x, -1.73, -1.24], [x, -0.48, -1.24 + 1.2 * sign], 0.136, rail, 4)
    } else if (night) {
      block(x, -0.76, -0.18, 0.214, 0.27, 5.56, rail)
      tube([x, -2.31, 2.23], [x, -0.843, -2.61], 0.11, rail, 4)
      tube([x, -2.31, 2.23], [x, -0.843, 2.23], 0.15, charcoal, 4)
      tube([x, -2.31, 2.23], [x, -0.843, 3.22], 0.103, charcoal, 4)
    }
    for (const j of [0, 1]) {
      const z = -0.11 - 2.56 * j
      const foot = pier ? -0.47 : night ? -0.88 : desert ? -1.81 : -0.52
      const top = base + 0.61 * j - 0.02
      block(x, (top + foot) * 0.5, z, 0.175, top - foot, 0.184, riser)
    }
    tube([x, base - 0.266, -1.4], [x, base + 0.394, -2.66], 0.087, rail, 4)
    tube([x, base - 0.21, -2.66], [x, base - 0.21, -0.13], 0.07, rail, 4)
  }

  // Hand rails and the two half-storey flights on the outward ends.
  for (const sign of [-1, 1]) {
    const x = sign * 5.97
    for (const d of [0, 1]) {
      const y = base + d * 0.61,
        z = d * -2.852
      tube([x, y - 0.13, z], [x, y + 1.075, z], 0.049, rail)
      for (const h of [0.49, 1.065]) tube([x, y + h, z], [x, base + h + 0.305, -1.426], 0.033, rail, 4)
    }
    block(x, base + 0.5, -1.426, 0.082, 1.8, 0.094, rail)
    for (let i = 1; i < 4; i++)
      block(sign * 5.56, base + i * 0.153 - 0.078, -0.762 - 0.19 * i, 0.8, 0.156, 0.193, floor)
  }
  for (const j of [0, 1]) {
    const y = base + j * 0.61,
      z = -2.832 * j
    for (const h of [0.37, 1.016]) tube([-6.02, y + h, z], [6.02, y + h, z], 0.038, rail)
    for (const x of [-4, -2, 0, 2, 4]) tube([x, y, z], [x, y + 1.045, z], 0.033, rail, 4)
  }

  // Three independently hemmed cloth banners stand forward of the
  // railing. Slight folds keep the prints legible from a grazing angle.
  for (const start of [-5.95, -1.965, 2.02]) {
    for (let i = 0; i < 8; i++) {
      const fold = (j, y) => [
        start + 0.491 * j,
        base + y - 0.022 * sin((PI * j) / 4) ** 2,
        0.093 + 0.042 * sin(j * 2.73 + y * 3)
      ]
      face(
        [fold(i, -0.04), fold(i + 1, -0.04), fold(i + 1, 0.939), fold(i, 0.939)],
        white,
        [0.79, 0.79, 1, 1],
        panel(start === -1.965 ? 0 : 1, i / 8, 0, 0.125, 1)
      )
    }
    for (const x of [start + 0.04, start + 3.872]) {
      tube([x, base + 0.907, 0.115], [x, base + 1.033, 0], 0.014, rail, 4)
    }
    if (night) lights.block(start + 1.961, base - 0.117, 0.064, 3.91, 0.067, 0.07, primary)
  }
  block(0, base - 0.145, -0.024, 12.08, 0.093, 0.116, night ? contrast : primary)
  if (night) lights.block(0, base + 1.064, 0.006, 12, 0.028, 0.038, contrast)
}

function roof(frame, lights, base, night, desert, team) {
  const { face, tube } = frame
  const [primary, contrast] = team
  const spine = desert ? 0x4c3625 : night ? 0x696d90 : aluminium
  const canvas = desert ? 0xd59d5a : night ? 0x46456e : 0xfff1d2
  const back = -2.896
  const count = night ? 4 : desert ? 2 : 3
  const length = 12.46 / count
  function edge(s, d) {
    const t = s * PI * count
    const dip = sin(t) ** 2
    const slope = desert ? 0.37 * sin(s * PI) : 0
    const y = night
      ? 3.864 + 0.31 * (d - 0.5) + 0.238 * (1 - dip)
      : desert
        ? 3.814 + 0.43 * d - 0.23 * dip + slope
        : 3.96 + 0.58 * d - 0.54 * dip
    return [12.46 * s - 6.23, base + y, back + d * (3.138 - 0.147 * dip)]
  }
  const post = s => {
    const m = edge(s, 0)
    return [m[0] * 0.95, base + 0.543, -2.75]
  }
  const atHeight = (s, h) => {
    const a = post(s),
      b = edge(s, 0)
    return a.map((value, i) => value + ((b[i] - value) * (base + h - a[1])) / (b[1] - a[1]))
  }
  for (let i = 0; i <= count; i++) {
    const s = i / count
    const m = edge(s, 0),
      n = edge(s, 1)
    const leg = post(s)
    tube(leg, m, 0.079, spine)
    tube(m, n, 0.079, spine)
    tube(atHeight(s, 2.42), edge(s, 0.73), 0.045, spine)
    if (!night) {
      const tip = [m[0], m[1] + 0.45, back]
      tube(m, tip, 0.04, aluminium)
      tube(tip, n, 0.014, spine, 4)
    } else {
      lights.tube(
        [leg[0], leg[1] + 0.17, leg[2] + 0.076],
        [m[0], m[1] - 0.13, back + 0.06],
        0.034,
        contrast,
        4
      )
    }
  }
  for (let i = 0; i < count; i++) {
    const start = i * length - 6.23
    const n = night ? 4 : desert ? 9 : 10
    for (let j = 0; j < n; j++) {
      const s = (i + j / n) / count,
        t = (i + (j + 1) / n) / count
      const a = edge(s, 0),
        b = edge(t, 0),
        c = edge(t, 1),
        d = edge(s, 1)
      const trim = (p, h) => [p[0], p[1] - h, p[2]]
      const stripe = desert ? j === 4 : night ? j === 0 || j === n - 1 : j < 2 || j >= n - 2
      face([a, b, c, d], stripe ? (night ? charcoal : contrast) : canvas, [0.61, 0.61, 1, 1], bands)
      const valance = night ? 0.238 : desert ? 0.12 : 0.19
      face([trim(d, valance), trim(c, valance), c, d], stripe ? primary : canvas, [0.63, 0.63, 1, 1], bands)
      if (night)
        lights.face(
          [trim(d, 0.18), trim(c, 0.18), trim(c, 0.111), trim(d, 0.111)].map(([x, y, z]) => [
            x,
            y,
            z + 0.015
          ]),
          i % 2 ? primary : contrast
        )
      else if (j % 2 === 1) {
        const pennant = [
          (c[0] + d[0]) / 2,
          (c[1] + d[1]) / 2 - valance - (desert ? 0.315 : 0.19),
          (c[2] + d[2]) / 2 + 0.074
        ]
        face([trim(d, valance), trim(c, valance), pennant], desert ? contrast : primary, 0.92)
      }
    }
    tube(atHeight(i / count, 1.853), atHeight((i + 1) / count, 1.853), 0.039, spine, 4)
    if (night)
      lights.block(
        (start + length * 0.5) * 0.99,
        base + 3.258,
        back + 0.031,
        length * 0.99,
        0.068,
        0.033,
        primary
      )
  }
}

function* pavilion(parent, track, station, side, index, materials) {
  const night = track.id === 'nami',
    desert = courseKit(track.id) === 'caldera'
  const pier = night && station > 0
  const base = pier ? 1.214 : night ? 0.862 : desert ? 1.18 : 0.683
  const gallery = new T.Group()
  gallery.name = 'Race gallery ' + station
  const p = track.sample(station, side * (pier ? 13.92 : 11.72))
  gallery.position.set(p.x, p.y, p.z)
  gallery.rotation.y = -p.heading - (side * PI) / 2
  parent.add(gallery)
  const frame = section(),
    crowd = section(true),
    lights = section()
  const { red, cool } = raceColours(track.id)
  const team = index ? [cool, red] : [red, cool]
  lights.tint(2.15)
  deck(frame, lights, base, night, desert, team, pier)
  yield
  roof(frame, lights, base, night, desert, team)
  yield
  let seed = 17182 + Math.round((station + 34) * 647)
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let j = 0; j < 2; j++) {
    const count = 12 - j
    const previous = {}
    crowd.tint((night ? 1.4 : 1) * (0.98 - j * 0.18))
    for (let i = 0; i < count; i++) {
      if (i && i % 3 === 0) yield
      const x = (i - (count - 1) / 2) * 0.849 + 0.097 * (rand() - 0.5)
      const z = -0.66 - j * 1.258 + 0.27 * (rand() - 0.5)
      const colors = [
        ...team,
        team[1 - j],
        white,
        0xf7e1b3,
        night ? 0x98acff : 0x2b679a,
        desert ? 0x8f3421 : 0x243047
      ]
      spectator(
        crowd,
        rand,
        x,
        base + j * 0.61,
        z,
        night,
        colors,
        (i * 5 + j + index) % 7 < 2,
        (3 * i + index + j) % 7,
        side,
        j === 0,
        previous
      )
    }
  }
  yield
  const house = frame.attach(gallery, 'Race deck', materials[0])
  house.castShadow = !night
  if (night) lights.attach(gallery, 'Neon canopy', materials[2])
  const fans = crowd.attach(gallery, 'Cheering section', materials[1])
  gallery.updateMatrixWorld(true)
  const box = new T.Box3().setFromObject(gallery).expandByScalar(0.33)
  return { gallery, box, fans, house }
}

// The 12.46 m canopies need a clear bay behind the rails. Keep the
// front rows between the grid flags and clear of the Via market stalls.
const stands = {
  vale: [
    [43, 1],
    [4000, -1]
  ],
  spire: [
    [45, -1],
    [3765, 1]
  ],
  delta: [
    [3418, 1],
    [5544, -1]
  ],
  lido: [
    [24.5, -1],
    [-35, -1]
  ],
  caldera: [
    [65, -1],
    [43, 1]
  ],
  nami: [
    [40, -1],
    [-35, 1]
  ]
}

export function addFans(group, track) {
  return finishBuild(addFanSteps(group, track))
}

export function* addFanSteps(group, track) {
  const map = prints(track)
  const spec = { map, vertexColors: true, side: T.DoubleSide }
  const materials = [
    new T.MeshStandardMaterial({ ...spec, roughness: 0.67, metalness: 0.18 }),
    new T.MeshStandardMaterial({ ...spec, roughness: 0.85 }),
    track.id === 'nami' && new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
  ]
  const galleries = []
  for (const [i, [s, side]] of stands[track.id].entries()) {
    yield
    galleries.push(yield* pavilion(group, track, s, side, i, materials))
  }
  const frustum = new T.Frustum(),
    matrix = new T.Matrix4()
  return function animate(time, camera, scale, calm, sunMap = false) {
    if (!camera?.isPerspectiveCamera) return
    camera.updateMatrixWorld()
    matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    frustum.setFromProjectionMatrix(matrix, camera.coordinateSystem, camera.reversedDepth)
    const factor = scale < 0.8 ? 0.76 : 1
    for (const { gallery, box, fans, house } of galleries) {
      const d = box.distanceToPoint(camera.position)
      const seen = d < 163 * factor && frustum.intersectsBox(box)
      // Layer one keeps nearby off-screen canopies in the moving sun map.
      gallery.visible = seen || (sunMap && house.castShadow && d < 52)
      if (!gallery.visible) continue
      house.layers.set(seen ? 0 : 1)
      fans.visible = seen && d < 117 * factor
      if (!fans.visible) continue
      const pose = fans.morphTargetInfluences
      const t = calm ? 0 : time
      pose[0] = sin(6.8 * t)
      pose[1] = cos(6.8 * t)
      pose[2] = sin(9.1 * t + 0.19)
      pose[3] = cos(9.1 * t + 0.19)
    }
  }
}
