import * as T from 'three'
import { randomSource, at } from './lido-batch.js'
import { cueClock, cues } from './course-cues.js'
import { uploadPrefix } from './wet-buffer.js'

const { sin, cos, min, max, abs, PI } = Math
const vector = point => new T.Vector3(...point)
const point = (track, s) => at(track, s, -21 - 4 * sin(((s - 1040) * PI) / 420))

// These panels replace complete sections of the curtain wall. The base
// stays in the static shadow bake. Only the upper bonded courses can fall.
export function siegePanels(track) {
  return cues.vale.map(([, , s, side]) => {
    const gate = s === 1040 || s === 1460
    const a = vector(gate ? at(track, s, side * 28) : point(track, s - 10))
    const b = vector(gate ? at(track, s, side * 50) : point(track, s + 10))
    const axis = b.clone().sub(a)
    const width = axis.length()
    axis.normalize()
    const yaw = -Math.atan2(axis.z, axis.x)
    const inward = new T.Vector3(sin(yaw), 0, cos(yaw))
    const center = a.clone().lerp(b, 0.5)
    const road = vector(at(track, s))
    if (gate ? s === 1040 : road.sub(center).dot(inward) < 0) inward.negate()
    return { a, b, axis, inward, center, width, yaw, height: gate ? 13.6 : 10.7, gate, s }
  })
}

// Clip a rough bevel off every corner. Keep separate vertices along
// the fracture planes and a metre-scale chart on the outer stone.
function blockGeometry() {
  const g = new T.BoxGeometry(1, 1, 1, 2, 2, 2)
  const { position: p, uv } = g.attributes
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    const trim = abs(x) + abs(y) + abs(z) > 1.3 ? 0.86 + 0.081 * sin(11 * x + 43 * y + 7 * z) : 1
    p.setXYZ(i, x * trim, y * trim, z * trim)
    uv.setXY(i, uv.getX(i) * 0.48, uv.getY(i) * 0.34)
  }
  g.computeVertexNormals()
  return g
}

export function breachEffects(group, track, material, map, software) {
  const timer = cueClock(track)
  const pose = new T.Object3D()
  const tint = new T.Color()
  const stone = material.clone()
  stone.vertexColors = false
  function pool(name, geo, mat, count) {
    const mesh = new T.InstancedMesh(geo, mat, count)
    mesh.name = 'Bellfort · ' + name
    mesh.frustumCulled = false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.setColorAt(0, tint)
    mesh.instanceColor.setUsage(T.DynamicDrawUsage)
    mesh.userData.upload = uploadPrefix(mesh.instanceMatrix, mesh.instanceColor)
    mesh.count = 0
    mesh.visible = false
    group.add(mesh)
    return mesh
  }
  const sites = siegePanels(track)
  const rand = randomSource(47632)
  for (const site of sites) {
    const { center, height: h, width, axis } = site
    site.hit = center.clone()
    site.hit.y += h - 2.4
    site.parts = []
    const cols = 10
    const w = width / cols
    for (let j = 0; j < 6; j++) {
      const merlon = j === 5
      const n = merlon ? 6 : cols
      for (let i = 0; i < n; i++) {
        const x = ((i + 0.5) / n - 0.5) * width
        const p = center.clone().addScaledVector(axis, x)
        p.y += h + (j - 4.5) * 1.45
        const strength = 1 - abs(x) / (width * 0.5)
        const loose = strength * 5.2 + j + rand() * 1.7 > 4.72
        site.parts.push({
          p,
          x,
          loose,
          w: merlon ? 2.03 : w * 1.065,
          d: 2.45 + rand() * 0.17,
          delay: 0.034 * abs(x) + rand() * 0.16,
          vx: x * 0.52 + rand() * 3 - 1.5,
          speed: (rand() < 0.29 ? -1 : 1) * (1.6 + rand() * 2.6),
          vy: 0.6 + rand() * 3.6,
          spin: rand() * 3 - 1.5,
          shade: (0.53 + j * 0.069) * (0.8 + 0.33 * rand())
        })
      }
    }
  }
  const blocks = pool('fractured curtains', blockGeometry(), stone, 56 * sites.length)
  blocks.castShadow = blocks.receiveShadow = true
  const rocks = pool('siege stones', new T.DodecahedronGeometry(1), stone, 660)
  const dust = pool(
    'lime dust',
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      map,
      depthWrite: false,
      transparent: true,
      opacity: 0.46
    }),
    210
  )
  const sparks = pool('firebrands', new T.IcosahedronGeometry(1), new T.MeshBasicMaterial(), 720)
  const pools = [blocks, rocks, dust, sparks]
  const bounds = new T.Sphere(pose.position)
  let lens, eye
  function emit(mesh, rgb, light) {
    // Keep nearby wall pieces outside the view when casting shadows.
    // Test each independently after the collapse, since rocks and their
    // trails can clear the edge of the wall before entering the frame.
    if (lens && (mesh !== blocks || software || pose.position.distanceToSquared(eye) > 82 * 82)) {
      bounds.radius = Math.max(pose.scale.x, pose.scale.y, pose.scale.z)
      if (!lens.intersectsSphere(bounds)) return
    }
    pose.updateMatrix()
    mesh.setMatrixAt(mesh.count, pose.matrix)
    mesh.setColorAt(mesh.count++, tint.setHex(rgb).multiplyScalar(light))
  }
  function volley(site, age, index, camera) {
    const { hit, axis, inward, center } = site
    // Counterbattery fire crosses the sightline diagonally above the road.
    for (let i = 0; i < 3; i++) {
      const elapsed = age + (i === 1 ? 0.53 + 0.18 * sin(index) : i === 2 ? 0.23 + 0.09 * cos(index) : 0)
      if (elapsed > 0 || elapsed < -1.75) continue
      const u = -elapsed / 1.75
      const lateral = site.gate ? 64 : 77
      const travel = (site.gate ? -100 : -53) + i * 7
      pose.position
        .copy(hit)
        .addScaledVector(axis, travel * u + (i === 0 ? 0 : i === 1 ? -4 : 3))
        .addScaledVector(inward, lateral * u)
      pose.position.y += u * 4 + 4 * u * (1 - u) * (i === 0 ? 4 : 2)
      pose.rotation.set(u * 8, i, u * 5)
      const radius = i === 0 ? 1.35 : 0.72
      pose.scale.set(radius, radius * 0.9, radius)
      emit(rocks, 0x544039, 0.74)
      for (let j = 1; j <= 20; j++) {
        pose.position.addScaledVector(axis, travel * 0.0056).addScaledVector(inward, lateral * 0.0056)
        pose.position.y += 0.066 + sin(j * 1.77 + elapsed * 19) * j * 0.014
        pose.scale.setScalar(radius * (1 - j / 22) * (0.86 + 0.1 * cos(j + elapsed * 13)))
        emit(sparks, j < 5 ? 0xffae37 : 0xff440d, 5.4 - j * 0.25)
      }
    }
    if (age < 0 || age > 4.4) return
    const n = software ? 68 : 128
    for (let j = 0; j < n; j++) {
      const a = j * 2.4 + index * 1.56
      const t = age - (j % 7) * 0.028
      if (t <= 0) continue
      const vy = 5 + 10 * sin(j * 19.21)
      const y = t * (vy - 8.6 * t)
      if (y < -site.height) continue
      pose.position
        .copy(hit)
        .addScaledVector(axis, t * 14 * cos(a))
        .addScaledVector(inward, min(8, t * (4 + 8 * sin(a))))
      pose.position.y += y
      pose.rotation.set(j + t * 7, a, t * 4)
      const size = 0.04 + 0.27 * ((j % 11) / 10) ** 2
      pose.scale.set(size, size * 1.56, size * 0.81)
      emit(rocks, j % 3 ? 0x887160 : 0xf3d7a2, 1)
      pose.scale.set(0.063, size * 1.6, 0.1)
      pose.position.y += t * 4
      if (t < 1) emit(sparks, 0xff7821, 6 * (1 - t))
    }
    for (let j = 0; j < (software ? 15 : 33); j++) {
      const t = age - (j % 9) * 0.052
      if (t <= 0) continue
      const ground = j % 3 === 0
      if (ground && t < 0.8) continue
      const a = 2.4 * j + index * 1.56
      const spread = min(1, (ground ? t - 0.8 : t) * 2)
      pose.position
        .copy(ground ? center : hit)
        .addScaledVector(axis, spread * 8.6 * cos(a))
        .addScaledVector(inward, spread * (3.9 + 2.7 * sin(a)))
      pose.position.y += spread * (ground ? 1.5 : 4.7 * sin(a)) + 1.6 * t
      pose.scale.setScalar((2.2 + 5 * spread + 2 * sin(j * 2.6)) * min(1, (4.4 - age) * 0.69))
      if (ground) pose.scale.x *= 2.4
      pose.quaternion.copy(camera.quaternion)
      pose.rotateZ(a + t * 0.26)
      emit(dust, ground ? 0xb19780 : j % 3 === 1 ? 0x67564a : 0xe4c6a6, 0.66 + 0.24 * sin(a) + 0.41 * spread)
    }
  }
  return (time, camera, live, me, view) => {
    const ages = live && me && timer(me, time)
    eye = camera?.position
    lens = view
    for (const mesh of pools) mesh.count = 0
    for (let i = 0; i < sites.length; i++) {
      const site = sites[i]
      if (!camera || site.center.distanceToSquared(camera.position) > 435 ** 2) continue
      const age = ages ? ages[i] : -10
      for (const part of site.parts) {
        const t = part.loose ? max(0, age - part.delay) : 0
        const floor = site.center.y + 0.4 + 0.24 * sin(part.x)
        const drop = part.p.y - floor
        const land = (part.vy + Math.sqrt(part.vy ** 2 + 34 * drop)) / 17
        const u = min(t, land)
        pose.position
          .copy(part.p)
          .addScaledVector(site.axis, part.vx * u)
          .addScaledVector(site.inward, part.speed * u)
        pose.position.y += u * (part.vy - 8.5 * u)
        pose.rotation.set(u * part.spin, site.yaw + u * part.spin * 0.42, u * cos(part.x), 'YXZ')
        pose.scale.set(part.w, 1.54, part.d)
        emit(blocks, t > 0 ? 0xd1b596 : 0xf8f1df, part.shade)
      }
      if (ages) volley(site, age, i, camera)
    }
    for (const mesh of pools) {
      mesh.visible = mesh.count > 0
      if (!mesh.count) continue
      mesh.userData.upload(mesh.count)
    }
  }
}
