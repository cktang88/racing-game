import { contactMaterial } from './contact-material.js'
import { edgeMaterial } from './edge-material.js'
import { sparkLight } from './spark-light.js'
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

// Use the existing fragment mesh for both slender splinters and rounder
// clods. Dirt and sand are kicked up from the tyre, below the door sill.
const timber = {
  chips: [0x915835, 0xc8965f, 0xe2ba80, 0x6f4228], haze: '#d4b089',
  height: 0.4, size: 1.45, width: 0.17, thickness: 0.1
}
const materials = {
  timber,
  cask: timber,
  hurdle: timber,
  straw: {
    chips: [0xf3bc53, 0xffebae, 0xd69d36, 0xe6b155], haze: '#e4c78c',
    height: 0.36, size: 1.54, width: 0.09, thickness: 0.07
  },
  clay: {
    chips: [0xed8b51, 0xb04e27, 0xd16d2c, 0xf9b27d], haze: '#d3986a',
    height: 0.47, size: 1.04, width: 0.74, thickness: 0.13
  },
  wicker: {
    chips: [0xc99851, 0x7a491f, 0xe8bb7a, 0x684c33], haze: '#bc986e',
    height: 0.43, size: 1.13, width: 0.29, thickness: 0.15
  },
  stone: {
    chips: [0xa49079, 0xe0ceae, 0x887963, 0xc1b8ab], haze: '#ddd1ba',
    height: 0.22, size: 0.8, width: 0.81, thickness: 0.52
  },
  gravel: {
    chips: [0x654339, 0xaa8066, 0x695c51, 0x998979], haze: '#b79c86',
    height: 0.13, size: 0.67, width: 0.77, thickness: 0.61
  },
  earth: {
    chips: [0x51341e, 0x8f5632, 0x6e4929, 0xad7750], haze: '#af8464',
    height: 0.09, size: 0.76, width: 0.79, thickness: 0.51
  },
  sand: {
    chips: [0xb27c45, 0xd9a868, 0xffdc96, 0xffebb9], haze: '#f8dead',
    height: 0.075, size: 0.38, width: 0.86, thickness: 0.63
  }
}

// A thin-film palette in linear light. Neighbouring particles sample
// neighbouring wavelengths, with a warm core opening into cool fringes.
// The two wheels differ slightly, so the result reads as a glinting fan.
const interference = [
  0xffac19, 0xff3419, 0xff1776, 0x9b32ff, 0x263cff, 0x08dbff, 0x11fc79, 0xffd330, 0xffac19
].map(hex => new T.Color(hex))
const ice = new T.Color(0x009cff),
  violet = new T.Color(0x9835ff)
function iridescence(out, shift) {
  const u = (shift - Math.floor(shift)) * (interference.length - 1)
  const i = Math.floor(u)
  return out.lerpColors(interference[i], interference[i + 1], u - i)
}

// Each pool is one instanced draw, regardless of the number of contacts.
// The simulation switches to world coordinates at the instant of ejection.
function particlePool(scene, count, hot) {
  const material = hot ? sparkLight() : new T.MeshLambertMaterial()
  // The bead stays at the simulated point. Exposure extends backwards
  // along its screen velocity, so a newborn streak cannot pierce a tyre.
  const geometry = hot ? new T.PlaneGeometry().translate(0, -0.368, 0) : new T.OctahedronGeometry()
  const mesh = new T.InstancedMesh(geometry, material, count)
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
    shift,
    offset,
    driver
  ) {
    const f = pool[head]
    head = (head + 1) % count
    f.remaining = f.life = life
    f.offset = offset ?? (trail ? Math.random() : 0)
    f.point.copy(point)
    f.velocity.copy(velocity)
    f.carrier.copy(carrier)
    f.color.set(color)
    f.spectrum = spectrum
    f.shift = shift
    f.driver = driver
    f.size = size
    f.phase = Math.random() * 6.28
    f.spin = signed() * 33
    // During the short flight approximate the road by its local tangent.
    f.slopeX = -normal.x / normal.y
    f.slopeZ = -normal.z / normal.y
    f.floor = base.y - base.x * f.slopeX - base.z * f.slopeZ
    return f
  }

  const eye = new T.Vector3()
  const tangent = new T.Vector3()
  const across = new T.Vector3()
  const matrix = new T.Matrix4()
  const chunk = new T.Object3D()
  const color = new T.Color(),
    glint = new T.Color()
  function draw(dt, camera, outside) {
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
      // The hottest streak can extend almost a metre behind the bead.
      if (outside?.(p, hot ? 1 : f.size)) continue
      color.copy(f.color)
      if (hot) {
        // The camera is tracking the car. Project motion relative to that
        // car onto the view plane, including the depth component in a turn.
        eye.subVectors(camera.position, p)
        const distance = eye.length()
        eye.multiplyScalar(1 / (distance || 1))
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
        // Hot grit comes off in a mixture of short-lived filings and
        // heavier slivers. Shorten exposure as each sliver cools. A
        // minimum angular width keeps far sparks from blinking in and out.
        const fleck = f.phase < 2.24
        const flash = Math.max(0, Math.cos(f.phase + (f.life - f.remaining) * f.spin * 1.6)) ** 8
        const sliver = f.shift != null && f.phase > 4.8
        const shutter = (sliver ? 0.06 : 0.009 + 0.017 * (f.phase / 4.8) ** 2) * (0.62 + 0.38 * ratio)
        const length = fleck
          ? f.size * (0.92 + flash * 0.62)
          : clamp(speed * shutter, f.size * 1.36, f.shift == null ? 0.31 : 0.72 + 0.17 * f.spectrum)
        const width = f.size * (0.5 + 0.5 * ratio) * (sliver ? 0.74 : 1)
        const resolved = Math.max(width, Math.min(0.105, 0.009 * distance))
        const gain = ((fleck ? 6 + 8 * flash : 4.8 + flash) * width) / resolved
        across.multiplyScalar(resolved)
        tangent.multiplyScalar(length)
        matrix.makeBasis(across, tangent, eye).setPosition(p)
        color.multiplyScalar(gain * Math.min(1, 1.7 * ratio) * (0.62 + 0.38 * ratio))
        mesh.setMatrixAt(mesh.count, matrix)
      } else {
        const angle = f.phase + (f.life - f.remaining) * f.spin
        const size = f.size * Math.min(1, ratio * 3)
        chunk.position.copy(p)
        chunk.rotation.set(angle, angle * 1.31, angle * 0.73)
        chunk.scale.set(size, size * (f.profile?.thickness ?? 0.25), size * (f.profile?.width ?? 0.59))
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
  function quench(id) {
    for (const f of pool) if (f.life > 0 && f.driver === id) f.life = 0
  }
  return { eject, draw, reset, quench }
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

  function chip(profile, paint, size, life, rubbing, offset) {
    if (profile) {
      size *= profile.size
      paint = profile.chips[Math.floor(Math.random() * profile.chips.length)]
    }
    const fragment = fragments.eject(
      point, velocity, carrier, normal, base, size, life, paint, rubbing, 0, undefined, offset
    )
    fragment.profile = profile
  }

  function burst(c, model, source, strength, side, end, speed, profile, rubCount = 0) {
    const rubbing = rubCount > 0
    const grind = source === 'rail' && rubbing && c.grind
    const palette = palettes[source] ?? palettes.car
    const metal = source === 'car' || (source === 'rail' && !profile)
    const energy = clamp(strength, 0, 1)
    const load = Math.min(1, Math.max(speed, c.v) / 60)
    const light = metal ? rubCount || Math.ceil(3 + energy * (20 + 15 * load)) : 0
    const debris = rubbing ? (profile ? rubCount : 0) : Math.floor((metal ? 11 : 18) * energy) + (metal ? 0 : 4)
    const dust = rubbing ? 0 : Math.ceil((metal ? 4 : 7) * energy)
    const height = profile?.height ?? (0.4 + (model.userData.rideHeight || 0) * 0.5)
    const spread = Math.min(0.14, height * 0.58)
    for (let i = 0; i < light + debris + dust; i++) {
      const hot = i < light
      const sign = side || (i % 2 ? 1 : -1)
      // Throw a second fan along the trailing sill where it stays visible
      // from the chase camera even with a high wing or a wide rear axle.
      const along =
        grind && i % 2 === 0
          ? 1.48 + signed() * 0.35
          : (end ? -end * (side ? 1.68 : 2.12) : 0) + signed() * (end ? 0.18 : 0.58)
      const x = sign * (source === 'rail' ? 1.17 : side ? 1.04 : 0.53 + Math.random() * 0.38)
      point
        .set(x, height + signed() * spread, along)
        .applyQuaternion(model.quaternion)
        .add(model.position)

      // Rail grit sprays back into the lane. A frontal hit throws pieces
      // around both sides of the bonnet with a wider cone at high energy.
      const lateral = grind
        ? -sign * (0.1 + Math.random() * 4.1)
        : (source === 'rail' ? -sign : sign) * (0.5 + Math.random() * (2 + 7 * energy))
      const drift = grind
        ? 0.42 + 0.39 * Math.random()
        : hot
          ? 0.45 + 0.47 * Math.random()
          : 0.18 + 0.68 * Math.random()
      velocity
        .copy(carrier)
        .multiplyScalar(drift)
        .addScaledVector(right, lateral)
        .addScaledVector(
          normal,
          grind ? Math.random() ** 2 * 6.65 - 1.17 : Math.random() * (1.3 + 5.1 * energy) - 0.25
        )
      if (hot) {
        const width = (0.018 + Math.random() * 0.04) * (0.8 + 0.5 * energy)
        sparks.eject(
          point,
          velocity,
          carrier,
          normal,
          base,
          grind ? 0.064 + width * 0.5 : width * 1.35,
          (grind ? 0.18 : 0.13) + Math.random() * 0.2,
          i % 3 === 0 ? 0xff2303 : 0xff640b,
          rubbing
        )
        if (i === 0) flashes.emit(point, velocity, '#ff390a', grind ? 0.46 : 0.24 + energy * 0.31, 0.086)
      } else if (i < light + debris) {
        const paint = source === 'car' && i % 3 === 0 ? c.color : palette[i % palette.length]
        const size = (0.025 + Math.random() * 0.09) * (0.68 + energy * 0.6)
        const life = rubbing ? 0.22 + 0.18 * Math.random() : 0.28 + 0.42 * Math.random()
        chip(profile, paint, size, life, rubbing)
      } else {
        mist.emit(
          point,
          velocity.multiplyScalar(0.5),
          profile?.haze ?? (source === 'tire' ? '#7d8085' : source === 'rail' ? '#b9bbbf' : '#dcccbc'),
          0.65 + energy * 0.92,
          0.35 + Math.random() * 0.19
        )
      }
    }
  }

  const heatTint = new T.Color(),
    halo = new T.Color(),
    glowOrigin = new T.Vector3(),
    roadPlane = new T.Quaternion(),
    roadBasis = new T.Matrix4()
  // The burst fraction also drives the HUD. Light the tyres at the first
  // spendable charge, turn violet midway through and split the spectrum
  // just before the bar fills. Keep the slide in the contact spark batch.
  function drift(c, model, dt, tyres, charge) {
    const gap = Math.abs(model.userData.gap ?? 0)
    if (gap > 26 || !(charge > 0 && dt > 0)) return
    frame(c, model)
    const local = gap < 0.1
    if (local) roadPlane.setFromRotationMatrix(roadBasis.makeBasis(right, forward, normal))
    const heat = T.MathUtils.smoothstep(charge, 0.24, 1)
    const spectrum = T.MathUtils.smoothstep(charge, 0.73, 0.94)
    const rate = (89 + 96 * heat + 100 * spectrum) * (local ? 1 : 0.135)
    let state = spray.get(c.id)
    if (!state) {
      state = { fraction: 0, phase: 0, glow: 0, fan: 0 }
      spray.set(c.id, state)
    }
    const step = Math.min(dt, 0.1)
    const total = state.fraction + step * rate
    const count = Math.floor(total + 1e-9)
    state.fraction = total - count
    state.phase = (state.phase + step * 0.58) % 1
    heatTint.copy(ice).lerp(violet, T.MathUtils.smoothstep(charge, 0.43, 0.61))
    for (let i = 0; i < count; i++) {
      // Place a spark at its actual birth time, not at the frame edge.
      // The golden ratio separates successive filings across the fan
      // even when a 120 Hz display gets just one particle per wheel.
      const age = Math.max(0, (count - 1 - i + state.fraction) / rate)
      if (local) state.glow += 30 / rate
      const light = local && state.glow >= 1 - 1e-9
      if (light) state.glow -= 1
      state.fan = (state.fan + 0.618034) % 1
      for (const x of tyres.x) {
        const side = Math.sign(x) || (Math.random() > 0.5 ? 1 : -1)
        point
          .set(x + side * tyres.width * 0.43, 0.09, tyres.z + 0.16)
          .applyQuaternion(model.quaternion)
          .add(model.position)
        const hue = state.phase - age * 0.58 + side * 0.094
        if (light) {
          // Reflect the changing colour at the tyre instead of leaving
          // a permanent amber spot under the fully charged spectrum.
          velocity.copy(carrier).multiplyScalar(0.74)
          iridescence(halo, hue)
            .lerp(heatTint, 1 - spectrum)
            .multiplyScalar(1.38)
          const start = glowOrigin.copy(point).addScaledVector(carrier, -age)
          flashes.emit(start, velocity, halo, 0.62 + heat * 0.24, 0.084, age, roadPlane, c.id)
        }
        const fan = clamp(state.fan + signed() * 0.07, 0, 1)
        velocity
          .copy(carrier)
          .multiplyScalar(0.61 - heat * 0.1 + Math.random() * 0.28)
          .addScaledVector(right, side * (0.62 + fan * (3.21 + 4.78 * heat)))
          .addScaledVector(normal, 0.21 + Math.random() ** 2 * (2.08 + 3.6 * heat))
        sparks.eject(
          point,
          velocity,
          carrier,
          normal,
          base,
          (0.045 + Math.random() * 0.046) * (1 + 0.13 * heat),
          0.113 + 0.066 * heat + Math.random() * 0.093,
          heatTint,
          true,
          spectrum,
          hue + side * 0.41 * fan + signed() * 0.024,
          age / dt,
          c.id
        )
      }
    }
  }

  // Keep the haze and larger chips from a sustained grind against the
  // loaded side, below the driver's line of sight.
  // Cap the rate at speed and taper it to zero during a slow rub.
  const abrasion = new Map()
  function grindWake(c, model, dt, side, verge) {
    const rate = 22 * T.MathUtils.smoothstep(c.v, 9, 37)
    if (!rate || Math.abs(model.userData.gap ?? 0) > 35) {
      abrasion.delete(c.id)
      return
    }
    const last = abrasion.get(c.id) || 0
    const total = (Math.sign(last) === side ? Math.abs(last) : 0) + rate * Math.min(dt, 0.1)
    abrasion.set(c.id, side * (total % 1))
    for (let n = 1; n <= total; n++) {
      const age = (total - n) / rate
      const height = verge ? verge.height * (1 + signed() * 0.4) : 0.32 + signed() * 0.13
      point
        .set(side * 1.16, height, 1.47 + signed() * 0.31)
        .applyQuaternion(model.quaternion)
        .add(model.position)
      velocity
        .copy(carrier)
        .multiplyScalar(0.46 + 0.28 * Math.random())
        .addScaledVector(right, -side * (0.3 + Math.random() * 3))
        .addScaledVector(normal, 0.5 + Math.random() * 3.6)
      const fleck = Math.random()
      const color = fleck < 0.27 ? c.color : fleck < 0.56 ? 0xbfc4c7 : 0x292b30
      chip(verge, color, 0.031 + 0.045 * Math.random(), 0.22 + Math.random() * 0.17, true, age / dt)
      point.addScaledVector(carrier, -age)
      velocity
        .copy(carrier)
        .multiplyScalar(0.62 + 0.14 * Math.random())
        .addScaledVector(normal, 2 + Math.random() * 2.4)
        .addScaledVector(right, -side * Math.random())
      mist.emit(
        point,
        velocity,
        verge?.haze ?? (fleck < 0.38 ? '#595960' : '#cbccce'),
        1.32 + Math.random() * 0.85,
        0.24 + Math.random() * 0.11,
        age
      )
    }
  }

  function tick(c, model, dt, calm = false) {
    const event = pending.get(c.id)
    // The solver can hold the body against a barrier between individual
    // impulses. Keep the shower alive while it applies grinding drag.
    const scrape = !c.air && c.v > 4 ? c.grind || c.scrape || 0 : 0
    const loaded = scrape && c.grind && !calm
    if (!loaded) abrasion.delete(c.id)
    if (!scrape) carry.delete(c.id)
    if (!event && !scrape) return
    if ((scrape || event?.source === 'rail') && spray.delete(c.id)) {
      sparks.quench(c.id)
      flashes.quench?.(c.id)
    }
    frame(c, model)
    if (event) {
      pending.delete(c.id)
      const { source, strength, side, end, speed } = event
      const profile = materials[contactMaterial(c.track, event, c)]
      burst(c, model, source, strength, side, end, speed ?? c.v, profile, event.type === 'scrape' ? 5 : 0)
    }
    if (scrape) {
      const side = Math.sign(scrape)
      const verge = materials[edgeMaterial(c.track, c, side)]
      if (verge && (calm || Math.abs(model.userData.gap ?? 0) > 35)) {
        abrasion.delete(c.id)
        carry.delete(c.id)
        return
      }
      if (loaded) grindWake(c, model, dt, side, verge)
      // Fractional carry keeps emission rates stable on 30, 60 and 120 Hz displays.
      const strength = Math.min(1, Math.abs(scrape))
      const rate = verge
        ? (14 + 55 * strength) * Math.min(1, c.v / 36)
        : c.grind ? 264 * Math.min(1, c.v / 28) : (35 + 168 * strength) * Math.min(1, c.v / 40)
      const total = (carry.get(c.id) || 0) + rate * dt
      carry.set(c.id, total % 1)
      if (total >= 1) {
        const end = clamp(c.yaw * side * 4, -1, 1)
        burst(c, model, 'rail', strength, side, end, c.v, verge, Math.floor(total))
      }
    }
  }

  return {
    impact,
    drift,
    tick,
    render(dt, camera, outside) {
      pending.clear()
      sparks.draw(dt, camera, outside)
      fragments.draw(dt, camera, outside)
    },
    reset() {
      pending.clear()
      abrasion.clear()
      carry.clear()
      spray.clear()
      previous.clear()
      sparks.reset()
      fragments.reset()
    }
  }
}
