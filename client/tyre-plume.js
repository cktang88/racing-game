import { courseKit } from './course-kit.js'
import * as T from 'three'
import { uploadPrefix } from './wet-buffer.js'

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
  const data = new Uint8Array(width * height * 4)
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
    const shift = broad(u, v) * 0.48 + roll(u, v) * 0.18
    const swirl = roll(u, v) + ragged(u, v) * 0.53 + fine(u, v) * 0.21
    const edge = 1 - smoothstep(abs(p), 0.68, 1)
    const value = edge * (1 - smoothstep(abs(p + shift + 0.13 * swirl), 0.04, 1)) * (0.72 + 0.46 * swirl)
    data[4 * i] = data[4 * i + 1] = data[4 * i + 2] = 255
    data[4 * i + 3] = min(255, max(0, 255 * value))
  }
  const tex = new T.DataTexture(data, width, height)
  tex.wrapS = T.RepeatWrapping
  tex.magFilter = T.LinearFilter
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.generateMipmaps = tex.needsUpdate = true
  return tex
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
    dye: null,
    side: 0,
    joined: false
  }
}
const smoke = new T.Color(0xe1e5ea)
const sand = new T.Color(0xedb678)
const earth = new T.Color(0x9c6948)
const forward = new T.Vector3(),
  right = new T.Vector3(),
  contact = new T.Vector3()

// Two crossing, translucent strips share the last contact points of each
// tyre. One catches the light across the lane, one forms the rising edge.
// Detached segments keep dispersing in place after a driver lifts off.
export function tyrePlumes(scene) {
  const trails = new Map()
  const g = new T.BufferGeometry()
  const capacity = wheels * steps * 4
  function buffer(name, n) {
    const a = new T.BufferAttribute(new Float32Array(capacity * n), n).setUsage(T.DynamicDrawUsage)
    g.setAttribute(name, a)
    return a
  }
  const pos = buffer('position', 3),
    ink = buffer('color', 4),
    uv = buffer('uv', 2)
  const links = new T.BufferAttribute(new Uint16Array(wheels * (steps - 1) * 12), 1).setUsage(
    T.DynamicDrawUsage
  )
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

  function trace(c, model, tyres, dt, calm) {
    const gap = model.userData.gap ?? 0
    if (gap > 56 || !(dt > 0)) return
    let pair = trails.get(c.id)
    if (!pair) {
      if (trails.size >= 8) return
      pair = [0, 1].map(() => ({ last: -2, next: 0, count: 0, rows: Array.from({ length: steps }, sample) }))
      trails.set(c.id, pair)
    }
    const dirt = c.muddy
    const fast = smoothstep(c.v, 10, 61)
    const slip = min(1, 4 * abs((c.yaw || 0) - Math.atan2(c.vx || 0, c.v)))
    const pressure =
      (dirt ? 0.56 : c.crash ? 0.43 : c.drifting ? 0.31 + 0.12 * slip : 0.22) *
      (0.48 + 0.52 * fast) *
      (calm ? 0.51 : 1) *
      (1 - smoothstep(gap, 37, 56))
    const heading = model.userData.roadHeading ?? -model.rotation.y - (c.yaw || 0)
    const pitch = model.userData.roadPitch ?? 0
    right.set(cos(heading), 0, sin(heading))
    forward.set(sin(heading) * cos(pitch), sin(pitch), -cos(heading) * cos(pitch))
    for (let i = 0; i < tyres.x.length; i++) {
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
        len < min(8, 2.5 + c.v * dt * 1.65) &&
        time + dt - prev.time < 0.15
      trail.last = frame
      trail.route = c.route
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
      const throwOut = Math.sign(x) * (dirt ? 2.52 : 1.45)
      const carrier = c.v * (dirt ? 0.28 : 0.18)
      row.ux = right.x * throwOut + forward.x * carrier
      row.uz = right.z * throwOut + forward.z * carrier
      row.uy = forward.y * carrier
      row.rx = right.x
      row.rz = right.z
      row.life = dirt ? 0.46 : 0.34
      row.dye = dirt ? (courseKit(c.track) === 'caldera' ? sand : earth) : smoke
      row.pressure = pressure
      row.u = joined ? prev.u + len / 8.5 : (c.s || 0) / 8.5 + i * 0.38
      if (!moving) {
        trail.next = (trail.next + 1) % steps
        trail.count = min(steps, trail.count + 1)
      }
    }
  }
  let vertices, indices
  function side(k, row, x, y, z, dx, dy, dz, a, v) {
    const { dye, u } = row
    pos.setXYZ(k, x - dx, y - dy, z - dz)
    pos.setXYZ(k + 1, x + dx, y + dy, z + dz)
    ink.setXYZW(k, dye.r, dye.g, dye.b, a)
    ink.setXYZW(k + 1, dye.r, dye.g, dye.b, a)
    uv.setXY(k, u + v, 0)
    uv.setXY(k + 1, u + v, 1)
  }
  function connect(k) {
    links.array[indices++] = k
    links.array[indices++] = k + 1
    links.array[indices++] = k + 4
    links.array[indices++] = k + 4
    links.array[indices++] = k + 1
    links.array[indices++] = k + 5
  }
  function draw(trail, camera) {
    if (!trail.count) return
    let next = false
    for (let i = 0; i < trail.count; i++) {
      const row = trail.rows[(trail.next + steps - 1 - i) % steps]
      const age = time - row.time,
        f = age / row.life
      if (f >= 1) {
        if (i === 0) trail.count = 0
        break
      }
      const dirt = row.dye !== smoke
      const swirl = sin(row.u * 11 + 5 * f)
      const drift = age * (1 - 0.32 * f)
      const x = row.x + row.ux * drift
      const z = row.z + row.uz * drift
      const y = row.y + row.uy * drift + age * (dirt ? 1.84 : 1.17) * (1 + swirl * 0.28)
      const width = (0.22 + f * (dirt ? 1.54 : 0.97)) * (1 + 0.11 * swirl)
      const height = width * (dirt ? 0.94 : 0.79)
      const r = width * row.side
      const d = (x - camera.x) ** 2 + (y - camera.y) ** 2 + (z - camera.z) ** 2
      const alpha =
        row.pressure *
        (1 - smoothstep(f, 0.26, 1)) *
        smoothstep(d, 3, 14) *
        (next || i === 0 ? 1 : 0) *
        (row.joined ? 1 : 0)
      side(vertices, row, x, y, z, r * row.rx, 0.18 * height, r * row.rz, alpha, 0.37)
      side(
        vertices + 2,
        row,
        x,
        y + 0.32 * height,
        z,
        0.38 * r * row.rx,
        height,
        0.38 * r * row.rz,
        alpha * 0.86,
        0
      )
      if (next) {
        connect(vertices - 4)
        connect(vertices - 2)
      }
      next = row.joined
      vertices += 4
    }
  }
  return {
    trace,
    render(dt, camera) {
      time += dt
      if (dt > 0) frame++
      vertices = indices = 0
      for (const pair of trails.values()) {
        draw(pair[0], camera.position)
        draw(pair[1], camera.position)
      }
      mesh.visible = !!indices
      g.setDrawRange(0, indices)
      if (indices) {
        upload(vertices)
        faces(indices)
      }
    },
    reset() {
      trails.clear()
      frame = 0
      time = 0
      mesh.visible = false
      g.setDrawRange(0, 0)
    }
  }
}
