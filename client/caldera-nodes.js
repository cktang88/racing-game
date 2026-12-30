import {
  attribute,
  uniform,
  float,
  materialColor,
  materialReference,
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
  if (material.magma) {
    const { flowing } = material.magma
    const offset = uniform(material.emissiveMap.offset)
    const grain = uv()
      .mul(flowing ? vec2(3, 2) : vec2(3, 4))
      .add(offset.mul(flowing ? vec2(-1, 3) : vec2(-2, -1)))
    const fine = texture(material.emissiveMap, grain).rgb
    const shift = fine.rg.sub(vec2(0.41, 0.23)).mul(flowing ? 0.016 : 0.0068)
    const heat = texture(material.emissiveMap, uv().add(offset).add(shift)).rgb
    const intensity = attribute('color', 'vec3')
      .r.mul(flowing ? 0.88 : 0.55)
      .add(flowing ? 0.23 : 0.46)
      .clamp(0.18, 1.19)
    const light = heat.mul(fine.r.mul(0.43).add(0.64)).add(fine.mul(vec3(0.19, 0.071, 0.055)))
    material.colorNode = materialColor
    material.emissiveNode = light
      .mul(intensity)
      .mul(uniform(material.emissive))
      .mul(material.emissiveIntensity)
    return
  }
  if (material.basinShadow) {
    const contact = texture(material.aoMap, uv(1)).r.toVar()
    material.colorNode = materialColor.mul(vec4(mix(vec3(0.23, 0.33, 0.48), vec3(1), contact), 1))
    material.aoNode = contact.sub(1).mul(materialReference('aoMapIntensity', 'float')).add(1)
    return
  }
  if (material.roughnessMap && material.roughnessMap === material.aoMap) {
    const scan = texture(material.aoMap).toVar()
    material.roughnessNode = scan.g.mul(materialReference('roughness', 'float'))
    material.aoNode = scan.r.sub(1).mul(materialReference('aoMapIntensity', 'float')).add(1)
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
  const optical = d.mul(float(0.00231).add(dust.mul(0.00091)).add(hot.mul(0.00056)))
  const opacity = optical.mul(optical).negate().exp().oneMinus()
  const air = mix(vec3(0.197, 0.292, 0.433), vec3(0.446, 0.39, 0.345), dust).add(
    hot.mul(vec3(0.385, 0.21, 0.095))
  )
  material.outputNode = vec4(mix(output.rgb, air, opacity), output.a)
}
