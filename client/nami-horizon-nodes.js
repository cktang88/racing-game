import { cameraPosition, float, mix, smoothstep, texture, vec2, vec3 } from 'three/tsl'
import { NAMI_LENS } from './nami-horizon.js'

export function bayNodes(pano, d, time) {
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
  const ripple = vec2(sea.mul(0.43), q.dot(vec2(0.142, 0.064)))
    .add(time.mul(0.86))
    .sin()
  const swell = ripple.yx.mul(3.4).add(q.mul(0.077)).add(time.mul(1.58)).sin().add(ripple)
  const drift = swell.mul(smoothstep(0, 96, h.negate()))
  const edge = row
    .add(sea)
    .add(drift.y.mul(0.42))
    .clamp(0.5, water + buildings - guard)
  const shore = vec2(angle(q).add(drift.x.mul(0.00029)), edge.div(total))
  const town = texture(pano, shore).level(0)
  return mix(far, town.rgb, town.a)
}
