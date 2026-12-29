import * as T from 'three'
import { TUNE, driftBurst } from '../shared/tuning.js'
import { texture } from './textures.js'
import { impactParticles } from './impact-particles.js'
import { flightShadows } from './flight-shadow.js'
import { looseSurface, tyrePlumes } from './tyre-plume.js'
import { uploadPrefix } from './wet-buffer.js'
import { gravel } from './gravel.js'
import { rearRubber, skidMarks } from './impact-skids.js'
import { tyreRuts } from './tyre-ruts.js'

// Fixed pools handle all eight cars, with no per-particle draws.
export function tireEffects(scene, compact = false) {
  const stamp = texture(64, 64, c => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 31)
    g.addColorStop(0, 'white')
    g.addColorStop(0.31, '#ffffff99')
    g.addColorStop(1, '#ffffff00')
    c.fillStyle = g
    c.fillRect(0, 0, 64, 64)
  })
  const debris = gravel(scene)
  const plumes = tyrePlumes(scene, compact)
  const smoke = texture(128, 128, (c, w, h) => {
    let state = 374626
    const rand = () => (state = Math.imul(state, 16807) >>> 0) / 4294967296
    for (let i = 0; i < 57; i++) {
      const a = rand() * Math.PI * 2,
        d = Math.sqrt(rand()) * 38
      const x = w * 0.5 + Math.cos(a) * d,
        y = h * 0.5 + Math.sin(a) * d,
        r = 7 + rand() * 20
      const puff = c.createRadialGradient(x, y, 0, x, y, r)
      puff.addColorStop(0, '#ffffff7f')
      puff.addColorStop(0.61, '#f0ecdf35')
      puff.addColorStop(1, '#e5ecf200')
      c.fillStyle = puff
      c.fillRect(x - r, y - r, r * 2, r * 2)
    }
  })
  const object = new T.Object3D(),
    tint = new T.Color()
  const plane = new T.PlaneGeometry()
  function emitter(sparks, size) {
    const material = new T.MeshBasicMaterial({
      map: sparks ? stamp : smoke,
      depthWrite: false,
      transparent: true,
      opacity: sparks ? 1 : 0.41,
      blending: sparks ? T.AdditiveBlending : T.NormalBlending
    })
    const mesh = new T.InstancedMesh(plane, material, size)
    mesh.count = 0
    mesh.frustumCulled = false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.setColorAt(0, tint)
    const upload = uploadPrefix(mesh.instanceMatrix, mesh.instanceColor)
    scene.add(mesh)
    const pool = Array.from({ length: size }, () => ({
      age: 0,
      color: new T.Color(),
      contact: sparks && new T.Quaternion()
    }))
    let index = 0
    function emit(p, v, color, radius, life, offset, roadPlane, driver) {
      const obj = pool[index]
      index = (index + 1) % size
      obj.color.set(color)
      obj.x = p.x
      obj.y = p.y
      obj.z = p.z
      obj.vx = v.x
      obj.vy = v.y
      obj.vz = v.z
      obj.driver = driver
      obj.ground = !!roadPlane
      if (roadPlane) obj.contact.copy(roadPlane)
      obj.offset = offset
      obj.radius = radius
      obj.life = obj.age = life
      obj.fresh = true
    }
    function draw(dt, camera) {
      mesh.count = 0
      for (const f of pool) {
        if (f.age <= 0) continue
        // Continuous tyre light can be born partway through a frame.
        // One-off impacts still begin exactly at the displayed pose.
        const step = f.fresh ? (f.offset ?? 0) : dt
        f.age -= f.offset ?? dt
        f.offset = undefined
        if (f.age <= 0) continue
        const ratio = f.age / f.life
        f.x += f.vx * step
        f.y += f.vy * step
        f.z += f.vz * step
        f.fresh = false
        // Wheel light follows the pavement, even on uphill and banked
        // sections. A camera-facing disc would clip through the road.
        if (sparks && !f.ground) f.vy -= 14 * step
        object.quaternion.copy(f.ground ? f.contact : camera.quaternion)
        object.position.set(f.x, f.y, f.z)
        const r = f.radius * (sparks ? ratio : Math.sin(ratio * Math.PI))
        object.scale.set(r, r * (sparks ? 1.6 : 1), 1)
        object.updateMatrix()
        mesh.setMatrixAt(mesh.count, object.matrix)
        mesh.setColorAt(mesh.count++, f.color)
      }
      mesh.visible = mesh.count > 0
      if (mesh.visible) upload(mesh.count)
    }
    return {
      emit,
      draw,
      quench(id) {
        for (const f of pool) if (f.ground && f.driver === id) f.age = 0
      },
      reset() {
        for (const f of pool) f.age = 0
        mesh.count = 0
        mesh.visible = false
      }
    }
  }
  const flashes = emitter(true, 120),
    mist = emitter(false, 90)
  const contacts = impactParticles(scene, flashes, mist)
  const marks = skidMarks(scene)
  const ruts = tyreRuts(scene, compact)
  const shadows = flightShadows(scene)
  const hitCars = new Set()
  const point = new T.Vector3(),
    speed = new T.Vector3()
  const random = () => 2 * Math.random() - 1
  function tick(c, model, dt, calm) {
    if (!model.visible) return
    contacts.tick(c, model, dt, calm)
    const beds = ruts.tick(c, model, dt)
    const loose = beds ? beds[0] || beds[1] : looseSurface(c)
    if ((beds || !loose) && c.track !== 'nami') marks.tick(c, model, beds)
    if (c.air) shadows.tick(c)
    if (!(c.hit > 0)) hitCars.delete(c.id)
    else if (!hitCars.has(c.id)) {
      hitCars.add(c.id)
      point.copy(model.position)
      point.y += 0.67
      for (let i = 0; i < 23; i++) {
        speed.set(random() * 8, Math.random() * 8, random() * 8)
        flashes.emit(point, speed, i % 2 ? '#ff8636' : '#fff2c4', 0.35 + Math.random() * 0.5, 0.45)
      }
    }
    if (c.air || c.v < 9 || c.lift > 0 || !(loose || c.drifting || c.braking || c.crash)) return
    const tyres = rearRubber(c.chassis)
    const charge =
      !calm &&
      c.drifting &&
      !c.muddy &&
      !c.grind &&
      !c.scrape &&
      !c.railTime &&
      !c.hit &&
      !c.crash &&
      (c.route || Math.abs(c.x ?? 0) < TUNE.driftWidth) &&
      c.driftTime >= TUNE.driftReady
        ? driftBurst(c.driftTime) / TUNE.driftMax
        : 0
    if (charge) contacts.drift(c, model, dt, tyres, charge)
    // Nami's spray and water wakes already follow each contact patch.
    // Keep charge sparks in the wet without drawing dry smoke over them.
    const wet = c.track === 'nami'
    if (!wet && (c.chassis !== 'hover' || loose)) plumes.trace(c, model, tyres, dt, calm, loose, beds)
    if (wet || !loose || calm) return
    const n = Math.floor(dt * 50 + Math.random())
    for (let i = 0; i < n; i++)
      for (let k = 0; k < tyres.x.length; k++) {
        const kind = beds ? beds[k] : loose
        if (!kind) continue
        const x = tyres.x[k]
        point
          .set(x, 0.14, tyres.z + random() * 0.18)
          .applyQuaternion(model.quaternion)
          .add(model.position)
        debris.emit(point, model, c, x, kind)
      }
  }
  return {
    tick,
    impact: contacts.impact,
    reset() {
      contacts.reset()
      debris.reset()
      plumes.reset()
      marks.reset()
      ruts.reset()
      shadows.reset()
      hitCars.clear()
      flashes.reset()
      mist.reset()
    },
    render(dt, camera) {
      contacts.render(dt, camera)
      debris.render(dt)
      plumes.render(dt, camera)
      marks.render(dt)
      ruts.render(dt, camera)
      shadows.render()
      flashes.draw(dt, camera)
      mist.draw(dt, camera)
    }
  }
}
