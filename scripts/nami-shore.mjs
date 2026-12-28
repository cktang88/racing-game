// The water's edge is a continuous elevation around the bay, in metres.
// Build the piers last so they break up reflections of the taller blocks.
import { NAMI_LENS } from '../client/nami-horizon.js'

const ice = [172, 219, 249],
  amber = [255, 186, 114],
  rose = [255, 82, 119]
const violet = [200, 126, 255],
  paper = [248, 235, 190],
  steel = [26, 33, 63]
const windows = [ice, paper, [154, 190, 238], [231, 223, 255], amber]
const tau = Math.PI * 2
const paint = (rgb, gain) => rgb.map(c => gain * c)
const blend = (a, b, t) => a.map((c, j) => c + t * (b[j] - c))

export function shoreline(width, height) {
  let seed = 58581
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const range = (a, b) => a + random() * (b - a)
  const pick = a => a[Math.floor(random() * a.length)]
  const radius = NAMI_LENS.radius
  const turn = radius * tau
  const quay = deg => (deg / 360 + 0.25) * turn
  const sx = width / turn,
    sy = height / NAMI_LENS.headroom
  const rgb = new Float32Array(width * height * 3)
  const pixel = (i, j, c, gain = 1) => {
    if (j < 0 || j >= height) return
    const k = 3 * (j * width + ((i + width) % width))
    rgb[k] = gain * c[0]
    rgb[k + 1] = gain * c[1]
    rgb[k + 2] = gain * c[2]
  }
  function slab(x, y, w, h, c, gain = 1) {
    const l = Math.round(x * sx),
      r = Math.max(l + 1, Math.round((x + w) * sx))
    const b = Math.round(y * sy),
      t = Math.max(b + 1, Math.round((y + h) * sy))
    for (let j = b; j < t; j++) for (let i = l; i < r; i++) pixel(i, j, c, gain)
  }
  function line(x, y, a, b, c, size = 0.7) {
    const count = Math.max(1, Math.ceil(1.2 * Math.max(Math.abs(a - x) * sx, Math.abs(b - y) * sy)))
    for (let i = 0; i <= count; i++) {
      const t = i / count
      slab(x + (a - x) * t - size / 2, y + (b - y) * t - size / 2, size, size, c)
    }
  }
  function lamp(x, y, c, energy = 1) {
    slab(x - 1.45, y - 1.27, 2.9, 2.55, c, energy * 0.93)
    slab(x - 0.92, y - 0.76, 1.84, 1.55, c, energy * 2.43)
  }
  function antenna(x, y, h) {
    slab(x - 1.3, y, 2.6, h * 0.64, steel)
    line(x, y + h * 0.54, x, y + h, steel, 1.2)
    lamp(x, y + h, rose, 1.21)
  }
  // Real floor bands, corner mullions and shafts. Lighting is correlated
  // per office and per floor instead of a regular grid of isolated dots.
  function facade(
    x,
    w,
    h,
    { floors = 4.9, glass, accent, cut = () => [0, 1], ribs = 0, lit = 0.37, far = false, bend = false } = {}
  ) {
    const front =
      glass ??
      pick([
        [30, 38, 73],
        [29, 40, 77],
        [20, 30, 59],
        [44, 36, 72]
      ])
    const edge = range(0.61, 0.84)
    const warm = random() < 0.51
    const tint = warm ? amber : ice
    const columns = Math.max(4, Math.round(w / range(3.7, 5.3)))
    const pitch = w / columns
    const floorCount = Math.ceil(h / floors)
    const depth = far ? 0.57 : 1
    let previous = null
    for (let floor = 0; floor < floorCount; floor++) {
      const y = floor * floors
      const [start, end] = cut(Math.min(1, y / h))
      const left = x + (start - 0.5) * w,
        right = x + (end - 0.5) * w
      const lineWidth = right - left
      const gain = 0.81 + Math.min(0.32, y * 0.002) + (floor % 2 ? 0.04 : -0.04)
      const face = far ? blend(front, [92, 89, 147], 0.43) : front
      slab(left, y, lineWidth, floors, face, gain)
      const joint = left + lineWidth * (bend ? 0.89 : edge)
      slab(joint, y, right - joint, floors, face, gain * 0.64)
      slab(left, y, 1.34, floors, face, gain * 1.8)
      if (bend) slab(left + lineWidth * 0.09, y, lineWidth * 0.09, floors, face, 1.42)
      let active, power, hue
      const occupancy = random() < 0.25 ? lit * 0.12 : lit * range(0.74, 1.75)
      const colours = blend(tint, pick(windows), range(0.08, 0.6))
      for (let col = 0; col < columns; col++) {
        const u = x - w * 0.5 + col * pitch
        if (!col || random() < 0.46) {
          active = random() < occupancy
          power = active ? range(0.4, 1.08) : range(0.06, 0.17)
          hue = random() < 0.76 ? colours : pick(windows)
        }
        if (u < left || u + pitch > right || Math.abs(u - joint) < 1.58) continue
        const value = depth * power * range(0.69, 1.17) * (u > joint ? 0.63 : 1)
        slab(u + 0.6, y + 0.72, pitch * 0.72, floors * 0.58, hue, value)
        if (ribs && col % ribs === 0) slab(u, y, 1.6, floors, front, 2)
      }
      if (accent) {
        if (previous) {
          line(previous[0], y - floors, left, y, accent, 1.23)
          if (bend) line(previous[1], y - floors, right, y, paint(accent, 0.8), 1)
        }
        if (!bend && floor % 13 === 11) slab(joint - 1.5, y, 1.52, floors, accent)
      }
      previous = [left, right]
    }
    const [left, right] = previous
    const roof = floorCount * floors
    slab(left, roof, right - left, 2.12, front)
    if (accent) slab(left, roof, right - left, 1.2, accent, 1.22)
    if (!bend && right - left > 8) {
      slab(left + (right - left) * 0.26, roof, (right - left) * 0.46, range(2, 10), front, 0.88)
      if (random() < 0.31) antenna(left + (right - left) * 0.48, roof, range(13, 32))
    }
  }

  function blocks(start, end, top, far = false) {
    for (let x = quay(start); x < quay(end); ) {
      const w = range(14, 56)
      const h = range(0.23, 1) * top
      facade(x, w, h, { far, lit: far ? 0.32 : 0.24, floors: range(3.4, 5.1), ribs: pick([0, 0, 3, 5]) })
      x += w * range(0.65, 1.45)
    }
  }

  function arcHotel(deg, w, h, colour) {
    const x = quay(deg)
    // Outward-curved terraces, a narrower crown and an open mast.
    const cut = t => [0.63 * (1 - Math.sqrt(1 - t * t)), 1 - 0.32 * Math.pow(t, 1.6)]
    facade(x, w, h, {
      cut,
      glass: [62, 55, 84],
      floors: 5.25,
      bend: true,
      lit: 0.42,
      ribs: 5,
      accent: colour
    })
    for (let y = 22; y < h - 2; y += 15.75) {
      const [a, b] = cut(y / h)
      slab(x + w * (a - 0.5), y, w * (b - a), 1.24, colour, 0.57)
    }
    const tip = x + w * 0.153
    line(x + w * 0.08, h - 1, tip, h + 12, colour, 1.7)
    line(tip, h + 12, x + w * 0.21, h - 4, colour, 1.7)
    antenna(tip, h + 2, 37)
    const spine = x + w * 0.17
    line(spine, 19, tip, h + 7, steel, 7.4)
    line(spine - 4, 20, tip - 4, h + 6, amber, 2.2)
    for (let i = 0; i < 5; i++) {
      const y = h * 0.15 + i * 7
      const width = w * (1.24 - i * 0.076)
      slab(x - width * 0.5, y, width, 7.3, steel)
      for (let a = 0; a < width - 5; a += 7.5) slab(x - width * 0.5 + a, y, 5.7, 2.6, colour, 0.52)
      if (i === 0 || i === 4) slab(x - width * 0.5, y, width, 1.75, colour, 0.85)
    }
  }

  function lantern(deg) {
    const x = quay(deg)
    const jade = [82, 238, 225]
    const cut = t => [0.14 * t + (t > 0.62 ? 0.074 : 0), 1 - 0.11 * t - (t > 0.78 ? 0.092 : 0)]
    facade(x, 105, 313, { cut, accent: ice, ribs: 4, lit: 0.45 })
    facade(x + 43, 38, 208, { cut: t => [0, 1 - 0.45 * t], floors: 5.2, lit: 0.51, glass: [39, 42, 74] })
    for (const side of [-1, 1]) {
      line(x + side * 40, 32, x + side * 21, 338, steel, 9)
      line(x + side * 43, 36, x + side * 22, 342, jade, 1.22)
      line(x + side * 22, 342, x + side * 12, 391, steel, 4)
      line(x + side * 22, 342, x + side * 12, 391, jade, 1.64)
      lamp(x + side * 12, 391, rose, 1.46)
    }
    slab(x - 14, 313, 27, 58, [31, 40, 78])
    for (let i = 0; i < 6; i++) {
      const r = 30 + 14 * Math.sin((i / 6) * Math.PI)
      const y = 311 + i * 4
      slab(x - r, y, 2 * r, 4.15, steel)
      slab(x - r, y, 2 * r, 1.87, i === 4 ? jade : ice, i === 4 ? 1.34 : 0.68)
    }
    for (let i = 0; i < 6; i++) slab(x - 12, 344 + i * 4, 24, 1.48, jade, 0.8)
    antenna(x, 368, 54)
  }

  function gantry(deg, sign = 1) {
    const x = quay(deg)
    const frame = paint([87, 47, 68], range(0.76, 1.06))
    const roof = range(52, 74)
    for (const side of [-1, 1]) {
      line(x + side * 28, 0, x + side * 11, roof, frame, 4)
      line(x + side * 25, 12, x + side * 11, roof, paint(amber, 0.63), 1)
      line(x + side * 7, roof, x + side * 5, roof + 33, frame, 3)
      line(x + side * 62, roof, x + side * 5, roof + 33, frame, 1.2)
      slab(x + side * 27 - 6, 7, 12, 7, frame)
    }
    slab(x - 74, roof, 148, 6, frame)
    slab(x - 74, roof, 148, 1, amber, 0.74)
    slab(x + sign * 35 - 9, roof - 8, 18, 19, frame)
    const lift = random() < 0.49 ? 63 : 0
    line(x - sign * 74, roof + 3, x - sign * (lift ? 94 : 161), roof + lift, frame, 4)
    line(x - sign * 74, roof, x - sign * (lift ? 94 : 161), roof + lift - 3, paint(amber, 0.76), 1)
    lamp(x - sign * (lift ? 94 : 161), roof + lift, rose)
    lamp(x, roof + 34, rose)
    lamp(x - sign * 64, roof, amber, 1.37)
  }

  function arch(deg, half) {
    const x = quay(deg)
    for (let i = -half; i <= half; i++) {
      const u = i / half
      const crown = 34 + half * 0.247 * (1 - u * u)
      if (i % 16 === 0) slab(x + i, 32, 1.07, crown - 32, ice, 0.42)
      slab(x + i, crown, 1, 4.3, steel)
      slab(x + i, crown, 1, 1.67, ice, 1.46)
    }
    for (let i = -half * 1.56; i < half * 1.56; i += 47) {
      if (Math.abs(i) > half) slab(x + i, 0, 6, 31, steel)
      for (let j = 0; j < 3; j++) lamp(x + i + j * 15.6, 33, amber, 0.92)
    }
    slab(x - half * 1.56, 27, half * 3.12, 5, steel)
    slab(x - half * 1.56, 28, half * 3.12, 1.71, amber, 0.82)
  }

  function stacks(deg, n, height) {
    const x = quay(deg)
    for (let i = 0; i < n; i++) {
      const u = x + 54 * i,
        h = height * range(0.72, 1)
      for (let j = 0; j < 12; j++) {
        const width = 18 - j * 0.55
        const c = j > 7 && j % 2 ? [92, 68, 98] : [41, 40, 72]
        slab(u - width / 2, (j * h) / 12, width, h / 12, c)
        slab(u - width / 2, (j * h) / 12, width * 0.24, h / 12, c, 1.65)
        if (j > 7) slab(u - width / 2 - 2, (j * h) / 12, width + 4, 1.8, steel)
      }
      lamp(u, h, rose, 1.76)
      lamp(u - 5, h * 0.74, amber)
    }
  }
  // The eastern skyline frames the span. Keep its centre open so the
  // player can read both towers, the boost strips and the foundry bend.
  for (const [a, b, h] of [
    [-90, -58, 63],
    [-42, 26, 108],
    [34, 61, 82],
    [64, 113, 128],
    [116, 168, 93],
    [184, 250, 67],
    [261, 270, 71]
  ])
    blocks(a, b, h, true)
  blocks(-38, -19, 197)
  blocks(-15, 14, 146)
  blocks(20, 29, 132)
  for (const i of [-1, 1]) {
    const x = quay(8) + i * 48
    facade(x, 74, 237 - i * 12, {
      ribs: 3,
      accent: i === 1 ? violet : rose,
      cut: t => [0, 1 - 0.12 * t],
      lit: 0.45
    })
  }
  arch(-9, 198)
  for (const [a, h] of [
    [57, 164],
    [62, 123],
    [70, 198],
    [74, 244],
    [78, 148],
    [82, 212],
    [87, 174],
    [92, 156],
    [100, 146],
    [103, 71]
  ]) {
    facade(quay(a), range(48, 96), h, { accent: pick([amber, ice, ice, null]), ribs: 4, lit: 0.44 })
  }
  blocks(65, 79, 122)
  lantern(96.3)
  blocks(79, 108, 78)
  blocks(122, 152, 133)
  for (const [a, h] of [
    [122, 118],
    [126, 179],
    [130, 210],
    [133, 115],
    [144, 106],
    [150, 84]
  ])
    facade(quay(a), range(53, 96), h, { accent: a === 130 ? violet : null, ribs: 5 })
  arcHotel(139, 167, 216, [255, 202, 131])
  arch(162, 263)
  blocks(166, 177, 54)
  stacks(186, 2, 136)
  for (const a of [178, 193, 197, 202]) gantry(a, -1)
  blocks(181, 215, 47)
  stacks(222, 3, 184)
  blocks(211, 241, 67)
  for (const a of [238, 245, 253, 257]) gantry(a)
  blocks(245, 273, 42)
  stacks(-82, 2, 114)
  for (const a of [-75, -69, -62]) gantry(a, -1)
  blocks(-69, -34, 35)

  // Pools of light at the quay walls, with dark lengths in between.
  for (let x = 0; x < turn; ) {
    const w = range(21, 169)
    const h = range(7, 18)
    const tone = pick([amber, amber, ice, paper, rose])
    const front = pick([
      [18, 26, 54],
      [24, 27, 51],
      [26, 36, 61]
    ])
    slab(x, 0, w, h, front)
    if (random() < 0.58) {
      const level = range(0.5, 1.6)
      for (let i = 0; i < w - 5; i += 6) slab(x + i, h - 3, 4.2, 1.94, tone, level * range(0.12, 1))
    }
    slab(x, 0, w, 4, [12, 19, 44])
    const spacing = range(18, 34),
      gain = range(0.69, 1.47)
    for (let i = range(1, 12); i < w; i += spacing) {
      const mast = range(8, 20)
      slab(x + i, 3, 1, mast, steel)
      lamp(x + i, 3 + mast, tone, gain * range(0.86, 1.1))
    }
    x += w - 1.8
  }
  for (const a of [34, 53, 96, 117, 154, 186, 233, 251, 282, 344]) {
    const x = quay(a),
      h = range(7, 14),
      w = range(83, 169)
    for (let i = 0; i < h; i++) slab(x - i * 0.98, i, w + 1.7 * i, 1, [12, 20, 43])
    slab(x + w * 0.22, h, w * 0.15, h * 0.87, [24, 29, 54])
    slab(x + w * 0.24, h * 1.62, w * 0.12, 1.8, paper, 0.94)
    antenna(x + w * 0.28, h * 1.8, h * 0.79)
    lamp(x + w, h, amber, 0.67)
  }
  // The red brick sheds of the earliest passenger wharfs run athwart
  // the taller blocks. Offset the gabled ends and pick out each bay.
  for (const deg of [71, 86, 101, 126, 146, 184, 222, 258, -11, 26]) {
    const lit = range(0.48, 1)
    const h = range(22, 39)
    const len = range(82, 125)
    const start = quay(deg)
    for (let i = 0; i < 2; i++) {
      const x = start + (len + 8) * i
      const y = h - i * 7
      slab(x, 5, len, y - 5, [64, 31, 50])
      slab(x, 3, len + 1, 7, steel)
      slab(x - 2, y, len + 4, 5, steel)
      slab(x - 1, y - 3, len + 2, 1.4, amber, lit)
      for (let a = 0; a < len - 12; a += 12) {
        const hue = paint(amber, lit * range(0.42, 1.01))
        line(x + a, 8, x + a, y, paint(rose, lit * 0.71), 1.82)
        slab(x + a + 2, 12, 8, 7, steel)
        slab(x + a + 3, y - 7, 5, 3, hue)
        if (a % 24 === 0) lamp(x + a + 3, 7, amber, 0.93)
      }
      for (let a = 0; a < 22; a++)
        slab(x + a, y - 1, 1, 2 + Math.min(a, 22 - a) * 0.7, paint([122, 45, 48], lit))
      line(x - 1, y + 1, x + 11, y + 10, amber, 1.3)
      line(x + 11, y + 10, x + 23, y + 1, amber, 1.3)
    }
  }
  return rgb
}
