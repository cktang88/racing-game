import {
  Fn,
  If,
  float,
  dot,
  mix,
  uniform,
  uniformArray,
  uv,
  vec2,
  vec3,
  vec4,
  rtt,
  smoothstep,
  screenSize
} from 'three/tsl'

// Keep the player sharp and let the road streak just past the tyres. TSL
// fullscreen texture UVs are top down. Lens measures from the lower edge.
export function exposure(source, depth, optical, fast = false) {
  const near = uniform(optical.range)
  const limit = uniform(0).onFrameUpdate(() => optical.focusLimit)
  const projection = uniform(optical.projection)
  const local = uniform(optical.carFromView)
  const focus = uniform(optical.vanishing)
  const shutter = uniform(0).onFrameUpdate(() => optical.shutter)
  const scatter = uniform(optical.scatter)
  const z = near.x.mul(near.y).div(near.y.add(depth.r.mul(near.x.sub(near.y))))
  const sample = uv()
  const xy = vec2(sample.x, sample.y.oneMinus())
  const view = vec3(xy.mul(projection.xy).add(projection.zw), -1).mul(z)
  const pos = local.mul(vec4(view, 1)).xyz
  const fixed = smoothstep(1.4, 1.66, pos.x.abs())
    .oneMinus()
    .mul(smoothstep(2.67, 2.99, pos.z.abs()).oneMinus())
    .mul(smoothstep(-0.012, 0.086, pos.y))
    .mul(smoothstep(2.38, 2.6, pos.y).oneMinus())
  const lane = smoothstep(0.075, 0.5, sample.x.sub(0.5).abs())
  const rivals = uniformArray(optical.rivalFromView, 'mat4')
  const devices = uniformArray(optical.devices)
  const hubs = uniformArray(optical.hubs)
  const spin = uniformArray(optical.spin)
  let amount = shutter.mul(fixed.oneMinus())
  for (let i = 0; i < 7; i++) {
    const q = rivals.element(i).mul(vec4(view, 1))
    const rim = q.x.abs().div(1.31).max(q.y.sub(1.24).abs().div(1.16)).max(q.z.abs().div(2.62))
    const follow = smoothstep(0.99, 1.073, rim).oneMinus()
    const streak = z.mul(0.0078).min(shutter.mul(0.24).mul(q.w))
    amount = mix(amount, amount.min(streak), follow).toVar()
  }
  for (let i = 0; i < 3; i++) {
    const device = devices.element(i)
    const d = device.xyz.sub(view)
    const rr = device.w.mul(device.w)
    amount = amount.mul(mix(0.14, 1, smoothstep(rr.mul(0.54), rr.mul(1.22).add(0.0001), dot(d, d))))
  }
  const road = smoothstep(0.09, 0.42, pos.y.abs())
    .oneMinus()
    .mul(smoothstep(12, 22, z).oneMinus())
  const cap = mix(mix(0.023, 0.078, lane), mix(0.009, 0.018, lane), road)
  const step = z.greaterThan(96).select(0, amount.div(z.max(3.5)).min(cap))
  const velocity = xy.sub(focus).mul(vec2(1, -1)).mul(step)
  return Fn(() => {
    const colour = source.rgb.toVar()
    If(limit.greaterThan(0).and(z.greaterThan(limit)), () => {
      const weight = smoothstep(0, 0.36, limit.div(z).oneMinus())
      const spread = screenSize.reciprocal().mul(weight).mul(screenSize.y.mul(0.004).clamp(1.85, 5.25))
      const sum = source.rgb.toVar()
      const mass = float(1).toVar()
      for (let i = 0; i < 12; i++) {
        const a = i * 2.4,
          r = Math.sqrt((i + 0.5) / 12)
        const p = sample.add(vec2(Math.cos(a) * r, Math.sin(a) * r).mul(spread))
        const d = depth.sample(p).level(0).r
        const viewZ = near.x.mul(near.y).div(near.y.add(d.mul(near.x.sub(near.y))))
        const w = smoothstep(limit.sub(0.14), limit.add(0.31), viewZ)
        sum.addAssign(source.sample(p).level(0).rgb.mul(w))
        mass.addAssign(w)
      }
      colour.assign(mix(source.rgb, sum.div(mass).mul(vec3(0.76, 0.79, 0.84)), weight))
    })
    // Work in drawing-buffer pixels. Match the WebGL shutter at speed
    // and skip the gather on the car, distant skyline and slow surfaces.
    If(shutter.greaterThan(0.01), () => {
      const blur = velocity.toVar()
      // Same tangent projection as the WebGL shutter. Texture coordinates
      // in this path start at the top of the frame.
      if (!fast)
        If(z.lessThan(25.5), () => {
          for (let i = 0; i < 4; i++) {
            const hub = hubs.element(i),
              rot = spin.element(i)
            const d = view.sub(hub.xyz),
              rr = hub.w.mul(hub.w)
            const size = dot(d, d)
            If(size.lessThan(rr.mul(0.82)), () => {
              const off = dot(d, rot.xyz)
              const radial = size.sub(off.mul(off))
              const k = smoothstep(rr.mul(0.49), rr.mul(0.72).add(0.00001), radial)
                .oneMinus()
                .mul(smoothstep(0.052, 0.112, off.abs()).oneMinus())
              const turn = rot.xyz.cross(d).mul(rot.w)
              const tangent = turn.xy.add(view.xy.mul(turn.z).div(z)).div(projection.xy.mul(z))
              blur.addAssign(tangent.mul(k).mul(vec2(1, -1)))
            })
          }
        })
      const travel = blur.mul(screenSize)
      const distance2 = dot(travel, travel)
      const expose = (pairs, spacing) => {
        const sum = source.rgb.toVar()
        for (let j = 1; j <= pairs; j++) {
          const tap = blur.mul(spacing * j)
          sum.addAssign(source.sample(sample.add(tap)).level(0).rgb)
          sum.addAssign(source.sample(sample.sub(tap)).level(0).rgb)
        }
        const mean = sum.div(1 + 2 * pairs)
        colour.assign(
          fast ? mean : mix(source.rgb, mean, mix(lane.mul(0.25).add(0.75), lane.mul(0.125).add(0.68), road))
        )
      }
      If(distance2.greaterThanEqual(1), () => {
        if (fast) expose(1, 0.37)
        else If(distance2.greaterThan(144), () => expose(6, 0.08)).Else(() => expose(3, 0.149))
      })
    })
    // See film.js. The far plane contains the sky's own solar halo.
    If(
      scatter.w
        .greaterThan(0)
        .and(z.greaterThan(18))
        .and(z.lessThan(near.y.mul(0.96))),
      () => {
        const mu = dot(view.normalize(), scatter.xyz).max(0)
        const square = mu.mul(mu)
        const phase = square.mul(square)
        const path = smoothstep(18, 245, z).mul(smoothstep(0.65, 0.96, z.div(near.y)).oneMinus())
        const air = mix(vec3(0.14, 0.235, 0.38), vec3(0.93, 0.68, 0.41), phase)
        colour.assign(mix(colour, air, scatter.w.mul(path).mul(phase.mul(0.56).add(0.44))))
      }
    )
    return colour
  })()
}

// Use the existing colour attachment for the glare search. A quarter-size
// target feeds a second, wider reconstruction with no new scene submission.
export function develop(c, source, optical) {
  const night = uniform(0).onFrameUpdate(() => optical.night)
  const desert = uniform(0).onFrameUpdate(() => optical.desert)
  const radial = uv().sub(0.5)
  const vignette = dot(radial, radial)
  const luma = vec3(0.24, 0.65, 0.11)
  const hot = Fn(() => {
    const sum = vec3(0).toVar()
    for (let j = 0; j < 8; j++) {
      const a = j * 2.4,
        r = (j * 2.48 + 1) * 0.25
      const point = uv().add(vec2(Math.cos(a) * r, Math.sin(a) * r).div(screenSize))
      const tap = source.sample(point).rgb
      const b = smoothstep(mix(0.73, 0.35, night), 1.25, tap.r.max(tap.g).max(tap.b))
      sum.addAssign(tap.min(5).mul(b))
    }
    return vec4(sum.mul(0.125), 1)
  })()
  const low = rtt(hot, null, null, { resolutionScale: 0.25, depthBuffer: false })
  const spread = Fn(() => {
    const sum = low.rgb.mul(0.28).toVar()
    for (const x of [-3, 3])
      for (const y of [-3, 3]) sum.addAssign(low.sample(uv().add(vec2(x, y).div(screenSize))).rgb.mul(0.18))
    return sum
  })()
  // The workshop keeps its original white balance and exposure.
  const daylight = uniform(0).onFrameUpdate(() => (optical.focusLimit > 0 || optical.night ? 0 : 1))
  const glare = spread.mul(night.mul(0.07).add(0.132).sub(daylight.mul(0.067)))
  const rgb = c
    .add(glare)
    .mul(vignette.mul(-0.84).sub(0.22).mul(vignette).add(1))
    .mul(mix(vec3(1.015, 1.01, 1.037), vec3(0.966, 1, 1.09), desert))
  const x = rgb.max(0).mul(night.mul(0.04).add(1.07).sub(daylight.mul(0.17)))
  const film = x.mul(x.mul(2.51).add(0.055)).div(x.mul(x.mul(2.43).add(0.63)).add(0.16))
  const y = dot(film, luma)
  const colourWeight = float(1.047)
    .sub(night.mul(0.145))
    .sub(daylight.mul(smoothstep(0.49, 0.97, y).mul(0.1).add(0.135)))
  const colour = mix(vec3(y), film, colourWeight)
  const toe = mix(vec3(0.003, 0.005, 0.012), vec3(0.0016, 0.0023, 0.0034), daylight.add(night))
  return colour.add(toe.mul(smoothstep(0.015, 0.14, y).oneMinus())).max(0)
}
