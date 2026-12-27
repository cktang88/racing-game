import * as T from 'three'
import { texture } from './coast.js'

// A pair of fixed pools handles all eight cars, with no per-particle draws.
export function tireEffects(scene) {
  const stamp = texture(64, 64, c => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 31)
    g.addColorStop(0, 'white')
    g.addColorStop(0.31, '#ffffff99')
    g.addColorStop(1, '#ffffff00')
    c.fillStyle = g
    c.fillRect(0, 0, 64, 64)
  })
  const object = new T.Object3D(),
    tint = new T.Color()
  const plane = new T.PlaneGeometry()
  function emitter(sparks, size) {
    const material = new T.MeshBasicMaterial({
      map: stamp,
      depthWrite: false,
      transparent: true,
      opacity: sparks ? 1 : 0.41,
      blending: sparks ? T.AdditiveBlending : T.NormalBlending
    })
    const mesh = new T.InstancedMesh(plane, material, size)
    mesh.count = 0
    mesh.frustumCulled = false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(mesh)
    const pool = Array.from({ length: size }, () => ({ age: 0 }))
    let index = 0
    function emit(p, v, color, radius, life) {
      const obj = pool[index]
      index = (index + 1) % size
      Object.assign(obj, {
        x: p.x,
        y: p.y,
        z: p.z,
        vx: v.x,
        vy: v.y,
        vz: v.z,
        color,
        radius,
        life,
        age: life
      })
    }
    function draw(dt, camera) {
      object.quaternion.copy(camera.quaternion)
      mesh.count = 0
      for (const f of pool) {
        if (f.age <= 0) continue
        f.age -= dt
        if (f.age <= 0) continue
        const ratio = f.age / f.life
        f.x += f.vx * dt
        f.y += f.vy * dt
        f.z += f.vz * dt
        if (sparks) f.vy -= 14 * dt
        object.position.set(f.x, f.y, f.z)
        const r = f.radius * (sparks ? ratio : Math.sin(ratio * Math.PI))
        object.scale.set(r, r * (sparks ? 1.6 : 1), 1)
        object.updateMatrix()
        mesh.setMatrixAt(mesh.count, object.matrix)
        mesh.setColorAt(mesh.count++, tint.set(f.color))
      }
      mesh.visible = mesh.count > 0
      if (mesh.visible) {
        mesh.instanceMatrix.needsUpdate = true
        mesh.instanceColor.needsUpdate = true
      }
    }
    return {
      emit,
      draw,
      reset() {
        for (const f of pool) f.age = 0
        mesh.count = 0
      }
    }
  }
  const flashes = emitter(true, 120),
    mist = emitter(false, 90)
  const point = new T.Vector3(),
    speed = new T.Vector3()
  const random = () => 2 * Math.random() - 1
  function tick(c, model, dt) {
    if (!model.visible || c.air) return
    const hit = c.hit > 0 && !model.userData.wasHit
    model.userData.wasHit = c.hit > 0
    if (hit) {
      point.copy(model.position)
      point.y += 0.67
      for (let i = 0; i < 23; i++) {
        speed.set(random() * 8, Math.random() * 8, random() * 8)
        flashes.emit(point, speed, i % 2 ? '#ff8636' : '#fff2c4', 0.35 + Math.random() * 0.5, 0.45)
      }
    }
    if (c.v < 9 || !(c.muddy || c.drifting || c.braking || c.railTime)) return
    const n = Math.floor(dt * 50 + Math.random())
    for (let i = 0; i < n; i++)
      for (const side of [-1, 1]) {
        point
          .set(side * 0.94, 0.14, 1.5 - Math.random() * 0.46)
          .applyQuaternion(model.quaternion)
          .add(model.position)
        speed.set(random(), 0.8 + Math.random(), random())
        if (c.railTime && side * c.x > 7) {
          flashes.emit(point, speed.multiplyScalar(3), '#ffb756', 0.26, 0.28)
        } else if (c.drifting || c.braking || c.muddy) {
          mist.emit(point, speed, c.muddy ? '#885132' : '#e9efff', 1.1, 0.38)
          if (c.driftTime > 0.35) flashes.emit(point, speed, '#41eaff', 0.43, 0.14)
        }
      }
  }
  return {
    tick,
    reset() {
      flashes.reset()
      mist.reset()
    },
    render(dt, camera) {
      flashes.draw(dt, camera)
      mist.draw(dt, camera)
    }
  }
}
