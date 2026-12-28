import * as T from 'three'

const clamp = T.MathUtils.clamp
const signed = () => 2 * Math.random() - 1
const palettes = {
  cone: [0xff711f, 0xff8132, 0xfff2de, 0x302f32],
  barrel: [0xff411f, 0xb52218, 0xfff3dd, 0x353537],
  tire: [0x1d2024, 0x111318, 0x373a39, 0xebbc23],
  break: [0xff8529, 0xf26525, 0xffeed4, 0x966342],
  rail: [0x87919d, 0xf7f1dd, 0xee4836, 0x263440],
  car: [0x161d23, 0x454c54, 0xacb7be, 0xe4edf2]
}

// White-hot head, copper trail. The long axis will follow apparent velocity.
function sparkMap() {
  const canvas = new Uint8Array(16 * 64 * 4)
  for (let y = 0; y < 64; y++) {
    const t = y / 63
    const falloff = Math.min(1, (1 - t) * 8)
    for (let x = 0; x < 16; x++) {
      const i = (y * 16 + x) * 4
      const d = Math.abs(x - 7.5) / (2 + 5 * t)
      canvas[i] = 255
      canvas[i + 1] = 58 + t * 185
      canvas[i + 2] = t ** 3 * 176
      canvas[i + 3] = Math.round(255 * Math.exp(-3 * d * d) * t * falloff)
    }
  }
  const map = new T.DataTexture(canvas, 16, 64)
  map.magFilter = map.minFilter = T.LinearFilter
  map.needsUpdate = true
  return map
}

// Each pool is one instanced draw, regardless of the number of contacts.
// The simulation switches to world coordinates at the instant of ejection.
function particlePool(scene, count, hot) {
  const material = hot
    ? new T.MeshBasicMaterial({
        map: sparkMap(),
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        toneMapped: false
      })
    : new T.MeshLambertMaterial()
  const mesh = new T.InstancedMesh(hot ? new T.PlaneGeometry() : new T.OctahedronGeometry(), material, count)
  mesh.name = hot ? 'Contact sparks' : 'Bodywork fragments'
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.setColorAt(0, new T.Color())
  mesh.instanceColor.setUsage(T.DynamicDrawUsage)
  mesh.frustumCulled = false
  mesh.visible = false
  mesh.count = 0
  scene.add(mesh)

  const pool = Array.from({ length: count }, () => ({
    life: 0,
    point: new T.Vector3(),
    velocity: new T.Vector3(),
    carrier: new T.Vector3(),
    color: new T.Color()
  }))
  let head = 0
  function eject(point, velocity, carrier, normal, base, size, life, color, trail = false) {
    const f = pool[head]
    head = (head + 1) % count
    f.remaining = f.life = life
    f.offset = trail ? Math.random() : 0
    f.point.copy(point)
    f.velocity.copy(velocity)
    f.carrier.copy(carrier)
    f.color.set(color)
    f.size = size
    f.phase = Math.random() * 6.28
    f.spin = signed() * 33
    // During the short flight approximate the road by its local tangent.
    f.slopeX = -normal.x / normal.y
    f.slopeZ = -normal.z / normal.y
    f.floor = base.y - base.x * f.slopeX - base.z * f.slopeZ
  }

  const eye = new T.Vector3()
  const tangent = new T.Vector3()
  const across = new T.Vector3()
  const matrix = new T.Matrix4()
  const chunk = new T.Object3D()
  const color = new T.Color()
  function draw(dt, camera) {
    mesh.count = 0
    for (const f of pool) {
      if (f.life <= 0) continue
      // New bursts originate at the current pose. Continuous showers
      // distribute their births across the distance since the last frame.
      const step = f.offset == null ? dt : dt * f.offset
      if (f.offset != null) {
        f.point.addScaledVector(f.carrier, -step)
        f.offset = null
      }
      f.remaining -= step
      if (f.remaining <= 0) {
        f.life = 0
        continue
      }
      const ratio = f.remaining / f.life
      const p = f.point,
        v = f.velocity
      p.addScaledVector(v, step)
      v.y -= 16 * step
      const floor = f.floor + f.slopeX * p.x + f.slopeZ * p.z
      if (p.y < floor) {
        p.y = floor
        const incline = f.slopeX * v.x + f.slopeZ * v.z
        v.y = incline + Math.max(0, incline - v.y) * 0.34
        v.multiplyScalar(0.69)
      }
      color.copy(f.color)
      if (hot) {
        // The camera is tracking the car. Project motion relative to that
        // car onto the view plane, including the depth component in a turn.
        eye.subVectors(camera.position, p).normalize()
        tangent.subVectors(v, f.carrier)
        tangent.addScaledVector(eye, -tangent.dot(eye))
        const speed = tangent.length()
        if (speed < 0.01) tangent.set(0, 1, 0)
        tangent.normalize()
        across.crossVectors(tangent, eye).normalize()
        across.multiplyScalar(f.size * (0.45 + 0.55 * ratio))
        tangent.multiplyScalar(clamp(speed * 0.028, f.size * 2, 0.72))
        matrix.makeBasis(across, tangent, eye).setPosition(p)
        color.multiplyScalar(2.6 * Math.min(1, 2 * ratio))
        mesh.setMatrixAt(mesh.count, matrix)
      } else {
        const angle = f.phase + (f.life - f.remaining) * f.spin
        const size = f.size * Math.min(1, ratio * 3)
        chunk.position.copy(p)
        chunk.rotation.set(angle, angle * 1.31, angle * 0.73)
        chunk.scale.set(size, size * 0.25, size * 0.59)
        chunk.updateMatrix()
        mesh.setMatrixAt(mesh.count, chunk.matrix)
      }
      mesh.setColorAt(mesh.count++, color)
    }
    mesh.visible = mesh.count > 0
    if (mesh.visible) {
      mesh.instanceMatrix.needsUpdate = true
      mesh.instanceColor.needsUpdate = true
    }
  }
  function reset() {
    for (const f of pool) f.life = 0
    mesh.count = head = 0
    mesh.visible = false
  }
  return { eject, draw, reset }
}

export function impactParticles(scene, flashes, mist) {
  const sparks = particlePool(scene, 240, true)
  const fragments = particlePool(scene, 120, false)
  const pending = new Map(),
    previous = new Map(),
    carry = new Map()
  const point = new T.Vector3(),
    velocity = new T.Vector3(),
    carrier = new T.Vector3()
  const forward = new T.Vector3(),
    right = new T.Vector3(),
    normal = new T.Vector3()
  const base = new T.Vector3()

  function impact(event, car) {
    const id = car?.id ?? event.car
    if (id == null || !event.strength) return
    if (event.id != null) {
      if (event.id <= previous.get(id)) return
      previous.set(id, event.id)
    }
    // Multiple packets can arrive before the next frame. Resolve on the
    // displayed chassis, never a stale position several metres behind it.
    if ((pending.get(id)?.strength ?? 0) < event.strength) pending.set(id, event)
  }

  function frame(c, model) {
    const h = model.userData.roadHeading ?? -model.rotation.y - c.yaw
    const p = model.userData.roadPitch ?? model.rotation.x - c.tilt
    const sh = Math.sin(h),
      ch = Math.cos(h),
      cp = Math.cos(p)
    forward.set(sh * cp, Math.sin(p), -ch * cp)
    right.set(ch, 0, sh)
    normal.crossVectors(right, forward)
    base.copy(model.position)
    base.y -= c.lift
    carrier.copy(forward).multiplyScalar(c.v).addScaledVector(right, c.vx)
  }

  function burst(c, model, source, strength, side, end, speed, rubbing, count) {
    const palette = palettes[source] ?? palettes.car
    const metal = source === 'car' || source === 'rail'
    const energy = clamp(strength, 0, 1)
    const load = Math.min(1, Math.max(speed, c.v) / 60)
    const light = rubbing ? count : metal ? Math.ceil(3 + energy * (20 + 15 * load)) : 0
    const debris = rubbing ? 0 : Math.floor((metal ? 11 : 18) * energy) + (metal ? 0 : 4)
    const dust = rubbing ? 0 : Math.ceil((metal ? 4 : 7) * energy)
    const height = 0.4 + (model.userData.rideHeight || 0) * 0.5
    for (let i = 0; i < light + debris + dust; i++) {
      const hot = i < light
      const sign = side || (i % 2 ? 1 : -1)
      const along = (end ? -end * (side ? 1.68 : 2.12) : 0) + signed() * (end ? 0.18 : 0.58)
      const x = sign * (source === 'rail' ? 1.17 : side ? 1.04 : 0.53 + Math.random() * 0.38)
      point
        .set(x, height + signed() * 0.14, along)
        .applyQuaternion(model.quaternion)
        .add(model.position)

      // Rail grit sprays back into the lane. A frontal hit throws pieces
      // around both sides of the bonnet with a wider cone at high energy.
      const lateral = (source === 'rail' ? -sign : sign) * (0.5 + Math.random() * (2 + 7 * energy))
      const drift = hot ? 0.45 + 0.47 * Math.random() : 0.18 + 0.68 * Math.random()
      velocity
        .copy(carrier)
        .multiplyScalar(drift)
        .addScaledVector(right, lateral)
        .addScaledVector(normal, Math.random() * (1.3 + 5.1 * energy) - 0.25)
      if (hot) {
        const width = (0.018 + Math.random() * 0.04) * (0.8 + 0.5 * energy)
        sparks.eject(
          point,
          velocity,
          carrier,
          normal,
          base,
          width,
          0.13 + Math.random() * 0.2,
          i % 5 === 0 ? 0xff9c50 : 0xfff3cc,
          rubbing
        )
        if (i === 0) flashes.emit(point, velocity, '#ffb042', 0.24 + energy * 0.31, 0.11)
      } else if (i < light + debris) {
        const paint = source === 'car' && i % 3 === 0 ? c.color : palette[i % palette.length]
        const size = (0.025 + Math.random() * 0.09) * (0.68 + energy * 0.6)
        fragments.eject(point, velocity, carrier, normal, base, size, 0.28 + 0.42 * Math.random(), paint)
      } else {
        mist.emit(
          point,
          velocity.multiplyScalar(0.5),
          source === 'tire' ? '#7d8085' : '#dcccbc',
          0.65 + energy * 0.92,
          0.35 + Math.random() * 0.19
        )
      }
    }
  }

  // Cast short streaks just beyond the contact patch, in road space.
  // Emitting from the hub hides a charged slide behind the tyre at speed.
  function drift(c, model, dt, tyres, charge) {
    const gap = model.userData.gap ?? 0
    if (gap > 26) return
    frame(c, model)
    const max = charge === 1
    const rate = (48 + 25 * charge + (max ? 32 : 0)) * (Math.abs(gap) < 0.1 ? 1 : 0.35)
    const count = Math.floor(Math.min(0.1, dt) * rate + Math.random())
    for (let i = 0; i < count; i++) {
      for (const x of tyres.x) {
        const side = Math.sign(x) || (Math.random() > 0.5 ? 1 : -1)
        point
          .set(x + side * tyres.width * 0.43, 0.09, tyres.z + 0.16)
          .applyQuaternion(model.quaternion)
          .add(model.position)
        velocity
          .copy(carrier)
          .multiplyScalar(0.66 + Math.random() * 0.22)
          .addScaledVector(right, side * (0.5 + Math.random() * (2 + 3 * charge)))
          .addScaledVector(normal, 0.55 + Math.random() * (1.15 + 1.85 * charge))
        sparks.eject(
          point,
          velocity,
          carrier,
          normal,
          base,
          0.033 + Math.random() * 0.046,
          0.11 + Math.random() * 0.092,
          max ? 0xffcb45 : 0x30efff,
          true
        )
      }
    }
  }

  function tick(c, model, dt) {
    const event = pending.get(c.id)
    const scrape = !c.air && c.v > 4 ? c.scrape || 0 : 0
    if (!scrape) carry.delete(c.id)
    if (!event && !scrape) return
    frame(c, model)
    if (event) {
      pending.delete(c.id)
      const rubbing = event.type === 'scrape'
      burst(c, model, event.source, event.strength, event.side, event.end, event.speed ?? c.v, rubbing, 5)
    }
    if (scrape) {
      // Fractional carry keeps emission rates stable on 30, 60 and 120 Hz displays.
      const strength = Math.min(1, Math.abs(scrape))
      const rate = (35 + 168 * strength) * Math.min(1, c.v / 40)
      const total = (carry.get(c.id) || 0) + rate * dt
      carry.set(c.id, total % 1)
      if (total >= 1) {
        const side = Math.sign(scrape)
        burst(c, model, 'rail', strength, side, clamp(c.yaw * side * 4, -1, 1), c.v, true, Math.floor(total))
      }
    }
  }

  return {
    impact,
    drift,
    tick,
    render(dt, camera) {
      pending.clear()
      sparks.draw(dt, camera)
      fragments.draw(dt, camera)
    },
    reset() {
      pending.clear()
      carry.clear()
      previous.clear()
      sparks.reset()
      fragments.reset()
    }
  }
}
