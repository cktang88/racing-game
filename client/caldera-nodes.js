import {
  float,
  materialColor,
  mix,
  output,
  positionWorld,
  cameraPosition,
  smoothstep,
  texture,
  uv,
  vec2,
  vec3,
  vec4
} from 'three/tsl'
import { CALDERA_SUN } from './daylight.js'

// The same world-space bedding, ground occlusion and view-dependent
// sandstone atmosphere used in caldera-sandstone.js.
export function calderaNodes(material) {
  if (material.basinShadow) {
    const contact = texture(material.aoMap, uv(1)).r
    material.colorNode = materialColor.mul(vec4(mix(vec3(0.23, 0.33, 0.48), vec3(1), contact), 1))
    return
  }
  const rock = positionWorld
  const x = rock.xz.dot(vec2(0.014, -0.012)).add(uv().x)
  const y = rock.xz.dot(vec2(0.041, 0.072)).sin().mul(0.022).add(rock.y.mul(0.0345))
  const grain = texture(material.beds, vec2(x, y))
  material.colorNode = materialColor.mul(vec4(grain.rgb.mul(1.6), 1))
  const ray = rock.sub(cameraPosition)
  const d = ray.length().max(0.01)
  const hot = ray
    .div(d)
    .dot(vec3(...CALDERA_SUN).normalize())
    .max(0)
    .pow(4)
  const dust = smoothstep(4, 78, rock.y).oneMinus()
  const optical = d.mul(float(0.00251).add(dust.mul(0.00129)).add(hot.mul(0.00046)))
  const opacity = optical.mul(optical).negate().exp().oneMinus()
  const air = mix(vec3(0.239, 0.295, 0.398), vec3(0.73, 0.486, 0.278), dust).add(
    hot.mul(vec3(0.52, 0.254, 0.084))
  )
  material.outputNode = vec4(mix(output.rgb, air, opacity), output.a)
}
