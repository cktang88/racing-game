import {
  Fn,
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
export function exposure(source, depth, optical) {
  const near = uniform(optical.range)
  const projection = uniform(optical.projection)
  const local = uniform(optical.carFromView)
  const focus = uniform(optical.vanishing)
  const shutter = uniform(0).onFrameUpdate(() => optical.shutter)
  const z = near.x.mul(near.y).div(near.y.add(depth.r.mul(near.x.sub(near.y))))
  const sample = uv()
  const xy = vec2(sample.x, sample.y.oneMinus())
  const view = vec3(xy.mul(projection.xy).add(projection.zw), -1).mul(z)
  const pos = local.mul(vec4(view, 1)).xyz
  const fixed = pos.x
    .abs()
    .lessThan(1.63)
    .and(pos.z.abs().lessThan(2.91))
    .and(pos.y.greaterThan(-0.005))
    .and(pos.y.lessThan(2.53))
  const rivals = uniformArray(optical.rivals)
  let amount = fixed.or(z.greaterThan(96)).select(0, shutter.div(z.max(3.5)).min(0.083))
  for (let i = 0; i < 7; i++) {
    const rival = rivals.element(i)
    const offset = rival.xyz.sub(view).abs()
    const inside = offset.x.lessThan(1.85).and(offset.y.lessThan(1.27)).and(offset.z.lessThan(2.95))
    amount = amount.mul(inside.select(rival.w, 1))
  }
  const velocity = xy.sub(focus).mul(vec2(1, -1)).mul(amount)
  return Fn(() => {
    const sum = source.rgb.toVar()
    for (let j = 1; j <= 4; j++) {
      const tap = velocity.mul(0.116 * j)
      sum.addAssign(source.sample(sample.add(tap)).rgb)
      sum.addAssign(source.sample(sample.sub(tap)).rgb)
    }
    return sum.div(9)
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
  const glare = spread.mul(night.mul(0.154).add(0.132))
  const rgb = c
    .add(glare)
    .mul(vignette.mul(-0.84).sub(0.22).mul(vignette).add(1))
    .mul(mix(vec3(1.015, 1.01, 1.037), vec3(1.06, 0.997, 0.958), desert))
  const x = rgb.max(0).mul(night.mul(0.13).add(1.07))
  const film = x.mul(x.mul(2.51).add(0.055)).div(x.mul(x.mul(2.43).add(0.63)).add(0.16))
  const colour = mix(vec3(dot(film, luma)), film, 1.047)
  return colour
    .add(vec3(0.003, 0.005, 0.012).mul(smoothstep(0.015, 0.14, dot(colour, luma)).oneMinus()))
    .max(0)
}
