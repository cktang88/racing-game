import * as T from 'three'

const colours = {
  lido: [0x72422a, 0x9a5535, 0x503328, 0xb2734c],
  caldera: [0xcf713f, 0xa65831, 0xe89a5d, 0xd8aa73]
}
colours.spire = colours.caldera
colours.vale = colours.lido
colours.delta = colours.lido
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
  const mesh = new T.InstancedMesh(stone, new T.MeshLambertMaterial(), cap)
  mesh.name = 'Gravel spray'
  mesh.frustumCulled = false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.count = 0
  mesh.visible = false
  scene.add(mesh)
  const colour = new T.Color(),
    sample = new T.Object3D()
  let next = 0
  function emit(origin, model, car, x) {
    if (!car.muddy || car.air || car.lift > 0.02 || !colours[car.track]) return
    for (let i = 0; i < 3; i++) {
      const bead = particles[next]
      next = (next + 1) % cap
      bead.age = 0.48 + 0.16 * random()
      bead.colour = colours[car.track][Math.floor(random() * 4)]
      bead.size = 0.016 + 0.055 * random() ** 1.55
      bead.point.copy(origin)
      const sign = x ? Math.sign(x) : random() < 0.5 ? -1 : 1
      bead.velocity
        .set(sign * (1 + random() * 5), 1.45 + random() * 4.35, -car.v * (0.13 + 0.57 * random()))
        .applyQuaternion(model.quaternion)
      bead.floor = origin.y - 0.076
      bead.grade = Math.tan(model.userData.roadPitch ?? model.rotation.x) * car.v * 0.35
      bead.spin = random() * 21 + 8
      bead.landed = false
      bead.fresh = true
    }
  }
  function render(dt) {
    mesh.count = 0
    for (const b of particles) {
      if (b.age <= 0) continue
      if (!b.fresh) {
        b.age -= dt
        if (b.age <= 0) continue
        b.point.addScaledVector(b.velocity, dt)
        b.floor += dt * b.grade
        b.velocity.y -= dt * 20
        if (b.point.y < b.floor) {
          b.point.y = b.floor
          if (b.landed) {
            b.age = 0
            continue
          }
          b.landed = true
          b.velocity.multiplyScalar(0.54)
          b.velocity.y = Math.max(0.42, -b.velocity.y * 0.6) + 0.54 * b.grade
          b.grade *= 0.54
        }
      }
      b.fresh = false
      const size = b.size * Math.min(1, b.age * 7)
      const turn = b.spin * b.age
      sample.position.copy(b.point)
      sample.rotation.set(turn, turn * 0.52, turn * 1.6)
      sample.scale.set(size, size * 0.64, size * 1.16)
      sample.updateMatrix()
      mesh.setMatrixAt(mesh.count, sample.matrix)
      mesh.setColorAt(mesh.count++, colour.setHex(b.colour))
    }
    if (mesh.count) mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true
    mesh.visible = mesh.count > 0
  }
  function reset() {
    for (const bead of particles) bead.age = 0
    mesh.count = 0
    mesh.visible = false
  }
  return { emit, render, reset }
}
