import { streetGuests } from './nami-pedestrians.js'
import { market } from './nami-market.js'
import { stage } from './nami-stage.js'
import { moonLane } from './nami-moon.js'
import { lanternCarp } from './nami-lantern.js'
import { aquarium } from './nami-aquarium.js'
import { at, frame, seeded } from './nami-batch.js'
import { signUV } from './nami-graphics.js'
import { storefront } from './nami-storefront.js'

const shell = 0x657290,
  iron = 0x263752,
  copper = 0xd09661,
  metal = 0x8f9da8
const cyan = 0x62f0fd,
  pink = 0xff6088,
  warm = 0xffce81

// Eight corners on setback corporate towers. Protect the same footprint
// as the old walls so the balconies and roofs stay outside the road.
function wallRing(f, w, d, y, bevel) {
  const x = w / 2,
    z = d / 2
  if (!bevel) return [f(-x, y, z), f(x, y, z), f(x, y, -z), f(-x, y, -z)]
  return [
    f(bevel - x, y, z),
    f(x - bevel, y, z),
    f(x, y, z - bevel),
    f(x, y, bevel - z),
    f(x - bevel, y, -z),
    f(bevel - x, y, -z),
    f(-x, y, bevel - z),
    f(-x, y, z - bevel)
  ]
}

function glazing(b, rand, f, w, d, y, h, tint, sx, sy, light = 1, style = -1, bevel = 0) {
  const start = Math.floor(rand() * 16)
  const seed = Math.floor(rand() * 8)
  const floors = Math.max(1, Math.round(h / sy))
  const office = style >= 0 && style % 4 !== 3
  const row = office ? 8 : 0
  const gain = office ? 1.16 : 1
  // The window bands tile horizontally. Each vertical UV span must stay
  // inside its half of the shared atlas. Snap to whole windows and vary
  // bays between segments to break up the skyline at street level.
  let lower = wallRing(f, w, d, y, bevel)
  for (let j = 0; j < floors; ) {
    const rows = Math.min(floors - j, style < 0 ? 8 : 5 + ((seed + j) % 4))
    const v = (row + ((seed + j * 5) % (9 - rows))) / 16
    const upper = wallRing(f, w, d, y + (h * (j + rows)) / floors, bevel)
    for (let i = 0; i < lower.length; i++) {
      const next = (i + 1) % lower.length
      const a = lower[i],
        c = lower[next]
      const bays = Math.max(1, Math.round(Math.hypot(a[0] - c[0], a[2] - c[2]) / sx))
      const u = ((start + i * 3 + j) % 16) / 16
      const uv = [u, v, u + bays / 16, v + rows / 16]
      const side = bevel ? [1, 0.72, 0.39, 0.51][i % 4] : i % 2 ? 0.46 : 1
      const shade = side * (0.77 + 0.23 * Math.cos(style * 0.91 + i * 1.25 + j * 1.53))
      const fade = 0.39 + (0.61 * j) / floors
      b.face(
        [a, c, upper[next], upper[i]],
        tint,
        'city',
        uv,
        fade / (fade + (0.61 * rows) / floors),
        light * shade * gain * (fade + (0.61 * rows) / floors)
      )
    }
    lower = upper
    j += rows
  }
}

function skyscraper(b, rand, x, z, w, d, h, heading, style) {
  const { box, drum, cable, halo } = b
  const f = frame([x, 1.85, z], heading)
  const tint = [0xbbddfd, 0xffe7c2, 0xffc496, 0xb6bbe7, 0x94d7f8][style % 5]
  const edge = [cyan, pink, warm, 0x5275ff][style % 4]
  const sx = [2.52, 1.29, 1.74, 2.12, 1.48][style % 5]
  const chamfered = style % 5 === 2 || style % 5 === 3
  const bevel = () => (chamfered ? Math.min(w, d) * 0.19 : 0)
  function course(y, thick, extra, color, finish = 'steel', gain = 1) {
    if (!chamfered) return box(f(0, y, 0), w + extra, thick, d + extra, color, heading, finish, gain)
    // join takes the outside in winding order opposite to the wall quads.
    const ring = z => wallRing(f, w + extra, d + extra, z, bevel()).reverse()
    b.join(ring(y - thick / 2), ring(y + thick / 2), color, finish, 0.8, true, gain)
  }
  let level = 0
  const steps = style % 4 === 0 && h > 46 ? 3 : 1
  for (let i = 0; i < steps; i++) {
    const height = steps === 1 ? h : i === 0 ? h * 0.69 : h * 0.155
    glazing(b, rand, f, w, d, level, height, tint, sx, 3.26, 0.93 + rand() * 0.55, style, bevel())
    if (i === 0) course(2.8, 5.9, 0.1, iron)
    for (let y = 11; y < height - 2; y += 16) course(level + y, style % 3 === 0 ? 1.3 : 0.62, 0.32, 0x25314b)
    if (style % 3 === 0 && !chamfered) {
      for (const k of [-1, 1]) {
        box(f(k * w * 0.412, level + height * 0.5, 0), 1.15, height, d + 1, iron, heading)
        box(
          f(k * w * 0.412, level + height * 0.5, d * 0.5 + 0.56),
          0.33,
          height,
          0.11,
          edge,
          heading,
          'flat',
          1.08
        )
      }
    }
    level += height
    course(level, 1.6, 0.24, 0x25364c)
    if (style % 2 === 0) course(level - 0.85, 0.24, 0.38, edge, 'flat', 0.83)
    if (i < steps - 1) {
      w *= 0.78
      d *= 0.74
    }
  }
  // Ventilated plant rooms, a stepped hotel crown and offset lift cores
  // avoid a level roofline even on the shorter buildings by the quay.
  if (style % 3 === 1) {
    for (let i = 0; i < 3; i++) {
      const width = w * (0.72 - i * 0.12),
        depth = d * (0.68 - i * 0.11),
        y = h + 2 + i * 3.3
      box(f(i * 0.46, y, 0), width, 3.55, depth, iron, heading)
      for (const side of [-1, 1]) {
        const uv = [0, 0.8125, 0.625, 0.875]
        b.panel(
          f(i * 0.46, y + 0.32, 0.5 * side * (depth + 0.07)),
          width - 0.38,
          2.26,
          heading + (side < 0 ? Math.PI : 0),
          'city',
          uv,
          0xffddaa,
          1.15,
          0.61
        )
      }
    }
  } else {
    const x = (style % 2 ? 0.16 : -0.13) * w
    box(f(x, h + 1.8, 0), w * 0.54, 3.6, d * 0.63, 0x555e73, heading)
    for (let k = 0; k < 2; k++) box(f(x, h + 1 + k * 1.22, 0), w * 0.56, 0.36, d * 0.65, iron, heading)
    if (style % 4 === 0) {
      box(f(0, h + 4.11, 0), w * 0.78, 0.47, d * 0.68, iron, heading)
      box(f(0, h + 3.75, 0), w * 0.78, 0.17, d * 0.68, edge, heading, 'flat', 1.26)
    }
  }
  if (style % 3 === 2) drum(f(1, h + 4, 1), 1.4, 3.33, 1.4, iron, 8)
  if (style % 3 === 1) {
    const mast = 14 + rand() * 15
    cable(f(0, h + 4, 0), f(0, h + mast, 0), 0.44, 0xb9bec9)
    box(f(0, h + mast, 0), 0.58, 0.59, 0.58, 0xff5146, heading, 'pulse' + (style % 4), 2.2)
    halo(f(0, h + mast, 0), 4, 4, 0xff4e34, heading, 1)
    for (const k of [-1, 1]) cable(f(k * w * 0.44, h + 4, 0), f(0, h + mast - 2, 0), 0.07, shell)
  }
}

export function* skyline(b, rand, clear) {
  // The gaps between districts are water channels. Leave the approach to
  // the bridge and the sight line through the east port especially open.
  const { box, reflect, halo } = b
  function block(cx, cz, cols, rows, step, maxHeight, zone) {
    b.zone(zone)
    const w = cols * step,
      d = rows * step
    box([cx, 0.46, cz], w, 2.91, d, 0x39445f)
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rows; j++) {
        const x = cx + (i - (cols - 1) * 0.5) * step
        const z = cz + (j - (rows - 1) * 0.5) * step
        const wide = step * (0.64 + rand() * 0.24),
          deep = step * (0.5 + rand() * 0.42)
        const angle = (rand() - 0.5) * 0.18
        const h = 15 + maxHeight * (0.18 + rand() ** 2 * 0.82)
        const style = (rand() * 15) | 0
        if (!clear([x, 0, z], wide, deep, angle, 14)) continue
        skyscraper(b, rand, x, z, wide, deep, h, angle, style)
      }
    for (const sign of [-1, 1]) {
      for (let x = -w * 0.47, i = 0; x < w * 0.47; x += 17, i++) {
        const z = cz + sign * (d * 0.5 + 0.23)
        const color = i % 3 === 0 ? warm : cyan
        box([cx + x, 2.33, z], 4, 0.23, 0.37, color, 0, 'flat', 2)
        halo([cx + x, 2.35, z], 8, 5, color, 0, 1.25)
        reflect([cx + x, 0.06, z], 7, 15 + rand() * 15, color, sign === 1 ? 0 : Math.PI, 0.96)
      }
    }
  }
  yield
  block(-149, -105, 6, 3, 27, 79, 'Outer wharves')
  yield
  block(-334, 66, 3, 7, 28, 93, 'Outer wharves')
  yield
  block(-321, 262, 3, 5, 26, 57, 'Outer wharves')
  // The old warehouse island occupied the new shipping channel.
  // Keep the lights and windows of the remaining city on their own seed.
  rand = seeded(732530855)
  yield
  block(132, 233, 4, 3, 27, 99, 'South bank')
  yield
  block(94, 81, 4, 3, 26, 65, 'South bank')
  yield
  block(-115, 159, 3, 2, 26, 60, 'Canal')
  yield
  block(-36, -248, 8, 3, 28, 112, 'Canal')
  yield
  block(180, -270, 5, 2, 28, 64, 'Canal')
  yield
  block(324, -72, 2, 5, 26, 80, 'Canal')
}

function rooftop(b, rand, f, heading, w, h) {
  const { box, cable, drum } = b
  box(f(0, h, 0), w + 0.35, 0.42, 10.36, shell, heading)
  box(f(-w * 0.18, h + 1.16, -1), 4.51, 2.34, 4.12, 0x4a5674, heading)
  for (let k = 0; k < 3; k++) box(f(2, h + 1.14 + k * 0.37, -1.4), 0.22, 0.14, 2.22, iron, heading)
  if (rand() < 0.6) {
    box(f(w * 0.26, h + 1.28, 0.6), 1.86, 2.47, 1.78, iron, heading)
    drum(f(w * 0.26, h + 2.49, 0.6), 1.23, 2.13, 1.23, 0x8e939d, 10)
    for (const y of [2.54, 4.61]) drum(f(w * 0.26, h + y, 0.6), 1.33, 0.16, 1.33, shell, 10)
  } else {
    cable(f(2, h, 0.3), f(2, h + 5.9, 0.3), 0.124, metal)
    for (let i = 0; i < 4; i++)
      cable(f(0.63, h + 3.5 + 0.62 * i, 0.3), f(3.37, h + 3.5 + 0.62 * i, 0.3), 0.11, metal)
  }
}

function apartment(b, rng, p, heading, w, floors, id, station, side, business) {
  const { box, panel, halo, drum } = b
  const f = frame(p, heading)
  const h = 4.6 + 3.13 * floors
  const wall = [0xbac3d4, 0x7d8bac, 0x79869a, 0xc0aa9a, 0xaf9994][id % 5]
  const color = [cyan, warm, pink, warm][id % 4]
  // The walkway sits on a deep concrete quay, just below road height.
  // Stop the lower foundation inside the deck, beneath the paving at y=0.
  b.block(f(0, -p[1] / 2 - 0.57, 1.1), w + 0.08, p[1] + 0.58, 12.45, 0x465068, heading)
  b.block(f(0, -0.31, 1.33), w + 0.19, 0.59, 12.81, 0x8794a4, heading)
  b.block(f(0, 2.24, -0.52), w, 4.55, 8.96, wall, heading)
  b.block(f(0, 3.97, 4.46), w, 1.22, 1.12, wall, heading)
  glazing(b, rng, f, w, 10, 4.48, h - 4.47, id % 2 ? 0xfff3db : 0xbdd5ff, 3.14, 3.13, 1.07)
  for (const k of [-1, 1]) {
    box(f(k * w * 0.465, h / 2, 0), 0.61, h, 10.5, wall, heading)
    box(f(k * w * 0.501, h / 2, 3), 0.23, h, 0.95, iron, heading)
  }
  for (let j = 0; j < floors; j++) {
    const y = 4.5 + j * 3.13
    box(f(0, y, 5.42), w + 0.2, 0.29, 1.46, wall, heading)
    box(f(0, y + 1.09, 6.05), w, 0.1, 0.13, metal, heading)
    box(f(0, y + 0.52, 6.0), w, 0.73, 0.14, id % 2 ? 0x415470 : 0x304057, heading)
    for (let k = -1; k <= 1; k++) {
      const x = k * w * 0.31
      b.cable(f(x, y + 0.11, 6.04), f(x, y + 1.19, 6.04), 0.104, wall)
      if (j % 2 === 0 && k === 1) {
        box(f(x, y + 1.93, 5.25), 1.14, 0.77, 0.57, 0xb2bebf, heading)
        box(f(x, y + 1.93, 5.55), 0.61, 0.55, 0.03, iron, heading)
      }
    }
  }
  // The first floors carry wet awnings, recessed offices and running
  // conduits. Their depth matters when the camera skims the inside rail.
  if (id % 3 === 0) {
    const x = 0.403 * w
    box(f(x, h * 0.5, 5.92), 0.21, h, 0.26, 0x958479, heading)
    for (let j = 0; j < floors; j++) box(f(x, 4.69 + j * 3.13, 5.92), 0.25, 0.16, 0.31, iron, heading)
  } else if (id % 3 === 1) {
    // Air conditioner installation on the exposed flank.
    for (const side of [-1, 1]) {
      const wall = w * 0.5 * side
      box(f(wall, 2.7, 0.9), 0.89, 1.4, 2.24, 0x747f87, heading)
      for (let i = 0; i < 5; i++)
        box(f(wall + 0.46 * side, 2.22 + i * 0.23, 0.9), 0.06, 0.11, 1.87, iron, heading)
    }
  }
  rooftop(b, rng, f, heading, w, h)
  const shop = id % 4
  b.interior(() => {
    for (let q = 0; q < 2; q++) storefront(b, f, heading, w, id, q)
  })
  // Keep shop queues clear of the indoor counter stools, side menus
  // and rainwater pipes. The pavement is level within each frontage.
  const guests = tenants[id]
  if (guests) {
    const [role, x, z] = guests
    streetGuests(b, role, station - side * x * w, side, f(x * w, 0, z), heading)
  }
  box(f(0, 3.65, 5.91), w + 0.23, 0.33, 2.1, id % 3 === 0 ? copper : iron, heading)
  const lamp = id % 2 ? -1 : 1
  box(f(w * lamp * 0.214, 3.45, 6.63), w * 0.39, 0.089, 0.1, color, heading, 'flat', 1.63)
  halo(f(w * lamp * 0.214, 3.43, 6.92), w * 0.85, 4.7, color, heading, 0.52)
  if (!business || id % 3 === 1) {
    const half = w * 0.46
    for (let j = 0; j < 8; j++) {
      const x = half * (j * 0.25 - 0.875)
      const width = half * 0.245
      const fabric = j % 2 ? [0x723344, 0x2a535e, 0x3b455d][id % 3] : 0xdbcaaa
      const top = 3.5
      // Each tenant sets the pitch and reach of its own canvas.
      const reach = x * lamp > 0 ? 7.04 : 6.31
      const edge = reach > 7 ? 3.08 : 3.26
      const a = x - width * 0.5,
        z = x + width * 0.5
      b.face([f(a, edge, reach), f(z, edge, reach), f(z, top, 5.32), f(a, top, 5.32)], fabric)
      b.face(
        [f(a, edge - 0.19, reach), f(z, edge - 0.19, reach), f(z, edge, reach), f(a, edge, reach)],
        fabric
      )
      if (j === 0 || j === 7) {
        const u = half * Math.sign(x)
        b.beam(f(u, 3.36, 5.16), f(u, edge - 0.045, reach), 0.099, iron)
      }
    }
  }
  if (!business) return
  const lit = id % 2 === 0 ? 'pulse' + (id % 4) : 'flat'
  const y0 = 6.14 + (id % 3) * 1.65
  const bladeHeight = 5.19 + ((id * 3) % 5)
  const bladeWidth = 1.9 + (id % 4) * 0.27
  const wing = f(-w * 0.31, y0, 7.14)
  const faceH = heading + ((business > 0 ? -1 : 1) * Math.PI) / 2
  const billboard = frame(wing, faceH)
  box(wing, bladeWidth, bladeHeight, 0.64, iron, faceH)
  for (const y of [y0 - bladeHeight * 0.39, y0 + bladeHeight * 0.39])
    box(f(-w * 0.31, y, 6.19), 0.37, 0.29, 2.53, shell, heading)
  for (const side of [-1, 1]) {
    panel(
      billboard(0, 0, 0.347 * side),
      bladeWidth - 0.11,
      bladeHeight - 0.13,
      side === 1 ? faceH : faceH + Math.PI,
      'signs',
      signUV('blade' + ((id + Math.floor(id / 8) * 3) % 8)),
      0xffffff,
      1.06
    )
    box(
      billboard(side * (bladeWidth * 0.5 + 0.015), 0, 0),
      0.091,
      bladeHeight - 0.02,
      0.51,
      color,
      faceH,
      lit,
      1.4
    )
  }
  halo(billboard(0, 0, 0.47), 6, 12, color, faceH, 0.27)
  if (id % 3 === 0 || id % 5 === 1) {
    const plaque = f(w * 0.11, 5.28, 6.34)
    box(plaque, 5.75, 2.1, 0.43, iron, heading)
    panel(f(w * 0.11, 5.28, 6.59), 5.53, 1.98, heading, 'signs', signUV('shop' + shop), 0xffffff, 1.13)
  }
  if (id % 3 === 0)
    for (let j = 0; j < 6; j++) {
      const x = (j - 2.5) * 1.12
      drum(f(x, 2.42, 6.74), 0.31, 0.62, 0.31, 0xff8055, 8, 'flat', 1.42)
      drum(f(x, 3.04, 6.74), 0.22, 0.31, 0.13, iron, 6)
      halo(f(x, 2.75, 7.16), 1.91, 2.34, warm, heading, 1.1)
    }
}

function streetWire(b, a, e) {
  for (const j of [0, 1]) {
    let last = a
    for (let i = 1; i <= 5; i++) {
      const t = i / 5
      const p = [
        a[0] + t * (e[0] - a[0]),
        a[1] + t * (e[1] - a[1]) - (3 + j * 2.4) * t * (1 - t),
        a[2] + t * (e[2] - a[2])
      ]
      b.cable(last, p, 0.047, iron)
      last = p
    }
  }
}

export function billboard(b, p, heading, w, design) {
  const { box, panel, halo, beam } = b
  const f = frame(p, heading),
    h = design === 'koi' ? w * 0.6 : w
  const light = design === 'koi' ? cyan : pink
  for (const side of [-1, 1]) {
    box(f(side * w * 0.34, -p[1] * 0.5, -0.82), 0.72, p[1] + 1.3, 1.22, iron, heading)
    beam(f(side * w * 0.34, -h * 0.5 - 3.2, -0.8), f(0, -h * 0.5, -0.8), 0.46, shell)
  }
  box(p, w + 0.62, h + 0.62, 1.07, iron, heading)
  panel(f(0, 0, 0.556), w, h, heading, 'signs', signUV(design), 0xffffff, 0.98)
  box(f(0, h * 0.5 + 0.19, 0), w + 0.51, 0.14, 1.12, light, heading, 'flat', 1.3)
  for (let i = 0; i < 16; i++) {
    const x = ((i - 7.5) * w) / 16
    box(f(x, -h * 0.5 - 0.19, 0.06), w / 16 - 0.08, 0.16, 1.04, light, heading, 'pulse' + (i % 4), 2)
  }
  halo(f(0, 0.28, 0.68), w * 1.32, h * 1.64, light, heading, 0.29)
}

const tenants = {
  0: ['records', -0.24, 5.93],
  1: ['conversation', -0.16, 6.65],
  2: ['friends', 0.16, 6.9],
  3: ['queue', 0.2, 6.56],
  4: ['texting', -0.295, 6.35],
  5: ['waiting', -0.2, 6.95],
  6: ['commuter', 0.24, 6.22],
  7: ['drinks', -0.13, 6.37],
  8: ['conversation', 0.24, 6.7],
  9: ['records', 0.17, 6.3],
  10: ['friends', 0.23, 6.79],
  12: ['terrace', 0.23, 6.7],
  14: ['queue', -0.13, 6.59],
  15: ['texting', 0.19, 6.72]
}

export function* residential(b, track, rand, clear, sources) {
  let id = 0
  const add = (start, end, side, shop, route = 0) => {
    let lastWire,
      lastS = -30
    for (let s = start; s <= end; ) {
      const w = 10 + rand() * 5
      const p = track.sample(s, 0, route)
      const angle = p.heading + side * Math.PI * 0.5
      const step = route ? 15.7 : 19.52
      const center = at(track, s, step * side, -0.65, route)
      if (!clear(center, w, 16.8, angle, 0)) {
        s += 4.3
        continue
      }
      const shopfront = shop && id % 5 !== 2 && id % 7 !== 6
      const floors = shopfront ? 2 + Math.floor(rand() * 5) : 1 + Math.floor(rand() * 3)
      apartment(b, rand, center, angle, w, floors, id++, s, side, shopfront ? side : 0)
      const wire = frame(center, angle)(w * 0.4, 10.2, 5.25)
      if (lastWire && s - lastS < 24) streetWire(b, lastWire, wire)
      lastWire = wire
      lastS = s
      const path = Math.max(0.81, 1 - p.curvature * step * side)
      s += (w + 1.66) / path
    }
  }
  yield
  aquarium(b, track)
  b.zone('Moon Lane', true)
  yield
  add(780, 824, -1, true)
  yield
  moonLane(b, track)
  yield
  add(920, 942, -1, true)
  yield
  add(1024, 1070, -1, false)
  yield
  add(916, 995, 1, true)
  yield
  lanternCarp(b, track)
  yield
  stage(b, track)
  b.zone('Pier town', true)
  yield
  market(b, track, sources)
  yield
  add(1219, 1236, 1, true)
}
