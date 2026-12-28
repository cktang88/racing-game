import * as T from 'three'
import { rearRubber } from './impact-skids.js'
import { uploadPrefix } from './wet-buffer.js'
import { wetTracks } from './wet-tracks.js'
import { onCourse } from './run-out.js'

const { sin, cos, exp, min, max, sqrt, floor } = Math
const wrap = x => x - floor(x)
const count = 768
function particles() {
  const size = 80,
    w = 2 * size
  const pixels = new Uint8Array(w * w * 4)
  for (let i = 0; i < size; i++)
    for (let j = 0; j < size; j++) {
      const u = ((i + 0.5) * 2) / size - 1,
        v = ((j + 0.5) * 2) / size - 1
      const r = sqrt(u * u + v * v)
      const streak = exp(-14 * u * u) * max(0, 1 - v * v)
      const ring =
        (exp(-1250 * (r - 0.71) ** 2) + 0.34 * exp(-1360 * (r - 0.58) ** 2)) * min(1, 0.2 + v * v * 2)
      const haze =
        max(0, 1 - r * r) ** 2 *
        (0.58 +
          0.16 * sin(u * 13 + sin(v * 23)) +
          0.1 * cos(v * 18 + u * 5) +
          0.18 * sin(u * 57 - v * 37) * cos(v * 67))
      const bead = exp(-7 * r * r)
      for (let q = 0; q < 4; q++) {
        const k = 4 * (i + (q % 2) * size + (j + (q >> 1) * size) * w)
        pixels[k] = 201
        pixels[k + 1] = 227
        pixels[k + 2] = 255
        pixels[k + 3] = Math.round(255 * (q === 0 ? streak : q === 1 ? ring : q === 2 ? haze : bead))
      }
    }
  const map = new T.DataTexture(pixels, w, w)
  map.generateMipmaps = map.needsUpdate = true
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  return map
}
function batch(group) {
  const g = new T.BufferGeometry()
  const position = new T.BufferAttribute(new Float32Array(count * 12), 3).setUsage(T.DynamicDrawUsage)
  const uv = new T.BufferAttribute(new Float32Array(count * 8), 2).setUsage(T.DynamicDrawUsage)
  const color = new T.BufferAttribute(new Uint8Array(count * 16).fill(255), 4, true).setUsage(
    T.DynamicDrawUsage
  )
  const index = []
  for (let i = 0; i < count; i++) {
    const k = i * 4
    index.push(k, k + 1, k + 2, k, k + 2, k + 3)
  }
  g.setIndex(index)
  g.setAttribute('position', position)
  g.setAttribute('color', color)
  g.setAttribute('uv', uv)
  const upload = uploadPrefix(position, color, uv)
  const m = new T.MeshBasicMaterial({
    map: particles(),
    vertexColors: true,
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    fog: false,
    toneMapped: false
  })
  m.forceSinglePass = true
  const mesh = new T.Mesh(g, m)
  mesh.visible = mesh.frustumCulled = false
  mesh.name = 'Nami · Rain and spray'
  group.add(mesh)
  let n = 0
  function quad(tile, alpha, x, y, z, a, b, c, d, e, f, r = 255, green = 255, blue = 255) {
    if (n >= count || alpha < 0.006) return
    const k = n++ * 4
    const u = (tile % 2) * 0.5 + 0.021,
      v = (tile >> 1) * 0.5 + 0.021
    uv.setXY(k, u, v)
    uv.setXY(k + 1, u + 0.458, v)
    uv.setXY(k + 2, u + 0.458, v + 0.458)
    uv.setXY(k + 3, u, v + 0.458)
    position.setXYZ(k, x - a - d, y - b - e, z - c - f)
    position.setXYZ(k + 1, x + a - d, y + b - e, z + c - f)
    position.setXYZ(k + 2, x + a + d, y + b + e, z + c + f)
    position.setXYZ(k + 3, x - a + d, y - b + e, z - c + f)
    for (let i = k * 4; i < k * 4 + 16; i += 4) {
      color.array[i] = r
      color.array[i + 1] = green
      color.array[i + 2] = blue
      color.array[i + 3] = alpha * 255
    }
  }
  return {
    quad,
    begin() {
      n = 0
    },
    end() {
      mesh.visible = n > 0
      if (!n) return
      g.setDrawRange(0, n * 6)
      upload(n * 4)
    }
  }
}

export function wetWeather(group, track, software) {
  const tracks = wetTracks(group)
  const spray = batch(group),
    quad = spray.quad
  const forward = new T.Vector3(),
    right = new T.Vector3()
  const random = Float32Array.from({ length: 2048 }, (_, i) => wrap(sin(i * 3.687 + 799) * 4829))
  const rings = []
  for (const patch of track.dirt) {
    const points = []
    for (let j = 0; j < 37; j++) {
      const x = patch.x + (random[j * 4 + 1] - 0.5) * 4
      const p = track.sample(patch.s + (random[j * 4] - 0.5) * 15.6, x)
      const du = cos(p.heading),
        dv = sin(p.heading)
      points.push({
        x: p.x,
        y: p.y + 0.044,
        z: p.z,
        du,
        dv,
        slope: Math.tan(p.pitch),
        phase: random[j * 4 + 2],
        size: random[j * 4 + 3]
      })
    }
    rings.push({ s: patch.s, points })
  }
  function ripples(t, me, low) {
    for (const r of rings) {
      const d = track.gap(r.s - me.s)
      if (d < -13 || d > 63) continue
      const n = low ? 29 : 37
      for (let i = 0; i < n; i++) {
        const p = r.points[i],
          u = wrap(t * (1.33 + p.size * 0.6) + p.phase)
        const a = 0.65 * (1 - u * u),
          radius = 0.039 + u * (0.14 + p.size * 0.23)
        quad(
          1,
          a,
          p.x,
          p.y,
          p.z,
          p.du * radius,
          0,
          p.dv * radius,
          -p.dv * radius,
          -p.slope * radius,
          p.du * radius
        )
        if (u < 0.135) quad(3, 0.36, p.x, p.y + u, p.z, right.x * 0.044, 0, right.z * 0.044, 0, 0.081, 0)
      }
    }
  }
  function tyres(c, me, t, low, slot) {
    if (c.v < 9 || c.air || c.lift > 0.05 || !onCourse(c, me, track)) return
    const d = track.gap(c.s - me.s)
    if (d < -3 || d > (low ? 30 : 47)) return
    const p = track.sample(c.s, c.x, c.route)
    const axle = rearRubber(c.chassis)
    const a = p.heading + (c.yaw || 0),
      u = cos(a),
      v = sin(a)
    const h = sin(p.pitch) / max(0.65, cos(p.pitch) - (p.curvature || 0) * c.x)
    const roll = h * sin(c.yaw || 0)
    const grade = h * cos(c.yaw || 0)
    tracks.trace(slot, c, p, axle, u, v, grade, roll, t, low)
    const hover = c.chassis === 'hover'
    // Water trails the velocity vector while the car rotates into a slide.
    // The slip angle in the tyre frame fans the spray away from the tail.
    const slip = sin((c.yaw || 0) - Math.atan2(c.vx || 0, c.v))
    const shear = min(1, Math.abs(slip) * 3.5)
    const hit = c.muddy ? 1 : 0.54 + 0.22 * shear + (c.braking ? 0.11 : 0)
    const load = hit * min(c.v / 46, 1)
    const n = low ? 6 : 13
    const own = c === me
    const energy = own ? 1.39 : c.muddy ? 0.8 : 0.89
    for (const wheel of axle.x) {
      const ox = p.x + u * wheel - v * axle.z,
        oy = p.y + 0.078 - grade * axle.z - roll * wheel,
        oz = p.z + v * wheel + u * axle.z
      for (let i = 0; i < n; i++) {
        const side = Math.sign(wheel) || (i % 2 ? 1 : -1)
        // Give each driver a stable, different spray pattern.
        const k = i * 3 + (side > 0 ? 387 : 217) + slot * 51
        const age = wrap(t * (3.38 + slot * 0.091) + (i + 0.68 * random[k + 1]) / n + 0.17 * side)
        const rise = (0.45 + 0.66 * hit) * age * (0.51 + random[k + 1] * 0.83)
        const back = 0.12 + age * min(c.v * 0.094, own ? 3.5 : 4.4)
        const across =
          back * slip + side * (age * (hover ? 1.25 : 0.77 + 0.32 * shear) + 0.17 * random[k + 2])
        const x = ox + across * u - back * v,
          z = oz + across * v + back * u
        const y = oy + rise - back * grade - across * roll
        const width = (hover ? 0.56 : 0.27) + age * 0.66 + 0.21 * hit
        const tint = (1 - age) * min(1, age * 13)
        const jet = c.boosting ? tint : 0
        quad(
          2,
          tint * load * energy * (low ? 0.66 : 0.35),
          x,
          y,
          z,
          right.x * width,
          0,
          right.z * width,
          -v * 0.17,
          0.16 + width * 0.58,
          u * 0.17,
          245 - 43 * age - 163 * jet,
          238 - 65 * tint + 49 * jet,
          255 - 72 * tint + 72 * jet
        )
        // A separate narrow stream of bright droplets catches the lateral
        // throw from each shoulder. Keep the centre of the view clear.
        if (!hover && i % 3 === 0) {
          const q = age * 1.7 + 0.26
          const spread = q * slip + side * (0.14 + q * (0.11 + 0.42 * random[k + 1] + 0.23 * shear))
          const lift = (0.08 + 0.22 * hit + 0.24 * random[k + 2]) * q * (1 - age)
          const s = side * (0.054 + 0.095 * random[k])
          const r = low ? 0.055 : 0.037
          quad(
            0,
            tint * load * (low ? 0.91 : 0.6),
            ox + spread * u - q * v,
            oy + lift - q * grade - spread * roll,
            oz + spread * v + q * u,
            right.x * r,
            0,
            right.z * r,
            s * u - 0.19 * v,
            0.09 - age * 0.16,
            s * v + 0.19 * u
          )
        }
        if (!hover && (i % 2 === 0 || hit === 1)) {
          const rx = x + side * random[k + 2] * u * hit,
            rz = z + side * random[k + 2] * v * hit
          quad(
            0,
            (1 - age) * load * 0.34,
            rx,
            y + 0.47 * hit * random[k],
            rz,
            right.x * 0.034,
            0,
            right.z * 0.034,
            -v * 0.18,
            0.086,
            u * 0.18
          )
          if (c.muddy)
            quad(
              3,
              (1 - age) * load * 0.45,
              rx,
              y + 0.53 * random[k],
              rz,
              right.x * 0.061,
              0,
              right.z * 0.061,
              0,
              0.09,
              0
            )
        }
      }
    }
  }
  // Recycle a fixed world-space volume around the camera. Relative travel
  // sets the apparent shutter streak so hard braking shortens the rain.
  function shower(t, camera, me, low) {
    const eye = camera.position
    const centerX = eye.x + forward.x * 13,
      centerZ = eye.z + forward.z * 13
    const speed = me.v * 0.0057
    for (let j = 0; j < (low ? 188 : 374); j++) {
      const i = j * 4
      const x = centerX + (wrap(random[i] + (t * 1.63 - centerX) / 39) - 0.5) * 39
      const z = centerZ + (wrap(random[i + 1] + (-t * 1.23 - centerZ) / 39) - 0.5) * 39
      const y = eye.y + (wrap(random[i + 2] + (-t * (12 + random[i + 3] * 6) - eye.y) / 12) - 0.5) * 12
      const depth = (x - eye.x) * forward.x + (z - eye.z) * forward.z
      if (depth < 1.75 || depth > 29 || y < eye.y - 3.05) continue
      // Travelling on the lower crossing, pass through the rain shadows
      // of Mirror Bridge and the sweeping North Market flyover.
      if (y < 17 && Math.abs(z) < 25 && (Math.abs(x + 0.05 * z) < 9.5 || Math.abs(x + 34 - 0.55 * z) < 6))
        continue
      const width = 0.008 + depth * 0.0026
      const length = 0.48 + 0.9 * random[i + 3]
      const a = clamp((depth - 1.75) * 0.4) * clamp((29 - depth) * 0.13) * (0.18 + 0.13 * random[i + 3])
      quad(
        0,
        a,
        x,
        y,
        z,
        right.x * width,
        0,
        right.z * width,
        (0.013 - speed * forward.x) * length,
        -0.109 * length,
        (-0.009 - speed * forward.z) * length
      )
    }
  }
  function update(t, camera, race, me, scale) {
    spray.begin()
    tracks.begin()
    if (me && camera && race) {
      const low = software || scale < 0.82
      camera.getWorldDirection(forward)
      right.setFromMatrixColumn(camera.matrixWorld, 0)
      ripples(t, me, low)
      for (let i = 0; i < race.cars.length; i++) tyres(race.cars[i], me, t, low, i)
      shower(t, camera, me, low)
    }
    spray.end()
    tracks.end()
  }
  return { update }
}
const clamp = x => min(1, max(0, x))
