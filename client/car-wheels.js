import { Uint16BufferAttribute, Mesh, InstancedMesh, Matrix4, Sphere, Vector3 } from 'three'
import { forge, bronze, gold, projectRim } from './car-rims.js'
import { dishWheel, dragFit } from './car-drag-wheel.js'
import { castings } from './car-castings.js'
import { studioWheel } from './car-wheel-studio.js'
import { shareFinish } from './car-finish.js'
import { carbon, deep, steel, silver, black, radius, range, tau, mix } from './car-curves.js'

// Wheel UV0 selects the metal/rubber response from the same lookup as
// the body. UV1 points at one shared atlas. Sidewall and rotor use polar
// coordinates in the upper square, the tread unrolls along the lower strip.
const center = 379
const scale = 993
const atlasSize = 1024
const rubber = 0x36373b
const disc = 0x787a7d
const smoked = 0x65666b
const alloy = 0x717984
const lock = 0xbcbdc2
export const wheelFinishes = new Map([
  [rubber, 1],
  [disc, 4],
  [smoked, 4],
  [gold, 4],
  [bronze, 4],
  [alloy, 4],
  [lock, 5],
  // Brushed magnesium and turned highlights on the GT and V8 wheels.
  // These should still reflect like metal after the player repaints them.
  [0xa38b69, 4],
  [0xffefce, 5],
  [0xc1a273, 4],
  [0xe2ad4d, 5],
  [0x34373c, 4],
  [0x35373d, 4],
  [0x2499cf, 4],
  [0x8756d0, 4]
])

function wheelAtlas(ctx) {
  ctx.fillStyle = 'white'
  ctx.fillRect(0, 0, atlasSize, atlasSize)
  ctx.save()
  ctx.translate(center, center)
  const arc = (r, w, c, a = 0, b = tau) => {
    ctx.beginPath()
    ctx.arc(0, 0, r, a, b)
    ctx.strokeStyle = c
    ctx.lineWidth = w
    ctx.stroke()
  }
  const radial = (r, d, stops) => {
    const g = ctx.createRadialGradient(0, 0, r, 0, 0, d)
    stops.forEach(([u, c]) => g.addColorStop(u, c))
    arc((r + d) * 0.5, d - r, g)
  }
  const text = (word, r, offset, step = 0.048, size = 17) => {
    ctx.save()
    ctx.rotate(offset - step * (word.length - 1) * 0.5)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = 'italic 900 ' + size + 'px Arial,sans-serif'
    for (const letter of word) {
      for (const [v, tint] of [
        [1.4, '#282828'],
        [-1.1, '#e5e5e5'],
        [0, '#aaa']
      ]) {
        ctx.fillStyle = tint
        ctx.fillText(letter, 0, -r + v)
      }
      ctx.rotate(step)
    }
    ctx.restore()
  }
  // Pressed lettering, casing shoulder bands and radial serrations.
  radial(274, 375, [
    [0, '#111'],
    [0.18, '#444'],
    [0.23, '#838383'],
    [0.41, '#777'],
    [0.76, '#939393'],
    [0.93, '#444'],
    [1, '#222']
  ])
  for (const r of [301, 308, 341, 346, 349]) {
    arc(r, 1.6, '#323232')
    arc(r + 1.2, 1.1, '#aaa')
  }
  for (let i = 0; i < 156; i++) {
    const a = (i * tau) / 156
    arc(355, 10, '#444', a, a + 0.007)
    if (i % 3 === 0) arc(354, 14, '#222', a - 0.003, a + 0.012)
    if (i % 13 === 0) arc(353, 5, '#999', a + 0.01, a + 0.019)
  }
  for (const a of [0, Math.PI]) {
    text('VETTORE', 326, a, 0.068, 26)
    text('R  •  CORSA', 326, a + 1.151, 0.041, 13)
    text('ZR  /  RACING', 326, a - 1.048, 0.04, 12)
    arc(322, 3, '#b6b6b6', a - 0.657, a - 0.335)
    arc(328, 5, '#b6b6b6', a - 0.65, a - 0.347)
    for (let n = 0; n < 3; n++) arc(326, 13, '#989898', a + 0.333 + 0.051 * n, a + 0.363 + 0.051 * n)
    for (let n = 0; n < 57; n++)
      arc(324, 9, '#454545', a + 2.05 + 0.00441 * n, a + 2.05 + 0.00441 * n + 0.002)
  }
  // Lathe marks on the friction face, dark bobbins and swept drillings.
  radial(88, 249, [
    [0, '#111'],
    [0.054, '#222'],
    [0.15, '#282828'],
    [0.307, '#777'],
    [0.437, '#eee'],
    [0.841, '#eee'],
    [0.932, '#aaa'],
    [0.95, '#fff'],
    [1, '#333']
  ])
  for (let i = 0; i < 85; i++) {
    const color = Math.round(200 + 42 * Math.sin(i * 9.21))
    arc(148 + i, 0.71, 'rgb(' + color + ',' + color + ',' + color + ')')
  }
  const dot = (d, r, c, x = 0) => {
    ctx.beginPath()
    ctx.arc(x, d, r, 0, tau)
    ctx.fillStyle = c
    ctx.fill()
  }
  for (let i = 0; i < 17; i++) {
    ctx.save()
    ctx.rotate((i * tau) / 17)
    for (let k = 0; k < 6; k++) {
      const d = 159 + k * 12
      const x = 3 * k + 0.72 * k * k
      dot(d, 4.9, '#fff', x)
      dot(d - 1.3, 4.45, '#333', x)
      dot(d - 1.3, 3.17, '#111', x)
    }
    dot(132, 9, '#121212')
    dot(132, 7, '#ededed')
    dot(130, 4.9, '#666')
    dot(132, 2.2, '#111')
    ctx.restore()
  }
  ctx.restore()
  // Printed fan cover. Clear the sidewall (x <= 752) and neutral atlas
  // sample used on the other spoke styles (x 881, y 328).
  ctx.save()
  ctx.translate(890, 139)
  for (let k = 0; k < 3; k++) {
    const a = (k * tau) / 3
    const start = a - Math.PI / 2
    for (const angle of [start - 0.86, start + 0.86]) arc(81, 16, '#171717', angle - 0.06, angle + 0.06)
    text('VETTORE', 80, a, 0.192, 18)
    arc(65, 2, '#4f4f4f', start - 0.61, start + 0.61)
  }
  ctx.restore()
  // Tread shoulder cuts and continuous draining grooves. Both ends match.
  ctx.fillStyle = '#777'
  ctx.fillRect(0, 769, 1024, 255)
  for (let x = -64; x < 1060; x += 32) {
    ctx.beginPath()
    ctx.moveTo(x, 768)
    ctx.lineTo(x + 13, 814)
    ctx.lineTo(x + 17, 863)
    ctx.moveTo(x + 12, 1024)
    ctx.lineTo(x + 23, 956)
    ctx.lineTo(x + 24, 942)
    ctx.strokeStyle = '#303030'
    ctx.lineWidth = 4
    ctx.stroke()
  }
  for (let y of [820, 862, 925, 967]) {
    ctx.fillStyle = '#242424'
    ctx.fillRect(0, y, 1024, 11)
    ctx.fillStyle = '#131313'
    ctx.fillRect(0, y + 1, 1024, 6)
    ctx.fillStyle = '#929292'
    ctx.fillRect(0, y - 1, 1024, 1)
  }
}

let hardware
export function wheelMaterial(trim, texture) {
  if (hardware) return hardware
  const map = texture(wheelAtlas, atlasSize, atlasSize)
  map.name = 'Rotors, sidewalls and tread'
  map.channel = 1
  hardware = trim.clone()
  hardware.name = 'Forged wheel'
  // Use the existing wheel chart as a height field. The blank UV
  // island on machined spokes has a constant height, while embossed
  // sidewall lettering, the slotted tread and rotor holes catch light.
  hardware.map = hardware.bumpMap = map
  hardware.bumpScale = 0.31
  return shareFinish(hardware)
}

// At roughly 15 pixels across, the sidewall and rotor use a single
// polar face. Keep the stamped roots, tips and tint of every spoke,
// skipping closed decorative rings and the separate hub hardware.
function smallSpokes(m, polar, style) {
  const face = {
    patch() {}, // The hub is already on the rotor atlas.
    rim(rows, color, tone) {
      const root = rows[0],
        tip = rows.at(-1)
      if (Math.hypot(root[0][1] - tip[0][1], root[0][2] - tip[0][2]) < 0.001) return
      m.rim([root, tip], color, tone)
    }
  }
  // Compress spoke depth so even the most deeply dished blades clear the rotor.
  const point = (x, r, a) => polar(0.004 + 0.18 * x, r, a)
  if (style === 'factory') m.spokes(face, point, 'far')
  else projectRim(m, (q, a, d) => point(d, radius * q, a), style, 'small')
}

// One rotating assembly per wheel. Profile rings are densest at the shoulder
// and progressively cheaper closer to the axis. The dim inner barrel shows
// through negative space between the machined spoke faces.
export function buildWheel(m, single = false, style = 'factory', traffic = '', axle = '') {
  const polar = (x, r, a) => [x, Math.sin(a) * r, Math.cos(a) * r]
  const rings = []
  const lathe = (rows, color, steps = 38, uv = '', tone = 0) => {
    const offset = (m.batches.get('trim')?.points.length || 0) / 3
    const angles = range(steps, 0, tau)
    m.rim(
      angles.map(a => rows.map(([x, r]) => polar(x, r, a))),
      color,
      tone
    )
    rings.push({ offset, width: rows.length, steps, uv })
  }
  if (traffic === 'small') {
    // Twelve sectors keep the largest tyre's radial error below 0.26 px
    // at 18 px/m. Both caps turn with the tread, including on a trike.
    lathe([[-0.31, 0], [-0.31, radius]], rubber, 12)
    lathe([[-0.31, radius], [-0.016, radius]], rubber, 12, 'tread')
    if (axle) {
      lathe([[-0.016, radius], [0, 0.294]], rubber, 12, 'polar')
      lathe([[0, 0.294], [0, 0.272]], alloy, 12, '', 0.97)
      lathe([[0, 0.272], [-0.012, 0]], smoked, 12, 'polar')
    } else lathe([[-0.016, radius], [-0.012, 0]], smoked, 12, 'polar')
    smallSpokes(m, polar, style)
    return finishWheel(m, rings, axle, !traffic)
  }
  if (traffic) {
    // The rear of a trike is made from two mirrored halves. The tread
    // runs all the way to their joint. Use the same piece on every axle.
    const near = traffic === 'near'
    const n = near ? 36 : 20
    lathe(
      [
        [-0.31, 0],
        [-0.31, radius]
      ],
      rubber,
      n
    )
    lathe(
      [
        [-0.31, radius],
        [-0.031, radius]
      ],
      rubber,
      n,
      'tread'
    )
    lathe(
      near
        ? [
            [-0.031, radius],
            [-0.013, 0.355],
            [0, 0.336],
            [0, 0.294]
          ]
        : [
            [-0.031, radius],
            [0, 0.34],
            [0, 0.294]
          ],
      rubber,
      n,
      'polar'
    )
    lathe(
      [
        [0, 0.294],
        [0.003, 0.281]
      ],
      alloy,
      n,
      '',
      0.97
    )
    lathe(
      [
        [0.003, 0.281],
        [-0.105, 0.25],
        [-0.108, 0]
      ],
      black,
      n
    )
    lathe(
      [
        [-0.069, 0.245],
        [-0.069, 0.084]
      ],
      style === 'factory' ? disc : smoked,
      near ? 28 : 16,
      'polar'
    )
    lathe(
      [
        [-0.075, 0.101],
        [-0.007, 0.068],
        [-0.004, 0]
      ],
      carbon,
      near ? 16 : 9
    )
    if (!castings[style])
      lathe(
        [
          [0.002, 0.037],
          [0.006, 0]
        ],
        lock,
        near ? 12 : 7
      )
    if (style === 'factory') m.spokes(m, polar, traffic)
    else projectRim(m, (q, a, d) => polar(d, radius * q, a), style, traffic)
    return finishWheel(m, rings, axle, !traffic)
  }
  if (m.studio) {
    const rotor = style === 'factory' ? disc : smoked
    studioWheel(m, single, style, axle, polar, lathe, { rubber, rotor, alloy, lock, badge })
    return finishWheel(m, rings, axle, true)
  }
  if (!single)
    lathe(
      [
        [-0.31, 0],
        [-0.31, 0.291],
        [-0.302, 0.343],
        [-0.276, radius]
      ],
      rubber,
      20
    )
  lathe(
    [
      [single ? -0.31 : -0.276, radius],
      [-0.051, radius],
      [-0.029, 0.363]
    ],
    rubber,
    41,
    'tread'
  )
  lathe(
    [
      [-0.029, 0.363],
      [-0.011, 0.353],
      [-0.003, 0.341],
      [0.001, 0.318],
      ...(axle ? [[0.003, 0.312], [0.004, 0.307]] : []),
      [0, 0.301],
      [-0.005, 0.289]
    ],
    rubber,
    41,
    'polar'
  )
  lathe(
    [
      [-0.01, 0.295],
      [0.001, 0.294],
      [0.001, 0.286],
      [-0.012, 0.277],
      [-0.1, 0.265],
      [-0.118, 0]
    ],
    0x12141b,
    32
  )
  lathe(
    [
      [0.001, 0.293],
      [0.003, 0.289],
      [0.001, 0.285]
    ],
    alloy,
    32,
    '',
    0.97
  )
  lathe(
    [
      [-0.091, 0.243],
      [-0.071, 0.247],
      [-0.069, 0.233],
      [-0.069, 0.107],
      [-0.046, 0.092]
    ],
    style === 'factory' ? disc : smoked,
    32,
    'polar'
  )
  lathe(
    [
      [-0.047, 0.103],
      [-0.042, 0.089],
      [-0.038, 0.054]
    ],
    carbon,
    18
  )
  if (style !== 'factory') forge(m, polar, style, lathe)
  else m.spokes(m, polar)
  // The cast faces include their own hub or cover, right down to the axle.
  if (castings[style]) return finishWheel(m, rings, axle, !traffic)
  // Flush pentagonal mounting, recessed wheel nuts and a two-piece lock.
  lathe(
    [
      [-0.045, 0.079],
      [-0.009, 0.079],
      [-0.002, 0.062],
      [-0.003, 0]
    ],
    0x1e212a,
    16
  )
  lathe(
    [
      [-0.001, 0.041],
      [0.002, 0.037],
      [0.002, 0.032]
    ],
    alloy,
    15
  )
  lathe(
    [
      [0.001, 0.033],
      [0.008, 0.03],
      [0.01, 0]
    ],
    0x17191d,
    15
  )
  for (let i = 0; i < 5; i++) {
    const a = (i * tau) / 5,
      cy = 0.055 * Math.sin(a),
      cz = 0.055 * Math.cos(a)
    const stud = (q, r, d) => [d, cy + r * Math.sin(q), cz + r * Math.cos(q)]
    m.patch(
      'trim',
      range(6, 0, tau).map(q => [stud(q, 0.016, 0), stud(q, 0, 0)]),
      black
    )
    m.patch(
      'trim',
      range(6, 0, tau).map(q => [stud(q, 0.011, 0.001), stud(q, 0.009, 0.007), stud(q, 0.005, 0.007)]),
      lock
    )
  }
  badge(m)
  return finishWheel(m, rings, axle, !traffic)
}

function badge(m) {
  for (const s of [-1, 1]) {
    m.patch(
      'trim',
      [
        [
          [0.011, 0, 0.022],
          [0.011, 0, 0.006]
        ],
        [
          [0.011, 0.019 * s, 0.003],
          [0.011, 0.021 * s, -0.003]
        ],
        [
          [0.011, 0.016 * s, -0.01],
          [0.011, 0.018 * s, -0.014]
        ]
      ],
      0xffb506
    )
  }
}

// Transfer on the outer face of the tyre, below the moulded shoulder.
// A 104° arc sits at six o'clock. Both runs of oblique strokes taper in
// length and open up towards the unprinted 96° at the top of the wheel.
function sidewallPrint(m, axle) {
  const { colors } = m.batches.get('trim')
  const start = colors.length
  // Sprint uses a continuous white bead. Track spec uses about 8% of
  // the tyre radius, following the rounded shoulder across three rings.
  // Drag slicks curve more sharply below 318 mm. Stay on the outer band.
  const bead = m.sidewall === 'blossom'
  const rings = bead
    ? [[0.328, 0.0015], [0.318, 0.0023]]
    : [[0.34, -0.0014], [0.326, 0.0015], axle ? [0.318, 0.0026] : [0.31, 0.0023]]
  const strip = (from, to) => {
    const steps = Math.ceil((to - from) / (m.studio ? 4 : 7))
    const rows = range(steps).map(t =>
      rings.map(([r, x], i) => {
        const skew = bead ? 0 : (1 - i) * 1.8
        const a = (mix(from + Math.sign(from) * skew, to + Math.sign(to) * skew, t) * tau) / 360 - tau / 4
        return [x, r * Math.sin(a), r * Math.cos(a)]
      })
    )
    m.patch('trim', rows, rubber)
  }
  if (bead) {
    strip(-180, 180)
    return [start, colors.length]
  }
  strip(-52, 52)
  for (const [from, to] of [
    [57, 74],
    [82, 95],
    [105, 114],
    [127, 132]
  ]) {
    strip(from, to)
    strip(-to, -from)
  }
  return [start, colors.length]
}

function finishWheel(m, rings, axle, detailed) {
  const original = axle && dishWheel(m, axle, detailed)
  const print = detailed && m.sidewall && sidewallPrint(m, axle)
  const g = m.geometry().get('trim')
  if (print) g.userData.sidewallBand = print
  const { position, normal } = g.attributes
  const channel = new Float32Array(position.count * 2)
  for (let i = 0; i < position.count; i++) {
    channel[2 * i] = 0.86
    channel[2 * i + 1] = 0.68
  }
  for (const { offset, width, steps, uv } of rings) {
    // The first and last sample occupy the same point on opposite UV edges.
    for (let j = 0; j < width; j++) {
      const a = offset + j,
        b = a + width * steps
      const x = normal.getX(a) + normal.getX(b),
        y = normal.getY(a) + normal.getY(b),
        z = normal.getZ(a) + normal.getZ(b)
      const h = Math.hypot(x, y, z) || 1
      normal.setXYZ(a, x / h, y / h, z / h)
      normal.setXYZ(b, x / h, y / h, z / h)
    }
    if (!uv) continue
    for (let i = 0; i <= steps; i++)
      for (let j = 0; j < width; j++) {
        const id = offset + i * width + j
        if (uv === 'polar') {
          const y = original ? original[3 * id + 1] : position.getY(id)
          const z = original ? original[3 * id + 2] : position.getZ(id)
          channel[id * 2] = (center - z * scale) / atlasSize
          channel[id * 2 + 1] = 1 - (center - y * scale) / atlasSize
        } else if (uv === 'legend') {
          channel[id * 2] = (890 - position.getZ(id) * 573) / atlasSize
          channel[id * 2 + 1] = 1 - (139 - position.getY(id) * 573) / atlasSize
        } else {
          channel[id * 2] = mix(0.006, 0.994, i / steps)
          channel[id * 2 + 1] = mix(0.013, 0.234, 1 + position.getX(id) / 0.31)
        }
      }
  }
  g.setAttribute(
    'uv1',
    new Uint16BufferAttribute(
      channel.map(v => Math.round(v * 65535)),
      2,
      true
    )
  )
  return g
}

// Calipers belong to the fixed uprights, never the spinning disc. Chassis
// hardpoints keep both brake banks on the correct side of a trike wheel.
export function calipers(m, { sign, x, z, r, depth }, single, compact = false, drag = false) {
  const start = m.batches.get('trim')?.points.length || 0
  const fit = drag && dragFit(compact || z > 0 ? 'rear' : 'front')
  const radial = (r / radius) * (fit ? fit.scale : 1)
  const inset = fit ? fit.depth : 0
  const t = single ? depth / 0.62 : depth / 0.31
  for (const direction of single ? [1, -1] : [sign]) {
    const face = single ? x * direction : x
    const at = (q, w, d) => [
      face + t * direction * (d - inset),
      r + radial * w * Math.sin(q),
      z + radial * w * Math.cos(q)
    ]
    if (compact) {
      m.patch(
        'trim',
        range(5, -0.589, 0.589).map(q => [at(q, 0.16, -0.036), at(q, 0.249, -0.035), at(q, 0.25, -0.082)]),
        0xd31a0e
      )
      continue
    }
    const angles = range(13, -0.589, 0.589)
    const rows = angles.map(q => {
      const u = q / 0.589
      const v = 1 - u ** 6
      const w = 0.196 - v * (0.041 + 0.004 * Math.cos(14 * q))
      const h = 0.204 + v * (0.051 + 0.004 * Math.cos(14 * q))
      const edge = Math.min(0.011, (h - w) * 0.32)
      return [
        at(q, w, -0.088),
        at(q, w, -0.041),
        at(q, w + edge, -0.035),
        at(q, h - edge, -0.034),
        at(q, h, -0.04),
        at(q, h, -0.099)
      ]
    })
    m.patch('trim', rows, 0xd31a0e)
    for (const edge of [rows[0], rows.at(-1)]) m.patch('trim', [edge, edge.map(() => edge[0])], 0x6e130c)
    for (const a of [-0.39, 0.39]) {
      m.patch(
        'trim',
        range(8, 0, tau).map(q =>
          [0.011, 0].map(k => at(a + k * Math.sin(q) * 4.8, 0.202 + k * Math.cos(q), -0.031))
        ),
        0x360f0e
      )
      m.patch(
        'trim',
        range(6, 0, tau).map(q =>
          [0.006, 0].map(k => at(a + k * Math.sin(q) * 4.8, 0.202 + k * Math.cos(q), -0.03))
        ),
        silver
      )
    }
    for (const a of [-0.148, -0.046, 0.056])
      m.patch(
        'trim',
        [
          [at(a, 0.189, -0.032), at(a + 0.052, 0.189, -0.032)],
          [at(a + 0.051, 0.225, -0.032), at(a + 0.103, 0.225, -0.032)]
        ],
        silver
      )
  }
  return { start, end: m.batches.get('trim').points.length, x, z, r }
}

const snorm = v => Math.round(Math.max(-32767, Math.min(32767, v)))

// Keep all uprights in the existing chassis draw. The steering angle and
// suspension travel apply after the wheel animation, before shadows. Roll
// only affects the disc and rim. Parked cars share one immutable geometry.
export class Uprights extends Mesh {
  constructor(geometry, material, mounts, wheels) {
    super(geometry, material)
    this.source = geometry
    this.wheels = wheels
    this.mounts = mounts.map(mount => ({ ...mount, turn: 0, travel: 0 }))
    const { start } = mounts[0]
    const end = mounts.reduce((last, m) => (m.z < 0 ? Math.max(last, m.end) : last), start)
    this.frontRows = { start, count: end - start }
    this.allRows = { start, count: mounts.at(-1).end - start }
  }

  // The renderer clears updateRanges on upload. Keep a pending full
  // suspension update if the car was out of sight on the previous frame.
  dirty(attribute, rows) {
    if (attribute.updateRanges[0] !== this.allRows) attribute.updateRanges[0] = rows
    attribute.needsUpdate = true
  }

  updateMatrixWorld(force) {
    super.updateMatrixWorld(force)
    let rows,
      turned = false
    for (let i = 0; i < this.mounts.length; i++) {
      const mount = this.mounts[i]
      const wheel = this.wheels[i]
      const turn = wheel.rotation.y
      const travel = wheel.position.y - mount.r
      if (turn === mount.turn && travel === mount.travel) continue
      if (this.geometry === this.source) {
        this.geometry = this.source.clone()
        this.geometry.computeBoundingSphere()
        this.geometry.boundingSphere.radius += 0.18
      }
      const { start, end, x, z } = mount
      const origin = this.source.attributes.position.array
      const p = this.geometry.attributes.position.array
      rows ??= this.frontRows
      if (travel !== mount.travel) {
        rows = this.allRows
        mount.travel = travel
        for (let j = start + 1; j < end; j += 3) p[j] = origin[j] + travel
      }
      if (turn === mount.turn) continue
      if (z >= 0) rows = this.allRows
      turned = true
      mount.turn = turn
      const normal = this.source.attributes.normal.array
      const n = this.geometry.attributes.normal.array
      const c = Math.cos(turn),
        s = Math.sin(turn)
      for (let j = start; j < end; j += 3) {
        const u = origin[j] - x,
          v = origin[j + 2] - z
        p[j] = x + c * u + s * v
        p[j + 2] = z - s * u + c * v
        n[j] = snorm(c * normal[j] + s * normal[j + 2])
        n[j + 2] = snorm(-s * normal[j] + c * normal[j + 2])
      }
    }
    if (rows) {
      this.dirty(this.geometry.attributes.position, rows)
      if (turned) this.dirty(this.geometry.attributes.normal, rows)
    }
  }

  dispose() {
    if (this.geometry !== this.source) this.geometry.dispose()
  }
}

const flip = new Matrix4().makeScale(-1, 1, -1).setPosition(-0.62, 0, 0)
const back = new Matrix4()

// Local transforms use the same hub coordinates and suspension as the
// player's car. One wheel draw per rival, including the wide rear trike tyre.
export class WheelSet extends InstancedMesh {
  constructor(wheels, trike, material, make) {
    super(make('far'), material, wheels.length + Number(trike))
    this.wheels = wheels
    this.trike = trike
    this.make = make
    this.tier = 'far'
    this.boundingSphere = new Sphere(new Vector3(0, 0.4, 0), 2.84)
  }

  project(scale) {
    let tier = 'far'
    if (scale > 76 || (this.tier === 'near' && scale >= 64)) tier = 'near'
    else if (scale < 14 || (this.tier === 'small' && scale <= 18)) tier = 'small'
    if (tier === this.tier) return
    this.geometry = this.make(tier)
    this.tier = tier
  }

  updateMatrixWorld(force) {
    let changed = false
    for (let i = 0; i < this.wheels.length; i++) {
      const wheel = this.wheels[i]
      const prev = wheel.userData
      if (
        prev.roll === wheel.rotation.x &&
        prev.steer === wheel.rotation.y &&
        prev.height === wheel.position.y
      )
        continue
      prev.roll = wheel.rotation.x
      prev.steer = wheel.rotation.y
      prev.height = wheel.position.y
      wheel.updateMatrix()
      this.setMatrixAt(i, wheel.matrix)
      if (this.trike && i === this.wheels.length - 1)
        this.setMatrixAt(i + 1, back.multiplyMatrices(wheel.matrix, flip))
      changed = true
    }
    if (changed) this.instanceMatrix.needsUpdate = true
    super.updateMatrixWorld(force)
  }
}
