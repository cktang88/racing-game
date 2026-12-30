import { onGravel, onShoulder, shoulders } from '../shared/surfaces.js'
import { surfaceAt, shoulderBed, loosePatch, depositKind } from './districts.js'
import { trackFor } from '../shared/track.js'
import * as T from 'three'
import { uploadPrefix } from './wet-buffer.js'
import { tyreGrit } from './tyre-grit.js'

const { min, max, sin, cos, abs } = Math
const { smoothstep } = T.MathUtils
const steps = 27
const wheels = 16

// Streaks of suspended rubber break up into wisps towards both edges.
// Tile in the direction of travel. The texture stays on the portion of
// road where the rubber was shed, independent of frame rate.
function vapour() {
  const width = 256,
    height = 64
  const data = new Uint8Array(width * height * 8)
  let seed = 101
  function octave(cols, rows) {
    const noise = Float32Array.from({ length: cols * (rows + 1) }, () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      return seed / 4294967296 - 0.5
    })
    return (u, v) => {
      const x = u * cols,
        y = v * rows
      const j = Math.floor(x),
        k = Math.floor(y) * cols
      const a = k + j,
        b = k + ((j + 1) % cols)
      const s = smoothstep(x - j, 0, 1),
        t = smoothstep(y - Math.floor(y), 0, 1)
      return (
        (noise[a] * (1 - s) + noise[b] * s) * (1 - t) + (noise[a + cols] * (1 - s) + noise[b + cols] * s) * t
      )
    }
  }
  const broad = octave(6, 4),
    roll = octave(14, 9),
    ragged = octave(31, 16),
    fine = octave(64, 32)
  for (let i = 0; i < width * height; i++) {
    const u = ((i % width) + 0.5) / width,
      v = (Math.floor(i / width) + 0.5) / height
    const p = 2 * v - 1
    const lobe = broad(u, v)
    const shift = lobe * 0.62 + roll(u, v) * 0.31
    const curlU = (1 + u + shift * 0.12) % 1
    const curlV = min(0.999, max(0, v - shift * 0.21))
    const swirl = roll(curlU, curlV) + ragged(curlU, curlV) * 0.68 + fine(u, v) * 0.34
    const edge = 1 - smoothstep(abs(p), 0.54, 1)
    const value =
      edge * (1 - smoothstep(abs(p + shift + 0.19 * swirl), 0.04, 1)) * (0.56 + 0.78 * swirl + 0.46 * lobe)
    data[4 * i] = data[4 * i + 1] = data[4 * i + 2] = min(255, 206 + 69 * swirl + 41 * lobe)
    data[4 * i + 3] = min(255, max(0, 255 * value))
    // A second chart shares the same draw. These billows have a soft,
    // irregular perimeter on all sides so they can detach from the wake.
    const dx = 2 * u - 1
    const d = Math.hypot(dx + 0.34 * shift, p + 0.26 * swirl)
    const fade = (1 - smoothstep(abs(dx), 0.74, 1)) * edge
    const curl = 0.68 + 0.65 * swirl + 0.46 * lobe
    const alpha = fade * (1 - smoothstep(d, 0.11, 0.98)) * curl
    const k = 4 * (width * height + i)
    // Approximate self-shadowing with the slope of this one density
    // field. Only the atlas is baked, so all 16 wheels use a single tap.
    const above = roll(curlU, min(0.999, curlV + 0.043))
    const light = 183 + 88 * (swirl - above) + 43 * lobe + 53 * d
    data[k] = data[k + 1] = data[k + 2] = max(65, min(255, light))
    data[k + 3] = min(255, max(0, 255 * alpha))
  }
  const tex = new T.DataTexture(data, width, height * 2)
  tex.wrapS = T.RepeatWrapping
  tex.magFilter = T.LinearFilter
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.generateMipmaps = tex.needsUpdate = true
  return tex
}

// Physical contact and visual material are independent. Spire's mine
// and the Circus sand run under every driver, including the trail class.
export function looseSurface(car, road = trackFor(car.track), patch) {
  if (road.id === 'nami') return null
  const bed = surfaceAt(road, car.s, car.route)
  if (bed === 'beach') return 'beach'
  if (bed === 'shale' && !car.muddy) return 'shale'
  if (bed === 'gravel' && road.id === 'caldera') return 'gravel'
  if (road.id === 'spire') {
    if (bed === 'forest') {
      const s = road.local(car.s)
      const cut = road.cuts[car.route - 1]
      return s >= cut.start && s < cut.end ? 'earth' : null
    }
    if (bed === 'gravel') return car.muddy ? 'earth' : 'gravel'
  }
  if (car.route) return null
  if (car.muddy) {
    // The right apron under Bellfort's stained glass is polished stone.
    if (road.id === 'vale') {
      const s = road.local(car.s)
      if (s >= 3580 && s < 3678) return null
    }
    if (road.surface === 'sand') {
      // Wheel probes already know the patch. Only a whole-car sample needs a lookup.
      if (patch === undefined) patch = loosePatch(road, road.local(car.s), car.x)
      return depositKind(road, patch)
    }
    if (car.x && onShoulder(road, car.s, car.x)) {
      const s = road.local(car.s)
      for (const span of shoulders[road.id]) {
        if (span[0] < s && span[1] > s && span[2] === Math.sign(car.x))
          return shoulderBed(road, span) === 'beach' ? 'beach' : 'earth'
      }
    }
    return 'mud'
  }
  if (onGravel(road, car.s, car.route)) return 'shale'
  if (bed === 'hardpan' || bed === 'saltpan' || bed === 'cinder') return bed
  if (bed === 'arena') return 'arena'
  return null
}

function sample() {
  return {
    time: -1,
    x: 0,
    y: 0,
    z: 0,
    ux: 0,
    uy: 0,
    uz: 0,
    rx: 0,
    rz: 0,
    u: 0,
    pressure: 0,
    life: 0,
    profile: null,
    energy: 0,
    roll: 0,
    ahead: 0,
    side: 0,
    billows: false,
    joined: false
  }
}
// Loose fines lift and linger. Heavy, damp earth throws a low fan
// while larger clods follow ballistic paths in gravel.js.
function material(core, sunlit, density, life, lift, spread, throwOut) {
  return { core: new T.Color(core), sunlit: new T.Color(sunlit), density, life, lift, spread, throwOut }
}
const smoke = material(0x708293, 0xd4e4f2, 0, 0.34, 2.16, 1.42, 2.42)
const materials = {
  beach: material(0x956036, 0xffdfa8, 0.88, 0.58, 2.15, 2.24, 4.54),
  hardpan: material(0x96634c, 0xdfbe93, 0.27, 0.39, 1.38, 1.35, 1.78),
  cinder: material(0x754932, 0xc58c61, 0.54, 0.36, 1.84, 1.47, 2.6),
  saltpan: material(0xc6af8d, 0xfff0ce, 0.37, 0.44, 1.53, 1.52, 2.12),
  sand: material(0xc48851, 0xffdea0, 0.82, 0.57, 2.95, 2.14, 3.35),
  ash: material(0x645f63, 0xc5bbb2, 0.84, 0.58, 2.81, 2.2, 3.1),
  scree: material(0x968d81, 0xe5ded0, 0.63, 0.41, 2.12, 1.73, 3.27),
  arena: material(0xb58656, 0xf3d19e, 0.52, 0.45, 2.17, 1.63, 2.38),
  shale: material(0xa27454, 0xecc299, 0.74, 0.53, 2.63, 2.04, 3.06),
  gravel: material(0x8e7860, 0xddc69d, 0.58, 0.39, 2.22, 1.68, 3.35),
  earth: material(0x745036, 0xc7a279, 0.66, 0.39, 1.87, 1.55, 3.69),
  mud: material(0x563429, 0x996241, 0.73, 0.31, 1.58, 1.36, 4.08)
}
const forward = new T.Vector3(),
  right = new T.Vector3(),
  contact = new T.Vector3()

// Two crossing, translucent strips share the last contact points of each
// tyre. One catches the light across the lane, one forms the rising edge.
// Detached segments keep dispersing in place after a driver lifts off.
export function tyrePlumes(scene, compact = false) {
  const grit = tyreGrit(scene, compact)
  const trails = new Map()
  const g = new T.BufferGeometry()
  const capacity = wheels * steps * 8
  function buffer(name, n) {
    const a = new T.BufferAttribute(new Float32Array(capacity * n), n).setUsage(T.DynamicDrawUsage)
    g.setAttribute(name, a)
    return a
  }
  const pos = buffer('position', 3),
    ink = buffer('color', 4),
    uv = buffer('uv', 2)
  const links = new T.BufferAttribute(new Uint16Array(wheels * steps * 18), 1).setUsage(T.DynamicDrawUsage)
  g.setIndex(links)
  const upload = uploadPrefix(pos, ink, uv)
  const faces = uploadPrefix(links)
  const mesh = new T.Mesh(
    g,
    new T.MeshBasicMaterial({
      map: vapour(),
      vertexColors: true,
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      forceSinglePass: true
    })
  )
  mesh.name = 'Tyre plumes'
  mesh.visible = mesh.frustumCulled = false
  scene.add(mesh)
  let time = 0,
    frame = 0

  function trace(c, model, tyres, dt, calm, surface = looseSurface(c), beds) {
    const gap = model.userData.gap ?? 0
    if (gap > 56 || !(dt > 0) || c.air || c.lift > 0 || c.v < 9 || c.track === 'nami') return
    let pair = trails.get(c.id)
    if (!pair) {
      if (trails.size >= 8) return
      pair = [0, 1].map(() => ({ last: -2, next: 0, count: 0, rows: Array.from({ length: steps }, sample) }))
      trails.set(c.id, pair)
    }
    const fast = smoothstep(c.v, 10, 61)
    const slip = min(1, 4 * abs((c.yaw || 0) - Math.atan2(c.vx || 0, c.v)))
    const energy = (0.18 + fast * 0.82) * (1 + 0.26 * slip + (c.braking ? 0.09 : 0))
    const heat = c.drifting ? smoothstep(c.driftTime || 0, 0.18, 1.3) : 0
    const amount = (calm ? 0.51 : 1) * (1 - smoothstep(gap, 37, 56))
    const ahead = smoothstep(gap, 0.75, 7)
    const heading = model.userData.roadHeading ?? -model.rotation.y - (c.yaw || 0)
    const pitch = model.userData.roadPitch ?? 0
    right.set(cos(heading), 0, sin(heading))
    forward.set(sin(heading) * cos(pitch), sin(pitch), -cos(heading) * cos(pitch))
    for (let i = 0; i < tyres.x.length; i++) {
      const dirt = beds ? beds[i] : surface
      if (beds && (dirt === undefined || !(dirt || c.drifting || c.braking || c.crash))) continue
      const profile = materials[dirt] || smoke
      const pressure =
        amount *
        (dirt
          ? profile.density * energy * (c.rough && gap < 8 ? 1.19 : 1)
          : (c.crash ? 0.43 : c.drifting ? 0.24 + 0.08 * slip + 0.12 * heat : 0.22) * (0.48 + 0.52 * fast))
      const x = tyres.x[i]
      contact.set(x, 0.093, tyres.z).applyQuaternion(model.quaternion).add(model.position)
      const trail = pair[i]
      const prev = trail.rows[(trail.next + steps - 1) % steps]
      const dx = contact.x - prev.x,
        dy = contact.y - prev.y,
        dz = contact.z - prev.z
      const len = Math.hypot(dx, dy, dz)
      const joined =
        trail.last === frame - 1 &&
        trail.route === c.route &&
        prev.profile === profile &&
        len < min(8, 2.5 + c.v * dt * 1.65) &&
        time + dt - prev.time < 0.15
      trail.last = frame
      trail.route = c.route
      if (joined && dirt && !calm && c.chassis !== 'hover') {
        grit.cast(trail, prev, contact, c, right, forward, Math.sign(x), len, dt, dirt, energy, gap)
      } else trail.phase = 0
      // Keep the head attached at high refresh rates. Move the most
      // recent sample until it is far enough from its anchor to keep.
      const anchor = trail.rows[(trail.next + steps - 2) % steps]
      const moving =
        joined &&
        prev.joined &&
        time + dt - anchor.time < 0.05 &&
        (prev.x - anchor.x) ** 2 + (prev.y - anchor.y) ** 2 + (prev.z - anchor.z) ** 2 < 0.92 ** 2
      const row = moving ? prev : trail.rows[trail.next]
      row.joined = joined
      row.time = time + dt
      row.x = contact.x
      row.y = contact.y
      row.z = contact.z
      row.side = Math.sign(x) || 1
      const throwOut =
        Math.sign(x) * profile.throwOut * (dirt ? energy : 1) + (c.vx || 0) * (dirt ? 0.24 : 0.1)
      const carrier = c.v * (dirt ? 0.28 : 0.18)
      row.ux = right.x * throwOut + forward.x * carrier
      row.uz = right.z * throwOut + forward.z * carrier
      row.uy = forward.y * carrier
      row.rx = right.x
      row.rz = right.z
      // Keep each jet at the tyre. Let the suspended fines settle sooner
      // in front of the chase camera, where several wakes can overlap.
      row.ahead = dirt ? ahead : 0
      row.life = profile.life * (dirt ? (0.68 + 0.32 * fast) * (1 - 0.14 * ahead) : 1)
      row.profile = profile
      row.energy = dirt ? energy * (calm ? 0.68 : 1) : 0.87 + 0.25 * slip + 0.28 * heat
      row.billows = !calm && gap < 38 && (dirt || heat > 0)
      row.pressure = pressure
      row.roll = row.billows ? (dirt ? fast : 0.42 + 0.58 * heat) : 0
      row.u = joined ? prev.u + len / 8.5 : (c.s || 0) / 8.5 + i * 0.38
      if (!moving) {
        trail.next = (trail.next + 1) % steps
        trail.count = min(steps, trail.count + 1)
      }
    }
  }
  let vertices, indices, clouds
  function side(k, row, x, y, z, dx, dy, dz, a, v) {
    const { u } = row
    const dye = row.profile.core
    const top = row.profile.sunlit
    pos.setXYZ(k, x - dx, y - dy, z - dz)
    pos.setXYZ(k + 1, x + dx, y + dy, z + dz)
    ink.setXYZW(k, dye.r, dye.g, dye.b, a)
    ink.setXYZW(k + 1, top.r, top.g, top.b, a * 0.74)
    uv.setXY(k, u + v, 0.006)
    uv.setXY(k + 1, u + v, 0.494)
  }
  function connect(k) {
    links.array[indices++] = k
    links.array[indices++] = k + 1
    links.array[indices++] = k + 4
    links.array[indices++] = k + 4
    links.array[indices++] = k + 1
    links.array[indices++] = k + 5
  }
  const across = new T.Vector3(),
    up = new T.Vector3(),
    view = new T.Vector3()
  // The turbulent shear layer sheds a roll of finer material about every
  // two metres. Centres stay on their original travelled distance sample.
  function billow(row, x, y, z, f, r, a, clearance) {
    const k = clouds,
      tone = row.profile.sunlit
    const spin = row.u * 13.3 + row.side * f * 2.75
    const u = cos(spin) * r,
      v = sin(spin) * r
    const vertical = min(1, clearance / r)
    for (let i = 0; i < 4; i++) {
      const left = i === 0 || i === 3 ? -1 : 1,
        top = i < 2 ? -1 : 1
      const h = u * left - v * top,
        w = v * left + u * top
      pos.setXYZ(
        k + i,
        x + h * across.x + w * up.x,
        y + (h * across.y + w * up.y) * vertical,
        z + h * across.z + w * up.z
      )
      uv.setXY(k + i, left < 0 ? 0.007 : 0.993, top < 0 ? 0.506 : 0.994)
      // Light rises toward the sky even as the local UV chart rolls.
      const mix = min(1, max(0, 0.55 + (0.41 * w) / r))
      const base = row.profile.core
      ink.setXYZW(
        k + i,
        base.r + (tone.r - base.r) * mix,
        base.g + (tone.g - base.g) * mix,
        base.b + (tone.b - base.b) * mix,
        a
      )
    }
    for (const offset of quad) links.array[indices++] = k + offset
    clouds += 4
  }
  const quad = [0, 1, 2, 0, 2, 3]
  function draw(trail, camera) {
    if (!trail.count) return
    let next = false
    let live = 0
    for (let i = 0; i < trail.count; i++) {
      const row = trail.rows[(trail.next + steps - 1 - i) % steps]
      const age = time - row.time,
        f = age / row.life
      if (f >= 1) {
        // After a material change an older cloud can outlive the most
        // recent wake. Keep it detached until its own lifetime expires.
        next = false
        continue
      }
      live = i + 1
      const profile = row.profile
      const swirl = sin(row.u * 11 + 5 * f)
      const eddy = sin(row.u * 6.7 - 2.7 * f) + 0.49 * swirl
      const drift = age * (1 - 0.32 * f)
      const rubber = profile === smoke
      const cross = row.roll * age * (rubber ? 2.95 : 0.94) * eddy
      const x = row.x + row.ux * drift + row.rx * cross
      const z = row.z + row.uz * drift + row.rz * cross
      const lift = age * profile.lift * row.energy * (1 + swirl * 0.28)
      const y = row.y + row.uy * drift + lift
      // A fast wheel makes a tight jet that rapidly opens under the
      // diffuser. Looser material breaks away in the surrounding air.
      const openness = f + row.roll * (1 - f) * smoothstep(age, 0, 0.095) * 0.31
      const width = (0.19 + openness * profile.spread * row.energy) * (1 + (0.11 + 0.16 * row.roll) * swirl)
      // Keep the lower edge of the jet above the grade. A tall ribbon
      // intersecting the road cuts visible triangles through the dust.
      const height = min(width * (rubber ? 0.79 : 0.62 + 0.36 * row.energy), (0.09 + lift) / 0.68)
      const r = width * row.side
      const d = (x - camera.x) ** 2 + (y - camera.y) ** 2 + (z - camera.z) ** 2
      const alpha =
        row.pressure *
        (0.99 - 0.2 * row.roll * swirl) *
        (1 - smoothstep(f, 0.26, 1)) *
        smoothstep(d, 3, 14) *
        (next || i === 0 ? 1 : 0) *
        (row.joined ? 1 : 0)
      // A narrow wake attaches the cloud to the tyre. Transfer most of
      // its opacity into rolling puffs before it forms two white rails.
      const core =
        alpha *
        (rubber ? 0.33 + 0.18 * (1 - row.roll) : 0.88 - 0.82 * row.roll * smoothstep(age, 0.018, 0.14))
      side(vertices, row, x, y, z, r * row.rx, 0.18 * height, r * row.rz, core, 0.37)
      side(
        vertices + 2,
        row,
        x,
        y + 0.32 * height,
        z,
        0.38 * r * row.rx,
        height,
        0.38 * r * row.rz,
        core * 0.86,
        0
      )
      if (next) {
        connect(vertices - 4)
        connect(vertices - 2)
      }
      if (row.billows && alpha > 0.015 && age > 0.009 && i + 1 < trail.count) {
        const prev = trail.rows[(trail.next + steps - 2 - i) % steps]
        // Double the distance between rolls behind the leaders. Test
        // crossings so a low frame rate can't skip a whole wheel's wake.
        const spacing = rubber ? 8.8 : 7.93 * (1 - 0.5 * row.ahead)
        if (Math.floor(row.u * spacing) !== Math.floor(prev.u * spacing)) {
          const throwSide = r * ((rubber ? 0.24 : 0.44) + 0.47 * swirl)
          const rise = height * (0.56 + 0.32 * sin(row.u * 17.7))
          const cx = x + row.rx * throwSide,
            cy = y + rise,
            cz = z + row.rz * throwSide
          const depth = view.x * (cx - camera.x) + view.y * (cy - camera.y) + view.z * (cz - camera.z)
          // Broadside smoke close to the eye can occupy the entire
          // display. Dissolve it before it crosses the chase lens.
          if (depth > 2)
            billow(
              row,
              cx,
              cy,
              cz,
              f,
              (0.39 + width * 0.91) * (0.98 + 0.23 * swirl) * (1 - 0.12 * row.ahead),
              alpha *
                (rubber ? 1.14 : 1.42 * (1 - 0.2 * row.ahead)) *
                smoothstep(age, 0.008, 0.041) *
                smoothstep(depth, 2, 4.5),
              lift + rise + 0.09
            )
        }
      }
      next = row.joined
      vertices += 4
    }
    trail.count = live
  }
  return {
    trace,
    render(dt, camera) {
      grit.render(dt, camera)
      time += dt
      if (dt > 0) frame++
      vertices = indices = 0
      // Reserve the prefix for strips. Billows follow the active history
      // (not full capacity) to avoid needless buffer transfers.
      clouds = 0
      for (const pair of trails.values()) clouds += 4 * (pair[0].count + pair[1].count)
      const start = clouds
      across.set(1, 0, 0).applyQuaternion(camera.quaternion)
      up.set(0, 1, 0).applyQuaternion(camera.quaternion)
      view.set(0, 0, -1).applyQuaternion(camera.quaternion)
      for (const pair of trails.values()) {
        draw(pair[0], camera.position)
        draw(pair[1], camera.position)
      }
      mesh.visible = !!indices
      g.setDrawRange(0, indices)
      if (indices) {
        upload(clouds > start ? clouds : vertices)
        faces(indices)
      }
    },
    reset() {
      grit.reset()
      trails.clear()
      frame = 0
      time = 0
      mesh.visible = false
      g.setDrawRange(0, 0)
    }
  }
}
