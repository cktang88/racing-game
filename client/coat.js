import {
  Fn,
  diffuseColor,
  float,
  fwidth,
  materialReference,
  mix,
  normalView,
  output,
  positionViewDirection,
  positionWorld,
  reflectVector,
  smoothstep,
  vec2,
  vec3,
  vec4
} from 'three/tsl'

// Project low highlights into the same world space and pitch as the
// WebGL finish in car-finish.js. At a distance the two narrow bright
// strips converge, so integrate their profile over a screen pixel.
export function finishReflection(glass) {
  const intensity = materialReference('skyStrength', 'float')
  return Fn(() => {
    const ray = reflectVector
    const edge = normalView.dot(positionViewDirection).clamp().oneMinus()
    const fresnel = edge.mul(edge).mul(edge)
    const height = ray.y.add(ray.x.mul(ray.z).mul(0.04))
    const strip = positionWorld.xz.add(ray.xz.mul(8.4)).dot(vec2(0.074, 0.047))
    const light = smoothstep(0.21, 0.342, strip.add(0.28).fract().sub(0.5).abs()).oneMinus()
    const w = fwidth(height).mul(0.51).min(0.174)
    const horizon = smoothstep(float(-0.017).sub(w), w.add(0.036), height).mul(
      smoothstep(float(0.074).sub(w), w.add(0.229), height).oneMinus()
    )
    const rim = smoothstep(0.007, w.add(0.028), height.sub(0.073).abs())
      .oneMinus()
      .mul(0.034)
      .div(w.add(0.034))
    const sky = smoothstep(0.13, 0.42, height).mul(smoothstep(0.53, 0.942, height).oneMinus())
    const clouds = smoothstep(-0.6, 0.74, ray.x.sub(ray.z)).mul(0.52).add(0.48)
    const daylight = output.rgb.length().mul(1.54).clamp(0.34, 1)
    const line = vec3(0.52, 0.61, 0.72)
      .mul(rim.mul(0.75).add(horizon.mul(0.61)))
      .mul(light.mul(0.89).add(0.29))
    const glint = line.add(vec3(0.061, 0.116, 0.186).mul(sky).mul(clouds))
    const incident = glint.mul(intensity).mul(fresnel.mul(1.39).add(0.29)).mul(daylight)
    if (glass) {
      const film = smoothstep(0.008, 0.842, ray.y)
        .mul(fresnel.mul(0.182).add(0.011))
        .mul(vec3(0.48, 0.76, 1))
      return vec4(output.rgb.add(incident).add(film), mix(output.a, 0.995, fresnel))
    }
    const dye = diffuseColor.rgb.div(diffuseColor.g.max(diffuseColor.r).max(diffuseColor.b).max(0.1))
    return vec4(output.rgb.mul(mix(vec3(0.631), vec3(1.052), dye)).add(incident), output.a)
  })()
}
