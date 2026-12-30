import { breachEffects, pitchStoneSteps } from './breach.js'
import * as T from 'three'
import { armRelease, cueClock, cues, towerFlight } from './course-cues.js'
import { frame, randomSource, tau } from './lido-batch.js'
import { texture } from './textures.js'

const { sin, cos, PI, max, min } = Math
const sides = [-1, 1]
const wood = 0x8b4c25,
  iron = 0x312527,
  oak = 0xc18b50,
  gold = 0xf9b849,
  white = 0xf9e5bb,
  royal = 0x274d8d,
  wine = 0xab2622
const smooth = x => x * x * (3 - 2 * x)

function standard(b, f, x, y, z, paint) {
  b.beam(f(x, y - 13, z), f(x, y + 0.83, z), 0.117, 0.071, wood)
  b.beam(f(x, y + 0.81, z), f(x, y + 1.53, z), 0.28, 0.024, gold)
  b.beam(f(x - 1.6, y, z), f(x + 1.61, y, z), 0.092, 0.092, gold)
  const cloth = (u, v, lift = 0) =>
    f(x + u, y - v, z + 0.29 * sin(2.61 * u + v * 0.42) + 0.023 * v * v + lift)
  for (let i = 0; i < 12; i++) {
    const a = -1.43 + i * 0.24,
      d = a + 0.24
    for (const [lo, hi, hue] of [
      [0, 0.26, gold],
      [0.26, 1.63, paint],
      [1.63, 2.21, white],
      [2.21, 4.85, paint],
      [4.85, 5.06, gold],
      [5.06, 5.96, paint]
    ]) {
      const p = (u, v) => cloth(u, v + (v > 5.5 ? Math.abs(u) * 0.61 : 0))
      b.face(
        [p(a, lo), p(d, lo), p(d, hi), p(a, hi)],
        i === 0 || i === 11 ? gold : Math.abs(a + 0.12) < 0.25 ? white : hue,
        'canvas'
      )
    }
  }
}

function pavilion(b, track, s, side, r, paint) {
  const p = track.sample(s, side * (r + 14.5)),
    yaw = p.heading + (side * PI) / 2
  const f = frame([p.x, p.y - 1.29, p.z], yaw)
  const peak = 1.7 * r
  const pt = (a, h, k) => f(r * k * sin(a), h, r * k * cos(a))
  for (let i = 0; i < 16; i++) {
    const a = (tau * (i - 0.5)) / 16,
      d = (tau * (i + 0.5)) / 16
    const tone = i % 2 ? white : paint
    b.face(
      [pt(a, 3.2, 1.18), pt(d, 3.2, 1.18), pt(d, peak, 0.065), pt(a, peak, 0.065)],
      tone,
      'canvas',
      null,
      0.73,
      1
    )
    b.face([pt(a, 3.2, 1.18), pt(d, 3.2, 1.18), pt((a + d) / 2, 2.42, 1.19)], tone, 'canvas')
    b.beam(pt(a, 3.17, 1.18), pt(d, 3.17, 1.18), 0.074, 0.074, gold)
    if (i !== 0)
      b.face(
        [pt(a, -4, 1), pt(d, -4, 1), pt(d, 3.32, 0.98), pt(a, 3.32, 0.98)],
        tone,
        'canvas',
        null,
        0.43,
        0.86
      )
    if (i % 2) continue
    b.beam(pt(a, -0.21, 1.48), pt(a, 3.14, 1.15), 0.034, 0.034, oak, 4, 'trim', 141)
    b.beam(pt(a, -2.62, 1.48), pt(a, 0.45, 1.48), 0.115, 0.084, wood)
  }
  b.beam(f(0, -2, 0), f(0, peak + 1.83, 0), 0.22, 0.108, gold)
  b.beam(f(0, peak - 0.15, 0), f(0, peak + 0.48, 0), 0.49, 0.069, gold)
  b.face([f(0, peak + 0.48), f(0, peak + 1.7), f(3, peak + 1.21, 0.6)], paint, 'canvas')
  if (r > 5) standard(b, f, 3, 10.6, r + 0.78, paint)
}

// Local +X aims downrange. The long arm rotates through the vertical
// while the suspended weight stays plumb on its own axle.
const reach = 14
const halfGravity = 4.905
export function armAngle(t, release = 2.05, speed = 5.6) {
  if (t <= 0 || t >= 6.2) return 3.87
  // Match the tangential speed through both sides of release. The
  // suspended ballast then checks the arm before a slow wind-back.
  if (t < armRelease) {
    const u = t / armRelease
    return 3.87 + (release - 3.87) * smooth(u) + armRelease * speed * u * u * (1 - u)
  }
  if (t < 1.5) {
    const u = (t - armRelease) / (1.5 - armRelease)
    const brake = (1.5 - armRelease) * speed * u * (1 - u) ** 2
    return release - 1.52 * smooth(u) - brake + sin(u * PI * 3) * 0.61 * u * u * (1 - u)
  }
  return release - 1.52 + (3.87 - release + 1.52) * smooth((t - 1.5) / 4.7)
}

function engine(b, track, index, target) {
  const [, , station, side] = cues.vale[index]
  const p = track.sample(station, side * 25)
  const yaw = Math.atan2(target[2] - p.z, target[0] - p.x)
  const f = frame([p.x, p.y - 0.82, p.z], yaw)
  const box = (x, y, z, w, h, d, col) => b.box(f(x, y, z), w, h, d, col, yaw)
  const beam = (a, c, w, col = oak, n = 5) => b.beam(f(...a), f(...c), w, w, col, n)
  const axle = 10.84
  for (const s of sides) {
    const z = 3.24 * s
    box(0, 0.31, z, 19, 0.86, 0.76, wood)
    box(-2, 0.31, s * 0.93, 14, 0.32, 0.28, oak)
    for (const t of sides) {
      beam([0, axle, z], [7.63 * t, 0.56, z], 0.52, wood)
      beam([0, axle, z], [3.66 * t, 0.54, z], 0.36)
      beam([7 * t, 0.49, z], [0, 0.49, -z], 0.27, wood)
      beam([2.1 * t, 7.88, z], [2.1 * t, 7.88, -z], 0.29, wood)
      box(7.82 * t, -3, z, 0.72, 6.91, 0.71, wood)
      box(7.82 * t, 0.26, z, 1.13, 0.38, 1.04, iron)
      box(6.6 * t, 1.91, z, 0.84, 0.47, 1.06, iron)
    }
    box(0, axle - 0.29, z, 2.07, 0.97, 1.36, wood)
    for (let i = 0; i < 7; i++) box(0, 1.39 + i * 1.07, z + s * 0.5, 2 * (6.91 - i * 0.76), 0.15, 0.22, oak)
    // Capstan and brake teeth at the loading end.
    const wheel = a => [-7.68 + cos(a) * 2.25, 2.49 + sin(a) * 2.25, z + s * 0.77]
    for (let i = 0; i < 24; i++) {
      const a = (tau * i) / 24
      beam(wheel(a), wheel(a + tau / 24), 0.24, wood)
      if (i % 3 === 0) beam([-7.68, 2.49, z + s * 0.77], wheel(a), 0.14, oak)
    }
  }
  for (const x of [-8, -4, 0, 4, 8]) box(x, 0.29, 0, 0.66, 0.61, 8, wood)
  beam([0, axle, -4.26], [0, axle, 4.26], 0.51, iron, 12)
  beam([-7.68, 2.49, -4.48], [-7.68, 2.49, 4.48], 0.57, wood, 12)
  const pivot = f(0, axle)
  // Raise the target by the free-fall distance, then solve the tangent
  // from the tip's circle to that point. Each tower needs a different
  // launch angle and speed to land on the shared impact beat.
  const range = Math.hypot(target[0] - pivot[0], target[2] - pivot[2])
  const rise = target[1] - pivot[1] + halfGravity * towerFlight ** 2
  const release = PI / 2 + Math.atan2(rise, range) - Math.asin(reach / Math.hypot(range, rise))
  const speed = (range - reach * cos(release)) / (towerFlight * reach * sin(release))
  const angle = age => armAngle(age, release, speed)
  function tip(age, out) {
    const a = angle(age)
    const along = reach * cos(a)
    return out.set(pivot[0] + along * cos(yaw), pivot[1] + reach * sin(a), pivot[2] + along * sin(yaw))
  }
  b.rig(
    'Bellfort · throwing arm',
    'trim',
    g => {
      g.box([0.9, 0, 0], 10.08, 0.79, 0.85, wood)
      g.beam([1.66, 0, 0], [12.19, 0, 0], 0.54, 0.19, oak, 6)
      for (const x of [-3.96, -2.62, -0.81, 0.81, 2.78, 4.29, 5.75]) g.box([x, 0, 0], 0.22, 1.02, 1.01, iron)
      g.beam([11.95, 0, 0], [12.36, 0.39, 0], 0.145, 0.126, iron)
      for (const sign of sides) g.beam([11.88, 0, 0], [13.93, sign * 0.4, 0], 0.054, 0.054, oak)
      g.box([13.96, 0, 0], 0.61, 1.11, 1.25, iron)
    },
    (m, t, camera, live, ages) => {
      m.position.fromArray(pivot)
      m.rotation.set(0, -yaw, angle(live && ages ? ages[index] : 0), 'YXZ')
    }
  )
  b.rig(
    'Bellfort · hinged ballast',
    'trim',
    g => {
      g.box([0, -3, 0], 3.16, 2.64, 3.88, wood)
      for (const y of [-1.99, -2.98, -4.11]) g.box([0, y, 0], 3.39, 0.24, 4.13, iron)
      for (const s of sides) {
        g.box([0, -1.41, s * 1.62], 0.46, 3.5, 0.34, iron)
        for (const x of [-1.19, 0, 1.19]) g.box([x, -3, s * 1.99], 0.13, 2.42, 0.15, oak)
      }
      g.beam([0, 0, -1.99], [0, 0, 1.99], 0.27, 0.27, iron)
    },
    (m, t, camera, live, ages) => {
      const a = angle(live && ages ? ages[index] : 0)
      m.position.fromArray(f(-4 * cos(a), axle - 4 * sin(a)))
      m.rotation.y = -yaw
    }
  )
  const start = tip(armRelease, new T.Vector3()).toArray()
  return { start, target, index, tip }
}

function smokeMap() {
  const random = randomSource(613)
  return texture(128, 128, c => {
    for (let i = 0; i < 45; i++) {
      const a = tau * random(),
        r = random() * 35,
        x = 64 + cos(a) * r,
        y = 64 + sin(a) * r
      const paint = c.createRadialGradient(x, y, 0, x, y, 12 + random() * 16)
      paint.addColorStop(0, '#ffffffc0')
      paint.addColorStop(0.57, '#eee9d966')
      paint.addColorStop(1, '#ffffff00')
      c.fillStyle = paint
      c.fillRect(0, 0, 128, 128)
    }
  })
}

// Shared soft geometry for fire, sparks and smoke, culled with the ridge.
// Shot timing follows scene time, including seeks and late joins.
function bombardment(group, engines, software, map, shot) {
  const missiles = new T.InstancedMesh(shot.geometry, shot.material, engines.length)
  missiles.name = 'Bellfort · trebuchet missiles'
  missiles.frustumCulled = false
  missiles.instanceMatrix.setUsage(T.DynamicDrawUsage)
  missiles.visible = false
  group.add(missiles)
  const plane = new T.PlaneGeometry(),
    dummy = new T.Object3D(),
    tint = new T.Color()
  const point = new T.Vector3(),
    from = new T.Vector3(),
    to = new T.Vector3()
  function pool(name, lit) {
    const material = new T.MeshBasicMaterial({
      map: lit ? shot.flame : map,
      transparent: true,
      depthWrite: false,
      opacity: lit ? 1 : 0.56,
      blending: lit ? T.AdditiveBlending : T.NormalBlending
    })
    const mesh = new T.InstancedMesh(plane, material, 200)
    mesh.frustumCulled = false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.name = 'Bellfort · ' + name
    mesh.count = 0
    // Compile the coloured smoke and flame programs while still on the grid.
    mesh.setColorAt(0, tint)
    mesh.instanceColor.setUsage(T.DynamicDrawUsage)
    group.add(mesh)
    return mesh
  }
  const fire = pool('burning pitch', true),
    smoke = pool('smoke', false)
  const bounds = new T.Sphere(dummy.position)
  let lens
  function puff(mesh, at, x, y, z, size, col, light, angle) {
    dummy.position.copy(at)
    dummy.position.x += x
    dummy.position.y += y
    dummy.position.z += z
    bounds.radius = size * 0.71
    if (lens && !lens.intersectsSphere(bounds)) return
    dummy.scale.setScalar(size)
    dummy.quaternion.copy(cameraPose)
    dummy.rotateZ(angle)
    dummy.updateMatrix()
    mesh.setMatrixAt(mesh.count, dummy.matrix)
    mesh.setColorAt(mesh.count++, tint.setHex(col).multiplyScalar(light))
  }
  const pools = [fire, smoke]
  const cameraPose = new T.Quaternion()
  return (time, camera, live, view, ages) => {
    lens = view
    missiles.count = fire.count = smoke.count = 0
    missiles.visible = false
    if (!camera?.position) return
    cameraPose.copy(camera.quaternion)
    const t = live ? time : 0
    for (const { start, target, index, tip } of engines) {
      from.fromArray(start)
      to.fromArray(target)
      if (
        Math.min(from.distanceToSquared(camera.position), to.distanceToSquared(camera.position)) >
        320 * 320
      )
        continue
      const age = live && ages ? ages[index] - armRelease : -10,
        duration = towerFlight
      if (age >= -armRelease && age < duration + 0.49) {
        for (let i = 0; i < 18; i++) {
          const t = age - i * 0.022
          if (t < -armRelease) break
          if (t > duration) continue
          const u = t / duration
          if (t < 0) tip(t + armRelease, point)
          else {
            point.lerpVectors(from, to, u)
            point.y += halfGravity * t * (duration - t)
          }
          if (i === 0) {
            dummy.position.copy(point)
            bounds.radius = 1.4
            if (!lens || lens.intersectsSphere(bounds)) {
              dummy.rotation.set(7 * u, 3 * u, -12 * u)
              dummy.scale.set(1.26, 1.19, 1.26)
              dummy.updateMatrix()
              missiles.setMatrixAt(missiles.count++, dummy.matrix)
            }
            continue
          }
          const r = i / 18
          puff(
            fire,
            point,
            0,
            0.52 * sin(i * 3.3),
            0.33 * cos(i),
            5.4 - r * 3.5,
            i > 3 ? 0xff5311 : 0xff8523,
            1.68 * (1 - r) ** 2,
            i + age * 4
          )
          if (i > 6 && i % 2 === 0) puff(smoke, point, 0, 1, 0, 6, 0x5f534a, 0.62, i)
        }
      }
      const impact = age >= duration ? max(0, 1 - (age - duration) * 1.7) : 0
      for (let i = 0; i < 10; i++) {
        const a = i * 2.4
        const s = (i * 0.371 + t * 0.91) % 1
        puff(
          fire,
          to,
          2.76 * cos(a),
          s * 8.6,
          2.49 * sin(a),
          6.42 + 11 * impact,
          0xff6713,
          4.2 * (1 - s),
          a + t
        )
      }
      for (let i = 0; i < (software ? 11 : 22); i++) {
        const u = (i * 0.618 + t * 0.157) % 1
        puff(
          smoke,
          to,
          19 * u * u + 3 * cos(i),
          5 + 29 * u,
          3 * sin(i + t * 0.54) + 4 * u,
          6 + 19 * sin(u * PI),
          0x423934,
          0.38 + u * 1.9,
          i + t * 0.31
        )
      }
    }
    if (missiles.count) missiles.visible = missiles.instanceMatrix.needsUpdate = true
    for (const m of pools)
      if (m.count) {
        m.instanceMatrix.needsUpdate = true
        m.instanceColor.needsUpdate = true
      }
  }
}

export function* siegeSteps(group, track, b, software) {
  for (let i = 0; i < 8; i++) {
    for (const s of sides)
      pavilion(b, track, 682 + i * 15 + (s > 0 ? 6 : 0), s, i % 3 ? 4.1 : 5.23, s > 0 ? royal : wine)
    yield
  }
  const gate = (s, x, h) => {
    const p = track.sample(s - 6.4, x)
    return [p.x, p.y + h, p.z]
  }
  const engines = []
  for (const [index, [kind, , station, side, , hit]] of cues.vale.entries()) {
    if (kind !== 'cast') continue
    const target = station === 975 ? [627, 125, -252] : gate(hit, -side * 19.8, hit === 1460 ? 21 : 35)
    engines.push(engine(b, track, index, target))
    yield
  }
  const map = smokeMap()
  const shot = yield* pitchStoneSteps(software)
  yield
  const shots = bombardment(group, engines, software, map, shot)
  const breaches = breachEffects(group, track, b.materials.masonry, map, software, shot)
  const timer = cueClock(track)
  return (time, camera, live, me, lens, ages = live && me && timer(me, time)) => {
    shots(time, camera, live, lens, ages)
    breaches(time, camera, live, me, lens, ages)
  }
}
