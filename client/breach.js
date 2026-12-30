import * as T from 'three'
import { randomSource, at } from './lido-batch.js'
import { finishBuild } from './build-steps.js'
import { breachFlight, cueClock, cues } from './course-cues.js'
import { uploadPrefix } from './wet-buffer.js'

const { sin, cos, min, max, abs, PI } = Math
const vector = point => new T.Vector3(...point)
const point = (track, s) => at(track, s, -21 - 4 * sin(((s - 1040) * PI) / 420))
const volleys = cues.vale.filter(([kind]) => kind === 'breach')
const indices = volleys.map(cue => cues.vale.indexOf(cue))

// These panels replace complete sections of the curtain wall. The base
// stays in the static shadow bake. Only the upper bonded courses can fall.
export function siegePanels(track) {
  return volleys.map(([, , s, side]) => {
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

// One hot pitch skin for every trebuchet and incoming volley. Generate
// the fractured crust, relief and ember seams from the same periodic field
// so chips stay dark inside and the narrowest fissures carry the heat.
export function pitchStone(software) {
  return finishBuild(pitchStoneSteps(software))
}

export function* pitchStoneSteps(software) {
  const size = 128,
    cells = 9
  const random = randomSource(8047)
  const count = size * size
  const pits = Array.from({ length: cells * cells }, () => [random(), random(), random()])
  const diffuse = new Uint8Array(count * 4).fill(255)
  const normal = new Uint8Array(count * 4).fill(255)
  const embers = new Uint8Array(count * 4).fill(255)
  const height = new Float32Array(count)
  const wrap = x => (x + cells) % cells
  for (let i = 0; i < count; i++) {
    if (i % 1024 === 0) yield
    const u = (i % size) / size,
      v = Math.floor(i / size) / size
    const x = u * cells + 0.18 * sin(2 * PI * (u + v * 3)) + 0.05 * sin(2 * PI * (u * 7 - v * 5))
    const y = v * cells + 0.12 * cos(2 * PI * (u * 4 - v)) + 0.04 * sin(2 * PI * (u * 8 + v * 7))
    let a = 9,
      b = 9,
      ash = 0
    for (let j = Math.floor(y) - 1; j <= Math.floor(y) + 1; j++) {
      for (let k = Math.floor(x) - 1; k <= Math.floor(x) + 1; k++) {
        const pit = pits[wrap(j) * cells + wrap(k)]
        const d = (k + pit[0] - x) ** 2 + (j + pit[1] - y) ** 2
        if (d < a) {
          b = a
          a = d
          ash = pit[2]
        } else if (d < b) b = d
      }
    }
    const grain = random()
    const edge = Math.sqrt(b) - Math.sqrt(a)
    // Let the fractured skin taper into ash at each pole, where longitude
    // collapses. Otherwise the seams pinch into a conspicuous star.
    const belt = min(1, sin(PI * v) ** 2 * 2.1)
    const crack = max(0, 1 - edge * 12) * belt
    const heat = max(0, 0.17 + 0.44 * cos(2 * PI * (u * 3 - v)) + 0.24 * sin(2 * PI * (u + v * 4)))
    const ember = min(1, heat * crack * (0.6 + 0.7 * grain))
    const grit = (grain - 0.5) * min(1, sin(PI * v) * 3)
    const shade = (127 + belt * (ash - 0.5) * 50 + grit * 72) * (1 - 0.57 * crack)
    height[i] = 0.15 * grit + belt * (0.09 * ash + 0.22 * edge) - 0.25 * crack
    diffuse[4 * i] = shade
    diffuse[4 * i + 1] = 0.84 * shade
    diffuse[4 * i + 2] = 0.73 * shade
    embers[4 * i] = 255 * ember
    embers[4 * i + 1] = 175 * ember ** 1.6
    embers[4 * i + 2] = 65 * ember ** 2
  }
  for (let j = 0; j < size; j++) {
    if (j % 32 === 0) yield
    for (let i = 0; i < size; i++) {
      const k = j * size + i
      const dx = height[j * size + ((i + size - 1) % size)] - height[j * size + ((i + 1) % size)]
      const dy = height[(k - size + count) % count] - height[(k + size) % count]
      const n = 127 / Math.sqrt(dx * dx + dy * dy + 0.13)
      normal[4 * k] = 128 + dx * n
      normal[4 * k + 1] = 128 + dy * n
      normal[4 * k + 2] = 128 + 0.36 * n
    }
  }
  yield
  function tile(data, colour = false) {
    const map = new T.DataTexture(data, size, size)
    if (colour) map.colorSpace = T.SRGBColorSpace
    map.wrapS = map.wrapT = T.RepeatWrapping
    map.magFilter = T.LinearFilter
    map.minFilter = T.LinearMipmapLinearFilter
    map.generateMipmaps = true
    map.repeat.set(2, 1)
    map.needsUpdate = true
    return map
  }
  const material = new T.MeshStandardMaterial({
    map: tile(diffuse, true),
    normalMap: tile(normal),
    roughness: 0.83,
    emissive: 0xff802a,
    emissiveMap: tile(embers),
    emissiveIntensity: 2.6
  })
  const geometry = new T.SphereGeometry(1, software ? 22 : 36, software ? 14 : 24)
  const p = geometry.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    // Hand dressing leaves broad flats, asymmetric spalls and a fine
    // weathered surface, with continuity across the sphere's UV seam.
    const r =
      min(
        1.01,
        1.0 + 0.057 * sin(4 * x + 3 * y) * cos(6 * z - 1.5 * x) + 0.031 * sin(13 * z - 5 * y + 7 * x)
      ) -
      0.63 * max(0, 0.8 * x + 0.6 * z - 0.8) -
      0.84 * max(0, 0.8 * y - 0.6 * z - 0.84)
    p.setXYZ(i, x * r, y * r, z * r)
  }
  geometry.computeVertexNormals()
  // Keep the UV splits, but average normals of coincident vertices after
  // displacement so the moving highlight crosses both caps and seam.
  const { widthSegments: cols, heightSegments: rows } = geometry.parameters
  const normalAttr = geometry.attributes.normal
  const sum = new T.Vector3(),
    sample = new T.Vector3()
  for (let row = 0; row <= rows; row++) {
    const start = row * (cols + 1)
    const step = row === 0 || row === rows ? 1 : cols
    sum.set(0, 0, 0)
    for (let k = 0; k <= cols; k += step) sum.add(sample.fromBufferAttribute(normalAttr, start + k))
    sum.normalize()
    for (let k = 0; k <= cols; k += step) normalAttr.setXYZ(start + k, sum.x, sum.y, sum.z)
  }
  return { geometry, material, flame: flameMask() }
}

// Bake a ragged flame mask once. Small streaks along the length of the
// wake survive the overlapping, independently turned billboards near impact.
function flameMask() {
  const n = 64,
    data = new Uint8Array(4 * n * n).fill(255)
  const grain = randomSource(1012)
  for (let i = 0; i < n * n; i++) {
    const x = (2 * (i % n)) / n - 1,
      y = (2 * Math.floor(i / n)) / n - 1
    const w = x + 0.12 * sin(y * 10 + x * 6) + 0.05 * cos(y * 19 - x * 14)
    const f = 0.58 + 0.19 * sin(17 * w + 3 * y) + 0.18 * cos(35 * w - 5 * y) + 0.05 * sin(81 * w + y * 15)
    data[4 * i + 3] = 255 * max(0, 1 - x * x - y * y) ** 2 * min(1, max(0, f + 0.22 * (grain() - 0.5))) ** 2
  }
  const map = new T.DataTexture(data, n, n)
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}

export function breachEffects(group, track, material, map, software, shot = pitchStone(software)) {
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
  const shells = pool('siege stones', shot.geometry, shot.material, 15)
  const chips = new T.IcosahedronGeometry(1, 1)
  const chip = chips.attributes.position
  for (let i = 0; i < chip.count; i++) {
    const x = chip.getX(i),
      y = chip.getY(i),
      z = chip.getZ(i)
    const radius = 0.84 + 0.14 * sin(7 * x + 4 * y - 6 * z)
    chip.setXYZ(i, x * radius, min(y * radius, 0.57 + x * 0.13), z * radius)
  }
  chips.computeVertexNormals()
  const rocks = pool('stone chips', chips, stone, 660)
  const dust = pool(
    'lime dust',
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      map,
      depthWrite: false,
      transparent: true,
      opacity: 0.46
    }),
    300
  )
  const sparks = pool(
    'firebrands',
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      map: shot.flame,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending
    }),
    960
  )
  const pools = [blocks, shells, rocks, dust, sparks]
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
  const direction = new T.Vector3(),
    inverse = new T.Quaternion()
  function volley(site, age, index, camera) {
    const { hit, axis, inward, center } = site
    // Counterbattery fire crosses the sightline diagonally above the road.
    for (let i = 0; i < 3; i++) {
      const elapsed = age + (i === 1 ? 0.53 + 0.18 * sin(index) : i === 2 ? 0.23 + 0.09 * cos(index) : 0)
      if (elapsed > 0 || elapsed < -breachFlight) continue
      const u = -elapsed / breachFlight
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
      emit(shells, 0xf4eadd, 0.95)
      const detour = 5 * elapsed + i * 1.77
      direction.copy(axis).multiplyScalar(travel).addScaledVector(inward, lateral)
      direction.applyQuaternion(inverse.copy(camera.quaternion).invert())
      const heading = -Math.atan2(direction.x, direction.y)
      for (let j = 1; j <= 20; j++) {
        pose.position.addScaledVector(axis, travel * 0.0056).addScaledVector(inward, lateral * 0.0056)
        pose.position.y += 0.066 + sin(j * 1.77 + elapsed * 19) * j * 0.014
        const f = 1 - j / 21
        const angle = j * 2.41 + detour
        pose.quaternion.copy(camera.quaternion)
        pose.rotateZ(heading + 0.25 * sin(angle))
        pose.scale.set(radius * (1.3 + 2.5 * f) * (0.95 + 0.32 * cos(angle)), radius * (2 + 2.9 * f), 1)
        emit(sparks, j < 5 ? 0xff7416 : 0xff4607, 1.18 * f * f)
        const offset = radius * (1.4 * sin(angle) + 0.35 * cos(j * 13))
        pose.position.y += offset
        pose.scale.set((0.07 + 0.035 * cos(angle)) * radius, (0.33 + 0.16 * sin(j * 11)) * radius, 1)
        emit(sparks, 0xffaa37, 4 * f)
        pose.position.y -= offset
        if (j > 5 && j % 2 === 0) {
          pose.scale.setScalar(radius * (4.1 + 0.1 * j))
          emit(dust, 0x483b36, 0.87)
        }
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
      pose.quaternion.copy(camera.quaternion)
      pose.rotateZ(a + t * 5)
      pose.scale.set(0.09 + 0.045 * sin(a * 7), size * 2.4, 1)
      pose.position.y += t * 4
      if (t < 1) emit(sparks, 0xff7821, 3.4 * (1 - t))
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
  return (time, camera, live, me, view, ages = live && me && timer(me, time)) => {
    eye = camera?.position
    lens = view
    for (const mesh of pools) mesh.count = 0
    for (let i = 0; i < sites.length; i++) {
      const site = sites[i]
      if (!camera || site.center.distanceToSquared(camera.position) > 435 ** 2) continue
      const age = ages ? ages[indices[i]] : -10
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
