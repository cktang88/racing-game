import * as T from 'three'
import { nozzle, basin, fountains } from './imperial-fountains.js'
import { randomSource, tau } from './lido-batch.js'
import { uploadPrefix } from './wet-buffer.js'
import { LIDO_SUN } from './daylight.js'

const { sin, cos, min, max, hypot } = Math
const span = basin.x - nozzle.x
const fall = basin.y - nozzle.y
const flow = 3.32
const sun = new T.Vector3(...LIDO_SUN).normalize()

// Water droplets backscatter each colour at a slightly different
// angle to the antisolar direction (red ~42°, violet ~40°).
function band(cosine, peak) {
  return max(0, 1 - ((cosine - peak) * 87) ** 2) ** 2
}

// A jet is a train of water parcels emitted at constant velocity. The
// visible head and tail follow the same parabola as the unbroken stream.
export function fountainJets(group, track, software, spray, mist) {
  const sites = fountains.map(({ s, side, flight, start }) => {
    const p = track.sample(s)
    return { p, side, start, flight, c: cos(p.heading), h: sin(p.heading), lift: 4.905 * flight ** 2 }
  })
  const around = software ? 7 : 11
  const veil = software ? 6 : 10
  const stride = around + veil
  const steps = software ? 42 : 84
  const capacity = sites.length * (steps + 1) * stride
  const pos = new T.BufferAttribute(new Float32Array(capacity * 3), 3).setUsage(T.StreamDrawUsage)
  const colors = new T.BufferAttribute(new Float32Array(capacity * 4), 4).setUsage(T.StreamDrawUsage)
  const upload = uploadPrefix(pos, colors)
  const indices = []
  for (let i = 0; i < sites.length; i++) {
    for (let j = 0; j < steps; j++) {
      const row = (i * (steps + 1) + j) * stride
      for (let k = 0; k < stride - 1; k++) {
        const a = row + k,
          b = k === around - 1 ? row : a + 1
        indices.push(a, b, b + stride, a, b + stride, a + stride)
      }
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', pos)
  geometry.setAttribute('color', colors)
  geometry.setIndex(indices)
  const mesh = new T.Mesh(
    geometry,
    new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true
    })
  )
  mesh.name = 'Aqua · crossing jets'
  mesh.visible = mesh.frustumCulled = false
  group.add(mesh)

  const rng = randomSource(67146)
  const seeds = Array.from({ length: Math.floor(spray.instanceMatrix.count / sites.length) }, () => [
    rng(),
    rng(),
    rng(),
    rng(),
    rng(),
    rng()
  ])
  const pose = new T.Object3D(),
    tint = new T.Color()
  const tangent = new T.Vector3(),
    up = new T.Vector3(0, 1, 0)

  function emit(batch, color, gain) {
    pose.updateMatrix()
    batch.setMatrixAt(batch.count, pose.matrix)
    batch.setColorAt(batch.count++, tint.setHex(color).multiplyScalar(gain))
  }
  function draw(age, camera, compact) {
    let n = 0
    for (const { p, side, start, flight, c, h, lift } of sites) {
      const t = age - start
      if (t <= 0 || t > flow + flight + 0.82) continue
      const from = max(0, (t - flow) / flight),
        to = min(1, t / flight)
      const dx = (camera.position.x - p.x) * c + (camera.position.z - p.z) * h
      const dz = (camera.position.z - p.z) * c - (camera.position.x - p.x) * h
      const dy = camera.position.y - p.y
      const sunX = -side * (sun.x * c + sun.z * h),
        sunZ = sun.z * c - sun.x * h
      if (to > from) {
        for (let j = 0; j <= steps; j++) {
          const u = from + ((to - from) * j) / steps
          const issued = t - u * flight
          const x = nozzle.x + span * u
          const y = nozzle.y + u * (fall + lift * (1 - u))
          const slope = fall + lift * (1 - 2 * u)
          const len = hypot(span, slope)
          const tx = span / len,
            ty = slope / len
          const vx = -side * dx - x,
            vy = dy - y,
            vl = hypot(vx, vy, dz) || 1
          const envelope = min(1, 0.09 + issued * 12, 0.09 + (flow - issued) * 11)
          const pulse = issued * 28
          const r = envelope * (0.186 + 0.11 * u + 0.051 * sin(pulse) + 0.044 * cos(pulse * 1.81))
          const wiggle = sin(issued * 16.4) * u * 0.087
          for (let k = 0; k < around; k++) {
            const theta = (tau * k) / around + 0.19 * sin(pulse * 0.76)
            const ripple = sin(theta * 4 + pulse) * cos(pulse * 1.92 - theta)
            const radius = r * (1 + (0.32 + 0.56 * u) * ripple)
            const nx = -ty * cos(theta),
              ny = tx * cos(theta),
              nz = sin(theta)
            const xx = -side * (x + nx * radius)
            const z = nz * radius + wiggle
            pos.setXYZ(n, p.x + xx * c - z * h, p.y + y + ny * radius, p.z + xx * h + z * c)
            // Teal in transmission, sky white at grazing incidence.
            // Streaks travel with the water, welling into foam on the fall.
            const view = (nx * vx + ny * vy + nz * dz) / vl
            const rim = 1 - Math.abs(view)
            const incidence = sunX * nx + sun.y * ny + sunZ * nz
            const specular = max(0, 2 * incidence * view - (sunX * vx + sun.y * vy + sunZ * dz) / vl)
            const light = 0.59 + ny * 0.25 + ripple * 0.16
            const foam = 0.21 * u * u + max(0, ripple) ** 3 + 0.81 * rim ** 5 + 3.7 * specular ** 31
            colors.setXYZW(
              n++,
              0.21 * light + foam,
              0.54 * light + foam,
              0.69 * light + foam,
              0.54 + 0.35 * rim
            )
          }
          // Fine spray slips below the stream and catches the sun as
          // the driver passes. Only illuminated droplets form the bow.
          const spread = envelope * (0.47 + 1.94 * u + 0.26 * sin(pulse * 0.49))
          for (let k = 0; k < veil; k++) {
            const v = k / (veil - 1)
            const billow = 0.62 + 0.18 * cos(pulse + v * 12) + 0.2 * sin(37 * v + 3 * pulse)
            const height = y - spread * (v * 1.55 - 0.42)
            const z = spread * (0.47 + billow * 0.14) * (1 - 2 * v)
            const xx = -side * x
            pos.setXYZ(n, p.x + c * xx - h * z, p.y + height, p.z + h * xx + c * z)
            const d = hypot(vx, dy - height, dz - z) || 1
            const cosine = (sunX * vx + sun.y * (dy - height) + sunZ * (dz - z)) / d
            const red = band(cosine, 0.74),
              green = band(cosine, 0.751),
              blue = band(cosine, 0.762)
            const opacity = sin(Math.PI * v) * billow * (0.15 + 0.43 * max(red, green, blue))
            colors.setXYZW(n++, 0.56 + 1.42 * red, 0.73 + 0.98 * green, 0.8 + 1.28 * blue, opacity)
          }
        }
      }

      const place = (x, y, z) =>
        pose.position.set(p.x - side * c * x - h * z, p.y + y, p.z - side * h * x + c * z)
      const count = compact ? Math.ceil(seeds.length * 0.47) : seeds.length
      for (let k = 0; k < count; k++) {
        const [a, b, q, d, e, f] = seeds[k]
        if (k % 4) {
          // Faster filaments tear off the core, then rejoin the basin.
          const u = (t / flight + q) % 1
          const issued = t - u * flight
          if (issued < 0 || issued >= flow) continue
          const spread = (b - 0.55) * 0.37
          const y = nozzle.y + u * (fall + lift * (1 - u) * (1 + spread))
          const z = (a - 0.5) * (0.38 + 2.11 * u)
          place(nozzle.x + span * u, y, z)
          tangent
            .set(-side * c * span, fall + lift * (1 - 2 * u) * (1 + spread), -side * h * span)
            .normalize()
          pose.quaternion.setFromUnitVectors(up, tangent)
          const width = (0.012 + d * 0.039) * min(1, u * 6)
          pose.scale.set(width, width * (1.25 + e * 3.17), width)
          emit(spray, f > 0.27 ? 0xeafaff : 0x6dbace, 0.87 + 0.96 * e)
        } else {
          // Fan the rebound out from the pool, with a short ballistic fall.
          const life = 0.4 + 0.41 * d
          const time = (t + q * life) % life
          const issued = t - flight - time
          if (issued < 0 || issued >= flow) continue
          const radius = 0.26 + (2.18 + b) * time
          place(
            basin.x + radius * cos(tau * a),
            basin.y + 4.905 * time * (life - time),
            radius * sin(tau * a)
          )
          pose.rotation.set(a, b, time * 7 + e)
          pose.scale.setScalar((0.04 + 0.091 * f) * (1 - time / life))
          emit(spray, 0xdafaff, 1.02 + 0.51 * e)
        }
      }
      const impact = t - flight
      if (impact <= 0) continue
      for (let k = 0; k < (compact ? 10 : 22); k++) {
        const [a, b, q, d, e] = seeds[k]
        const age = (impact + 0.81 * q) % 0.81
        if (age > impact || impact - age > flow) continue
        const r = 0.26 + age * (1.36 + b)
        place(basin.x + r * sin(a * tau), basin.y + 0.12 + age * (1.42 + d), r * cos(a * tau))
        pose.quaternion.copy(camera.quaternion)
        pose.rotateZ(e * tau + age)
        const size = (1.41 + d + age * 1.3) * min(1, age * 9, (0.81 - age) * 5)
        pose.scale.set(size, size * 1.11, 1)
        emit(mist, 0xe2fbff, 0.84 + e * 0.48)
      }
    }
    mesh.visible = n > 0
    if (n) {
      geometry.setDrawRange(0, (n / ((steps + 1) * stride)) * steps * (stride - 1) * 6)
      upload(n)
    }
  }
  return { mesh, draw }
}
