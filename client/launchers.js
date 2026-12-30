import { finishBuild } from './build-steps.js'
import { roadSetting } from './road-setting.js'
import { boostRepeats, paintedFloor, paintedLaunch } from './painted-launchers.js'
import * as T from 'three'
import { JUMP, PAD, padSpan } from '../shared/surfaces.js'
import { texture, textureSteps } from './textures.js'

const TAU = 2 * Math.PI
const asphalt = 0x131c29,
  anodized = 0x445261,
  alloy = 0x9cabba,
  black = 0x070e16
const copper = 0xff750e,
  teal = 0x00cfff

// Punched metal tread. Encode the slope of the pressed diamonds in tangent
// space, with opposite flanks catching the sun on the approach and takeoff.
let treadNormals
function* chequerPlate() {
  const n = 128
  const data = treadNormals ?? new Uint8Array(4 * n * n)
  const relief = (x, y) => {
    const u = (x * TAU) / n,
      v = (y * TAU) / n
    return Math.max(
      0,
      Math.pow((1 + Math.cos(2 * (u + v))) * 0.5, 8) * Math.max(0, Math.cos(u - v)),
      Math.pow((1 + Math.cos(2 * (u - v))) * 0.5, 8) * Math.max(0, -Math.cos(u + v))
    )
  }
  const normal = new T.Vector3()
  if (!treadNormals) for (let y = 0; y < n; y++) {
    if (y && y % 16 === 0) yield
    for (let x = 0; x < n; x++) {
      normal.set(relief(x - 1, y) - relief(x + 1, y), relief(x, y - 1) - relief(x, y + 1), 1).normalize()
      const k = 4 * (n * y + x)
      data[k] = 127.5 * (1 + normal.x)
      data[k + 1] = 127.5 * (1 + normal.y)
      data[k + 2] = 127.5 * (1 + normal.z)
      data[k + 3] = 255
    }
  }
  treadNormals = data
  const map = new T.DataTexture(data, n, n)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = map.needsUpdate = true
  map.repeat.set(7, 17)
  map.anisotropy = 4
  return map
}

function* deckPlate() {
  return yield* textureSteps(512, 1024, function* (c, w, h) {
    const gradient = c.createLinearGradient(0, 0, w, 0)
    for (const [t, col] of [
      [0, '#0e151c'],
      [0.09, '#263244'],
      [0.12, '#637285'],
      [0.16, '#2d3948'],
      [0.45, '#293442'],
      [0.5, '#414960'],
      [0.55, '#293442'],
      [0.84, '#2d3948'],
      [0.88, '#637285'],
      [0.91, '#263244'],
      [1, '#0e151c']
    ])
      gradient.addColorStop(t, col)
    c.fillStyle = gradient
    c.fillRect(0, 0, w, h)
    const fastener = (x, y) => {
      for (const [r, col] of [
        [6, '#101720'],
        [4.2, '#9baebb'],
        [2.4, '#1b2229']
      ]) {
        c.fillStyle = col
        c.beginPath()
        c.arc(x, y, r, 0, TAU)
        c.fill()
      }
    }
    for (let i = 0; i < 8; i++) {
      const y = (i * h) / 8
      c.fillStyle = '#0a101d'
      c.fillRect(0, y, w, 4)
      c.fillStyle = '#8c9ba6'
      c.fillRect(0, y + 4, w, 1)
      for (const x of [52, w - 82]) {
        c.fillStyle = '#10151c'
        c.beginPath()
        c.roundRect(x, y + 13, 30, 105, 7)
        c.fill()
        for (let j = 0; j < 13; j++) {
          c.fillStyle = '#4d5c72'
          c.fillRect(x + 3, y + 20 + j * 7, 24, 3)
          c.fillStyle = '#8a98aa'
          c.fillRect(x + 3, y + 20 + j * 7, 24, 1)
        }
      }
      for (const x of [36, w - 36, 96, w - 96, 245, 267]) {
        for (const z of [y + 16, y + 114]) fastener(x, z)
      }
    }
    // Dark centre extrusion and hammered flanks.
    for (const x of [48, 85, 253, w - 86, w - 50]) {
      c.fillStyle = '#050a12'
      c.fillRect(x, 0, 4, h)
      c.fillStyle = '#8793a5'
      c.fillRect(x + 4, 0, 1, h)
    }
    let seed = 4276671
    const rand = () => (seed = Math.imul(16807, seed) >>> 0) / 4294967296
    for (let i = 0; i < 13000; i++) {
      if (i && i % 512 === 0) yield
      c.fillStyle = i % 2 ? '#050d1f3b' : '#fffff420'
      c.fillRect(w * rand(), h * rand(), 1 + rand(), rand() ** 5 * 34 + 1)
    }
  }, 'ramp-metal')
}

// A periodic forward sweep plays through every channel and the inset
// light bars. No per-lamp materials, mesh replacement or texture redraw.
function chaseTexture() {
  const map = texture(16, 192, (c, w, h) => {
    const ramp = c.createLinearGradient(0, 0, 0, h)
    for (const [t, col] of [
      [0, '#adadad'],
      [0.13, '#aeaeae'],
      [0.27, '#fff'],
      [0.35, '#fff'],
      [0.77, '#bcbcbc'],
      [1, '#adadad']
    ])
      ramp.addColorStop(t, col)
    c.fillStyle = ramp
    c.fillRect(0, 0, w, h)
    // Reserve the first quarter for pigment. Its sweep is much fainter
    // than the lamps even on a mixed course like Costa Lido.
    c.fillStyle = '#ffffffba'
    c.fillRect(0, 0, w / 4, h)
  })
  return map
}

// World-space positions follow the underlying bend. Local distance runs
// from the foot of a ramp to its lip, or between the two detection edges.
export function mechanism(track, feature, jump) {
  const width = jump ? (feature.width ?? JUMP.half) : PAD.half
  const length = jump ? JUMP.run : padSpan(feature) * 2
  const start = feature.s - (jump ? length : length / 2)
  const rise = jump ? JUMP.height : 0
  const point = (x, z, offset = 0) => {
    const p = track.sample(start + z, feature.x + x, feature.route)
    return [p.x, p.y + offset, p.z]
  }
  const slope = (x, z, offset = 0) => point(x, z, (rise * z) / length + offset)
  return { width, length, start, rise, point, slope }
}

function sheets(glow) {
  const ends = []
  const pos = [],
    color = [],
    uv = []
  function quad(a, b, c, d, paint, phase = 0, channel = 0.5) {
    const col = paint.isColor ? paint : new T.Color(paint)
    for (const v of [a, b, d, b, c, d]) {
      pos.push(...v)
      color.push(col.r, col.g, col.b)
      if (glow) uv.push(channel, phase)
    }
  }
  function finish(owner, name, material) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(color, 3))
    if (glow) g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    else g.computeVertexNormals()
    g.computeBoundingSphere()
    const obj = new T.Mesh(g, material)
    obj.name = name
    obj.castShadow = obj.receiveShadow = !glow
    owner.add(obj)
    owner.userData.registerRoad?.(obj, ends)
  }
  function end() {
    ends.push(pos.length / 3)
  }
  return { quad, finish, end }
}

// Pairs of painted marks or recessed studs aim into the takeoff lane.
// A shared phase keeps the sweep moving onto the deck in a single draw.
function approach(point, side, width, steel, light, painted = false) {
  const amber = painted ? 0xf1a332 : new T.Color(0xff8b09).multiplyScalar(1.58)
  const warm = painted ? 0xffdfa0 : new T.Color(0xffda6c).multiplyScalar(2.27)
  const count = 4
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1)
    const start = JUMP.guide * (i / count - 1)
    const half = 0.225 + 0.085 * t
    const center = width + 0.285 - 0.25 * t
    const phase = (start + 0.85) / JUMP.run
    // Point the tips slightly towards the centre of the run.
    const at = (d, z, h) => point(side * (center + half * d - z * 0.039), start + z, h)
    for (const wing of [-1, 1]) {
      const strip = (layer, ink, y, edge, a, b) => {
        const corner = edge * wing
        const rise = 0.51 * edge
        layer.quad(
          at(corner, a, y),
          at(0, a + rise, y),
          at(0, b + rise, y),
          at(corner, b, y),
          ink,
          phase,
          painted ? 0.125 : 0.5
        )
      }
      if (painted) {
        strip(steel, 0x6b371a, 0.022, 1.08, 0.11, 0.85)
        strip(light, amber, 0.029, 0.96, 0.24, 0.704)
        strip(light, warm, 0.032, 0.96, 0.62, 0.71)
        continue
      }
      strip(steel, asphalt, 0.019, 1.15, 0.018, 0.932)
      strip(steel, anodized, 0.023, 1.08, 0.105, 0.846)
      strip(steel, black, 0.026, 1.02, 0.183, 0.763)
      strip(light, amber, 0.029, 0.876, 0.267, 0.658)
      strip(light, warm, 0.032, 0.879, 0.584, 0.675)
      strip(steel, alloy, 0.026, 0.86, 0.752, 0.808)
    }
  }
}

function accelerator(spec, jump, steel, light) {
  const { width: w, length: run, point, slope, rise } = spec
  const ink = jump ? copper : teal
  const beam = new T.Color(jump ? 0xff9906 : 0x04eaff).multiplyScalar(2.7)
  const core = new T.Color(jump ? 0xffdf47 : 0x85fcff).multiplyScalar(3.3)
  const top = (x, z, h = 0) => slope(x, z, 0.035 + h)
  const steps = jump ? 14 : Math.ceil(run / 1.4)
  for (const side of [-1, 1]) {
    if (jump) approach(point, side, w, steel, light)
    // Bevelled rub rail, slotted light bar, bolt heads and back plate.
    const outer = w * side,
      inner = (w - 0.32) * side
    for (let i = 0; i < steps; i++) {
      const a = (run * i) / steps,
        b = (run * (i + 1)) / steps
      const phase = (i + 0.5) / steps
      const rail = (t, x, y) => top(inner + (outer - inner) * x, t, y)
      const foot = jump ? 0.168 * Math.min(1, a * 0.77) : 0.026
      const head = jump ? 0.168 * Math.min(1, b * 0.77) : 0.026
      const field = (x, y, X, Y, col) =>
        steel.quad(
          rail(a, x, y * foot),
          rail(a, X, Y * foot),
          rail(b, X, Y * head),
          rail(b, x, y * head),
          col
        )
      field(0, -0.05, 0.19, 1, anodized)
      field(0.19, 1, 0.82, 1, black)
      field(0.82, 1, 1, 0.26, alloy)
      const g = a + 0.048,
        k = b - 0.048
      const lit = (x, X, paint, offset) =>
        light.quad(
          rail(g, x, foot + offset),
          rail(g, X, foot + offset),
          rail(k, X, head + offset),
          rail(k, x, head + offset),
          paint,
          phase
        )
      lit(0.24, 0.76, beam, 0.014)
      lit(0.37, 0.56, core, 0.016)
      if (!jump) continue
      steel.quad(point(outer, a), point(outer, b), rail(b, 1, head * 0.26), rail(a, 1, foot * 0.26), asphalt)
      const wall = (z, v, extra) => point(outer + side * extra, z, ((rise * z) / run + 0.02) * v)
      steel.quad(
        wall(a, 0.08, 0.009),
        wall(b, 0.08, 0.009),
        wall(b, 0.92, 0.009),
        wall(a, 0.92, 0.009),
        i % 2 ? 0x313d4c : anodized
      )
      steel.quad(
        wall(g, 0.1, 0.016),
        wall(k - 0.16, 0.1, 0.016),
        wall(k, 0.91, 0.016),
        wall(g + 0.16, 0.91, 0.016),
        black
      )
      steel.quad(
        wall(g, 0.01, 0.024),
        wall(g + 0.11, 0.01, 0.024),
        wall(k, 0.93, 0.024),
        wall(k - 0.11, 0.93, 0.024),
        i % 3 ? ink : alloy
      )
      light.quad(
        wall(a, 0.8, 0.027),
        wall(b, 0.8, 0.027),
        wall(b, 0.86, 0.027),
        wall(a, 0.86, 0.027),
        beam,
        phase
      )
    }
  }

  if (jump) {
    steel.quad(point(-w, run), point(w, run), top(w, run), top(-w, run), anodized)
    // Vented edge at the lip. Two corner stacks carry the height cue.
    for (let j = -9; j <= 9; j++) {
      const x = j * 0.216
      steel.quad(
        point(x - 0.08, run + 0.018, 0.14),
        point(x + 0.08, run + 0.018, 0.14),
        point(x + 0.08, run + 0.018, 1.48),
        point(x - 0.08, run + 0.018, 1.48),
        black
      )
    }
    for (let i = 0; i < 3; i++) {
      const z = run - 0.11 - 0.16 * i
      const layer = i === 0 ? light : steel
      layer.quad(
        top(-w + 0.23, z - 0.11, 0.017),
        top(w - 0.23, z - 0.11, 0.017),
        top(w - 0.23, z, 0.017),
        top(-w + 0.23, z, 0.017),
        i === 0 ? core : alloy,
        0.92
      )
    }
  }
  // The lift has three broad folded vanes while boost uses a split intake
  // feeding narrow successive chevrons. Their spacing survives foreshortening.
  const bands = jump ? 3 : Math.floor(run / 2.25)
  for (let i = 0; i < bands; i++) {
    const phase = (i + 0.5) / bands
    const span = w - (jump ? 0.39 : 0.325)
    const fold = jump ? 1.63 : 0.94
    const thickness = jump ? 1.04 : 0.46
    const z = jump ? 1.47 + i * 3.28 : phase * run - (fold + thickness) / 2
    for (const side of [-1, 1]) {
      const center = jump ? 0.038 : 0.086
      function region(target, col, a, b, height, bleed = 0) {
        const edge = (span + bleed) * side,
          middle = side * center
        target.quad(
          top(edge, z + a, height),
          top(middle, z + a + fold, height),
          top(middle, z + b + fold, height),
          top(edge, z + b, height),
          col,
          phase
        )
      }
      region(steel, black, -0.27, thickness + 0.21, 0.013, 0.08)
      region(steel, alloy, -0.23, -0.14, 0.016, 0.05)
      region(steel, ink, -0.105, thickness + 0.14, 0.018, 0.042)
      region(light, beam, 0, thickness, 0.023)
      region(light, core, thickness * 0.69, thickness * 0.91, 0.026)
      if (jump) region(light, core, -0.55, -0.42, 0.016, -0.016)
      // Dark nibs at the ends prevent a flattened wash of bloom on approach.
      const fixed = side * (span - 0.008),
        tip = side * (span - 0.125)
      steel.quad(
        top(fixed, z - 0.12, 0.033),
        top(tip, z + 0.02, 0.033),
        top(tip, z + thickness + 0.27, 0.033),
        top(fixed, z + thickness + 0.12, 0.033),
        asphalt
      )
    }
  }
}

function wash(c, w, h) {
  const g = c.createLinearGradient(0, 0, w, 0)
  for (const [t, k] of [
    [0, 0],
    [0.08, 0.24],
    [0.143, 1],
    [0.24, 0.33],
    [0.52, 0.29],
    [0.76, 0.33],
    [0.857, 1],
    [0.92, 0.24],
    [1, 0]
  ])
    g.addColorStop(t, 'rgba(255,255,255,' + k + ')')
  c.fillStyle = g
  c.fillRect(0, 0, w, h)
  c.globalCompositeOperation = 'destination-in'
  const end = c.createLinearGradient(0, 0, 0, h)
  end.addColorStop(0, '#fff0')
  end.addColorStop(0.19, '#fff')
  end.addColorStop(0.8, '#fff')
  end.addColorStop(1, '#fff0')
  c.fillStyle = end
  c.fillRect(0, 0, w, h)
}

export function launchers(owner, track, strip, light) {
  return finishBuild(launcherSteps(owner, track, strip, light))
}

function* tractionPlate(light) {
  const tread = yield* deckPlate()
  return light
    ? new T.MeshLambertMaterial({ map: tread })
    : new T.MeshStandardMaterial({
        name: 'Traction plates',
        map: tread,
        roughness: 0.46,
        metalness: 0.55,
        normalMap: yield* chequerPlate(),
        normalScale: new T.Vector2(0.66, 0.66)
      })
}

export function* launcherSteps(owner, track, strip, light) {
  const steel = sheets(false),
    wood = sheets(false),
    lights = sheets(true)
  let floor
  const painted = {}
  const spill = texture(128, 256, wash)
  const shadow = new T.MeshBasicMaterial({
    map: spill,
    transparent: true,
    depthWrite: false,
    color: 0x000714,
    opacity: 0.82
  })
  const urban = track.pads.some(p => !roadSetting(track, p.s, p.route))
  const halo =
    urban &&
    new T.MeshBasicMaterial({
      color: teal,
      map: spill,
      blending: T.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      opacity: track.id === 'nami' ? 0.52 : 0.33
    })
  const outline = track.id === 'nami' && new T.MeshBasicMaterial({ color: 0x03101b })
  for (const jump of [false, true]) {
    for (const feature of jump ? track.ramps : track.pads) {
      const spec = mechanism(track, feature, jump),
        { start, rise, length, width } = spec
      const top = u => rise * u + 0.033
      const setting = roadSetting(track, feature.s, feature.route)
      const lanes = setting && jump ? Math.max(1, Math.round(width / JUMP.half)) : 1
      const kind = jump ? 'ramp' : 'boost'
      if (setting) painted[kind] ??= yield* paintedFloor(jump, setting === 'roman', light)
      else floor ??= yield* tractionPlate(light)
      const base = setting ? painted[kind] : floor
      strip(
        base,
        feature.x - width,
        feature.x + width,
        top,
        top,
        start,
        start + length,
        jump ? 1 : boostRepeats(length),
        0.37,
        feature.route,
        false,
        lanes > 1 ? [0, lanes] : undefined
      )
      if (outline && !jump) {
        const edge = width + 0.34
        strip(
          outline,
          feature.x - edge,
          feature.x + edge,
          0.025,
          0.025,
          start - 0.25,
          start + length + 0.25,
          1,
          0.37
        )
      }
      const radius = width + (setting ? 0.34 : jump ? 0.62 : 0.57)
      strip(
        jump || setting ? shadow : halo,
        feature.x - radius,
        feature.x + radius,
        0.018,
        0.018,
        start - 0.85,
        start + length + 0.91,
        1,
        0.6,
        feature.route
      )
      if (setting) {
        if (jump) for (const side of [-1, 1]) approach(spec.point, side, width, wood, lights, true)
        paintedLaunch(spec, jump, lanes, wood, lights)
        if (jump) wood.end()
      } else {
        accelerator(spec, jump, steel, lights)
        steel.end()
      }
      lights.end()
      yield
    }
  }
  if (painted.ramp) {
    const timber = new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true })
    wood.finish(owner, 'Timber trestles', timber)
    yield
  }
  if (floor) {
    const shell = light
      ? new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true })
      : new T.MeshStandardMaterial({
          vertexColors: true,
          side: T.DoubleSide,
          metalness: 0.47,
          roughness: 0.39
        })
    steel.finish(owner, 'Launch rails', shell)
    yield
  }
  const pulse = chaseTexture(),
    led = new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true, map: pulse })
  lights.finish(owner, 'Runway lighting', led)
  return (time, calm) => {
    pulse.offset.y = calm ? 0 : -(time * 1.67) % 1
  }
}
