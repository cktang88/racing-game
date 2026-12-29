import { abbey } from './abbey.js'
import { gardens, wallVine } from './vale-gardens.js'
import { finishBuild } from './build-steps.js'
import { leafEdges } from './leaf-edges.js'
import * as T from 'three'
import { batches, frame, randomSource, tau, MID } from './lido-batch.js'
import { nursery } from './lido-plants.js'
import { dividerRoom, roadSections } from './ribbons.js'
import { courseTextures } from './textures.js'

const { sin, cos, PI } = Math
const timber = 0x76462c,
  oak = 0xb17442,
  iron = 0x332025,
  shadow = 0x433333,
  ivory = 0xffefca
const dye = [0x803830, 0x2e6365, 0xe59825, 0x666a35, 0x354c70]

// Both ends of the circuit use the same stone charts as the fortified ridge.
// No copies of the charts are loaded for repeated street frontages.
export function villageBatch(group, software) {
  const loader = courseTextures(group)
  const foundation = group.children.find(o => o.material?.name === 'Bellfort retaining wall')?.material
  const map = (name, color = true) => {
    if (name === 'rubble' && foundation?.map) return foundation.map
    if (name === 'rubble-normal' && foundation?.normalMap) return foundation.normalMap
    const t = loader.load(
      (/^(limestone|rubble|vitrail|quarries|caustic)/.test(name) ? '/vale/' : '/lido/') + name + '.webp'
    )
    if (color) t.colorSpace = T.SRGBColorSpace
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.anisotropy = 4
    return t
  }
  const common = { vertexColors: true, side: T.DoubleSide }
  const tint = file => new T.MeshLambertMaterial({ ...common, map: file ? map(file) : null })
  function stone(name, relief) {
    if (software) return tint(name)
    return new T.MeshStandardMaterial({
      ...common,
      map: map(name),
      normalMap: map(relief, false),
      normalScale: new T.Vector2(0.84, 0.84),
      ...(name === 'ashlar' ? { aoMap: map('ashlar-arm', false), aoMapIntensity: 0.72 } : {}),
      roughness: 0.93
    })
  }
  const vitrail = map('vitrail')
  const leaves = group.getObjectByName('Bellfort · oak groves')?.material.map || map('groves')
  return batches(
    group,
    {
      jewel: new T.MeshBasicMaterial({
        ...common,
        map: vitrail,
        color: new T.Color(2.12, 1.96, 2.24)
      }),
      painted: new T.MeshLambertMaterial({ ...common, map: vitrail }),
      gilding: new T.MeshStandardMaterial({
        ...common,
        metalness: 0.62,
        roughness: 0.34,
        envMapIntensity: 0.72
      }),
      caustic: new T.MeshBasicMaterial({
        ...common,
        map: map('caustic'),
        transparent: true,
        opacity: 0.74,
        depthWrite: false,
        forceSinglePass: true,
        blending: T.AdditiveBlending,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -2
      }),
      leaf: leafEdges(new T.MeshBasicMaterial({ ...common, map: leaves, alphaTest: 0.5 })),
      ashlar: stone('ashlar', 'ashlar-normal'),
      masonry: stone('rubble', 'rubble-normal'),
      glass: new T.MeshStandardMaterial({
        ...common,
        map: map('quarries'),
        metalness: 0.29,
        roughness: 0.23,
        envMapIntensity: 0.67
      }),
      walls: stone('limestone', 'limestone-normal'),
      roof: tint('roof'),
      bark: tint('bark'),
      canvas: tint(),
      trim: tint(),
      surf: { map: { offset: {} } },
      shade: new T.MeshBasicMaterial({
        ...common,
        map: map('canopy', false),
        color: 0x291d23,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        forceSinglePass: true,
        transparent: true
      })
    },
    undefined,
    true
  )
}

// Local +Z faces the road. Pointed shop openings and paired lights are
// inset into the stone and bounded by a raised archivolt and string course.
function opening(b, f, x, y, z, r, h, ground, lit, bay) {
  const uSeed = sin(x * 4.19 + f(x, y, z)[0] * 0.078 + y * 8.13)
  const fan = ground && bay?.style === 'door'
  const pane = 0.5 + 0.5 * uSeed
  const ring = []
  const curve = (t, rad) => f(x + rad * t, y + h + rad * (1 - t * t) * (1.22 - Math.abs(t) * 0.32), z)
  for (let i = 0; i <= 10; i++) {
    const t = 1 - i / 5
    ring.push(curve(t, r))
    if (i)
      b.face(
        [ring[i - 1], ring[i], curve(t, r + 0.13), curve(t + 0.2, r + 0.13)],
        i % 2 ? ivory : 0xe3b992,
        'trim',
        null,
        0.84
      )
  }
  // Reflect the sky at the top of the opening and the darker street
  // below the transom. Project the reveal and leave a shadow under it.
  const lower = ground ? h * 0.92 : 0
  const frameColour = ground ? 0xc5a77c : 0xc8b699
  const glass = lit
    ? 0xde9c57
    : ground
      ? 0x495059
      : pane > 0.64
        ? 0xc5c4bc
        : pane > 0.38
          ? 0xa4b3bb
          : 0x7f7566
  b.face(
    [f(x - r, y + lower, z), f(x + r, y + lower, z), ...ring],
    glass,
    'glass',
    null,
    0.23 + pane * 0.26,
    0.6 + pane * 0.37
  )
  const lintel = (t, rad, d, light) => [
    ...f(x + rad * t, y + h + rad * (1 - t * t) * (1.22 - Math.abs(t) * 0.32), z + d),
    t,
    0,
    light
  ]
  const top = (width, depth, light) =>
    Array.from({ length: 11 }, (_, i) => lintel(1 - i / 5, width, depth, light))
  b.sheet(
    [top(r, 0.005, 0.26), top(r, 0.14, 0.6), top(r + 0.13, 0.16, 0.95), top(r + 0.155, 0, 0.47)],
    frameColour,
    'trim',
    MID
  )
  if (ground) {
    // Timber fanlight on the shop doors.
    const spokes = fan ? 8 : 4
    for (let i = 1; i < spokes; i++) {
      const t = cos((i * PI) / spokes)
      b.beam(
        f(x, y + h, z + 0.061),
        f(x + r * t, y + h + r * (1 - t * t) * (1.22 - Math.abs(t) * 0.32), z + 0.061),
        0.028,
        0.019,
        timber,
        4,
        'trim',
        MID
      )
    }
    b.beam(
      f(x - r, y + h * 0.95, z + 0.05),
      f(x + r, y + h * 0.95, z + 0.05),
      0.09,
      0.09,
      timber,
      4,
      'trim',
      MID
    )
  } else {
    for (let i = 1; i <= 2; i++)
      b.beam(
        f(x - r, y + (h * i) / 3, z + 0.028),
        f(x + r, y + (h * i) / 3, z + 0.028),
        0.018,
        0.018,
        iron,
        4,
        'trim',
        MID
      )
  }
  for (const d of [-1, 1]) {
    const u = x + d * (r + 0.065)
    const jamb = (a, depth, l) => [y, y + h].map(v => [...f(x + d * a, v, z + depth), a, v, l])
    b.sheet(
      [jamb(r, 0.002, 0.34), jamb(r, 0.14, 0.66), jamb(r + 0.13, 0.16, 0.94), jamb(r + 0.155, 0, 0.64)],
      frameColour,
      'trim',
      MID
    )
    b.face(
      [f(u - 0.065, y, z), f(u + 0.065, y, z), f(u + 0.065, y + h, z), f(u - 0.065, y + h, z)],
      frameColour,
      'trim',
      null,
      0.55
    )
  }
  if (ground) {
    const { style, depth, yaw } = bay
    const top = y + h * 0.94
    const back = z - depth
    // Splayed stone reveals, a deep lintel and the floor run back to
    // the door or the shelves. Only these short bays need interiors.
    for (const sign of [-1, 1]) {
      const q = x + sign * r
      b.face(
        [f(q, y, back), f(q, y, z), f(q, top, z), f(q, top, back)],
        0xa99075,
        'ashlar',
        [0, 0, depth / 4, 0.61],
        0.32,
        0.68
      )
    }
    b.face([f(x - r, top, back), f(x + r, top, back), f(x + r, top, z), f(x - r, top, z)], timber, 'bark')
    b.face([f(x - r, y, back), f(x + r, y, back), f(x + r, y, z), f(x - r, y, z)], 0x917b63, 'ashlar')
    b.face(
      [f(x - r, y, back), f(x + r, y, back), f(x + r, top, back), f(x - r, top, back)],
      style === 'stall' ? 0x462817 : pane > 0.5 ? oak : 0x765037,
      'bark',
      [pane, 0, pane + 0.84, 0.93],
      0.35,
      style === 'stall' ? 0.34 : 0.93
    )
    if (style === 'stall') {
      b.box(f(x, 0.12, z - 0.3), 2 * r, 1.58, 0.47, timber, yaw, 'bark')
      b.box(f(x, 0.94, z - 0.22), 2 * r + 0.12, 0.12, 0.72, oak, yaw)
      for (const level of [1, 1.48]) {
        const offset = level === 1 ? z - 0.15 : back + 0.19
        if (level > 1) b.box(f(x, level - 0.06, offset), 2 * r, 0.12, 0.38, oak, yaw, 'trim', MID)
        // Turned earthenware, each jar a stack of tapering rings.
        for (let j = -2; j <= 2; j++) {
          const u = x + j * r * 0.34
          const height = 0.27 + 0.11 * cos(u * 7.2 + level)
          const c = [0xe8b880, 0xc17049, 0x859269, 0xecbd71, 0x9f4e29][j + 2]
          const pt = t => f(u, level + height * t, offset)
          b.beam(pt(0), pt(0.62), 0.073, 0.122, c, 7, 'trim', MID)
          b.beam(pt(0.62), pt(1), 0.122, 0.05, c, 7, 'trim', MID)
          b.beam(pt(1), pt(1.12), 0.05, 0.07, c, 7, 'trim', MID)
        }
      }
      for (const sign of [-1, 1])
        b.box(
          f(x + sign * (r - 0.075), 1.43, z - 0.35),
          0.14,
          1.25,
          0.7,
          pane > 0.5 ? 0x626148 : 0x863727,
          yaw,
          'trim',
          MID
        )
    } else {
      const planks = style === 'door' ? 10 : 7
      for (let j = 1; j < planks; j++) {
        const u = x + r * ((2 * j) / planks - 1)
        b.beam(f(u, y, back + 0.007), f(u, top, back + 0.007), 0.013, 0.013, timber, 3, 'trim', MID)
      }
      const straps = style === 'door' ? [0.29, 0.78] : [0.22, 0.54, 0.84]
      for (const sign of [-1, 1])
        for (const dy of straps) {
          b.beam(
            f(x + sign * r * (0.18 + 0.25 * pane), y + h * dy, back + 0.038),
            f(x + sign * r * 0.97, y + h * dy, back + 0.038),
            0.045,
            0.063,
            iron,
            4,
            'trim',
            MID
          )
        }
      b.beam(f(x, y, back + 0.034), f(x, top, back + 0.034), 0.045, 0.045, timber, 4, 'trim', MID)
    }
  }
  b.beam(
    f(x, ground ? y + h * 0.94 : y, z + 0.045),
    f(x, y + h + r * 1.2, z + 0.045),
    ground ? 0.04 : 0.058,
    0.047,
    ground ? timber : 0xa48969,
    5,
    'trim',
    MID
  )
  if (!ground)
    b.beam(f(x - r, y + h, z + 0.045), f(x + r, y + h, z + 0.045), 0.045, 0.045, 0x907155, 4, 'trim', MID)
}

function market(b, f, yaw, x, z, color) {
  // The market floor bridges the step between the deck and the lower
  // strip fields. Sink the stone foot well below the steepest grade.
  b.box(f(x, -3.39, z + 1.1), 4.36, 5.38, 2.38, 0xe4c79f, yaw, 'ashlar')
  const span = 4,
    width = span / 8
  for (const side of [-1, 1]) {
    b.box(f(x + 1.95 * side, 0.7, z + 1.94), 0.115, 3.85, 0.115, timber, yaw)
    b.beam(f(x + 1.95 * side, 2.53, z + 1.94), f(x + 1.95 * side, 3.2, z), 0.065, 0.065, timber)
  }
  for (let i = 0; i < 8; i++) {
    const a = x - 2 + i * width,
      c = a + width,
      stripe = i % 2 ? color : ivory
    const row = (y, d) => [f(a, y, z + d), f(c, y, z + d)]
    const front = row(2.58, 2.1)
    b.face([...front, ...row(3.2, 0).reverse()], stripe, 'canvas')
    b.face(
      [front[0], f(a, 2.36, z + 2.1), f((a + c) / 2, 2.24, z + 2.1), f(c, 2.36, z + 2.1), front[1]],
      stripe,
      'canvas',
      null,
      0.65
    )
  }
  b.box(f(x, 0.04, z + 1.46), 3.8, 1.92, 0.8, timber, yaw, 'bark')
  b.box(f(x, 1, z + 1.46), 4.1, 0.13, 1, oak, yaw)
  for (let i = 0; i < 12; i++) {
    const u = x - 1.74 + i * 0.31
    b.beam(
      f(u, 1.06, z + 1.45),
      f(u, 1.31 + 0.13 * sin(i * 7), z + 1.45),
      0.22,
      0.035,
      [0xd0a75e, 0xaf3828, 0x825628][Math.floor(i / 4)],
      6,
      'trim',
      MID
    )
  }
}

// Keep the iron straps on the timber as the shutter swings away from
// the wall. Narrow joins in the paint and a sun-faded top catch raking light.
function shutter(b, hinge, yaw, sign, colour, w, h) {
  const age = sin(hinge[0] * 1.7 + hinge[1] + hinge[2] * 2.1)
  const angle = age < -0.82 ? 2.54 - 0.56 * age : 0.26 + (0.8 + age) * 0.45
  const f = frame(hinge, yaw + sign * angle)
  const panel = (a, c, y, top, d, color, bottom, light) =>
    b.face(
      [f(a, y, d), f(c, y, d), f(c, top, d), f(a, top, d)],
      color, 'trim', null, bottom, light, MID
    )
  const width = w * sign
  const front = angle > PI / 2 ? -1 : 1
  // Retain the reverse face on leaves turned almost edge-on.
  panel(0, width, 0, h, 0, timber, 0.38, 0.73)
  for (let i = 0; i < 3; i++) {
    const light = 0.72 + 0.16 * sin(age * 7 + i * 2.35)
    panel(width * i / 3, width * (i + 0.95) / 3, 0, h, front * 0.034, colour, light * 0.38, light)
  }
  b.face(
    [f(width, 0), f(width, 0, front * 0.034), f(width, h, front * 0.034), f(width, h)],
    colour, 'trim', null, 0.19, 0.56, MID
  )
  for (const v of [0.18, 0.83]) panel(0, width * 0.93, h * v, h * v + 0.064, front * 0.051, iron, 0.45, 1)
}

// Window reveals hide the back, top and edges. Only the exposed pane
// needs a reflective face and a low gradient from the shaded street.
function pane(f, x, y, z, r, h) {
  return [f(x - r, y, z), f(x + r, y, z), f(x + r, y + h, z), f(x - r, y + h, z)]
}

function house(b, p, side, random, farm, shop) {
  const vary = randomSource(1103 + Math.abs(Math.floor(p.x * 151 + p.z * 811)))
  const yaw = p.heading + (side * PI) / 2 + (vary() - 0.5) * 0.14,
    f = frame([p.x, p.y, p.z], yaw)
  const w = farm ? 11 + vary() * 3.1 : 8.5 + 3 * random(),
    d = farm ? 9 : 7.5
  const floors = farm ? 0 : random() < 0.46 ? 2 : 1
  // The raised Belfry route looks across the rooftops. Alternate short
  // hipped roofs with high storage lofts like the Grand Veneur in Cordes.
  // Keep this independent of the random stream used to place the street.
  const style = sin(p.x * 0.131 + p.z * 0.198)
  const loft = !farm && style > 0.52
  const h = 4.05 + floors * 3.25 + random() * 0.5 + (farm ? 0 : vary() * 1.3) + (loft ? 2.01 : 0)
  const tint = [0xe5cda7, 0xcfac8e, 0xe1ad80, 0xf1d5ba][Math.floor(random() * 4)]
  const half = w / 2,
    front = d / 2
  const hip = !farm && style < -0.51 ? 0.65 * half : 0
  const shade = dye[Math.floor(random() * dye.length)]
  const plaster = random() < 0.47 && !farm
  const bays = farm ? 2 : 3
  const doors = Array.from({ length: bays }, (_, i) => {
    const span = w / bays
    const style = farm ? 'door' : i === (shop ? 2 : 1) ? 'stall' : i === 0 ? 'door' : 'store'
    const offset = style === 'stall' ? 0.18 : -0.1
    return {
      x: span * (i + 0.5) - half + offset + 0.11 * sin(i * 1.5 + p.x),
      r: farm ? 1.42 : Math.min(span * 0.4, style === 'stall' ? 1.29 : style === 'store' ? 0.89 : 1.02),
      depth: style === 'stall' ? 1.54 : style === 'door' ? 0.19 : 0.59,
      style,
      yaw
    }
  })
  // Lay courses in each wall's own frame. Otherwise changing the angle
  // of a house stretches the stone diagonally across the end elevation.
  function storey(width, depth, bottom, top, colour, finish, r0, r1) {
    const pitch = finish === 'walls' ? 3.3 : 4.55
    const origin = p.x * 0.17 + p.z * 0.39
    for (let i = 0; i < 4; i++) {
      const g = frame(f(0, 0), yaw + (i * PI) / 2)
      const length = i % 2 ? depth : width
      if (i === 0 && bottom === -0.7) {
        let left = -half
        function pier(right) {
          const row = (y, q) => [left, right].map(x => [...g(x, y, front), origin + x / pitch, y / pitch, q])
          b.sheet([row(bottom, r0), row(top, r1)], colour, finish)
        }
        for (const { x, r } of doors) {
          pier(x - r)
          left = x + r
        }
        pier(half)
        continue
      }
      const outward = (i % 2 ? width : depth) / 2
      const stations = i === 2 || bottom < -1 ? 2 : 4
      const strip = (level, light) =>
        Array.from({ length: stations + 1 }, (_, k) => {
          const x = (k / stations - 0.5) * length
          // Differentiate the washed corners, patches of fresh lime and
          // the dark streaks below each projecting wooden floor.
          const wash = sin(origin + 2.29 * k + i) * cos(0.31 * level + k)
          const damp = level < 4 ? 0.29 : 0.19
          const q = light * (0.92 + damp * wash) * (k === 0 || k === stations ? 0.68 : 1)
          return [...g(x, level, outward), origin + x / pitch, level / pitch, q]
        })
      b.sheet([strip(bottom, r0), strip(top, r1)], colour, finish)
    }
  }
  storey(w, d, -6, -0.7, tint, 'masonry', 0.12, 0.36)
  storey(w, d, -0.7, 2.05, tint, farm ? 'masonry' : 'ashlar', 0.37, 0.81)
  storey(w, d, 2.05, 3.59, tint, farm ? 'masonry' : 'ashlar', 0.81, 0.97)
  storey(w, d, 3.59, 4.02, tint, farm ? 'masonry' : 'ashlar', 0.97, 0.48)
  if (floors) {
    const finish = plaster ? 'walls' : 'ashlar'
    const colour = plaster ? tint : loft ? 0xd2b593 : hip ? 0xbdb6a9 : 0xefdbbd
    storey(w + 0.27, d + 0.54, 4, h - 1.18, colour, finish, 0.52, 0.94)
    storey(w + 0.27, d + 0.54, h - 1.18, h - 0.3, colour, finish, 0.94, 0.18)
    if (loft) {
      b.box(f(0, h - 2.11), w + 0.46, 0.18, d + 0.73, plaster ? timber : 0xbaa482, yaw, 'ashlar')
      for (const side of [-1, 1]) {
        const g = frame(f(0, 0), yaw + (side > 0 ? 0 : PI))
        for (const i of [-1, 0, 1]) {
          const x = i * w * 0.31
          b.box(g(x, h - 1.34, front + 0.28), 0.62, 0.86, 0.08, 0x241d1b, yaw)
          b.box(g(x, h - 1.81, front + 0.33), 0.79, 0.11, 0.23, 0xcfac83, yaw, 'ashlar')
        }
      }
    }
    // Stagger the ends of alternating corner blocks in the lime render.
    if (plaster)
      for (const side of [-1, 1])
        for (let k = 0; 4.45 + k * 0.43 < h - 0.46; k++) {
          const reach = k % 2 ? 0.54 : 0.36
          const u = side * (half + 0.135 - reach * 0.5)
          b.box(f(u, 4.45 + k * 0.43, front + 0.28), reach, 0.404, 0.105, ivory, yaw, 'ashlar', MID)
        }
  }
  const top = h + (farm ? 2.9 : hip ? 1.23 : 1.66) + vary() * 1.13
  const tiles = [0xe5beab, 0xe8dbac, 0xffd2b4, 0xa5978a, 0xa88169][Math.floor(vary() * 5)]
  const eave = front + 0.85,
    a = half + 0.57,
    ridge = a - hip
  for (const s of [-1, 1]) {
    // Approaching racers see the end wall before they see the shop.
    const endYaw = yaw - (s * PI) / 2
    const end = frame(f(s * (half + 0.16), 0), endYaw)
    if (!farm && s === side && style < 0.48)
      wallVine(b, end, -s * 3.32, h * (0.72 - 0.18 * style))
    if (!hip) {
      b.box(end(0, h + 0.58), 0.51, 0.88, 0.09, shadow, endYaw)
      b.box(end(0, h + 0.09, 0.12), 0.9, 0.13, 0.29, ivory, endYaw, 'trim', MID)
    }
    // Rainwashed gables above the eaves. A pair of braces on the upper
    // timber storeys breaks the silhouette of formerly blank side walls.
    if (plaster) {
      for (const q of [-1, 1]) {
        if (!hip)
          b.beam(
            end(q * 0.39, h + 0.14, 0.094),
            end(q * 3.16, h - 0.26, 0.094),
            0.1,
            0.1,
            timber,
            4,
            'trim',
            MID
          )
        b.beam(end(q * 3.44, 4.1, 0.081), end(q * 3.44, h - 0.41, 0.081), 0.16, 0.11, timber, 4, 'trim')
        if (floors === 2)
          b.beam(end(0, 7.27, 0.094), end(q * 3.38, h - 0.47, 0.094), 0.127, 0.128, oak, 4, 'trim')
      }
    }
    for (const bay of [-1, 1]) {
      const u = bay * (1.79 + 0.25 * style)
      if (!farm) {
        const levels = s === side && floors === 2 && !plaster && bay * style > -0.23 ? 2 : 1
        for (let j = 0; j < levels; j++) {
          const y = 4.71 + j * 3.25
          b.face(pane(end, u, y, 0.05, 0.56, 1.7), style > 0 ? 0x637687 : 0x9ca39f, 'glass', null, 0.21)
          b.box(end(u, y - 0.09, 0.12), 1.46, 0.18, 0.34, 0xc4b096, endYaw, 'ashlar')
          b.box(end(u, y + 1.76, 0.07), 1.43, 0.16, 0.22, 0xbba687, endYaw, 'ashlar', MID)
          for (const sign of [-1, 1]) shutter(b, end(u + 0.56 * sign, y, 0.19), endYaw, sign, shade, 0.55, 1.66)
          b.box(end(u, y + 0.84, 0.08), 0.064, 1.7, 0.1, timber, endYaw, 'trim', MID)
          b.box(end(u, y + 1.17, 0.08), 1.12, 0.065, 0.1, timber, endYaw, 'trim', MID)
        }
      }
      b.face(pane(end, u, 1.11, -0.12, 0.21, 1.3), shadow, 'trim', null, 0.59, 0.2)
      b.box(end(u, 1.03, -0.1), 0.81, 0.16, 0.34, 0xb89670, endYaw, 'ashlar', MID)
      b.box(end(u, 2.51, -0.13), 0.73, 0.2, 0.28, 0xcfbd98, endYaw, 'ashlar', MID)
    }
    const v = s * eave
    b.face(
      [f(-a, h - 0.24, v), f(a, h - 0.24, v), f(ridge, top, 0), f(-ridge, top, 0)],
      tiles,
      'roof',
      [0, 0, 2 * a / 3.8, 0, (a + ridge) / 3.8, 1.8, hip / 3.8, 1.8],
      0.79
    )
    // Eave soffit and exposed rafter ends cast a deep line below the tile.
    b.face(
      [f(-a, h - 0.33, v), f(a, h - 0.33, v), f(a, h - 0.33, v - s * 0.91), f(-a, h - 0.33, v - s * 0.91)],
      timber,
      'bark',
      null,
      0.45,
      0.22
    )
    if (s > 0)
      for (let u = -half + 0.35; u < half; u += 1.23)
        b.beam(f(u, h - 0.45, front), f(u, h - 0.41, v), 0.095, 0.083, timber, 4, 'trim', MID)
    b.box(f(0, h - 0.31, v), w + 1.13, 0.17, 0.14, timber, yaw)
    if (hip) {
      const apex = f(s * ridge, top, 0)
      const corners = [-eave, eave].map(z => f(s * a, h - 0.24, z))
      b.face([...corners, apex], tiles, 'roof', [0, 0, eave / 2, 0, eave / 4, 1.15], 0.71)
      for (const corner of corners) b.beam(corner, apex, 0.138, 0.138, 0xa54e32, 6)
      b.box(f(s * a, h - 0.31, 0), 0.14, 0.17, 2 * eave, timber, yaw)
      b.box(f(s * (a - 0.25), h - 0.32, 0), 0.54, 0.05, 2 * eave, timber, yaw, 'bark')
      continue
    }
    b.face(
      [
        f(s * (half + 0.14), h - 0.35, -front - 0.5),
        f(s * (half + 0.14), h - 0.35, front + 0.5),
        f(s * (half + 0.14), top, 0)
      ],
      tint,
      plaster ? 'walls' : 'ashlar',
      [0, 0, (d + 1) / 4, 0, (d + 1) / 8, (top - h + 0.35) / 4],
      0.76,
      0.35
    )
  }
  b.beam(f(-ridge, top, 0), f(ridge, top, 0), 0.17, 0.17, 0xbd5731, 8)
  if (!farm) {
    const cx = ridge * (vary() < 0.5 ? -0.57 : 0.69)
    const z = 2.1 * vary() - 1.32
    const cap = top + 0.57 + 1.18 * vary()
    b.box(f(cx, cap - 1.7, z), 0.79, 3.4, 0.84, tint, yaw, 'ashlar')
    b.box(f(cx, cap, z), 0.97, 0.21, 1.03, 0x894932, yaw)
  }
  for (let i = 0; i < bays; i++) {
    const x = w * ((i + 0.5) / bays - 0.5)
    opening(b, f, doors[i].x, -0.7, front + 0.035, doors[i].r, 2.95, true, false, doors[i])
    for (let j = 0; j < floors; j++) {
      const y = 4.55 + j * 3.25,
        z = front + 0.31
      if (plaster) {
        b.box(f(x - w / 6 + 0.06, y + 1, z), 0.16, 3.25, 0.15, timber, yaw)
        b.beam(f(x - w / 6 + 0.06, y - 0.45, z), f(x - 0.69, y + 0.95, z), 0.095, 0.095, timber, 4)
        b.face(pane(f, x, y, z + 0.04, 0.675, 1.93), 0x9daebb, 'glass', null, 0.24)
        for (const dy of [0.66, 1.28])
          b.box(f(x, y + dy, z + 0.06), 1.37, 0.05, 0.06, timber, yaw, 'trim', MID)
        for (const sign of [-1, 1]) shutter(b, f(x + sign * 0.68, y + 0.03, z + 0.17), yaw, sign, shade, 0.66, 1.84)
        b.box(f(x, y - 0.05, z + 0.09), 1.71, 0.14, 0.33, 0xcfbd9e, yaw, 'ashlar', MID)
        b.box(f(x, y + 0.94, z + 0.07), 0.07, 1.89, 0.09, oak, yaw, 'trim', MID)
      } else {
        // Paired lancets sit behind a continuous projecting stone sill.
        b.box(f(x, y - 0.08, z + 0.04), 2.19, 0.16, 0.31, ivory, yaw, 'ashlar', MID)
        b.box(f(x, y - 0.21, z), 2.03, 0.1, 0.15, 0x86654e, yaw, 'trim', MID)
        for (const sign of [-1, 1]) opening(b, f, x + sign * 0.51, y, z, 0.42, 1.38, false, random() < 0.12)
      }
    }
  }
  for (let j = 0; j < floors; j++)
    b.box(f(0, 4 + j * 3.25, 0), w + 0.44, 0.23, d + 0.77, plaster ? timber : 0xb9a386, yaw)
  if (shop) {
    market(b, f, yaw, -w * 0.15, front + 0.06, shade)
    const u = w * 0.36
    // Projecting trade colours are visible to drivers before the facade.
    b.beam(f(u, 4.35, front), f(u, 4.35, front + 2.12), 0.095, 0.08, timber)
    b.beam(f(u, 3.54, front), f(u, 4.35, front + 0.96), 0.06, 0.06, oak)
    const pennon = (a, y, z) => f(u + 0.07 * sin(z * 4) + a, y, front + z)
    b.face(
      [
        pennon(0, 4.32, 0.79),
        pennon(0, 4.32, 2.04),
        pennon(0, 2.91, 2.04),
        pennon(0, 2.24, 1.41),
        pennon(0, 2.91, 0.79)
      ],
      shade,
      'canvas'
    )
    for (const a of [-0.06, 0.06]) {
      b.face(
        [pennon(a, 4.09, 1.41), pennon(a, 3.54, 1.84), pennon(a, 2.94, 1.41), pennon(a, 3.54, 1.01)],
        ivory,
        'canvas'
      )
    }
  }
}

function mill(b, p) {
  const yaw = p.heading + PI * 0.24
  const f = frame([p.x, p.y, p.z], yaw)
  b.beam(f(0, -10), f(0, 13.8), 4.9, 4.22, 0xffe6c5, 36, 'ashlar')
  b.beam(f(0, 13.4), f(0, 14.1), 4.55, 4.55, timber, 36)
  b.beam(f(0, 14), f(0, 19.3), 4.92, 0.24, 0x946144, 36, 'bark')
  b.beam(f(0, 19.3), f(0, 20.4), 0.24, 0.04, iron)
  for (let i = 0; i < 12; i++) {
    const a = yaw + (tau * i) / 12,
      g = frame([p.x, p.y, p.z], a)
    b.box(g(0, 13.8, 4.31), 0.24, 0.66, 0.5, oak, a)
    if (i % 2 === 0) opening(b, g, 0, 7, 4.46, 0.42, 1.36, false, false)
  }
  opening(b, f, 0, -1.7, 4.78, 1.13, 4, true, false, { style: 'door', depth: 0.04, yaw })
  b.beam(f(0, 13.8, 3.8), f(0, 13.8, 6.19), 0.44, 0.39, timber, 12)
  const origin = f(0, 13.8, 6.1)
  b.rig(
    'Lautrec sails',
    'canvas',
    m => {
      for (let i = 0; i < 4; i++) {
        const g = frame([0, 0, 0], (i * PI) / 2)
        const hub = (x, y, z = 0) => {
          const [u, w, v] = g(x, z, y)
          return [u, v, w]
        }
        m.beam(hub(0, 0), hub(0, 11), 0.19, 0.098, timber, 8)
        for (const d of [-1, 1]) m.beam(hub(1.16 * d, 2), hub(1.16 * d, 10.94), 0.06, 0.053, oak)
        for (let j = 0; j <= 15; j++) {
          const y = 2 + j * 0.59
          m.beam(hub(-1.2, y), hub(1.2, y), 0.052, 0.05, timber, 4)
        }
        m.face(
          [hub(0.02, 2.4, -0.17), hub(1.19, 2.4, -0.05), hub(1.19, 10.82, -0.05), hub(0.02, 10.82, -0.17)],
          ivory
        )
      }
      m.beam([0, 0, -0.6], [0, 0, 0.55], 0.68, 0.57, iron, 18)
    },
    (mesh, t) => {
      mesh.position.fromArray(origin)
      mesh.rotation.set(0, -yaw, t * 0.49, 'YXZ')
    },
    520
  )
}

// Shade the actual ground vertices under buildings and tree crowns. A
// falloff in the local grid follows steep grades without floating decals.
function contactPainter(group) {
  const earth = group.getObjectByName('Bellfort · strip fields')?.geometry
  if (!earth) return () => {}
  const { position, color } = earth.attributes
  const { widthSegments: nx, heightSegments: nz } = earth.parameters
  const step = position.getX(nx / 2 + 1) - position.getX(nx / 2)
  return (p, radius, opacity) => {
    const cx = nx / 2 + (p.x - position.getX(nx / 2)) / step,
      cz = nz / 2 + p.z / step
    const span = radius / step
    for (let row = Math.ceil(cz - span); row <= cz + span; row++) {
      for (let col = Math.ceil(cx - span); col <= cx + span; col++) {
        const i = row * (nx + 1) + col
        const d = ((position.getX(i) - p.x) ** 2 + (position.getZ(i) - p.z) ** 2) / (radius * radius)
        if (d >= 1) continue
        const k = 1 - opacity * (1 - d) ** 2
        color.setXYZ(i, color.getX(i) * k, color.getY(i) * k, color.getZ(i) * k)
      }
    }
  }
}

function* orchard(b, track, software, shade, houses) {
  const rng = randomSource(39060)
  const { bush, foliage, cypress } = nursery(b, track, 1422)
  const sprays = nursery(b, track, 3959)
  const grow = randomSource(687347)
  // Small productive plots divided by narrow lanes and windbreaks.
  for (const [start, side, count] of [
    [271, -1, 5],
    [369, -1, 4],
    [675, 1, 8],
    [1701, 1, 6],
    [1919, -1, 11],
    [2100, -1, 8],
    [2310, 1, 7],
    [2412, -1, 6],
    [2490, -1, 9],
    [2600, 1, 12],
    [2741, -1, 10],
    [2990, 1, 4],
    [3100, -1, 8],
    [3351, -1, 4],
    [3539, -1, 6]
  ]) {
    yield
    const variety = rng() < 0.42 ? 2 : rng() < 0.5 ? 4 : 0
    for (let i = 0; i < count; i++) {
      const s = start + i * 6.1 + rng() * 2.7
      if (houses.some(h => h.side === side && Math.abs(s - h.s) < 10)) continue
      const offset = side * (16.6 + rng() * 5.6)
      const p = track.sample(s, offset)
      const f = frame([p.x, p.y, p.z], p.heading)
      const h = 4.9 + rng() * 3.9
      shade(p, h * 0.79, 0.59)
      if (i === 0 && start !== 2600) {
        cypress(f(0, -2.5), h * 1.78)
        continue
      }
      // Pollarded trees carry an old, often sideways-growing trunk
      // with several younger shoots at separate points along the scar.
      const lean = (rng() - 0.5) * 1.66
      const age = 0.75 + 0.36 * grow()
      const bark = sin(s) > 0 ? 0xfff9e5 : 0xe0e1d8
      const axis = grow() * tau
      const root = f(0, -2.69)
      const knee = f(lean * 0.54, -1.09, 0.42 * sin(axis))
      const neck = f(lean, -0.85 + h * 0.12 * grow(), 0.45 * cos(s))
      const knot = f(lean + 0.48 * cos(axis), h * (0.06 + 0.048 * sin(s)), 0.62 * sin(axis))
      b.beam(root, knee, 0.31, 0.22, bark, 7, 'bark')
      b.beam(knee, neck, 0.24, 0.18, bark, 6, 'bark')
      b.beam(neck, knot, 0.19, 0.11, bark, 6, 'bark')
      const n = 3 + Math.floor(grow() * 2)
      for (let j = 0; j < n; j++) {
        const a = axis + j * 2.4 + 0.45 * grow()
        const extent = h * (0.18 + 0.21 * grow())
        const rise = h * age * (0.11 + grow() * 0.21)
        const from = j === 0 ? neck : j === 2 ? knee : knot
        const crook = a + 0.81 * sin(s + j)
        const elbow = f(lean + extent * 0.58 * cos(crook), rise * 0.23 - 0.22, extent * 0.52 * sin(crook))
        const tip = f(lean + extent * cos(a), rise, extent * sin(a))
        b.beam(from, elbow, 0.135, 0.092, bark, 5, 'bark')
        b.beam(elbow, tip, 0.094, 0.026, bark, 4, 'bark')
        const shade = 0.67 + 0.18 * cos(a) + grow() * 0.13
        foliage(tip, h * (0.19 + 0.11 * grow()), h * (0.21 + 0.19 * grow()), variety, 2, shade)
        // Smaller fruiting shoots hang below the scaffold limbs.
        const spur = f(lean + 0.86 * extent * cos(a + 0.74), rise * 0.51, extent * 1.2 * sin(a + 0.74))
        if ((j + i) % 4 !== 1) {
          b.beam(elbow, spur, 0.065, 0.018, bark, 3, 'bark', MID)
          sprays.foliage(spur, h * 0.17, h * 0.21, 4, 2, 0.76, MID)
        }
      }
      const top = f(lean + 0.7 * sin(s), h * age * 0.32, 0.68 * sin(axis))
      b.beam(knot, top, 0.108, 0.032, bark, 4, 'bark')
      foliage(top, h * 0.31, h * age * 0.38, variety, 3, 0.93)
      // Gaps between trees admit light to clumps of flowering grasses.
      for (let k = 0; k < (software ? 4 : 8); k++) {
        const a = axis + 2.4 * k
        const base = f(cos(a) * grow() * 2.95, -1.95, sin(a) * grow() * 3.29)
        sprays.foliage(
          base,
          1.22 + grow(),
          0.8 + 1.27 * grow(),
          k % 3 ? 11 : 13,
          2,
          0.23 + 0.29 * grow(),
          MID
        )
      }
      if (i % 3 === 0) bush(f(1, -2, 2), 1.7, 2.2, rng() < 0.82 ? 1 : 5)
    }
  }
  let patch = 0
  // Dense meadow at the fence foot, broken by the cart paths.
  for (const side of [-1, 1]) {
    for (let s = side < 0 ? 1700 : 2090; s < 3100; s += 1.36 + rng() * 1.15) {
      if (++patch % 32 === 0) yield
      if (s % 155 < 32 || Math.abs(s - 2580) < 8) continue
      const p = track.sample(s, side * (12.87 + rng() * 1.64))
      const wheat = sin(s * 0.029 + side) > 0.12
      foliage(
        [p.x, p.y - 2.05, p.z],
        1.28 + rng() * 0.58,
        1.65 + rng() * 0.98,
        wheat ? 6 : 11,
        software ? 2 : 3,
        0.86,
        MID
      )
      if (rng() < 0.15) bush([p.x, p.y - 2.35, p.z], 1.42, 2.18 + rng() * 1.4, rng() < 0.77 ? 0 : 7)
    }
  }
}

function* farmyard(b, track, random, shade) {
  mill(b, track.sample(2290, 26))
  shade(track.sample(2290, 26), 11, 0.88)
  // Small staggered sheaves follow the grade, leaving cart crossings open.
  for (const [start, side] of [
    [1850, -1],
    [2112, 1],
    [2250, -1],
    [2470, 1],
    [2600, -1],
    [2810, 1],
    [2890, -1]
  ]) {
    yield
    for (let i = 0; i < 10; i++) {
      for (const row of [0, 1]) {
        const p = track.sample(start + 5 * i + row * 2, side * (16 + row * 6 + 0.8 * cos(i)))
        const f = frame([p.x, p.y, p.z], p.heading)
        const h = 1.32 + 0.49 * sin(3.8 * i + start + row)
        b.beam(f(0, -4), f(0, h * 0.69), 1.67, 0.93, 0xffca61, 10, 'bark')
        b.beam(f(0, h * 0.69), f(0, h + 0.33), 1.04, 0.16, 0xffd16b, 10, 'bark')
        b.beam(f(0, h * 0.69 - 0.12), f(0, h * 0.69), 1.08, 1.08, oak, 10, 'trim', MID)
      }
    }
  }
  for (const [station, side] of [
    [1770, -1],
    [2060, -1],
    [2210, 1],
    [2390, -1],
    [2730, 1],
    [2940, -1],
    [3050, 1]
  ]) {
    yield
    const p = track.sample(station, side * 22)
    shade(p, 11, 0.88)
    house(b, p, side, random, true, false)
    const f = frame([p.x, p.y, p.z], p.heading)
    // Tied golden stooks, each a small cluster of unthreshed grain.
    for (let i = 0; i < 9; i++) {
      const x = random() * 7 - 3.5,
        z = 11 + random() * 11,
        h = 2.4 + random() * 1.5
      const tone = i % 2 ? 0xe1af54 : 0xf5d78b
      b.beam(f(x, -6, z), f(x, h * 0.6, z), 1.43, 1.1, tone, 12, 'bark')
      b.beam(f(x, h * 0.6, z), f(x, h, z), 1.1, 0.13, tone, 12, 'bark')
      b.beam(f(x, h * 0.6 - 0.09, z), f(x, h * 0.6, z), 1.15, 1.15, timber, 12, 'trim', MID)
    }
  }
  for (const side of [-1, 1]) {
    let previous
    for (let s = 1700; s < 3100; s += 5) {
      if (s % 200 === 0) yield
      if ((side > 0 && s < 2090) || s % 155 < 32) {
        previous = null
        continue
      }
      const p = track.sample(s, side * 12.7)
      b.beam([p.x, p.y - 5, p.z], [p.x, p.y + 0.7, p.z], 0.16, 0.115, oak, 5)
      if (previous)
        for (const dy of [0.38, -0.26]) {
          b.beam([previous.x, previous.y + dy, previous.z], [p.x, p.y + dy, p.z], 0.12, 0.12, oak, 4)
        }
      previous = p
    }
  }
}

// Step the outer face of each retaining wall down to the sunken lane.
// Both roads keep their own rail. Stop the piers before those rails meet.
function abutments(b, track) {
  for (const { start, end, cut, route, edge } of roadSections(track)) {
    if (!cut || Boolean(route) !== (cut.rise > 0)) continue
    const side = route ? -cut.side : cut.side
    const offset = edge(side, 0.52)
    for (let s = start + 4; s < end; s += 8.7) {
      if (dividerRoom(cut, s) < 2.34) continue
      const p = track.sample(s, offset(s), route)
      const yaw = p.heading - side * PI / 2
      const f = frame([p.x, p.y, p.z], yaw)
      b.box(f(0, -4.48, 0.12), 1.14, 8.05, 0.65, 0xb9a78e, yaw, 'masonry', 0, 0.18)
      b.box(f(0, -0.57, 0.15), 1.39, 0.29, 0.77, 0xe4d0ab, yaw, 'ashlar', 0, 0.41)
      b.box(f(0, -0.31, 0.08), 1.57, 0.22, 0.61, 0xcebea6, yaw, 'ashlar')
    }
  }
}

export function hamlet(group, track, software, batch) {
  return finishBuild(hamletSteps(group, track, software, batch))
}

export function* hamletSteps(group, track, software, batch) {
  const b = batch || villageBatch(group, software)
  const random = randomSource(8729)
  const shade = contactPainter(group)
  const houses = []
  abutments(b, track)
  yield
  for (const side of [-1, 1]) {
    for (let s = 17; s < track.length - 12; s += 14.5 + random() * 3) {
      if ((s > 650 && s < 3200) || (s > 3565 && s < 3727)) continue
      if (Math.abs(track.gap(s - (side > 0 ? 36 : 4000))) < 37) continue
      if (track.cuts.some(c => side === c.side && s > c.start - 27 && s < c.end + 24)) continue
      if (Math.abs(track.bend(s)) > 0.016 || random() < 0.12) continue
      const p = track.sample(s, side * (17.1 + random() * 1.7))
      houses.push({ side, s })
      shade(p, 10, 0.89)
      house(b, p, side, random, false, random() < 0.44)
      yield
    }
  }
  yield* gardens(b, track, houses, shade)
  yield* abbey(track, b)
  yield* farmyard(b, track, random, shade)
  yield
  yield* orchard(b, track, software, shade, houses)
  const terrain = group.getObjectByName('Bellfort · strip fields')
  if (terrain) terrain.geometry.attributes.color.needsUpdate = true
  if (!batch) return yield* b.finishSteps(track)
}
