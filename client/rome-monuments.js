import * as T from 'three'
import { courseTextures, texture } from './textures.js'
import { frame, tau, randomSource } from './lido-batch.js'
import { masonry } from './lido-castello.js'

const { cos, sin, PI } = Math
const sides = [-1, 1]
const limestone = 0xfff5dd,
  gold = 0xffc15d,
  shade = 0x865941,
  travertine = 0xffe7bf,
  iron = 0x4a382e,
  oxblood = 0xad2420
const hues = [0xf9e3bb, 0xfdd5a5, 0xf0ccaa, 0xf5dbb1, 0xffdfb5]

// One atlas for the standards, carved lettering and the distant upper
// galleries. Keep each silhouette inside one row to avoid bleeding across stairs.
export function romanFabric() {
  const map = texture(1024, 1024, c => {
    const rng = randomSource(8935)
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
    c.fillStyle = '#dbc5a3'
    c.fillRect(0, 768, 1024, 256)
    c.fillStyle = '#543a2d'
    c.font = 'bold 88px Georgia,serif'
    c.fillText('VIA  ·  IMPERIA', 512, 918)
    c.font = 'bold 24px Georgia,serif'
    c.fillText('S E N A T V S   P O P V L V S Q V E   R O M A N V S', 512, 969)
    for (let j = 0; j < 5; j++) {
      const y = 34 + j * 146
      for (let i = 0; i < 15; i++) {
        const x = 530 + i * 33.6 + rng() * 5
        if (rng() < 0.12) continue
        c.save()
        c.translate(x, y + rng() * 14)
        c.rotate((rng() - 0.5) * 0.18)
        const tunic = ['#e4c899', '#b3361e', '#38718a', '#e8e0c9', '#c59753', '#be8f72', '#85372b'][
          Math.floor(7 * rng())
        ]
        const hair = ['#261814', '#59372b', '#4d2d1b', '#aa7443'][Math.floor(rng() * 4)]
        const skin = ['#c99367', '#e6ad84', '#88533c', '#af6a4c'][Math.floor(rng() * 4)]
        const limb = (paint, width, x0, y0, x1, y1) => {
          c.strokeStyle = paint
          c.lineWidth = width
          c.beginPath()
          c.moveTo(x0, y0)
          c.lineTo(x1, y1)
          c.stroke()
        }
        c.lineCap = 'round'
        for (const s of sides) {
          const raised = rng() > 0.61
          const hand = raised ? -22 : 53
          limb(skin, 6, 14 * s, raised ? 9 : 27, 19 * s, hand)
          limb(tunic, 10, 8 * s, 17, 15 * s, raised ? 9 : 29)
          limb('#684e43', 7, 6 * s, 62, 9 * s, 95)
          limb('#31201e', 5, 7 * s, 95, 13 * s, 95)
        }
        c.fillStyle = tunic
        c.beginPath()
        c.moveTo(-12, 11)
        c.lineTo(12, 11)
        c.lineTo(16, 69)
        c.lineTo(-16, 69)
        c.fill()
        limb('#35211880', 4, -9, 17, -11, 65)
        limb('#39221e85', 4, -12, 39, 12, 39)
        limb('#fff4d789', 5, 9, 14, -7, 37)
        limb('#fff4d766', 3, 7, 43, 9, 65)
        c.fillStyle = skin
        c.beginPath()
        c.ellipse(0, 1, 8, 11, 0, 0, tau)
        c.fill()
        c.fillStyle = hair
        c.beginPath()
        c.arc(0, -3, 9, PI, tau)
        c.fill()
        if (rng() > 0.5) limb(hair, 5, -6, -4, -7, 8)
        limb('#281b1b90', 2, -5, 0, 4, 0)
        limb('#653f33', 1.7, -2, 6, 1, 6)
        c.restore()
      }
    }
  })
  return new T.MeshLambertMaterial({ map, alphaTest: 0.37, vertexColors: true, side: T.DoubleSide })
}

function standard(b, f, x, y, z, w, h) {
  b.beam(f(x - w * 0.62, y, z), f(x + w * 0.62, y, z), 0.066, 0.066, gold)
  const rows = []
  for (let i = 0; i <= 4; i++) {
    const row = []
    for (let j = 0; j <= 8; j++) {
      const u = j / 8,
        v = i / 4
      const ripple = sin(13 * u + 3 * v + x)
      row.push([
        ...f(x + w * (u - 0.5), y - h * v + v * v * Math.abs(u - 0.5) * 0.32, z + v * ripple * 0.27),
        0.003 + 0.491 * u,
        0.997 - 0.734 * v,
        0.84 + ripple * 0.14
      ])
    }
    rows.push(row)
  }
  b.sheet(rows, 0xffffff, 'roman')
}

function column(b, f, yaw, x, y, z, h, r, detail = false) {
  const column = v => f(x, y + v * h, z)
  const count = detail ? 32 : 10
  const drum = (a, c, lo, hi, colour) =>
    b.beam(column(a), column(c), r * lo, r * hi, colour, detail ? 16 : 8, 'trim')
  const cap = (alt, w, depth, col) => b.box(column(alt), r * w, h * depth, r * w, col, yaw, 'trim')
  cap(0.042, 2.69, 0.084, travertine)
  drum(0.08, 0.104, 1.37, 1.19, limestone)
  drum(0.103, 0.126, 1.12, 1, shade)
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
        return [
          ...f(x + sin(a) * w, y + h * v, z + cos(a) * w),
          (3 * i) / count,
          v * h * 0.22,
          light * (detail && i % 2 ? 0.79 : 1)
        ]
      })
    )
  }
  b.sheet(shaft, limestone, 'ashlar')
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

// A bowed textile velarium projects beyond the high portico. Leave gaps
// for sunlight at stair aisles and for the elevated crossing at 160 m.
function* circus(b, software) {
  const rng = randomSource(331)
  for (const side of sides) {
    const yaw = (side * PI) / 2
    for (let a = -56; a < 300; a += 12) {
      if (a >= 136 && a < 184) continue
      const f = frame([side === 1 ? 46 : -18.8, 11.5, -a - 6], yaw)
      const box = (y, z, w, h, d, col, kind = 'ashlar') => b.box(f(0, y, z), w, h, d, col, yaw, kind)
      box(0.35, -13, 12, 6, 27, travertine)
      box(3.31, 0.52, 12, 0.56, 0.72, limestone, 'trim')
      const steps = software ? 7 : 10
      const dy = 10 / steps,
        dz = 17 / steps
      for (let i = 0; i < steps; i++) {
        const y = 3.44 + i * dy,
          z = -i * dz
        box(y + dy * 0.5, z - dz * 0.5, 12, dy, dz, travertine)
      }
      b.face([f(-6, 3.6, -1), f(6, 3.6, -1), f(6, 13, -18), f(-6, 13, -18)], 0x916d53, 'ashlar')
      for (const s of sides) {
        b.face([f(6 * s, 3, -17.2), f(6 * s, 3, 0.04), f(6 * s, 13.47, -17.2)], limestone, 'ashlar')
        b.beam(f(5.82 * s, 3.46, 0), f(5.82 * s, 13.42, -17), 0.29, 0.29, limestone)
      }
      // One upright silhouette row per terrace. Alternating rows face the
      // approach slightly so the near aisle doesn't collapse edge-on.
      for (let j = 0; j < steps; j++) {
        const y = 3.37 + (j + 1) * dy,
          z = -(j + 0.65) * dz,
          v = 0.997 - ((j % 5) * 146) / 1024
        for (const side of sides) {
          const x = side * 5.47
          const delta = side * 0.39
          b.face(
            [f(x, y, z - delta), f(0, y, z), f(0, y + 2.36, z), f(x, y + 2.36, z - delta)],
            0xffffff,
            'roman',
            [side === 1 ? 0.755 : 0.501, v - 0.139, side === 1 ? 0.996 : 0.75, v],
            0.5,
            1,
            249
          )
        }
      }
      box(8, -21.82, 12, 11, 9.8, 0xddb58c)
      box(13.58, -21.7, 12, 0.62, 10.42, limestone)
      box(16.76, -26.1, 12, 7, 0.85, 0xb67b53, 'masonry')
      for (const x of [-4, 0, 4]) column(b, f, yaw, x, 13.74, -17.65, 6.39, 0.43)
      box(20.51, -21.57, 12, 0.89, 10.19, limestone)
      box(21.14, -21.57, 12, 0.38, 10.91, 0xbf5134, 'roof')
      if (rng() > 0.2) {
        const rows = []
        for (let i = 0; i <= 5; i++) {
          const u = i / 5
          rows.push(
            [-5.95, 0, 5.95].map(x => [
              ...f(x, 21.47 - u * 4.61 - sin(u * PI) * 1.23 - (x ? 0 : 0.43), -17.27 + u * 15),
              x * 0.15,
              u,
              0.8 + 0.2 * sin(u * PI)
            ])
          )
        }
        b.sheet(rows, ((a + 56) / 12) % 3 ? oxblood : limestone, 'canvas')
        for (const s of sides) {
          b.beam(f(s * 5.87, 14, -17.44), f(s * 5.87, 25, -17.44), 0.15, 0.108, iron)
          b.beam(f(s * 5.87, 25, -17.44), f(s * 5.87, 16.84, -2.27), 0.05, 0.05, shade)
        }
      }
      if ((a + 56) % 36 === 0) {
        b.beam(f(0, 0, 1), f(0, 12.34, 1), 0.134, 0.079, iron)
        b.beam(f(0, 11.7, 1), f(0, 12.76, 1), 0.31, 0.01, gold)
        standard(b, f, 0, 11.57, 1.1, 3.6, 6)
      }
      yield
    }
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
    const { f, arch } = masonry(b, center, yaw)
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
          [0, 0, (k % 2 ? d : width) * 0.22, h * 0.22],
          0.74,
          1,
          lod
        )
      }
      b.face(hi.reverse(), paint, kind, [0, 0, width * 0.22, d * 0.22], 1, 1, lod)
      b.face(lo, paint, kind, [0, 0, width * 0.22, d * 0.22], 0.53, 0.53, lod)
    }
    const levels = i < 9 || i > 35 ? 3 : 2
    box(0, -5, -4, w + 1, 16, 17, travertine)
    const innerFloor = levels === 2 ? 22 : 30
    for (const side of sides) box(side * w * 0.33, innerFloor * 0.5, -16, w * 0.26, innerFloor, 4, travertine)
    box(0, innerFloor - 1.42, -16, w * 0.42, 2.86, 4, travertine)
    box(0, innerFloor, -16, w * 0.96, 0.8, 4.8, 0xe1b897)
    for (let j = 0; j < levels; j++) {
      const y = 3 + j * 12.2
      const r = w * 0.341
      const rise = y + 6.48
      const paint = hues[Math.floor(rng() * hues.length)]
      arch(0, rise, y + 11.72, r, 1.96, 0.43, software ? 7 : 11, paint, false)
      for (const s of sides) {
        box(s * (w * 0.5 + r) * 0.5, y + 5.92, 0, w * 0.5 - r + 0.25, 11.84, 3.97, paint)
        box(s * (w * 0.5 + r) * 0.5, rise, 0, w * 0.5 - r + 0.34, 0.44, 4.57, 0xeacaa2, 'trim')
        box(s * (w * 0.5 + r) * 0.5, y + 1.01, 0, w * 0.5 - r + 0.34, 2.1, 4.48, 0xbc9372, 'ashlar')
      }
      const x = w * 0.5
      b.beam(f(x, y, 2), f(x, y + 11.3, 2), 0.63, 0.5, 0xd0ab86, 10, 'ashlar')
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

function* temple(b, track) {
  const p = track.sample(4100, 65)
  const yaw = p.heading + PI / 2
  const f = frame([p.x, 78, p.z], yaw)
  const box = (x, y, z, w, h, d, c, kind = 'ashlar') => b.box(f(x, y, z), w, h, d, c, yaw, kind)
  box(0, -8, 0, 55, 24, 61, travertine)
  for (let i = 0; i < 8; i++) box(0, 4.15 - i * 0.61, 29 + i * 1.45, 46, 0.67, 3.32, limestone)
  box(0, 4.51, 0, 55.6, 1.21, 61.14, limestone)
  box(0, 17.42, -4, 35, 24.82, 32, 0xcf996a, 'masonry')
  box(0, 14, 12.26, 12, 18, 0.6, iron, 'trim')
  for (const s of sides) {
    for (let j = 0; j < 8; j++) column(b, f, yaw, (j - 3.5) * 6.72, 5, 25 * s, 25, 1.67, true)
    for (let j = -3; j <= 3; j++) column(b, f, yaw, 23.52 * s, 5, j * 6.25, 25, 1.67, true)
    box(s * 6.5, 14.1, 12.61, 1.33, 18.21, 1, travertine)
    for (let j = 0; j < 6; j++) box(s * 2.91, 6.87 + 2.89 * j, 12.72, 5.19, 2.46, 0.37, 0x745038, 'trim')
    yield
  }
  box(0, 30.71, 0, 53, 1.4, 55, limestone)
  box(0, 32.11, 0, 53, 1.51, 55, 0xb88a5e)
  box(0, 33.17, 0, 54.79, 0.72, 56.21, limestone)
  for (const s of sides) {
    b.face([f(-27, 33.43, 27.61 * s), f(27, 33.43, 27.61 * s), f(0, 42, 27.61 * s)], travertine, 'ashlar')
    b.face(
      [f(27.66 * s, 33.5, -28), f(27.66 * s, 33.5, 28), f(0, 42.2, 28), f(0, 42.2, -28)],
      0xd76a48,
      'roof'
    )
    for (const d of sides) b.beam(f(27.5 * d, 33.58, s * 28), f(0, 42.07, s * 28), 0.57, 0.57, limestone, 8)
    for (let j = -6; j <= 6; j++) {
      const h = 1 + (6 - Math.abs(j)) * 0.66
      box(j * 3.03, 34 + h * 0.5, s * 27.8, 1.93, h, 0.82, 0xd3ae84)
    }
  }
  // Approach colonnade follows the outside of the bend.
  for (let s = 3930; s < 4215; s += 9) {
    const p = track.sample(s, -21.3)
    const f = frame([p.x, p.y - 0.1, p.z], p.heading)
    b.box(f(0, -4), 5, 9, 5, travertine, p.heading, 'ashlar')
    const h = 12 + sin(s * 0.029) * 1.42
    column(b, f, p.heading, 0, 0.51, 0, h, 0.89, true)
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
