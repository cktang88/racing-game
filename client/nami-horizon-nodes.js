import { Fn, If, dFdy, cameraPosition, float, mix, smoothstep, texture, vec2, vec3 } from 'three/tsl'
import { NAMI_LENS } from './nami-horizon.js'

export function bayNodes(pano, d, time, waves) {
  const { radius, centerZ, headroom, falloff, zenith, water, buildings, guard, sky } = NAMI_LENS
  const total = sky + water + buildings
  const len = d.xz.length().max(0.0001)
  const ray = d.xz.div(len)
  const p = cameraPosition.xz.sub(vec2(0, centerZ))
  const crossRay = p.dot(vec2(ray.y, ray.x.negate()))
  const distance = float(radius * radius)
    .sub(crossRay.mul(crossRay))
    .max(0)
    .sqrt()
    .sub(ray.dot(p))
  const q = p.add(ray.mul(distance))
  const h = cameraPosition.y.add(d.y.mul(distance).div(len))
  const angle = v =>
    v.x
      .atan(v.y.negate())
      .mul(1 / (Math.PI * 2))
      .add(0.25)
  const above = d.y.clamp(-1, 1).asin()
  const top = above
    .mul(sky / zenith)
    .clamp(0.5, sky - 0.5)
    .add(water + buildings)
    .div(total)
  const back = texture(pano, vec2(angle(d.xz), top)).level(0).rgb
  const far = mix(back, vec3(0.002, 0.004, 0.017), smoothstep(0.5, 1, above))
  const row = h.max(0).mul(buildings / headroom)
  const sea = float(water * falloff).div(float(falloff).sub(h.min(0)))
  const edge = row.add(sea).clamp(0.5, water + buildings - guard)
  const shore = vec2(angle(q), edge.div(total))
  const town = texture(pano, shore).level(0)
  return Fn(() => {
    const pixel = dFdy(d).length().toVar()
    const color = mix(far, town.rgb, town.a).toVar()
    If(h.lessThan(0).and(d.y.lessThan(-0.001)), () => {
      // Match the GLSL projection, including the wave footprint and
      // the second intersection with the illuminated city cylinder.
      const down = d.y.negate()
      const range = cameraPosition.y.div(down)
      const hit = cameraPosition.xz.add(d.xz.mul(range))
      const lod = pixel.mul(128).mul(range).div(down.max(0.035).sqrt()).max(1).log2()
      const field = (uv, span) => texture(waves, uv.div(span)).level(lod.sub(Math.log2(span)))
      const wind = vec2(0.8, 0.6),
        across = vec2(-0.6, 0.8)
      const local = vec2(hit.dot(wind), hit.dot(across))
      const swell = field(local.sub(vec2(3.16, 0.18).mul(time)), 64)
      const bar = hit.add(swell.rg.sub(0.5).mul(1.13))
      const chop = field(bar.sub(vec2(1.54, -0.34).mul(time)), 16)
      const wake = local.add(chop.rg.sub(0.5).mul(0.31))
      const fine = field(wake.sub(vec2(0.73, 0.12).mul(time)), 4)
      const ripple = bar.yx.add(fine.rg.sub(0.5).mul(0.18))
      const grain = field(ripple.sub(vec2(0.43, -0.06).mul(time)), 2)
      const slope = swell.rg.sub(0.5).mul(0.081).add(fine.rg.sub(0.5).mul(0.129))
      const tilt = wind
        .mul(slope.x)
        .add(across.mul(slope.y))
        .add(chop.rg.sub(0.5).mul(0.09))
        .add(grain.gr.sub(0.5).mul(0.147))
      const normal = vec3(tilt.x, 1, tilt.y).normalize()
      const bounce = d.reflect(normal)
      const horizontal = bounce.xz.length().max(0.0001)
      const facing = bounce.xz.div(horizontal)
      const origin = hit.sub(vec2(0, centerZ))
      const lateral = origin.dot(vec2(facing.y, facing.x.negate()))
      const radiusHit = float(radius * radius)
        .sub(lateral.mul(lateral))
        .max(0)
        .sqrt()
        .sub(facing.dot(origin))
      const bank = origin.add(facing.mul(radiusHit))
      const wall = bounce.y
        .mul(radiusHit)
        .mul(buildings / headroom)
        .div(horizontal)
        .add(water)
        .clamp(water, water + buildings - guard)
      const windows = texture(pano, vec2(angle(bank), wall.div(total))).level(0)
      const rim = d.dot(normal).negate().clamp().oneMinus().pow(4)
      const light = swell.b
        .mul(0.55)
        .add(0.06)
        .add(chop.b.mul(0.48))
        .add(fine.b.mul(0.46))
        .add(grain.b.mul(0.42))
      const gleam = smoothstep(
        0.004,
        0.111,
        tilt.dot(ray).add(fine.b.sub(0.5).mul(0.092)).add(chop.r.sub(0.5).mul(0.051))
      )
      const blue = vec3(0.0022, 0.0075, 0.015)
        .mul(light)
        .add(vec3(0.025, 0.05, 0.066).mul(gleam))
      const mirror = mix(back, windows.rgb, windows.a)
      const surface = blue.add(mirror.mul(rim.mul(0.38).add(0.055)))
      const blend = smoothstep(0, 65, h.negate()).mul(smoothstep(280, 810, range).oneMinus())
      color.assign(mix(color, surface, blend))
    })
    return color
  })()
}
