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

export function drySurfaceLight(m) {
  if (!m.isMeshStandardMaterial || !m.map || !m.normalMap || m.transparent || m.alphaTest) return false
  if (m.metalness > 0.13 || m.roughness < 0.65 || m.metalnessMap || m.lightMap || m.emissiveMap) return false
  if (m.isMeshPhysicalMaterial && (!m.wearMap || m.clearcoat)) return false
  const compile = m.onBeforeCompile
  const key = m.customProgramCacheKey()
  m.customProgramCacheKey = () => key
  m.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer)
    if (!this.defines.FAST_DRY_LIGHT) return
    shader.fragmentShader = '#undef USE_DIFFUSE_ROUGHNESS\n' + shader.fragmentShader
      .replace('#include <lights_physical_pars_fragment>', direct)
      .replace('#include <lights_fragment_maps>', indirect)
      .replace('#include <lights_fragment_end>', '')
  }
  return true
}
