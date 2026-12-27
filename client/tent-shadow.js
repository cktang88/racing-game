// Filter a 3x3 tent at sub-texel precision. At fractional offset t the
// weights along one axis are [1-t, 2-t, 1+t, t]. Pair adjacent weights
// and use hardware bilinear comparison to evaluate a full 4x4 footprint
// with four lookups. The pattern stays fixed on the moving ground shadow.
const shadow = `
  #include <shadowmap_pars_fragment>
  #if defined(USE_SHADOWMAP) && defined(SHADOWMAP_TYPE_PCF)
    float roadVisibility(sampler2DShadow map, vec2 size, float intensity,
        float bias, float radius, vec4 shadowPos) {
      vec3 p = shadowPos.xyz / shadowPos.w;
      #ifdef USE_REVERSED_DEPTH_BUFFER
        p.z -= bias;
      #else
        p.z += bias;
      #endif
      vec2 edge = abs(p.xy - .5);
      float distanceToBorder = .5-max(edge.x,edge.y);
      if(distanceToBorder<=0. || p.z>1.)return 1.;
      vec2 q = p.xy*size - .5;
      vec2 origin = floor(q) + .5;
      vec2 t = fract(q);
      vec2 a = 3.-2.*t;
      vec2 b = 1.+2.*t;
      vec2 lo = (origin + (t-1.)/a)/size;
      vec2 hi = (origin + 1.+t/b)/size;
      float v = a.x*a.y*texture(map,vec3(lo,p.z))
              + b.x*a.y*texture(map,vec3(hi.x,lo.y,p.z))
              + a.x*b.y*texture(map,vec3(lo.x,hi.y,p.z))
              + b.x*b.y*texture(map,vec3(hi,p.z));
      return mix(1.,v*.0625,intensity*smoothstep(0.,.083,distanceToBorder));
    }
    #define getShadow roadVisibility
  #endif
`
const installed = new WeakSet()

// Apply only to materials that receive the sun map. Chain the existing
// paint and glass shaders and retain their individual program keys.
export function filterShadow(m) {
  if (!m || installed.has(m) || (!m.isMeshStandardMaterial && !m.isMeshLambertMaterial)) return
  installed.add(m)
  const compile = m.onBeforeCompile
  const key = m.customProgramCacheKey() + '/tent'
  m.customProgramCacheKey = () => key
  m.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer)
    shader.fragmentShader = shader.fragmentShader.replace('#include <shadowmap_pars_fragment>', shadow)
  }
}
