import * as T from 'three'
import { uploadPrefix } from './wet-buffer.js'
import { looseSurface } from './tyre-plume.js'

const debris = {
  beach: { shades: [0xb27c45, 0xd9a868, 0xffdc96, 0xffebb9], size: 0.022, lift: 3.7, drag: 0.24, pieces: 2 },
  hardpan: { shades: [0x805841, 0x916247, 0xb67548, 0xc59777], size: 0.024, lift: 2.32, drag: 0.49, pieces: 0.4 },
  cinder: { shades: [0x4c3023, 0x6e4231, 0x98543b, 0xb4704d], size: 0.037, lift: 3.2, drag: 0.61, pieces: 1 },
  saltpan: { shades: [0xa98e71, 0xd6bf9b, 0xebdbbd, 0xffedd0], size: 0.026, lift: 2.42, drag: 0.52, pieces: 0.5 },
  mud: { shades: [0x492b21, 0x743e2b, 0x503328, 0x9a5835], size: 0.071, lift: 4.35, drag: 0.31, pieces: 3 },
  earth: { shades: [0x72422a, 0x9a5535, 0x503328, 0xb2734c], size: 0.053, lift: 4, drag: 0.42, pieces: 2 },
  shale: { shades: [0x74584b, 0xb48156, 0x987456, 0xc09876], size: 0.042, lift: 3.86, drag: 0.63, pieces: 2 },
  gravel: { shades: [0x665749, 0xa38360, 0x716458, 0xb8ac95], size: 0.033, lift: 3.17, drag: 0.55, pieces: 1 },
  ash: { shades: [0x423d42, 0x5c5659, 0x756b68, 0x91857f], size: 0.026, lift: 3.08, drag: 0.41, pieces: 1 },
  scree: { shades: [0x776f66, 0x989188, 0xb5ae9f, 0xccc3b8], size: 0.039, lift: 3.12, drag: 0.6, pieces: 2 },
  sand: { shades: [0xcf713f, 0xa65831, 0xe89a5d, 0xd8aa73], size: 0.035, lift: 3.24, drag: 0.55, pieces: 2 },
  arena: { shades: [0xad805a, 0x926039, 0xdca46a, 0xd2a87d], size: 0.029, lift: 2.7, drag: 0.47, pieces: 1 }
}
const cap = 152
// Fragments inherit the car's path along the grade and bounce once before
// settling. Everything lives in a single reusable instanced draw.
export function gravel(scene, random = Math.random) {
  const particles = Array.from({ length: cap }, () => ({
    point: new T.Vector3(),
    velocity: new T.Vector3(),
    age: 0
  }))
  const stone = new T.IcosahedronGeometry(1, 1)
  const p = stone.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    const r = 1 + 0.127 * Math.sin(4 * x + 3 * z) + 0.095 * Math.cos(5 * y - 4 * z)
    p.setXYZ(i, x * r, y * r, z * r)
  }
  // Recompute normals after deforming the sphere so each fractured
  // facet catches its own highlight as the chip tumbles.
  stone.computeVertexNormals()
  const mesh = new T.InstancedMesh(stone, new T.MeshLambertMaterial(), cap)
  mesh.name = 'Gravel spray'
  mesh.frustumCulled = false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.setColorAt(0, new T.Color())
  const upload = uploadPrefix(mesh.instanceMatrix, mesh.instanceColor)
  mesh.count = 0
  mesh.visible = false
  scene.add(mesh)
  const colour = new T.Color(),
    sample = new T.Object3D()
  let next = 0
  function emit(origin, model, car, x, kind = looseSurface(car)) {
    const profile = debris[kind]
    if (!profile || car.air || car.v < 9 || car.lift > 0 || model.userData.gap > 37) return
    const load = 0.22 + 0.78 * T.MathUtils.smoothstep(car.v, 9, 46)
    const count = Math.floor(profile.pieces * load + random())
    const pitch = model.userData.roadPitch ?? model.rotation.x
    const heading = model.userData.roadHeading ?? -model.rotation.y - (car.yaw || 0)
    const sh = Math.sin(heading),
      ch = Math.cos(heading)
    const slip = T.MathUtils.clamp((car.vx || 0) - car.v * (car.yaw || 0), -12, 12)
    for (let i = 0; i < count; i++) {
      const bead = particles[next]
      next = (next + 1) % cap
      bead.age = 0.48 + 0.16 * random()
      bead.colour = profile.shades[Math.floor(random() * 4)]
      const mass = random() ** 1.55
      bead.size = profile.size * (0.22 + 0.78 * mass)
      bead.height = 0.38 + 0.45 * random()
      bead.length = 0.83 + 0.63 * random()
      bead.point.copy(origin)
      const sign = x ? Math.sign(x) : random() < 0.5 ? -1 : 1
      // Keep forward momentum in the road frame during a slide.
      // Heavier pieces stay low, with lighter grit peeling off above.
      const carry = car.v * (0.03 + 0.51 * random())
      const side = sign * (1 + random() * 5) * load + 0.36 * slip
      const upward = (0.72 + random() * profile.lift * (1.25 - 0.58 * mass)) * load
      const speed = carry * Math.cos(pitch)
      bead.grade = carry * Math.sin(pitch)
      bead.velocity.set(sh * speed + ch * side, upward + bead.grade, -ch * speed + sh * side)
      bead.floor = origin.y - 0.14 + bead.size * bead.height
      bead.drag = profile.drag
      bead.spin = random() * 21 + 8
      bead.landed = false
      bead.fresh = true
    }
  }
  function render(dt, outside) {
    mesh.count = 0
    for (const b of particles) {
      if (b.age <= 0) continue
      if (!b.fresh) {
        b.age -= dt
        if (b.age <= 0) continue
        b.point.addScaledVector(b.velocity, dt)
        b.point.y -= 10 * dt * dt
        b.floor += dt * b.grade
        b.velocity.y -= dt * 20
        if (b.point.y < b.floor) {
          b.point.y = b.floor
          if (b.landed) {
            b.age = 0
            continue
          }
          b.landed = true
          const normalSpeed = b.grade - b.velocity.y
          b.velocity.multiplyScalar(b.drag)
          b.grade *= b.drag
          b.velocity.y = b.grade + Math.max(0.23, normalSpeed * b.drag)
        }
      }
      b.fresh = false
      // Keep simulating the bounce through camera cuts. A tumbling chip
      // reaches at most 1.222 times the rock's 1.46 length scale.
      if (outside?.(b.point, 1.8 * b.size)) continue
      const size = b.size * Math.min(1, b.age * 7)
      const turn = b.spin * b.age
      sample.position.copy(b.point)
      sample.rotation.set(turn, turn * 0.52, turn * 1.6)
      sample.scale.set(size, size * b.height, size * b.length)
      sample.updateMatrix()
      mesh.setMatrixAt(mesh.count, sample.matrix)
      mesh.setColorAt(mesh.count++, colour.setHex(b.colour))
    }
    if (mesh.count) upload(mesh.count)
    mesh.visible = mesh.count > 0
  }
  function reset() {
    for (const bead of particles) bead.age = 0
    mesh.count = 0
    mesh.visible = false
  }
  return { emit, render, reset }
}
