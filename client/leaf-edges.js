import { LIDO_SUN } from './daylight.js'

// The 4 × 4 grove atlas puts branch tips toward the top of each cell.
// Reduce transmission through the compact cypress in the top right.
// The fir atlas on Spire has a separate layout and baked sunset light.
export const leafLight = LIDO_SUN.map(x => x / Math.hypot(...LIDO_SUN))
export const leafTint = [0.3, 0.38, 0.11]

// Crossed boughs can collapse into dark needles seen edge-on. Use the
// actual triangle (even on a bent card) and let adjacent boughs show through.
export function leafEdges(material, grove = true) {
  material.leafEdges = true
  material.grove = grove
  material.customProgramCacheKey = () => grove ? 'grove' : 'fir'
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 leafView;\n' + shader.vertexShader.replace(
      '#include <project_vertex>',
      '#include <project_vertex>\nleafView = mvPosition.xyz;'
    )
    const scatter = grove ? `
       vec3 sunRay = mat3(viewMatrix) * vec3(${leafLight.join(',')});
       float glow = smoothstep(0.52, 1.0, dot(ray, sunRay));
       float tips = smoothstep(0.32, 0.86, fract(vMapUv.y * 4.0));
       float thin = 1.0 - 0.78 * step(0.75, min(vMapUv.x, vMapUv.y));
       diffuseColor.rgb *= 1.0 + vec3(${leafTint.join(',')}) * glow * tips * thin;` : ''
    shader.fragmentShader = 'varying vec3 leafView;\n' + shader.fragmentShader.replace(
      '#include <alphatest_fragment>',
      `vec3 face = normalize(cross(dFdx(leafView), dFdy(leafView)));
       vec3 ray = normalize(leafView);
       diffuseColor.a *= smoothstep(0.13, 0.51, abs(dot(face, ray)));
       #include <alphatest_fragment>
       ${scatter}`
    )
  }
  return material
}
