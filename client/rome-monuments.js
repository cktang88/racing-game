import * as T from 'three'
import { courseTextures, texture } from './textures.js'
import { frame, tau, randomSource } from './lido-batch.js'
import { masonry } from './lido-castello.js'
import { circusBays, terraces } from './rome-circus.js'

const { cos, sin, PI } = Math
const sides = [-1, 1]
const limestone = 0xfff5dd,
  gold = 0xffc15d,
  shade = 0x865941,
  travertine = 0xffe7bf,
  iron = 0x4a382e,
  oxblood = 0xad2420
const hues = [0xf9e3bb, 0xfdd5a5, 0xf0ccaa, 0xf5dbb1, 0xffdfb5]

// The same stone shader serves the chipped wall courses and inset
// gilded panels. One surface lookup supplies occlusion, roughness and metal.
export function romanStone(group, materials, software) {
  const loader = courseTextures(group)
  function material(name) {
    function map(kind) {
      const tex = loader.load('/rome/' + name + '-' + kind + '.webp')
      tex.wrapS = tex.wrapT = T.RepeatWrapping
      tex.anisotropy = 4
      if (kind === 'diff') tex.colorSpace = T.SRGBColorSpace
      return tex
    }
    const common = { vertexColors: true, side: T.DoubleSide, map: map('diff') }
    if (software) return new T.MeshLambertMaterial(common)
    if (name === 'lime')
      return new T.MeshStandardMaterial({
        ...common,
        normalMap: map('normal'),
        normalScale: new T.Vector2(0.52, 0.52),
        roughness: 0.96
      })
    const packed = map('orm')
    const scale = name === 'lapis' ? 0.77 : 1.14
    return new T.MeshStandardMaterial({
      ...common,
      normalMap: map('normal'),
      normalScale: new T.Vector2(scale, scale),
      aoMap: packed,
      roughnessMap: packed,
      metalnessMap: packed,
      roughness: 1,
      metalness: 1
    })
  }
  // Reuse the fine sandstone scan for carved faces. Keep the coarser
  // porous blockwork in the primary caster batch.
  materials.carving = materials.ashlar
  materials.ashlar = material('lapis')
  materials.frieze = material('acanthus')
  materials.painted = material('lime')
}

// Each strip is kept a few texels inside its row at oblique angles.
export function relief(b, points, course, repeats, hue = 0xffffff, range = 230) {
  const v = (3 - course) / 4
  b.face(points, hue, 'frieze', [0.125, v + 0.006, 0.125 + repeats / 4, v + 0.244], 0.71, 1, range)
}

function ribbon(b, f, x, y, z, w, h, course, hue = 0xffffff) {
  const a = w * Math.sign(z) * 0.5
  relief(
    b,
    [f(x - a, y, z), f(x + a, y, z), f(x + a, y + h, z), f(x - a, y + h, z)],
    course,
    Math.max(1, Math.round(w / h)),
    hue
  )
}

// Recessed head jambs follow the actual curve. Taper the hem of each
// carved return into the corners where light cannot reach.
function coffers(b, f, x, y, r, d, count, across) {
  const panels = []
  for (let i = 0; i <= count; i++) {
    const a = (i / count) * PI
    const row = []
    for (let j = 0; j <= across; j++) {
      const rim = j === 0 || j === across
      const radius = r - (rim ? 0.099 : 0.066)
      row.push([
        ...f(x + radius * cos(a), y + radius * sin(a), (j / across - 0.5) * 2 * d),
        i / 4 + 0.125,
        0.012 + (j / across) * 0.226,
        rim ? 0.91 : 0.66
      ])
    }
    panels.push(row)
  }
  b.sheet(panels, 0xdfbb93, 'frieze', 230)
}

// Standards and the carved lettering above the triumphal arch.
export function romanFabric() {
  const map = texture(1024, 1024, c => {
    c.fillStyle = '#8c1723'
    c.fillRect(0, 0, 512, 760)
    c.strokeStyle = '#efb955'
    c.fillStyle = '#f4c46c'
    for (let i = 0; i < 2; i++) {
      c.lineWidth = i ? 4 : 14
      const a = i ? 38 : 20
      c.strokeRect(a, a, 512 - 2 * a, 760 - 2 * a)
    }
    c.font = 'bold 87px Georgia,serif'
    c.textAlign = 'center'
    c.fillText('SPQR', 256, 536)
    for (let i = 0; i < 17; i++) {
      const a = (tau * i) / 17
      c.save()
      c.translate(256 + 142 * sin(a), 266 + 142 * cos(a))
      c.rotate(-a)
      for (const s of sides) {
        c.beginPath()
        c.ellipse(0, 14 * s, 22, 7, s * 0.5, 0, tau)
        c.fill()
      }
      c.restore()
    }
    for (let i = 0; i < 16; i++) {
      c.save()
      c.translate(256, 266)
      c.rotate((tau * i) / 16)
      c.beginPath()
      c.moveTo(-12, 43)
      c.lineTo(0, 113 - (i % 2) * 25)
      c.lineTo(12, 43)
      c.fill()
      c.restore()
    }
    c.beginPath()
    c.arc(256, 266, 38, 0, tau)
    c.fill()
    for (let i = 0; i < 22; i++) {
      c.save()
      c.translate(67 + 18 * i, 635)
      c.rotate(PI * 0.25)
      c.fillRect(-6, -6, 12, 12)
      c.restore()
    }
    // Light catches the warp along the hanging cloth. Keep the gold
    // border and lettering under the same folds and woven highlights.
    const thread = randomSource(4723)
    for (let i = 0; i < 512; i++) {
      const fold = sin(i * 0.071 + 0.41 * sin(i * 0.035))
      const crease = 0.12 * fold + 0.083 * sin(1.67 * i) * thread()
      c.fillStyle = crease < 0 ? 'rgba(39,10,9,' + -crease + ')' : 'rgba(255,198,141,' + crease * 0.54 + ')'
      c.fillRect(i, 0, 1, 760)
    }
    c.fillStyle = 'rgba(77,27,12,0.104)'
    for (let i = 0; i < 760; i += 3) c.fillRect(0, i, 512, 1)
    c.fillStyle = '#dbc5a3'
    c.fillRect(0, 768, 1024, 256)
    c.fillStyle = '#543a2d'
    c.font = 'bold 88px Georgia,serif'
    c.fillText('VIA  ·  IMPERIA', 512, 918)
    c.font = 'bold 24px Georgia,serif'
    c.fillText('S E N A T V S   P O P V L V S Q V E   R O M A N V S', 512, 969)
  })
  return new T.MeshLambertMaterial({ map, alphaTest: 0.37, vertexColors: true, side: T.DoubleSide })
}

function standard(b, f, x, y, z, w, h) {
  const facing = z < 0 ? -1 : 1
  b.beam(f(x - w * 0.62, y, z), f(x + w * 0.62, y, z), 0.066, 0.066, gold)
  const rows = []
  for (let i = 0; i <= 4; i++) {
    const row = []
    for (let j = 0; j <= 8; j++) {
      const u = j / 8,
        v = i / 4
      const ripple = sin(13 * u + 3 * v + x)
      row.push([
        ...f(
          x + facing * w * (u - 0.5),
          y - h * v + v * v * Math.abs(u - 0.5) * 0.32,
          z + facing * v * (0.157 + ripple * 0.157)
        ),
        0.003 + 0.491 * u,
        0.997 - 0.734 * v,
        0.84 + ripple * 0.14
      ])
    }
    rows.push(row)
  }
  b.sheet(rows, 0xffffff, 'roman')
}

// A square block, bevel and shadow line under the torus. The four sides
// share their profile but keep sharp corners and independent stone grain.
function atticBase(b, f, x, y, z, h, r) {
  const profile = [
    [-0.003, 1.54, 0.22],
    [0.014, 1.54, 0.89],
    [0.022, 1.32, 1],
    [0.026, 1.28, 0.61],
    [0.061, 1.28, 0.87],
    [0.068, 1.28, 0.42],
    [0.074, 1.42, 0.7],
    [0.083, 1.42, 1]
  ]
  for (let i = 0; i < 4; i++) {
    const rows = profile.map(([v, w, light]) =>
      sides.map(side => {
        const a = r * w * (i < 2 ? 1 : -1)
        const p = i % 2 ? f(x + a, y + v * h, z - side * a) : f(x + side * a, y + v * h, z + a)
        return [...p, x + side * r * 0.46, z + v * h * 0.21, light]
      })
    )
    b.sheet(rows, limestone, 'carving')
  }
  const edge = (u, v) => f(x + r * u, y + h * 0.083, z + r * v)
  b.face([edge(-1.42, 1.42), edge(1.42, 1.42), edge(1.42, -1.42), edge(-1.42, -1.42)], travertine, 'carving')
}

function column(b, f, yaw, x, y, z, h, r, detail = false, attic = false) {
  const column = v => f(x, y + v * h, z)
  const count = detail ? 32 : 10
  const drum = (a, c, lo, hi, colour) =>
    b.beam(column(a), column(c), r * lo, r * hi, colour, detail ? 16 : 8, 'trim')
  const cap = (alt, w, depth, col) => b.box(column(alt), r * w, h * depth, r * w, col, yaw, 'trim')
  if (attic) atticBase(b, f, x, y, z, h, r)
  else cap(0.042, 2.69, 0.084, travertine)
  drum(0.08, 0.104, 1.37, 1.19, limestone)
  drum(0.103, 0.126, 1.12, 1, attic ? 0xb49277 : shade)
  const shaft = []
  for (const [v, k, light] of [
    [0.119, 1, 0.77],
    [0.37, 0.989, 1],
    [0.865, 0.814, 0.84],
    [0.88, 0.82, 0.56]
  ]) {
    shaft.push(
      Array.from({ length: count + 1 }, (_, i) => {
        const a = (tau * i) / count
        const w = r * k * (detail && i % 2 ? 0.945 : 1)
        // Cut each fluted shaft from the interior of a single pale slab.
        // Running the wall texture over it brings mortar across the flutes.
        return [
          ...f(x + sin(a) * w, y + h * v, z + cos(a) * w),
          attic ? 0.76 + 0.113 * sin(3 * a + x + z) : (3 * i) / count,
          attic ? 0.835 + 0.052 * v : v * h * 0.22,
          light * (detail && i % 2 ? (attic ? 0.61 : 0.79) : 1)
        ]
      })
    )
  }
  b.sheet(shaft, limestone, 'carving')
  if (detail) {
    // Raised necking and the gilded leaf crown follow the entasis.
    const leaves = []
    for (const [v, radius, u] of [
      [0.898, 0.91, 0.757],
      [0.914, 1.09, 0.838],
      [0.948, 1.381, 0.99]
    ]) {
      const row = []
      for (let i = 0; i <= 24; i++) {
        const a = (i * tau) / 24
        row.push([...f(x + r * radius * sin(a), y + h * v, z + r * radius * cos(a)), i / 12, u, 0.93])
      }
      leaves.push(row)
    }
    b.sheet(leaves, 0xf6deb3, 'frieze', 230)
    drum(0.125, 0.135, 1.08, 1.023, travertine)
    drum(0.851, 0.861, 0.905, 0.93, shade)
    drum(0.86, 0.878, 0.997, 0.957, limestone)
  }
  drum(0.878, 0.899, 0.96, 0.96, travertine)
  drum(0.896, 0.947, 0.88, 1.33, limestone)
  cap(0.966, 2.7, 0.05, travertine)
  cap(0.995, 2.85, 0.02, limestone)
  if (detail)
    for (const s of sides) {
      const pt = (u, v) => f(x + s * r * u, y + v * h, z + r)
      b.beam(pt(0.34, 0.897), pt(1.03, 0.952), r * 0.114, r * 0.244, limestone, 7, 'trim', 182)
      b.beam(
        f(x + s * r, y + 0.947 * h, z + r),
        f(x + s * r, y + 0.947 * h, z + r * 1.37),
        r * 0.244,
        r * 0.185,
        travertine,
        8,
        'trim',
        182
      )
    }
}

// Depth, height above the first landing and occlusion. A wrist rests
// on the flat, while fingers curl over the bevel toward the track.
export const coping = [
  [-0.072, 0.85, 0.51],
  [-0.072, 1.022, 0.87],
  [-0.057, 1.053, 1],
  [0.0, 1.053, 1],
  [0.018, 1.025, 0.99],
  [0.049, 0.979, 0.89],
  [0.083, 0.92, 0.77],
  [0.096, 0.874, 0.68],
  [0.081, 0.813, 0.47],
  [-0.072, 0.85, 0.43]
]

// Four sails share a perimeter cable. Each panel sags between seams
// and falls away from the portico to a separate line of brass clamps.
function awning(b, f, software, bay) {
  const n = software ? 8 : 16
  const paint = ((bay + 56) / 12) % 3 ? oxblood : limestone
  const rows = []
  function at(u, v) {
    const bow = sin(PI * v)
    const sag = sin(PI * u)
    const fold = sin(4 * PI * u) ** 2
    const billow = bow * (0.92 + 0.22 * sin(bay + 7 * u))
    const slack = fold * (0.183 + 0.124 * v) + sag * (0.194 + 0.31 * v)
    return f((u * 2 - 1) * (5.87 - 0.128 * bow), 21.54 - 4.68 * v - billow - slack, -17.27 + 15 * v)
  }
  for (let j = 0; j <= 5; j++) {
    const row = []
    for (let i = 0; i <= n; i++) {
      const u = i / n,
        v = j / 5,
        seam = i % (n / 4) === 0
      const light = (seam ? 0.53 : 0.88 + 0.11 * sin(i + bay)) * (0.79 + 0.21 * sin(PI * v))
      row.push([...at(u, v), u * 3, v * 4, light])
    }
    rows.push(row)
  }
  b.sheet(rows, paint, 'canvas')
  const edging = rows
    .at(-1)
    .map(([x, y, z], i) => [x, y - 0.123 - 0.11 * sin((PI * 8 * i) / n) ** 2, z + 0.033, i / n, 1, 0.83])
  b.sheet([rows.at(-1), edging], paint === oxblood ? 0xdca454 : oxblood, 'canvas')
  for (const s of sides) {
    const top = f(s * 5.87, 25, -17.44)
    b.beam(f(s * 5.87, 14, -17.44), top, 0.15, 0.108, iron)
    b.beam(top, at(0.5 + s * 0.5, 1), 0.05, 0.05, shade)
    b.beam(top, at(0.5 + s * 0.25, 1), 0.032, 0.037, iron, 4, 'trim', 162)
    b.beam(top, f(s * 5.87, 25.39, -17.44), 0.18, 0.067, gold, 6, 'trim', 162)
  }
  for (let i = 0; i <= 4; i++) {
    const [x, y, z] = at(i / 4, 1)
    b.beam([x, y + 0.057, z], [x, y - 0.238, z], 0.091, 0.068, 0xe0ac51, 5, 'trim', 154)
  }
}

// A bowed textile velarium projects beyond the high portico. Leave gaps
// for sunlight at stair aisles and for the elevated crossing at 160 m.
function* circus(b, software) {
  const rng = randomSource(331)
  const levels = terraces(software)
  for (const { side, start: a, origin } of circusBays()) {
    const yaw = (side * PI) / 2
    const f = frame(origin, yaw)
    const box = (y, z, w, h, d, col, kind = 'ashlar') => b.box(f(0, y, z), w, h, d, col, yaw, kind)
    box(0.35, -13, 12, 6, 27, travertine)
    box(3.31, 0.52, 12, 0.56, 0.72, limestone)
    ribbon(b, f, 0, 1.99, 0.54, 12, 1.03, 2)
    for (const x of [-6, -2, 2]) {
      b.box(f(x, 1.44, 0.66), 0.59, 3.12, 0.52, travertine, yaw, 'ashlar', 167)
      b.box(f(x, 2.82, 0.66), 0.82, 0.3, 0.73, limestone, yaw, 'trim', 167)
    }
    // Fit a worn flight between each pair of seating blocks. The
    // approach and the landing share the same stone as the terrace.
    let back = 0,
      floor = 3.27
    const stairs = [[], []]
    function stair(height, depth, shade) {
      for (const [i, side] of sides.entries()) {
        stairs[i].push(
          [5.4, 6].map(x => [
            ...f(side * x, height, -depth),
            x * 0.45,
            depth * 0.49 + height * 0.39,
            shade * (x < 6 ? 0.77 : 1)
          ])
        )
      }
    }
    stair(floor, back, 0.59)
    for (const { height, depth } of levels) {
      const rise = height - floor
      const run = depth - back
      box((floor + height) / 2, -(back + depth) / 2, 10.82, rise, run, travertine)
      const steps = Math.round(rise / 0.238)
      for (let i = 1; i <= steps; i++) {
        const y = floor + rise * (i / steps)
        stair(y, back + run * ((i - 1) / steps), 0.97)
        stair(y, back + run * (i / steps), 0.62)
      }
      back = depth
      floor = height
    }
    b.face([f(-6, 3.17, -1), f(6, 3.17, -1), f(6, 12.7, -18), f(-6, 12.7, -18)], 0x916d53, 'ashlar')
    for (const [i, s] of sides.entries()) {
      b.sheet(stairs[i], 0xe2c8a1, 'ashlar', 126)
      b.face([f(6 * s, 3, -17.2), f(6 * s, 3, 0.04), f(6 * s, 13.43, -17.2)], limestone, 'ashlar')
    }
    // Low marble parapet. Its coping is at elbow height on the first
    // landing and ends flush with the stair jambs.
    box(4.314, 0.001, 10.8, 1.479, 0.13, 0xd1ad87)
    b.sheet(
      coping.map(([z, h, value]) =>
        sides.map(side => [
          ...f(side * 5.438, levels[0].height + h, z),
          side * 1.67,
          0.22 + (h - z) * 0.37,
          value
        ])
      ),
      limestone,
      'ashlar'
    )
    box(3.75, 0.118, 10.86, 0.184, 0.319, travertine)
    // A palmette band sits under the projecting capstone. The small
    // shadow line falls across the upper gold braid.
    ribbon(b, f, 0, 4.142, 0.07, 10.5, 0.86, 0, 0xf4e0bf)
    box(4.035, 0.062, 10.5, 0.118, 0.076, 0xc29b6b)
    for (const side of sides) {
      b.box(f(side * 5.29, 4.6, 0.165), 0.34, 1.44, 0.43, travertine, yaw, 'ashlar')
      b.box(f(side * 5.29, 5.31, 0.165), 0.41, 0.145, 0.42, limestone, yaw, 'ashlar')
    }
    box(8, -21.82, 12, 11, 9.8, 0xddb58c)
    box(13.58, -21.7, 12, 0.62, 10.42, limestone)
    box(16.76, -26.1, 12, 7, 0.85, 0xb67b53, 'masonry')
    for (const x of [-4, 0, 4]) column(b, f, yaw, x, 13.74, -17.65, 6.39, 0.43)
    box(20.51, -21.57, 12, 0.89, 10.19, limestone)
    box(21.14, -21.57, 12, 0.38, 10.91, 0xbf5134, 'roof')
    if (rng() > 0.2) awning(b, f, software, a)
    if ((a + 56) % 36 === 0) {
      b.beam(f(0, 0, 1), f(0, 12.34, 1), 0.134, 0.079, iron)
      b.beam(f(0, 11.7, 1), f(0, 12.76, 1), 0.31, 0.01, gold)
      standard(b, f, 0, 11.57, 1.1, 3.6, 6)
    }
    yield
  }
}

// Paired blind and open arcades wrap a real elliptical plan. Recessed
// galleries continue behind the missing high wall on the south side.
function* arena(b, software) {
  const n = 64,
    rx = 123,
    rz = 119
  const at = (a, k = 1) => [-518 + rx * sin(a) * k, 18.2, -134 + rz * cos(a) * k]
  const rng = randomSource(7107)
  for (let i = 0; i < n; i++) {
    const a = (tau * i) / n,
      c = (tau * (i + 1)) / n
    const p = at(a),
      q = at(c)
    const yaw = Math.atan2(q[2] - p[2], q[0] - p[0])
    const w = Math.hypot(q[2] - p[2], q[0] - p[0])
    const center = [(p[0] + q[0]) / 2, 18.2, (p[2] + q[2]) / 2]
    const f = frame(center, yaw)
    // At driving height the sightline grazes the wall. Keep the outer
    // ring at +1.96 m, with a thinner vault opening into the gallery.
    const { arch } = masonry(b, f(0, 0, 0.91), yaw)
    const phase = (i * 0.37) % 1
    // Keep the masonry courses level as the facade sweeps around the oval.
    const box = (x, y, z, width, h, d, paint, kind = 'ashlar', lod = 0) => {
      if (kind !== 'ashlar') return b.box(f(x, y, z), width, h, d, paint, yaw, kind, lod)
      const half = width / 2,
        depth = d / 2
      const ring = dy => [
        f(x - half, y + dy, z - depth),
        f(x + half, y + dy, z - depth),
        f(x + half, y + dy, z + depth),
        f(x - half, y + dy, z + depth)
      ]
      const lo = ring(-h / 2),
        hi = ring(h / 2)
      for (let k = 0; k < 4; k++) {
        const l = (k + 1) % 4
        b.face(
          [lo[l], lo[k], hi[k], hi[l]],
          paint,
          kind,
          [phase, (y - h / 2) * 0.22, phase + (k % 2 ? d : width) * 0.22, (y + h / 2) * 0.22],
          h > 2 ? 0.52 : 0.78,
          h > 5 ? 0.84 : 1,
          lod
        )
      }
      b.face(hi.reverse(), paint, kind, [0, 0, width * 0.22, d * 0.22], 1, 1, lod)
      b.face(lo, paint, kind, [0, 0, width * 0.22, d * 0.22], 0.53, 0.53, lod)
    }
    const levels = i < 9 || i > 35 ? 3 : 2
    box(0, -5.09, -4, w + 1, 16, 17, 0xb49a7b)
    box(0, 2.54, 4.51, w + 0.52, 0.19, 0.16, shade)
    const innerFloor = levels === 2 ? 22 : 30
    // A second, narrower arcade catches light beyond the front vault.
    // The stair flights climb on alternate bays behind the entrances.
    box(0, 2.8, -5.31, w + 0.6, 0.41, 19.62, 0xcbb492)
    if (i % 3 === 1) {
      for (let n = 0; n < 8; n++)
        box(0, 3.1 + n * 0.37, -5.4 - n * 0.87, w * 0.64, 0.62, 1.16, 0x835e47, 'ashlar', 160)
    }
    if (i % 6 === 0) {
      for (const sign of sides) {
        b.beam(f(sign * 3.3, 3, -4.8), f(sign * 3.3, 13.7, -4.8), 0.18, 0.18, iron, 6, 'trim', 162)
      }
    }
    // Pair the two sides of a pier in one block at the angular
    // bisector. This closes cracks along the inner ellipse.
    const joint = Math.atan2(rz * sin(c), rx * cos(c))
    const jointBase = at(c, 0.868)
    jointBase[1] += innerFloor * 0.5
    b.box(jointBase, w * 0.49, innerFloor, 4.55, i % 4 ? 0x714a38 : 0x583928, -joint, 'ashlar')
    // The inner arcade casts a second, offset silhouette behind the
    // stairs. Its openings stay clear all the way through the ellipse.
    for (let j = 0; j < 2; j++) {
      const top = j ? innerFloor : 14.5
      const spring = Math.min(top - 2.46, 8.26 + 12.2 * j)
      const archway = []
      for (let k = 0; k <= 7; k++) {
        const a = (k * PI) / 7
        const x = w * 0.22 * cos(a)
        const y = spring + 2.2 * sin(a)
        const stone = (y, z, light) => [...f(x, y, z), x * 0.22, (y + z) * 0.22, light]
        archway.push([stone(top, -13.99, 0.17), stone(y, -13.99, 0.35), stone(y, -17.9, 0.12)])
      }
      b.sheet(archway, 0x97654c, 'ashlar')
    }
    box(0, innerFloor, -16, w * 0.96, 0.8, 4.8, 0xe1b897)
    if (i % 6 === 0) standard(b, f, 0, 13.3, -4.79, 6.37, 6.4)
    for (let j = 0; j < levels; j++) {
      const y = 3 + j * 12.2
      const r = w * 0.341
      const rise = y + 6.48
      const paint = hues[Math.floor(rng() * hues.length)]
      arch(0, rise, y + 11.72, r, 1.05, 0.43, software ? 7 : 11, paint, false)
      // On the western bend the sun is nearly normal to these jambs.
      // A rounded lip falls rapidly into the shade of the vault.
      const pier = w * 0.5 + 0.1
      const jamb = [
        [pier, 1.96, 1],
        [r + 0.08, 1.96, 1],
        [r, 1.81, 0.56],
        [r, 1.46, 0.17],
        [r, -0.14, 0.04],
        [pier, -0.14, 0.1]
      ]
      for (const s of sides) {
        const ring = (h, value) =>
          jamb.map(([x, z, k]) => [...f(s * x, h, z), phase + (x + z) * 0.22, h * 0.22, k * value])
        b.sheet([ring(y, 0.56), ring(rise, 0.91), ring(y + 11.84, 0.68)], paint, 'ashlar')
        const x = s * (w * 0.5 + r) * 0.5
        box(x, rise, 0.91, w * 0.5 - r + 0.34, 0.44, 2.75, 0xeacaa2, 'trim')
        box(x, y + 1.01, 0.91, w * 0.5 - r + 0.34, 2.1, 2.66, 0xbc9372)
      }
      // A drip course casts a contact shadow at the head and foot of
      // the shafts. Put each architectural order on a separate band.
      box(0, y + 11.07, 2.19, w + 0.28, 0.4, 0.72, 0x97634d, 'ashlar', 162)
      box(0, y + 11.76, 2.49, w + 0.26, 0.13, 0.88, 0xf3d4a9, 'trim', 162)
      ribbon(b, f, 0, y + 11.75, 2.819, w + 0.32, 0.43, 1, 0xe0c6a4)
      if (!software) {
        for (let n = -4; n <= 4; n++)
          box((n * w) / 9, y + 11.19, 2.44, 0.75, 0.31, 0.68, travertine, 'trim', 162)
      }
      const x = w * 0.5
      // The ring of columns sits forward of the arcade piers.
      box(x, y + 2.14, 2.08, 1.95, 0.28, 1.98, limestone, 'ashlar', 162)
      box(x, y + 0.29, 2.07, 1.99, 0.45, 2.09, 0xb09676, 'ashlar', 162)
      box(x, y + 10.23, 2.16, 1.81, 0.24, 1.94, limestone, 'ashlar', 162)
      b.beam(f(x, y + 9.53, 2.11), f(x, y + 9.78, 2.11), 0.66, 0.74, shade, 12, 'trim', 162)
      b.beam(f(x, y, 2), f(x, y + 11.3, 2), 0.63, 0.5, 0xdcbea0, 14, 'carving')
      b.beam(f(x, y + 9.71, 2), f(x, y + 10.62, 2), 0.49, 0.86, 0xd6b284, 10, 'trim', 162)
      b.beam(f(x, y + 2, 2), f(x, y + 2.31, 2), 0.78, 0.63, 0xc9a67a, 10, 'trim', 162)
      box(x, y + 10.98, 2, 1.55, 0.83, 1.54, travertine, 'trim')
      box(x, y + 1.01, 2, 1.71, 2.1, 1.77, 0xddc297)
      box(0, y + 11.48, 0, w + 0.42, 0.38, 4.8, shade, 'trim')
      box(0, y + 11.95, 0, w + 0.45, 0.69, 5.57, limestone)
      box(0, y + 11.44, -8.27, w - 0.19, 0.94, 13.39, 0x6e4631)
      if (j === 1) yield
    }
    const crown = 3 + levels * 12.2
    if (levels === 3) {
      box(0, crown + 4.51, 0, w + 0.32, 9.02, 4.06, travertine)
      box(w * 0.5, crown + 4.18, 2.18, 1.67, 8.37, 0.85, limestone)
      if (i % 2 === 0) {
        box(0, crown + 4.42, 2.05, 2.62, 3.63, 0.13, iron)
        box(0, crown + 2.61, 2.16, 3.07, 0.46, 0.84, limestone)
      }
      if (i % 4 === 1) standard(b, f, 0, crown + 7.51, 2.59, 3.17, 7)
      for (const x of [-3, 0, 3]) box(x, crown + 7.1, 2.46, 0.86, 0.92, 1.21, travertine, 'ashlar', 238)
      box(0, crown + 8.58, 0, w + 0.48, 0.74, 5.1, shade, 'trim')
      box(0, crown + 9.14, 0, w + 0.59, 0.71, 5.72, limestone)
    } else {
      for (let j = 0; j < 5; j++) {
        const h = 1.3 + rng() * 3 + Math.abs(i - 22) * 0.41
        box((j - 2) * w * 0.2, crown + h * 0.5, 0, w * 0.2 + 0.09, h, 3.08, 0xc68c69, 'masonry')
      }
    }
    yield
  }
}

function* triumph(b, track) {
  const p = track.sample(2750)
  const yaw = p.heading
  const { arch, f } = masonry(b, [p.x, p.y, p.z], yaw)
  const box = (x, y, z, w, h, d, c, kind = 'ashlar') => b.box(f(x, y, z), w, h, d, c, yaw, kind)
  const r = 12.46
  arch(0, 10, 25.5, r, 5.52, 1.44, 31, limestone, true)
  coffers(b, f, 0, 10, r, 5.19, 31, 3)
  for (const d of sides) {
    ribbon(b, f, 0, 25.88, 6.75 * d, 66.8, 1.41, 2)
    ribbon(b, f, 0, 34.65, 6.36 * d, 66.8, 0.76, 0)
    for (const s of sides) {
      // Carved fan panels fill the corners above the spring line.
      for (let k = 0; k < 9; k++) {
        const a = (k - 4) * 0.16
        const tip = (angle, length) =>
          f(s * (10.7 + length * sin(angle)), 21.62 + length * cos(angle), d * 5.73)
        b.face(
          [tip(a - 0.071, 0.3), tip(a + 0.071, 0.3), tip(a + 0.068, 3.2), tip(a - 0.068, 3.2)],
          k % 2 ? 0xd59f69 : 0xffdfa2,
          'carving',
          [0, 0, 0.17, 0.62],
          0.51,
          1
        )
      }
      box(11.5 * s, 21.41, d * 5.76, 1.2, 1.7, 0.74, travertine)
      b.beam(f(10.7 * s, 21.65, d * 5.66), f(10.7 * s, 21.65, d * 6.04), 0.68, 0.51, gold, 16, 'pearl')
      ribbon(b, f, s * 23, 22.28, 5.92 * d, 10.32, 2.23, 1)
      ribbon(b, f, s * 23, 14.47, 5.64 * d, 10.22, 1.51, 0)
    }
  }
  for (const s of sides) {
    arch(s * 23, 8.44, 25.5, 5.14, 5.52, 0.97, 17, travertine, true)
    for (const [x, w] of [
      [15.16, 5.4],
      [30.58, 4.89]
    ]) {
      box(x * s, 7.71, 0, w, 35.58, 11.04, travertine)
      box(x * s, 1.13, 0, w + 0.32, 3.35, 12.33, shade)
      box(x * s, 3, 0, w + 0.67, 0.61, 12.74, limestone)
      box(x * s, 9.93, 0, w + 0.33, 0.7, 11.83, limestone)
      for (const d of sides) {
        column(b, f, yaw, x * s, 3.25, d * 6.67, 22, 1.35, true)
        box(s * x, 26.63, d * 5.92, 4.48, 2.82, 6.33, limestone)
        box(s * x, 28.51, d * 5.92, 4.88, 0.97, 6.72, travertine)
        box(s * x, 31.93, d * 5.24, 3.3, 6, 4.1, travertine)
        box(s * x, 34.94, d * 5.24, 4.05, 0.53, 4.45, limestone)
        ribbon(b, f, s * x, 29.12, d * 7.39, 2.96, 5.37, 1)
        box(s * x, 24.98, d * 6.41, 4.61, 0.29, 4.25, shade)
        for (let j = -2; j <= 2; j++) box(s * x + j * 0.8, 27.91, d * 9.15, 0.51, 0.39, 0.41, 0xe0b787)
        for (const dy of [0.23, 0.62, 2.81])
          box(s * x, dy, d * 6.18, w + 0.46, 0.18, 0.33, dy < 1 ? 0x8e6648 : limestone)
      }
    }
    for (const z of sides) {
      for (const x of [20.54, 25.48]) {
        b.beam(f(x * s, 19.62, z * 5.5), f(x * s, 19.62, z * 6.2), 2.29, 2.14, shade, 28, 'trim')
        b.beam(f(x * s, 19.62, z * 6.15), f(x * s, 19.62, z * 6.47), 2.06, 1.81, limestone, 28, 'trim')
        for (let i = 0; i < 16; i++) {
          const a = (i * tau) / 16
          b.beam(
            f(x * s, 19.62, z * 6.23),
            f(x * s + 1.79 * cos(a), 19.62 + 1.79 * sin(a), z * 6.57),
            0.31,
            0.06,
            gold
          )
        }
      }
      box(s * 23, 16.4, z * 5.83, 10.4, 0.67, 0.86, limestone)
      box(s * 23, 23.4, z * 5.67, 10.41, 2.51, 0.43, 0xc1956a)
    }
    yield
  }
  for (const [y, h, d, c] of [
    [25.6, 0.84, 13.11, shade],
    [26.62, 1.44, 13.42, travertine],
    [27.73, 0.94, 14.42, limestone],
    [31.44, 6.51, 11.77, travertine],
    [35, 0.82, 12.55, shade],
    [35.71, 0.77, 13.82, limestone]
  ])
    box(0, y, 0, 67, h, d, c)
  for (const s of sides) {
    b.face(
      [
        f(-12 * s, 28.67, 5.93 * s),
        f(12 * s, 28.67, 5.93 * s),
        f(12 * s, 34.18, 5.93 * s),
        f(-12 * s, 34.18, 5.93 * s)
      ],
      0xffffff,
      'roman',
      [0.005, 0.005, 0.995, 0.244]
    )
    for (let i = -15; i <= 15; i++) box(i * 2.12, 27.28, s * 6.88, 0.78, 0.51, 0.67, limestone, 'trim')
    for (const x of [-23, 23]) standard(b, f, x, 34.82, s * 6.4, 4.13, 6.12)
  }
}

function templeSteps(b, f, box) {
  // Continue the podium into a paved forecourt. Keep the dark contact
  // line on each riser visible from the side, below the projecting lip.
  box(0, -2.96, 41.8, 55.6, 6.04, 23.2, 0xd9be99)
  const width = 20.85
  for (let i = 0; i < 15; i++) {
    const z = 30.6 + i * 0.8
    const y = 5.115 - i * 0.337
    const step = (dy, dz) => sides.map(d => f(d * width, y + dy, z + dz))
    const [a, c] = step(-0.337, 0)
    const [l, r] = step(-0.073, 0)
    const [u, v] = step(0, 0.043)
    b.face([a, c, r, l], 0xd0ad90, 'carving', null, 0.28, 0.84)
    b.face([l, r, v, u], limestone, 'carving', null, 0.64, 1)
    const [back, edge] = step(0, i ? -0.8 : -0.03)
    b.face([u, v, edge, back], travertine, 'ashlar', null, 1, 0.4)
  }
  for (const side of sides) {
    // Sloping cheek walls terminate in square pedestals.
    const pier = (u, y, z) => f((22 + u) * side, y, z)
    for (const k of sides) {
      const x = 1.2 * k
      b.face(
        [pier(x, 0, 30.2), pier(x, 0, 43.1), pier(x, 0.83, 43.1), pier(x, 6.21, 30.2)],
        travertine,
        'ashlar',
        null,
        0.42,
        0.85
      )
      b.face(
        [pier(x, 0.77, 43.1), pier(x, 6.15, 30.2), pier(1.38 * k, 6.4, 30.2), pier(1.38 * k, 1.02, 43.1)],
        limestone,
        'carving',
        null,
        0.61,
        1
      )
    }
    b.face(
      [pier(-1.38, 1.02, 43.1), pier(1.38, 1.02, 43.1), pier(1.38, 6.4, 30.2), pier(-1.38, 6.4, 30.2)],
      limestone,
      'carving'
    )
    for (const [z, y] of [
      [30.14, 7.18],
      [43.22, 2.13]
    ]) {
      box(side * 22, y / 2, z, 2.98, y, 2.94, travertine)
      box(side * 22, y - 0.51, z, 3.1, 0.16, 3.07, 0x986e52, 'carving')
      box(side * 22, y - 0.13, z, 3.38, 0.37, 3.35, limestone, 'carving')
    }
  }
}

function* temple(b, track) {
  const p = track.sample(4100, 65)
  const yaw = p.heading + PI / 2
  const f = frame([p.x, 78, p.z], yaw)
  const box = (x, y, z, w, h, d, c, kind = 'ashlar') => b.box(f(x, y, z), w, h, d, c, yaw, kind)
  // From the opposite bank the roof used to outlast the columns. Keep a
  // simple silhouette inside the carved stone, all on one distance band.
  const skyline = 1260
  b.box(f(0, -8), 54.6, 25.6, 60.4, travertine, yaw, 'ashlar', skyline)
  b.box(f(0, 17.4, -4), 34.6, 25.5, 31.6, 0xb18362, yaw, 'ashlar', skyline)
  b.box(f(0, 31.6), 52.6, 3.7, 54.7, limestone, yaw, 'ashlar', skyline)
  function peristyle(x, z) {
    b.beam(f(x, 4.6, z), f(x, 30, z), 1.5, 1.17, limestone, 5, 'ashlar', skyline)
    column(b, f, yaw, x, 5, z, 25, 1.67, true, true)
  }
  box(0, -8, 0, 55, 24, 61, travertine)
  templeSteps(b, f, box)
  box(0, 4.51, 0, 55.6, 1.21, 61.14, limestone)
  box(0, 17.42, -4, 35, 24.82, 32, 0xcf996a, 'masonry')
  box(0, 14, 12.26, 12, 18, 0.6, iron, 'trim')
  for (const s of sides) {
    for (let j = 0; j < 8; j++) peristyle((j - 3.5) * 6.72, 25 * s)
    for (let j = -3; j <= 3; j++) peristyle(23.52 * s, j * 6.25)
    box(s * 6.5, 14.1, 12.61, 1.33, 18.21, 1, travertine)
    for (let j = 0; j < 6; j++) box(s * 2.91, 6.87 + 2.89 * j, 12.72, 5.19, 2.46, 0.37, 0x745038, 'trim')
    yield
  }
  // Bronze studs and a recessed door surround frame the portico.
  for (const side of sides) {
    for (let j = 0; j < 6; j++) {
      const y = 6.87 + 2.89 * j
      box(side * 2.91, y, 12.96, 4.39, 1.87, 0.18, 0x492517, 'trim')
      for (const sign of sides)
        b.beam(
          f(side * 2.91 + sign * 1.69, y, 13),
          f(side * 2.91 + sign * 1.69, y, 13.22),
          0.22,
          0.16,
          gold,
          9,
          'pearl'
        )
    }
    ribbon(b, f, 0, 31.41, side * 27.61, 52.8, 1.39, 0)
    for (let j = -16; j <= 16; j++) box(1.59 * j, 32.95, side * 28.09, 0.86, 0.53, 0.73, travertine, 'trim')
    const end = (z, y) => f(side * 26.57, y, z)
    relief(b, [end(-27.45, 31.42), end(27.45, 31.42), end(27.45, 32.82), end(-27.45, 32.82)], 1, 37)
  }
  box(0, 30.71, 0, 53, 1.4, 55, limestone)
  box(0, 32.11, 0, 53, 1.51, 55, 0xb88a5e)
  box(0, 33.17, 0, 54.79, 0.72, 56.21, limestone)
  for (const s of sides) {
    b.face(
      [f(-26, 33.32, 27 * s), f(26, 33.32, 27 * s), f(0, 41.8, 27 * s)],
      travertine,
      'ashlar',
      null,
      1,
      1,
      skyline
    )
    b.face(
      [f(26.2 * s, 33.35, -27), f(26.2 * s, 33.35, 27), f(0, 41.8, 27), f(0, 41.8, -27)],
      0xd76a48,
      'ashlar',
      null,
      1,
      1,
      skyline
    )
    b.face([f(-27, 33.43, 27.61 * s), f(27, 33.43, 27.61 * s), f(0, 42, 27.61 * s)], travertine, 'ashlar')
    b.face(
      [f(27.66 * s, 33.5, -28), f(27.66 * s, 33.5, 28), f(0, 42.2, 28), f(0, 42.2, -28)],
      0xd76a48,
      'roof'
    )
    for (const d of sides) b.beam(f(27.5 * d, 33.58, s * 28), f(0, 42.07, s * 28), 0.57, 0.57, limestone, 8)
    // A central solar roundel and paired wings set into the tympanum.
    const z = s * 27.94
    b.beam(f(0, 37, s * 27.5), f(0, 37, z), 3.09, 2.78, shade, 40, 'trim')
    b.beam(f(0, 37, z), f(0, 37, z + 0.41 * s), 2.66, 2.18, gold, 40, 'pearl')
    // The beam helper creates an open tube. Close it with a gilt boss,
    // radiating raised facets and alternating shadows.
    const boss = (a, r, height) => f(cos(a) * r, 37 + sin(a) * r, z + s * height)
    for (let j = 0; j < 40; j++) {
      const a = (j * tau) / 40,
        u = a + tau / 40
      b.face(
        [boss(a, 2.18, 0.41), boss(u, 2.18, 0.41), boss(u, 0.58, 0.69), boss(a, 0.58, 0.69)],
        j % 2 ? 0xf3a53e : gold,
        'pearl',
        null,
        0.84,
        1
      )
      b.face([boss(a, 0.58, 0.69), boss(u, 0.58, 0.69), boss(0, 0, 0.98)], gold, 'pearl')
    }
    for (const d of sides) {
      for (let j = 0; j < 14; j++) {
        const x = 3.2 + 1.37 * j,
          h = 5.52 - 0.36 * j
        const line = (dx, y, depth) => f(d * (x + dx), 33.91 + y, z + s * depth)
        const tail = line(0.3, 0, 0.02)
        const ridge = line(0, h, 0.39)
        b.face(
          [tail, line(1.42, 0, 0.04), line(1.47, h - 0.36, 0.19), ridge],
          j % 2 ? 0xefc496 : 0xb68c70,
          'carving',
          [0, 0, 0.31, h * 0.2],
          0.6,
          1
        )
        b.beam(tail, ridge, 0.13, 0.12, limestone, 6, 'trim')
      }
    }
    ribbon(b, f, 0, 33.48, 28.05 * s, 52, 0.68, 2)
  }
  // Approach colonnade follows the outside of the bend.
  for (let s = 3930; s < 4215; s += 9) {
    const p = track.sample(s, -21.3)
    const f = frame([p.x, p.y - 0.1, p.z], p.heading)
    b.box(f(0, -4), 5, 9, 5, travertine, p.heading, 'ashlar')
    const h = 12 + sin(s * 0.029) * 1.42
    column(b, f, p.heading, 0, 0.51, 0, h, 0.89, true, true)
    if (s + 9 < 4215) {
      const next = track.sample(s + 9, -21.3)
      b.beam(
        f(0, h + 1),
        [next.x, next.y + 13 + sin((s + 9) * 0.029) * 1.42, next.z],
        0.76,
        0.76,
        travertine,
        4,
        'ashlar'
      )
    }
    yield
  }
}

export function* monuments(b, track, software) {
  yield* circus(b, software)
  yield* spina(b)
  yield* arena(b, software)
  yield* triumph(b, track)
  yield* temple(b, track)
}

export function romanSand(group) {
  const map = courseTextures(group).load('/road/sections/arena-diff.webp')
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return new T.MeshStandardMaterial({ map, roughness: 0.97, vertexColors: true, side: T.DoubleSide })
}

function* spina(b) {
  const box = (x, y, z, w, h, d, c, kind = 'ashlar') => b.box([x, y, z], w, h, d, c, 0, kind)
  for (let z = -300; z < 60; z += 12) {
    b.face(
      [
        [12.5, 11.74, z + 12],
        [46, 11.74, z + 12],
        [46, 11.74, z],
        [12.5, 11.74, z]
      ],
      0xeeb681,
      'sand',
      [0, 0, 3.6, 1.2]
    )
    if (z < -288 || z > 24) continue
    box(17.5, 11.89, z + 6, 5.67, 1.7, 12, 0xd9b585)
    box(17.5, 12.86, z + 6, 5.88, 0.36, 12, limestone)
    box(17.5, 13.18, z + 6, 4.82, 0.28, 12, 0x4b908e, 'glass')
    for (const s of sides) {
      box(17.5 + s * 2.58, 13.51, z + 6, 0.54, 1, 12, 0xbb5e3c, 'masonry')
      box(17.5 + s * 2.58, 14.03, z + 6, 0.76, 0.35, 12, limestone)
      box(17.5 + s * 2.58, 13.68, z, 1.13, 1.55, 1.21, travertine)
      box(17.5 + s * 2.58, 14.57, z, 1.32, 0.22, 1.42, gold, 'trim')
    }
  }
  yield
  // Three turning posts at each end, with tapered gilded finials.
  for (const z of [-285, 33]) {
    box(17.5, 13.24, z, 6.03, 2.61, 6.05, limestone)
    for (let i = 0; i < 3; i++) {
      const x = 17.5 + 1.59 * sin((i * tau) / 3),
        q = z + 1.59 * cos((i * tau) / 3)
      b.beam([x, 14.46, q], [x, 21, q], 1.04, 0.28, 0xdca777, 18, 'ashlar')
      b.beam([x, 20.83, q], [x, 21.59, q], 0.44, 0.18, gold, 14, 'pearl')
    }
  }
  for (const [z, h] of [
    [-231, 29],
    [-95, 38]
  ]) {
    box(17.5, 15.26, z, 6.34, 3.81, 6.34, travertine)
    box(17.5, 17.22, z, 6.75, 0.55, 6.75, shade)
    box(17.5, 17.82, z, 5.74, 0.69, 5.74, limestone)
    for (let i = 0; i < 4; i++) {
      const f = frame([17.5, 18.1, z], (i * PI) / 2)
      b.face([f(-2.18, 0, 2.18), f(2.18, 0, 2.18), f(1.32, h, 1.32), f(-1.32, h, 1.32)], 0xc16d49, 'ashlar', [
        0,
        0,
        1.22,
        h * 0.28
      ])
      b.face([f(-1.32, h, 1.32), f(1.32, h, 1.32), f(0, h + 3.22, 0)], gold, 'pearl')
      for (let j = 0; j < 14; j++) {
        const y = 1.27 + (j * h) / 15
        const d = 2.24 - (0.86 * y) / h
        b.beam(f(0, y, d), f(0.5, y + 0.52, d), 0.148, 0.077, iron, 4, 'trim', 150)
        b.beam(f(0, y, d), f(-0.5, y + 0.52, d), 0.148, 0.077, iron, 4, 'trim', 150)
        b.beam(f(0, y, d), f(0, y - 0.69, d), 0.098, 0.09, iron, 4, 'trim', 150)
      }
    }
    yield
  }
  for (const z of [-267, -201, -126, -21, 13]) {
    box(17.5, 14.31, z, 5.24, 1.92, 8.33, travertine)
    for (const s of sides) {
      const x = 17.5 + 1.64 * s
      const f = frame([x, 15, z], PI * 0.5)
      for (const t of sides) column(b, f, PI * 0.5, t * 3, 0, 0, 6, 0.39)
      standard(b, f, 0, 20.87 - 15, 0.08, 3.21, 5.04)
    }
    box(17.5, 21.37, z, 5.12, 0.87, 8.45, limestone)
    box(17.5, 22.01, z, 5.46, 0.47, 8.72, 0xc56032, 'roof')
    yield
  }
}
