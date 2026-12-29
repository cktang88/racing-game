import * as T from 'three'
import { uploadPrefix } from './wet-buffer.js'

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

// A thin-film palette in linear light. Neighbouring particles sample
// neighbouring wavelengths, with a warm core opening into cool fringes.
// The two wheels differ slightly, so the result reads as a glinting fan.
const interference = [
  0xffbb4c, 0xff6040, 0xec368c, 0xa45eff, 0x496cff, 0x34deff, 0x44fdb2, 0xffdf75, 0xffbb4c
].map(hex => new T.Color(hex))
const ice = new T.Color(0x37dbff),
  gold = new T.Color(0xffac31)
function iridescence(out, shift) {
  const u = (shift - Math.floor(shift)) * (interference.length - 1)
  const i = Math.floor(u)
  return out.lerpColors(interference[i], interference[i + 1], u - i)
}

// Neutral white heads preserve the spectrum of a charged slide. Apply
// the copper tint of impact debris in the particle colour instead.
function sparkMap() {
  const canvas = new Uint8Array(16 * 64 * 4)
  for (let y = 0; y < 64; y++) {
    const t = y / 63
    const falloff = Math.min(1, (1 - t) * 8)
    for (let x = 0; x < 16; x++) {
      const i = (y * 16 + x) * 4
      const d = Math.abs(x - 7.5) / (2 + 5 * t)
      canvas[i] = 255
      canvas[i + 1] = 255
      canvas[i + 2] = 255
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
  const upload = uploadPrefix(mesh.instanceMatrix, mesh.instanceColor)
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
  function eject(
    point,
    velocity,
    carrier,
    normal,
    base,
    size,
    life,
    color,
    trail = false,
    spectrum = 0,
    shift = 0
  ) {
    const f = pool[head]
    head = (head + 1) % count
    f.remaining = f.life = life
    f.offset = trail ? Math.random() : 0
    f.point.copy(point)
    f.velocity.copy(velocity)
    f.carrier.copy(carrier)
    f.color.set(color)
    f.spectrum = spectrum
    f.shift = shift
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
  const color = new T.Color(),
    glint = new T.Color()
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
        if (f.spectrum) {
          // Cool through adjacent colours over the short flight. Advancing
          // by age, rather than render frame, avoids random colour flicker.
          const phase = f.shift + (1 - ratio) * 0.37 + (0.13 * eye.dot(v)) / (v.length() || 1)
          color.lerp(iridescence(glint, phase), f.spectrum)
        }
        across.multiplyScalar(f.size * (0.45 + 0.55 * ratio))
        tangent.multiplyScalar(
          clamp(speed * (0.028 + f.spectrum * 0.004), f.size * 2, 0.72 + f.spectrum * 0.22)
        )
        matrix.makeBasis(across, tangent, eye).setPosition(p)
        color.multiplyScalar((2.6 + 1.7 * f.spectrum) * Math.min(1, 2 * ratio))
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
    if (mesh.visible) upload(mesh.count)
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
    carry = new Map(),
    spray = new Map()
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
          i % 5 === 0 ? 0xff8532 : 0xffcc88,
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

  const heatTint = new T.Color()
  // The burst fraction also drives the HUD. Light the tyres at the first
  // spendable charge, turn amber midway through and split the spectrum
  // just before the bar fills. Keep the slide in the contact spark batch.
  function drift(c, model, dt, tyres, charge) {
    const gap = Math.abs(model.userData.gap ?? 0)
    if (gap > 26 || !(charge > 0 && dt > 0)) return
    frame(c, model)
    const local = gap < 0.1
    const heat = T.MathUtils.smoothstep(charge, 0.24, 1)
    const spectrum = T.MathUtils.smoothstep(charge, 0.76, 1)
    const rate = (45 + 83 * heat + 60 * spectrum) * (local ? 1 : 0.21)
    let state = spray.get(c.id)
    if (!state) {
      state = { fraction: 0, phase: 0, glow: 0 }
      spray.set(c.id, state)
    }
    const step = Math.min(dt, 0.1)
    const total = state.fraction + step * rate
    state.fraction = total % 1
    state.phase = (state.phase + step * 0.92) % 1
    // Keep the glow cadence independent of the spark count and display
    // frequency. A 120 Hz screen must not build twice the light of a 60 Hz one.
    const pulse = state.glow + step * 45
    state.glow = pulse % 1
    const count = Math.floor(total)
    heatTint.copy(ice).lerp(gold, T.MathUtils.smoothstep(charge, 0.46, 0.69))
    for (let i = 0; i < count; i++) {
      for (const x of tyres.x) {
        const side = Math.sign(x) || (Math.random() > 0.5 ? 1 : -1)
        point
          .set(x + side * tyres.width * 0.43, 0.09, tyres.z + 0.16)
          .applyQuaternion(model.quaternion)
          .add(model.position)
        const hue = state.phase + side * 0.094
        if (!i && local && pulse >= 1) {
          // Leave the glow at the moving contact patch. A negative-Z kick
          // would shoot this light forward, underneath the body.
          velocity.copy(carrier).multiplyScalar(0.75)
          flashes.emit(point, velocity, charge > 0.58 ? '#ffbb57' : '#41eaff', 0.42 + heat * 0.41, 0.068)
        }
        // Sample across the whole fan so each frame contains multiple
        // wavelengths, even at low frame rates.
        const fan = (i + Math.random()) / count
        velocity
          .copy(carrier)
          .multiplyScalar(0.65 - heat * 0.17 + Math.random() * 0.23)
          .addScaledVector(right, side * (0.53 + fan * (2.14 + 5.5 * heat)))
          .addScaledVector(normal, 0.5 + Math.random() * (1.45 + 2.84 * heat))
        sparks.eject(
          point,
          velocity,
          carrier,
          normal,
          base,
          (0.043 + Math.random() * 0.041) * (1 + 0.47 * heat),
          0.113 + 0.066 * heat + Math.random() * 0.093,
          heatTint,
          true,
          spectrum,
          hue + side * 0.38 * fan + signed() * 0.043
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
      spray.clear()
      previous.clear()
      sparks.reset()
      fragments.reset()
    }
  }
}
