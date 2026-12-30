import * as T from 'three'
import { trackFor, CUT_WIDTH, HALF_WIDTH } from '../shared/track.js'
import { JUMP, PAD, padSpan, onShoulder } from '../shared/surfaces.js'
import { loosePatch } from './districts.js'
import { rearRubber } from './impact-skids.js'
import { looseSurface } from './tyre-plume.js'
import { axles } from './car-curves.js'
import { raised } from './lift-layout.js'
import { uploadPrefix } from './wet-buffer.js'

const { abs, sin, cos, floor, min, max } = Math
const { smoothstep } = T.MathUtils
const front = { x: [-0.883, 0.883], z: axles[0], width: 0.263 }
const raisedFront = {
  x: [-raised.front.centre, raised.front.centre],
  z: axles[0],
  width: raised.front.width * 0.86
}
const middle = { ...rearRubber('six'), z: 0.702 }

// The tread compresses the centre and pushes two ridges outwards.
// Values are metres of heave, then cover for the compressed grains.
function soil(trough, rim, heave, cover) {
  return { trough: new T.Color(trough), rim: new T.Color(rim), heave, cover }
}
const soils = {
  beach: soil(0x996938, 0xffde9c, 0.036, 0.72),
  sand: soil(0x643319, 0xe9a362, 0.03, 0.7),
  ash: soil(0x28242a, 0x928a86, 0.022, 0.68),
  scree: soil(0x504b47, 0xc7beb1, 0.017, 0.6),
  arena: soil(0x83502b, 0xe4ae70, 0.024, 0.64),
  mud: soil(0x341e14, 0xa46038, 0.029, 0.66),
  earth: soil(0x371f13, 0x815133, 0.019, 0.61),
  gravel: soil(0x372a1e, 0x937451, 0.013, 0.55),
  shale: soil(0x573629, 0xaf7a57, 0.014, 0.54),
  cinder: soil(0x46271a, 0x996647, 0.016, 0.59),
  saltpan: soil(0xa48d76, 0xffeac4, 0.008, 0.39),
  hardpan: soil(0x58352a, 0xb98364, 0.009, 0.42)
}

// Ten staggered chevrons across 1.56 m, with worn blocks and narrow
// drainage ribs. Position in the repeat accumulates actual wheel travel.
function tread() {
  const w = 96,
    h = 256,
    pixels = new Uint8Array(w * h * 4)
  let state = 41
  const random = () => (state = Math.imul(state, 16807) >>> 0) / 4294967296
  for (let y = 0; y < h; y++) {
    const v = (2 * Math.PI * (y + 0.5)) / h
    const swell = 0.08 * sin(2 * v) + 0.024 * cos(5 * v)
    // Clumps break off the ridges and tumble back into the tread.
    // Integer harmonics meet across the rolling texture seam.
    const left = 0.48 * sin(7 * v) + 0.32 * cos(18 * v) + 0.2 * sin(45 * v)
    const right = 0.44 * cos(5 * v) + 0.33 * sin(21 * v) + 0.23 * cos(38 * v)
    for (let x = 0; x < w; x++) {
      const k = (y * w + x) * 4
      const p = ((x + 0.5) / w) * 2 - 1
      const d = abs(p)
      const t = ((y + 0.5) * 10) / h + d * 0.58 + swell + (p > 0 ? 0.18 : 0)
      const jitter = (random() - 0.5) * 0.29
      const spill = (p < 0 ? left : right) + jitter
      const lug = smoothstep(abs(t - floor(t) - 0.5) + jitter * 0.55, 0.15, 0.28)
      const rib = smoothstep(abs(d - 0.24) + jitter * 0.15, 0.018, 0.052)
      const block = lug * rib
      const wall = smoothstep(d + 0.13 * spill, 0.41, 0.59)
      const edge = smoothstep(d - 0.15 * spill, 0.56, 0.86)
      const value = 1 - (1 - wall) * (0.56 * block + 0.15 * rib)
      const alpha = (0.42 + 0.46 * block) * (1 - wall) + wall * (0.91 - 0.37 * edge)
      const grain = 0.81 + 0.12 * sin(v * 9 + p * 41) + random() * 0.34
      pixels[k] = pixels[k + 1] = pixels[k + 2] = min(255, 245 * value * grain)
      const cover = (1 + jitter) * (1 - smoothstep(d + jitter - 0.19 * spill, 0.67, 1))
      pixels[k + 3] = 255 * min(1, alpha * cover * (1 + 0.74 * spill * d))
    }
  }
  const tex = new T.DataTexture(pixels, w, h)
  tex.wrapT = T.RepeatWrapping
  tex.generateMipmaps = tex.needsUpdate = true
  tex.anisotropy = 4
  tex.magFilter = T.LinearFilter
  tex.minFilter = T.LinearMipmapLinearFilter
  return tex
}

// Lateral position in tyre widths, relative height, slope, rim colour mix.
// The two steep inner edges get opposite lighting from the real scene sun.
const section = [
  [-0.96, 0, 0, 0.51],
  [-0.7, 0.43, 1.8, 0.94],
  [-0.56, 1, 0, 1],
  [-0.49, 0.42, -8, 0.38],
  [-0.42, 0, -0.7, 0],
  [0.42, 0, 0.7, 0],
  [0.49, 0.42, 8, 0.38],
  [0.56, 1, 0, 1],
  [0.7, 0.43, -1.8, 0.94],
  [0.96, 0, 0, 0.51]
]
const width = section.length
// Keep the edges, both crests and the contact bed after the narrow wall
// facets shrink below a pixel. Stitch unequal rows so the strip stays
// closed at a detail boundary, including a turn back toward the camera.
const profiles = [section.map((_, k) => k), [0, 2, 4, 5, 7, 9]]
const strips = profiles.map(a =>
  profiles.map(b => {
    const indices = []
    let i = 0,
      j = 0
    while (i + 1 < a.length || j + 1 < b.length) {
      const left = a[i],
        right = b[j]
      // Only the middle vertex can come from either row.
      const next = a[i + 1] <= (b[j + 1] ?? width) ? a[++i] : width + b[++j]
      indices.push(left, next, right)
    }
    return indices
  })
)

// Support each wheel independently. A single tyre can ride a loose
// shoulder as the other remains on stone. Never print over launch decks.
const probe = {}
function bed(track, s, x, route) {
  if (route) {
    const cut = track.cuts[route - 1]
    if (!cut || s < cut.start || s >= cut.end || abs(x) > CUT_WIDTH) return
  } else {
    if (abs(x) > HALF_WIDTH || abs(x) > track.edge(s, Math.sign(x))) return
    for (const ramp of track.ramps) {
      const d = ramp.s - s
      if (d >= 0 && d <= JUMP.run && abs(x - ramp.x) < (ramp.width ?? JUMP.half)) return
    }
    for (const pad of track.pads) if (abs(pad.s - s) < padSpan(pad) && abs(x - pad.x) < PAD.half) return
  }
  const shoulder = !route && onShoulder(track, s, x)
  const patch = route ? null : loosePatch(track, s, x)
  probe.s = s
  probe.x = x
  probe.route = route
  probe.muddy = shoulder || !!patch
  probe.rise = patch ? 0.067 : shoulder ? 0.041 + 0.008 * sin(3.7 * s) : 0
  return looseSurface(probe, track, patch)
}

// Each row of the ring is written once. Only a list of visible, connected
// segments is streamed every frame. The sequence number guards wraparound.
export function tyreRuts(scene, compact = false) {
  const capacity = compact ? 1024 : 2304
  const geometry = new T.BufferGeometry()
  function attribute(name, size, bytes = false) {
    const n = capacity * width * size
    const a = new T.BufferAttribute(bytes ? new Uint8Array(n) : new Float32Array(n), size, bytes)
    a.setUsage(T.DynamicDrawUsage)
    geometry.setAttribute(name, a)
    return a
  }
  const position = attribute('position', 3)
  const normal = attribute('normal', 3)
  const ink = attribute('color', 4, true)
  const uv = attribute('uv', 2)
  const attributes = [position, normal, ink, uv].map(a => ({
    a,
    tail: { start: 0, count: 0 },
    head: { start: 0, count: 0 }
  }))
  const links = new T.BufferAttribute(new Uint16Array(capacity * (width - 1) * 6), 1)
  links.setUsage(T.StreamDrawUsage)
  geometry.setIndex(links)
  const upload = uploadPrefix(links)
  const material = new T.MeshLambertMaterial({
    map: tread(),
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  })
  const mesh = new T.Mesh(geometry, material)
  mesh.name = 'Tyre impressions'
  mesh.renderOrder = -1
  mesh.receiveShadow = !compact
  mesh.visible = mesh.frustumCulled = false
  scene.add(mesh)
  const rows = Array.from({ length: capacity }, () => ({
    x: 0,
    y: 0,
    z: 0,
    travel: 0,
    life: 0,
    prev: -1,
    outside: 0,
    detail: 0
  }))
  const tracks = new Map()
  // Reuse this contact sample for smoke, rubber and ejected material
  // during the same car's tick. Null is firm, undefined is off the bed.
  const rear = [null, null]
  const offset = new T.Vector3(),
    right = new T.Vector3(),
    up = new T.Vector3()
  const slope = new T.Vector3(),
    tint = new T.Color(),
    view = new T.Vector3()
  let next = 0,
    first = 0,
    frame = 0,
    now = 0,
    pending = 0

  function tick(c, model, dt) {
    if (
      c.track === 'nami' ||
      c.chassis === 'hover' ||
      c.air ||
      c.lift > 0 ||
      c.v < 0.5 ||
      !(dt > 0) ||
      !Number.isFinite(c.s)
    )
      return
    const data = model.userData
    const gap = data.gap ?? 0
    if (gap > (compact ? 45 : 67)) return
    const track = trackFor(c.track)
    const route = c.route || 0
    let tyres = tracks.get(c.id)
    if (!tyres) {
      if (tracks.size >= 8) return
      tyres = Array.from({ length: 6 }, () => ({ last: -2, row: -1 }))
      tracks.set(c.id, tyres)
    }
    const heading = data.roadHeading ?? -model.rotation.y - (c.yaw || 0)
    const sh = sin(heading),
      ch = cos(heading)
    const pitch = data.roadPitch ?? 0
    const azimuth = Math.atan2(c.vx || 0, c.v)
    const slide = min(1, abs((c.yaw || 0) - azimuth) * 4.5)
    const angle = heading + azimuth
    right.set(cos(angle), sin(azimuth) * Math.tan(pitch) * -1, sin(angle)).normalize()
    up.set(-sh * sin(pitch), cos(pitch), ch * sin(pitch))
    const frontLoad =
      c.chassis === 'six' || c.chassis === 'trike' ? 0.8 : 0.59 * smoothstep(slide, 0.14, 0.78)
    const point = data.sample
    rear[1] = null
    const spacing = (compact ? 1.23 : 0.86) + smoothstep(gap, 15, 47) * 0.82
    for (let j = 0; j < 3; j++) {
      const load = j === 0 ? 1 : j === 1 ? frontLoad : c.chassis === 'six' ? 0.45 * slide : 0
      if (load < 0.07) continue
      const axle =
        j === 0 ? rearRubber(c.chassis) : j === 1 ? (c.chassis === 'lift' ? raisedFront : front) : middle
      for (let i = 0; i < axle.x.length; i++) {
        const wheel = tyres[2 * j + i]
        offset.set(axle.x[i], 0, axle.z).applyQuaternion(model.quaternion)
        const across = (c.x || 0) + ch * offset.x + sh * offset.z
        const along = sh * offset.x - ch * offset.z
        const rate = point ? (point.rate ?? 1) * max(0.6, cos(point.pitch) - point.curvature * across) : 1
        const s = track.local(c.s + along / rate)
        const kind = bed(track, s, across, route)
        if (j === 0) rear[i] = kind
        const soil = soils[kind]
        if (!soil) continue
        const x = offset.x + model.position.x,
          z = offset.z + model.position.z
        const y =
          (point
            ? track.sample(s, 0, route).y
            : model.position.y - (data.clearance ?? 0) + along * Math.tan(pitch)) +
          probe.rise +
          0.013
        const previous = rows[wheel.row % capacity]
        const connected =
          wheel.last === frame - 1 &&
          wheel.route === route &&
          wheel.soil === soil &&
          wheel.row >= first &&
          dt < 0.15 &&
          wheel.track === track &&
          wheel.axle === axle
        const length = connected ? Math.hypot(x - previous.x, y - previous.y, z - previous.z) : 0
        wheel.last = frame
        if (connected && length < spacing) continue
        const joined = connected && length < min(6, spacing + 0.8 + c.v * dt * 1.7)
        const slot = next % capacity,
          row = rows[slot]
        row.prev = joined ? wheel.row : -1
        // Scuff the tread into a closer, softer repeat in a slide.
        row.travel = joined ? previous.travel + length * (1 + slide * 0.63) : (s % 12) + 0.37 * i
        row.x = x
        row.y = y
        row.z = z
        row.life = now + 16
        wheel.row = next++
        wheel.track = track
        wheel.route = route
        wheel.soil = soil
        wheel.axle = axle
        pending++
        first = max(first, next - capacity)
        // A hard bed carries the tread further. Loose grains spill to
        // either side in unequal piles. Sample the ground in world space
        // so a second pass and a different frame rate find the same bed.
        const span = axle.width * (1 + 0.44 * slide)
        const firmness = sin(0.54 * x + 0.32 * z) * cos(0.29 * x - 0.41 * z)
        const leftLip = 0.67 * sin(1.85 * x + 0.73 * z + 3.2 * firmness) + 0.33 * firmness
        const rightLip = 0.67 * sin(1.43 * z - 0.93 * x + 2.8 * firmness) + 0.33 * firmness
        const pressure = soil.cover * load * (0.93 + 0.14 * slide + 0.19 * firmness)
        const heave = soil.heave * (1 + 0.4 * slide)
        for (let k = 0; k < width; k++) {
          const [l, h, grade, light] = section[k]
          const spill = l < 0 ? leftLip : rightLip
          const stretch = 1 + 0.58 * spill
          const edge = l < 0 ? -0.42 : 0.42
          const d = (edge + (l - edge) * stretch) * span
          const height = heave * (1 + 0.31 * spill)
          const a = slot * width + k
          position.setXYZ(a, x + right.x * d, y + right.y * d + h * height, z + right.z * d)
          slope
            .copy(up)
            .addScaledVector(right, (-grade * height) / (span * stretch))
            .normalize()
          normal.setXYZ(a, slope.x, slope.y, slope.z)
          uv.setXY(a, 0.5 + l / 1.92, row.travel / 1.56)
          tint
            .copy(soil.trough)
            .lerp(soil.rim, light)
            .multiplyScalar(0.86 + 0.15 * spill)
          const alpha = abs(l) > 0.9 ? 0 : pressure * (1 + 0.32 * h * spill)
          ink.setXYZW(a, min(1, tint.r), min(1, tint.g), min(1, tint.b), min(1, alpha))
        }
      }
    }
    return rear
  }
  function render(dt, camera) {
    if (dt > 0) frame++
    now += dt
    mesh.visible = false
    while (first < next && rows[first % capacity].life < now) first++
    if (first === next) {
      geometry.setDrawRange(0, 0)
      pending = 0
      return
    }
    view.set(0, 0, -1).applyQuaternion(camera.quaternion)
    right.set(1, 0, 0).applyQuaternion(camera.quaternion)
    up.set(0, 1, 0).applyQuaternion(camera.quaternion)
    const eye = camera.position,
      limit = compact ? 46 : 72
    const p = camera.projectionMatrix.elements
    // Even a sliding trike's outer ridge stays within 0.7 m of the
    // contact. Inflate the four side planes by 0.8 m, including lens shift.
    const padX = 0.8 * Math.hypot(p[0], 1 + abs(p[8]))
    const padY = 0.8 * Math.hypot(p[5], 1 + abs(p[9]))
    const detail = (compact ? 11 : 15) * p[5]
    let n = 0
    for (let seq = first; seq < next; seq++) {
      const r = rows[seq % capacity]
      const dx = r.x - eye.x,
        dy = r.y - eye.y,
        dz = r.z - eye.z
      const depth = dx * view.x + dy * view.y + dz * view.z
      r.detail = depth > detail ? 1 : 0
      if (depth < -0.8) r.outside = 1
      else {
        const x = (dx * right.x + dy * right.y + dz * right.z) * p[0] - depth * p[8]
        const y = (dx * up.x + dy * up.y + dz * up.z) * p[5] - depth * p[9]
        r.outside =
          (x < -depth - padX ? 2 : x > depth + padX ? 4 : 0) |
          (y < -depth - padY ? 8 : y > depth + padY ? 16 : 0)
      }
      // Only reject a segment if both ends miss the same plane. A
      // sweeping strip can cross the shot with both endpoints outside.
      if (r.prev < first || dx * dx + dy * dy + dz * dz > limit * limit) continue
      const previous = rows[r.prev % capacity]
      if (r.outside & previous.outside) continue
      const a = (r.prev % capacity) * width,
        b = (seq % capacity) * width
      const strip = strips[previous.detail][r.detail]
      for (let k = 0; k < strip.length; k += 3) {
        const mid = strip[k + 1]
        links.array[n++] = a + strip[k]
        links.array[n++] = mid < width ? a + mid : b + mid - width
        links.array[n++] = b + strip[k + 2]
      }
    }
    geometry.setDrawRange(0, n)
    if (!n) return
    mesh.visible = true
    if (pending) {
      for (const { a, tail, head } of attributes) {
        // Keep earlier writes until the renderer consumes them, including
        // when multiple simulation steps precede a single GPU draw.
        const stride = width * a.itemSize
        let count = pending
        for (const range of a.updateRanges) count += range.count / stride
        count = min(next, capacity, count)
        const start = (next - count) % capacity
        const left = min(count, capacity - start)
        a.clearUpdateRanges()
        tail.start = start * stride
        tail.count = left * stride
        a.updateRanges.push(tail)
        if (count > left) {
          head.count = (count - left) * stride
          a.updateRanges.push(head)
        }
        a.needsUpdate = true
      }
      pending = 0
    }
    upload(n)
  }
  function reset() {
    tracks.clear()
    next = first = pending = frame = now = 0
    mesh.visible = false
    geometry.setDrawRange(0, 0)
  }
  return { tick, render, reset }
}
