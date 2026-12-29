import { Fn, If, cameraPosition, dFdy, mix, smoothstep, texture, uniform, vec2, vec3 } from 'three/tsl'

// WebGPU counterpart to oceanShader. Keep the texture gradients out of
// the water-only branch so waves can use explicit LOD on grazing rays.
export function oceanNodes(uniforms, sky, d, time, sun, warmth) {
  const { waves, pano, azimuth, rotation, offset, elevation } = uniforms
  const wind = uniform(uniforms.wind.value)
  const sunset = uniforms.sunset.value
  return Fn(() => {
    const pixel = dFdy(d).length().toVar()
    const result = sky.toVar()
    If(d.y.lessThan(-0.002), () => {
      const down = d.y.negate()
      const range = cameraPosition.y.div(down.max(0.002))
      const p = cameraPosition.xz.add(d.xz.mul(range))
      const across = vec2(wind.y.negate(), wind.x)
      const q = vec2(p.dot(wind), p.dot(across))
      const lod = pixel.mul(128).mul(range).div(down.max(0.035).sqrt()).max(1).log2()
      const field = (uv, span) => texture(waves.value, uv.div(span)).level(lod.sub(Math.log2(span)))
      const bed = vec2(p.dot(vec2(0.6, 0.8)), p.dot(vec2(-0.8, 0.6)))
      const curve = bed.yx.mul(vec2(0.018, 0.011)).sin().mul(vec2(31, 53))
      const bank = texture(waves.value, bed.add(curve).div(768)).level(lod.sub(Math.log2(768)).max(1.75))
      const drift = q.add(bank.rg.sub(0.5).mul(16)).add(bank.a.sub(0.5).mul(4.5))
      const swell = field(drift.sub(vec2(4.7, 0.19).mul(time)), 96)
      const sight = vec2(d.xz.dot(wind), d.xz.dot(across))
      const shift = sight.mul(swell.b.sub(0.5)).mul(0.62).div(down.max(0.15))
      const lift = q.add(swell.rg.sub(0.5).mul(1.04)).add(bank.rg.sub(0.5).mul(2.7)).sub(shift)
      const crossing = vec2(lift.dot(vec2(0.8, 0.6)), lift.dot(vec2(-0.6, 0.8)))
      const chop = field(crossing.sub(vec2(2.73, -0.17).mul(time)), 32)
      const ripple = lift.add(chop.rg.sub(0.5).mul(0.47))
      const ruffle = field(ripple.sub(vec2(1.36, -0.14).mul(time)), 8)
      const small = vec2(ripple.dot(vec2(0.8, -0.6)), ripple.dot(vec2(0.6, 0.8)))
      const grain = field(small.add(ruffle.rg.sub(0.5).mul(0.11)).sub(vec2(0.68, 0.04).mul(time)), 2)
      const crossed = vec2(0.8, 0.6).mul(chop.r.sub(0.5)).add(vec2(-0.6, 0.8).mul(chop.g.sub(0.5)))
      const fine = vec2(0.8, -0.6).mul(grain.r.sub(0.5)).add(vec2(0.6, 0.8).mul(grain.g.sub(0.5)))
      const slope = swell.rg.sub(0.5).mul(0.31)
        .add(crossed.mul(0.37)).add(ruffle.rg.sub(0.5).mul(0.34)).add(fine.mul(0.31))
      const tilt = wind.mul(slope.x).add(across.mul(slope.y))
      const normal = vec3(tilt.x, 1, tilt.y).normalize()
      const reflected = d.reflect(normal)
      const mirror = vec2(
        reflected.x.atan(reflected.z.negate()).mul(azimuth.value).add(rotation.value),
        reflected.y.clamp(0.015, 1).asin().mul(elevation.value).add(offset.value)
      )
      const cloud = texture(pano.value, mirror).level(0).rgb
      const rim = normal.dot(d).negate().clamp().oneMinus().pow(5)
      const shelf = smoothstep(0.275, 0.765, bank.b.mul(0.55).add(bank.a.mul(0.29)).add(bank.g.mul(0.16)))
      const deep = sunset ? vec3(0.005, 0.035, 0.075) : vec3(0.005, 0.064, 0.125)
      const shoal = sunset ? vec3(0.01, 0.118, 0.142) : vec3(0.009, 0.246, 0.252)
      const height = swell.b.mul(0.83).add(chop.b.mul(0.17)).add(ruffle.b.sub(0.5).mul(0.16))
      const rib = smoothstep(0.43, 0.66, height).mul(smoothstep(0.67, 0.79, height).oneMinus())
      const shade = rib.mul(0.54).mul(smoothstep(0.04, 0.31, swell.r.negate().add(0.5))).oneMinus()
      const light = swell.b.mul(0.49).add(0.16).add(chop.b.mul(0.53)).add(ruffle.b.mul(0.46)).add(grain.b.mul(0.18))
      const water = mix(deep, shoal, shelf).mul(light).mul(shade)
      const spec = reflected.dot(sun).max(0)
      const spark = spec.pow(45).mul(0.24).add(spec.pow(390).mul(1.05)).add(spec.pow(1750).mul(6.9))
      const reflection = smoothstep(0.04, 0.36, down).mul(0.19).add(0.38).mul(rim).add(0.061)
      const flash = smoothstep(0.71, 0.93, ruffle.r.add(grain.b.sub(0.5).mul(0.21))).mul(smoothstep(0.48, 0.75, chop.b))
      const glint = vec3(0.068, 0.09, 0.105).add(warmth.mul(0.35).mul(spec.pow(3))).mul(flash)
      const surface = mix(water, cloud, reflection).add(warmth.mul(spark)).add(glint)
      const cap = smoothstep(0.754, 0.878, height.add(swell.r.sub(0.5).mul(0.16)))
      const trail = smoothstep(0.64, 0.855, height.sub(swell.r.sub(0.5).mul(0.25)))
      const lace = smoothstep(0.39, 0.66, chop.a.mul(0.37).add(ruffle.a.mul(0.42)).add(grain.a.mul(0.21)))
      const froth = cap.mul(lace.mul(0.71).add(0.06)).add(trail.mul(lace.mul(0.17).add(0.013)))
      const foam = mix(surface, vec3(0.76, 0.9, 0.99), froth)
      const haze = smoothstep(96, 980, range).mul(0.6)
      const mist = sunset ? vec3(0.25, 0.21, 0.26) : vec3(0.23, 0.335, 0.4)
      const blend = sunset ? smoothstep(0.002, 0.024, down) : smoothstep(0.012, 0.085, down)
      result.assign(mix(sky, mix(foam, mist, haze), blend))
    })
    return result
  })()
}
