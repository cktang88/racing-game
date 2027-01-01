import { tail as trikeTail, tailY, tailZ } from './trike.js'
import * as T from 'three'
import { CUT_WIDTH, CUT_CENTER } from '../shared/track.js'
import { pool, wetGrain, wetFlecks, filmRepeat } from './wet-surface.js'
import { neonSigns } from './wet-neon.js'
import { bodyId, exhaustFor, lampsFor } from './coachwork.js'
import { uploadPrefix } from './wet-buffer.js'
import { onCourse } from './run-out.js'

const { sqrt, cos, sin, min, max, abs } = Math
const clamp = t => min(1, max(0, t))

// Intersect a road row with the four sides of the view. Work in clip space
// so the offset camera in the garage and portrait displays share one test.
function bound(row, centre, slope) {
  if (centre + row.l * slope < 0) {
    if (centre + row.r * slope < 0) return false
    row.l = -centre / slope
  } else if (centre + row.r * slope < 0) row.r = -centre / slope
  return true
}
function visible(r, m) {
  const { x, y, z, u, v } = r
  const X = m[0] * x + m[4] * y + m[8] * z + m[12],
    U = m[0] * u + m[8] * v
  const Y = m[1] * x + m[5] * y + m[9] * z + m[13],
    V = m[1] * u + m[9] * v
  // Pad by one metre to retain the ends of glints just crossing the frame.
  const W = m[3] * x + m[7] * y + m[11] * z + m[15] + 1,
    D = m[3] * u + m[11] * v
  r.l = r.left
  r.r = r.right
  return bound(r, W + X, D + U) && bound(r, W - X, D - U) && bound(r, W + Y, D + V) && bound(r, W - Y, D - V)
}

// Reuse the same road section through each light pass. The eye is projected
// once per cross-section. A route has its own height and tangent at a fork.
function surface(track) {
  const period = track.length / Math.round(track.length / 18)
  const routes = [null, ...track.cuts].map(cut => {
    const start = cut?.start ?? 0
    const end = cut?.end ?? track.length
    const route = cut?.route ?? 0
    // Follow ribbons.js through both expansion joints, including the
    // spur's lateral lane offset and whole repeats of the road material.
    const turns = cut ? (end - start) / period - Math.round((end - start - cut.length) / period) : 0
    const origin = cut ? cut.side * CUT_CENTER : 0
    const rows = []
    let travel = 0
    for (let s = start; s <= (cut ? end : end - 0.5); s += 0.5) {
      const p = track.sample(s, 0, route)
      if (route && rows.length) {
        const prev = rows.at(-1)
        travel += Math.hypot(p.x - prev.x, p.y - prev.y, p.z - prev.z)
      }
      const left = route ? CUT_WIDTH : track.edge(s, -1)
      const right = route ? CUT_WIDTH : track.edge(s, 1)
      let film = 0,
        centre = 0
      if (!route)
        for (const patch of track.dirt) {
          const margin = pool.span - abs(s - patch.s)
          if (margin > 0) {
            film = clamp(margin * 0.76)
            centre = patch.x
            break
          }
        }
      rows.push({
        tex: filmRepeat * (cut ? start / period + (s === end ? 1 : travel / cut.length) * turns : s / period),
        origin,
        wave: sin(s * 24.31) * 0.64 + cos(s * 48.125) * 0.36,
        mx: 0,
        my: 0,
        mz: 0,
        x: p.x,
        y: p.y,
        z: p.z,
        u: cos(p.heading),
        v: sin(p.heading),
        grade: Math.tan(p.pitch),
        left: -left + 0.19,
        right: right - 0.19,
        l: 0,
        r: 0,
        film,
        centre,
        ex: 0,
        ez: 0,
        eh: 0,
        first: false
      })
    }
    return { start, rows }
  })
  const active = []
  const view = new T.Matrix4()
  function scan(camera, me, range) {
    active.length = 0
    const eye = camera.position
    view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    const station = track.local(me?.s ?? -56)
    const first = Math.floor(station * 2) - (me ? 24 : 56)
    const last = Math.floor(station * 2) + range * 2
    for (let k = 0; k < routes.length; k++) {
      const { rows, start } = routes[k]
      const offset = Math.round(start * 2)
      const a = k ? max(first, offset) : first,
        b = k ? min(last, offset + rows.length - 1) : last
      let connect = false
      for (let j = a; j <= b; j++) {
        const r = k ? rows[j - offset] : rows[(j + rows.length) % rows.length]
        const x = eye.x - r.x,
          z = eye.z - r.z
        // Half-metre detail at the tyre, one metre at distance. The grid
        // stays fixed to the track even as the eye moves or changes routes.
        if (j % 2 && x * x + z * z > 225) continue
        if (!visible(r, view.elements)) {
          connect = false
          continue
        }
        r.ex = x * r.u + z * r.v
        r.ez = x * r.v - z * r.u
        r.eh = eye.y - r.y - r.ez * r.grade
        // Reflect the eye through the tangent plane. Roadside lettering uses
        // this position to cast a ray through each textured point below.
        const h = (2 * r.eh) / (1 + r.grade * r.grade)
        r.mx = eye.x + h * r.grade * r.v
        r.my = eye.y - h
        r.mz = eye.z - h * r.grade * r.u
        r.first = !connect
        connect = true
        active.push(r)
      }
    }
    return active
  }
  return scan
}

// Indexed strips share one grain texture fixed to world space. Upload only
// the active prefix of each buffer, even when the camera sees a single car.
function highlights(group, maxVertices) {
  const g = new T.BufferGeometry()
  function buffer(size) {
    return new T.BufferAttribute(new Float32Array(maxVertices * size), size).setUsage(T.DynamicDrawUsage)
  }
  const p = buffer(3),
    color = buffer(4),
    uv = buffer(2)
  g.setAttribute('position', p)
  g.setAttribute('color', color)
  g.setAttribute('uv', uv)
  const index = new T.BufferAttribute(new Uint16Array(maxVertices * 6), 1).setUsage(T.DynamicDrawUsage)
  const upload = uploadPrefix(p, color, uv)
  const uploadIndices = uploadPrefix(index)
  g.setIndex(index)
  const material = new T.MeshBasicMaterial({
    map: wetGrain(true),
    alphaMap: wetFlecks(),
    // Restore average brightness after the fleck coverage of 0.78.
    opacity: 1.282,
    // Overlapping light bands share very faint tails. Test after both
    // grain samples, below half an alpha step on an eight-bit texture.
    alphaTest: 0.0015,
    transparent: true,
    vertexColors: true,
    depthWrite: false,
    fog: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    toneMapped: false
  })
  material.forceSinglePass = true
  const mesh = new T.Mesh(g, material)
  mesh.name = 'Nami · Wet reflections'
  mesh.renderOrder = -3
  mesh.visible = mesh.frustumCulled = false
  group.add(mesh)
  let vertices = 0,
    indices = 0
  function begin() {
    vertices = indices = 0
  }
  const taps = [-3.2, -1.24, -0.43, 0, 0.43, 1.24, 3.2]
  const widths = taps.map(t => t * t)
  const positions = p.array,
    coords = uv.array,
    colours = color.array,
    faces = index.array
  let previousLeft = 0,
    previousRight = 6,
    previousStart = 0
  function join(left, right) {
    // Full-width rows can use the fixed stride without checking individual taps.
    if (left === 0 && right === 6 && previousLeft === 0 && previousRight === 6) {
      for (let i = 1; i < 7; i++) {
        const k = vertices + i
        faces[indices++] = k - 8
        faces[indices++] = k - 7
        faces[indices++] = k
        faces[indices++] = k
        faces[indices++] = k - 1
        faces[indices++] = k - 8
      }
      return
    }
    // Advance independently on each row. A clipped edge can leave one
    // real triangle beside a collapsed one. Keep the original diagonal.
    let above = previousStart,
      below = vertices
    for (let i = min(left, previousLeft) + 1; i <= max(right, previousRight); i++) {
      const a = above,
        b = below
      if (i > left && i <= right) below++
      if (i > previousLeft && i <= previousRight) {
        faces[indices++] = a
        faces[indices++] = ++above
        faces[indices++] = below
      }
      if (below !== b) {
        faces[indices++] = below
        faces[indices++] = b
        faces[indices++] = a
      }
    }
  }
  function band(row, x, radius, c, power, falloff, link) {
    if (vertices + 7 > maxVertices) return
    const top = row.y + 0.022
    const base = 1 + falloff
    // Keep a single sample at each rail or frustum edge when several
    // taps would otherwise collapse to that exact position.
    let left = 0,
      right = 6
    while (left < 6 && x + radius * taps[left + 1] <= row.l) left++
    while (right > left && x + radius * taps[right - 1] >= row.r) right--
    if (link) join(left, right)
    previousStart = vertices
    previousLeft = left
    previousRight = right
    for (let i = left; i <= right; i++) {
      const dx = min(row.r, max(row.l, x + radius * taps[i]))
      const water = row.film ? row.film * clamp((pool.half - abs(dx - row.centre)) * 1.2) : 0
      const edge = dx === row.l || dx === row.r
      // A narrow wet core sits inside the asphalt's wider, dimmer lobe.
      const q = (edge ? ((dx - x) / radius) ** 2 : widths[i]) * (1 + 2.3 * water)
      const intensity = power * (1.36 / (base + q * 1.55) ** 2 + 0.145 / (base + q * 0.34) ** 2)
      positions[vertices * 3] = row.x + dx * row.u
      positions[vertices * 3 + 1] = top
      positions[vertices * 3 + 2] = row.z + dx * row.v
      colours[vertices * 4] = c.r
      colours[vertices * 4 + 1] = c.g
      colours[vertices * 4 + 2] = c.b
      colours[vertices * 4 + 3] = min(3.5, intensity * (1 + 0.71 * water))
      coords[vertices * 2] = (dx + row.origin) / 18 + 0.5
      coords[vertices * 2 + 1] = row.tex
      vertices++
    }
  }
  function end() {
    mesh.visible = indices > 0
    g.setDrawRange(0, indices)
    if (!indices) return
    upload(vertices)
    uploadIndices(indices)
  }
  return { begin, band, end }
}

const diode = new T.Color(0xc3e6ff),
  red = new T.Color(0xff1632),
  jet = new T.Color(0x377dff)
export function wetReflections(group, track, software) {
  const scan = surface(track)
  // Leave space for a full grid firing boost under the market lanterns.
  const streaks = highlights(group, software ? 20480 : 29400)
  const sources = []
  const ahead = new T.Vector3()
  let eye, rows, limit, neon
  function source(p, color, size = 1, gain = 1) {
    // Each pair of neighbouring paper lanterns in a vertical stack
    // contributes one dim reflection at their shared centre. Never
    // combine separate columns, different colours or brighter sources.
    const prev = sources[sources.length - 1]
    if (
      gain < 0.5 &&
      prev &&
      !prev.paired &&
      prev.gain === gain &&
      prev.size === size &&
      prev.x === p[0] &&
      prev.z === p[2] &&
      Math.abs(prev.y - p[1]) < size * 1.5 &&
      prev.color.getHex() === color
    ) {
      prev.y = 0.5 * (prev.y + p[1])
      prev.paired = true
      return
    }
    sources.push({ x: p[0], y: p[1], z: p[2], color: new T.Color(color), size, gain, paired: false })
  }
  // For a level surface the mirror point divides the eye-to-lamp line
  // in proportion to their heights. At grazing angles the lobe stretches
  // along that line. Intersect the resulting ellipse with each road row.
  function project(x, y, z, c, size, gain, tail = false, paired = false) {
    const dx = x - eye.x,
      dz = z - eye.z,
      d2 = dx * dx + dz * dz
    if (d2 > limit * limit || d2 < 0.02) return
    const d = sqrt(d2)
    const facing = (ahead.x * dx + ahead.z * dz) / d
    if (facing < 0.21) return
    let power = gain * (tail ? 1.26 : 0.51) * clamp((facing - 0.21) * 3.35) * clamp((limit - d) * 0.029)
    if (power < 0.02) return
    // Preserve each lantern’s fade distance before adding both lights.
    if (paired) power *= 2
    let link = false
    for (const r of rows) {
      const he = r.eh
      if (he < 0.19) {
        link = false
        continue
      }
      const ze = r.ez
      const u = (dx * r.u + dz * r.v) / d,
        v = (dx * r.v - dz * r.u) / d
      const hl = y - r.y - r.grade * (ze + v * d)
      if (hl < 0.06) {
        link = false
        continue
      }
      const fraction = he / (he + hl)
      const cz = ze + d * v * fraction
      const cx = r.ex + d * u * fraction
      const slope = d / (he + hl)
      const factor = 1 + slope * slope
      const blur = hl * fraction
      const width =
        0.044 + size * fraction * (tail ? 0.29 : 0.148) + (tail ? 0.024 : 0.016) * blur * sqrt(factor)
      const len = min(tail ? 3.6 : 8.3, 0.53 + fraction * size * 0.46 + 0.119 * blur * factor)
      const along = len * len,
        across = width * width
      const variance = along * v * v + across * u * u
      const f = (cz * cz) / variance
      if (f > 3.8) {
        link = false
        continue
      }
      const center = cx - ((along - across) * u * v * cz) / variance
      const sigma = (width * len) / sqrt(variance)
      if (center + 3.2 * sigma < r.l || center - 3.2 * sigma > r.r) {
        link = false
        continue
      }
      const a = power * clamp(hl * 2) * clamp(he * 1.5)
      streaks.band(r, center, sigma, c, a, f, link && !r.first)
      link = true
    }
  }
  // Dipped beams share the road strips and grain. Aim the footprint with
  // the body yaw in a slide. Fade at a crest, during flight and whenever
  // the projected cone crosses a deck at the wrong height.
  function beams(p, u, v, slope, scale) {
    if (scale <= 0.01) return
    for (let side = -1; side <= 1; side += 2) {
      let connected = false
      for (const r of rows) {
        const nx = r.x - p.x,
          nz = r.z - p.z
        const facing = r.u * u + r.v * v
        if (facing < 0.65 || nx * nx + nz * nz > 730) {
          connected = false
          continue
        }
        const x = (side * 0.71 - nx * u - nz * v) / facing
        const d = nx * v - nz * u + x * (r.u * v - r.v * u) - 2.1
        const width = (0.56 + 0.126 * d) / facing
        if (d < 0 || d > 21 || x + width * 3.2 < r.l || x - width * 3.2 > r.r) {
          connected = false
          continue
        }
        const rise = r.y - p.y - slope * (d + 2.1)
        const reach = clamp((21 - d) * 0.139) * clamp(d * 0.51)
        const a = (scale * reach * clamp(1.23 - 0.88 * abs(rise))) / (1 + 0.014 * d * d)
        streaks.band(r, x, width, diode, a, 0, connected && !r.first)
        connected = true
      }
    }
  }
  function tailLights(c, me) {
    const gap = track.gap(c.s - me.s)
    if (gap < -5 || gap > 57 || !onCourse(c, me, track)) return
    const p = track.sample(c.s, c.x, c.route)
    const angle = p.heading + (c.yaw || 0),
      u = cos(angle),
      v = sin(angle)
    // Follow the body height, including the trike's short raised tail.
    const trike = c.chassis === 'trike'
    const lift = c.chassis === 'lift' ? 0.31 : c.chassis === 'hover' ? 0.289 : 0
    const pitch = p.pitch + (c.tilt || 0)
    const cp = cos(pitch),
      sp = sin(pitch)
    if (!c.air && gap >= -2)
      beams(
        p,
        u,
        v,
        Math.tan(pitch),
        clamp(1 - (c.lift || 0) * 1.6) * (c === me ? 0.34 : 0.1 * clamp((23 - gap) * 0.12))
      )
    const datum = p.y + 0.035 + (c.lift || 0)
    const shell = bodyId(c.model, c.chassis)
    const [lamp, tail] = lampsFor(shell)
    const rear = trike ? tailZ(tail) : tail,
      height = trike ? tailY(lamp) : lamp + lift
    const back = rear * cp + height * sp,
      wide = 0.66 * (trike ? trikeTail.width : 1)
    const x = p.x - v * back,
      y = datum + height * cp - rear * sp,
      z = p.z + u * back
    if (shell === 'formula') project(x, y, z, red, 0.18, c.braking ? 2.36 : 1.6, true)
    else for (let sign = -1; sign <= 1; sign += 2) {
      project(x + wide * u * sign, y, z + wide * v * sign, red, 0.41, c.braking ? 2.36 : 1.6, true)
    }
    if (c.boosting) {
      const nozzle = exhaustFor(shell)
      const longitudinal = trike ? tailZ(nozzle.z) : nozzle.z
      const vertical = trike ? tailY(nozzle.y) : nozzle.y + lift
      const depth = longitudinal * cp + vertical * sp
      const span = (nozzle.banks[0] + nozzle.banks.at(-1)) * 0.5 * (trike ? trikeTail.width : 1)
      const h = datum + vertical * cp - longitudinal * sp
      for (let sign = -1; sign <= 1; sign += 2) {
        project(
          p.x - v * depth + span * u * sign,
          h,
          p.z + u * depth + span * v * sign,
          jet,
          0.32,
          1.69,
          true
        )
      }
    }
  }
  function update(camera, race, me, scale) {
    streaks.begin()
    if (camera) {
      eye = camera.position
      camera.getWorldDirection(ahead)
      const fast = software || scale < 0.77
      limit = fast ? 85 : 106
      rows = scan(camera, me, !me ? 24 : fast ? 39 : 58)
      // The district is built after the road, before the first stage tick.
      if (neon === undefined) neon = neonSigns(group)
      neon?.(rows, eye, ahead, fast)
      if (me && race) for (const car of race.cars) tailLights(car, me)
      for (const s of sources) project(s.x, s.y, s.z, s.color, s.size, s.gain, false, s.paired)
      // A burst high above the harbour can reflect on the first few
      // metres of asphalt even with the launch barge well past the lamps.
      if (race && me && group.userData.harbourLights) {
        limit = 235
        group.userData.harbourLights(project)
      }
    } else neon?.(null)
    streaks.end()
  }
  return { source, update }
}
