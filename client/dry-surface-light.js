// Keep Three's light loop, shadow comparisons, normal maps and wear.
// Rough dielectrics can use the fast correlated Smith visibility term
// and a single Schlick Fresnel weight for the direct GGX highlight.
const direct = `
  #include <lights_physical_pars_fragment>
  #undef RE_Direct
  #define RE_Direct drySurfaceSun
  void drySurfaceSun(const in IncidentLight light, const in vec3 pos, const in vec3 N,
      const in vec3 V, const in vec3 coatN, const in PhysicalMaterial m, inout ReflectedLight target) {
    vec3 H = normalize(light.direction + V);
    float NoL = saturate(dot(N, light.direction));
    float NoV = saturate(dot(N, V));
    float NoH = saturate(dot(N, H));
    float grazing = 1. - saturate(dot(light.direction, H));
    float fresnel = pow4(grazing) * grazing;
    float a = m.roughness * m.roughness;
    float k = a * a;
    float d = 1. - NoH * NoH * (1. - k);
    float visibility = mix(2. * NoL * NoV, NoL + NoV, a);
    float specular = 0.5 * k / max(0.00001, d * d * visibility);
    vec3 energy = light.color * RECIPROCAL_PI * NoL;
    target.directSpecular += energy * specular * mix(m.specularColorBlended, vec3(1.), fresnel);
    target.directDiffuse += energy * m.diffuseContribution * (0.96 - 0.96 * fresnel);
  }
`

// As roughness approaches one, both environment samples converge on
// the normal. Share the diffuse sample and reserve 4% for reflection.
const indirect = `
  #ifdef USE_ENVMAP
    vec3 groundLight = getIBLIrradiance(geometryNormal);
    irradiance += groundLight;
    radiance += groundLight * RECIPROCAL_PI;
  #endif
  reflectedLight.indirectDiffuse = irradiance * BRDF_Lambert(material.diffuseContribution) * 0.96;
  reflectedLight.indirectSpecular = radiance * material.specularColorBlended;
`

// The last probe mip is a broad diffuse lobe. On plain Lambert surfaces
// it depends only on the mesh normal. Interpolate it across the pavement
// and walls, leaving the sun, shadows and texture detail per pixel.
function vertexProbe(shader) {
  if (!shader.envMapPMREM) return
  const varying = `
    varying vec3 vProbeFront;
    #ifdef DOUBLE_SIDED
      varying vec3 vProbeBack;
    #endif
  `
  shader.vertexShader =
    varying + '#include <envmap_common_pars_fragment>\n' +
    shader.vertexShader.replace('#include <normal_vertex>', `
      #include <normal_vertex>
      vec3 nProbe = envMapRotation * (vNormal * mat3(viewMatrix));
      vProbeFront = textureLod(envMap, nProbe, ${shader.envMapMaxLod}.0).rgb * (PI * envMapIntensity);
      #ifdef DOUBLE_SIDED
        vProbeBack = textureLod(envMap, -nProbe, ${shader.envMapMaxLod}.0).rgb * (PI * envMapIntensity);
      #endif
    `)
  shader.fragmentShader = varying + shader.fragmentShader.replace('#include <lights_fragment_maps>', `
    #ifdef DOUBLE_SIDED
      irradiance += gl_FrontFacing ? vProbeFront : vProbeBack;
    #else
      irradiance += vProbeFront;
    #endif
  `)
}

export function drySurfaceLight(m, software = false) {
  if (!m.map || m.transparent || m.alphaTest || m.lightMap || m.emissiveMap) return false
  if (m.isMeshLambertMaterial) {
    if (m.normalMap || m.bumpMap || m.flatShading || m.envMap || m.alphaMap || m.alphaHash) return false
    m.defines ??= {}
  } else {
    if (software || !m.isMeshStandardMaterial || !m.normalMap) return false
    if (m.metalness > 0.13 || m.roughness < 0.65 || m.metalnessMap) return false
    if (m.isMeshPhysicalMaterial && (!m.wearMap || m.clearcoat)) return false
  }
  const compile = m.onBeforeCompile
  const key = m.customProgramCacheKey()
  m.customProgramCacheKey = () => key
  m.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer)
    if (!this.defines.FAST_DRY_LIGHT) return
    if (this.isMeshLambertMaterial) return vertexProbe(shader)
    shader.fragmentShader = '#undef USE_DIFFUSE_ROUGHNESS\n' + shader.fragmentShader
      .replace('#include <lights_physical_pars_fragment>', direct)
      .replace('#include <lights_fragment_maps>', indirect)
      .replace('#include <lights_fragment_end>', '')
  }
  return true
}
