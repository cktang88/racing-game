import * as T from 'three'
import { CALDERA_SUN } from './daylight.js'

// Keep Three's indirect lighting calculation. Reuse the red channel
// when the packed scan or basin tint has already fetched the same UV.
function reuseOcclusion(shader, sample) {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <aomap_fragment>',
    T.ShaderChunk.aomap_fragment.replace('texture2D( aoMap, vAoMapUv ).r', sample)
  )
}

// The default fog is a single colour. High, clear summits see blue sky
// while the dust-filled valley floor scatters more light near the sun.
// Keep both functions in sync with caldera-nodes.js.
export function sandstone(material, beds) {
  material.beds = beds
  material.fog = false
  material.customProgramCacheKey = () => 'caldera-beds'
  material.onBeforeCompile = shader => {
    shader.uniforms.beds = { value: beds }
    shader.uniforms.cliffSun = { value: new T.Vector3().fromArray(CALDERA_SUN).normalize() }
    shader.vertexShader =
      'varying vec3 ledge;\n' +
      shader.vertexShader.replace(
        '#include <displacementmap_vertex>',
        '#include <displacementmap_vertex>\nledge = (modelMatrix * vec4(transformed,1.)).xyz;'
      )
    shader.fragmentShader =
      'varying vec3 ledge; uniform vec3 cliffSun; uniform sampler2D beds;\n' +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
      #include <map_fragment>
      vec2 axis = vec2(dot(ledge.xz,vec2(.014,-.012)), dot(ledge.xz,vec2(.041,.072)));
      vec4 grain = texture2D(beds, vec2(vMapUv.x+axis.x, ledge.y*.0345+.022*sin(axis.y)));
      diffuseColor.rgb *= 1.6 * grain.rgb;
      `
        )
        .replace(
          '#include <opaque_fragment>',
          `
      vec3 ray = ledge - cameraPosition;
      float d = max(length(ray),.01);
      float hot = pow(max(dot(ray/d,cliffSun),0.),4.);
      float dust = 1.-smoothstep(4.,78.,ledge.y);
      float optical = d * (.00231+.00091*dust+.00056*hot);
      float veil = 1.-exp(-optical*optical);
      vec3 air = mix(vec3(.197,.292,.433),vec3(.446,.39,.345),dust);
      air += hot*vec3(.385,.21,.095);
      outgoingLight = mix(outgoingLight,air,veil);
      #include <opaque_fragment>
      `
        )
    if (material.roughnessMap && material.roughnessMap === material.aoMap)
      reuseOcclusion(shader, 'texelRoughness.r')
  }
}

export function basinShadow(material) {
  material.basinShadow = true
  material.customProgramCacheKey = () => 'basin-shadow'
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `
      #include <map_fragment>
      float contact = texture2D(aoMap,vAoMapUv).r;
      diffuseColor.rgb *= mix(vec3(.23,.33,.48),vec3(1.),contact);
      `
    )
    reuseOcclusion(shader, 'contact')
  }
}

// Two moving spatial scales keep the crust coherent while hotter cracks
// open and close. The fine layer also distorts the larger cooling plates.
// UV x is constant across a vertical chute. Positive y runs up the slope.
export function hotCrust(material, flowing) {
  material.magma = { flowing }
  material.customProgramCacheKey = () => (flowing ? 'caldera-falls' : 'caldera-lake')
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `
    vec2 offset = vEmissiveMapUv - vMapUv;
    vec2 grain = vMapUv * ${flowing ? 'vec2(3.,2.)' : 'vec2(3.,4.)'} +
      offset * ${flowing ? 'vec2(-1.,3.)' : 'vec2(-2.,-1.)'};
    vec3 fine = texture2D(emissiveMap,grain).rgb;
    vec2 shift = (fine.rg-vec2(.41,.23))*${flowing ? '.016' : '.0068'};
    vec3 heat = texture2D(emissiveMap, vEmissiveMapUv+shift).rgb;
    float intensity = clamp(vColor.r * ${flowing ? '.88' : '.55'} + ${flowing ? '.23' : '.46'},.18,1.19);
    // Fine channels retain a red seam as the broad channels cool.
    heat = heat * (.64 + .43 * fine.r) + fine * vec3(.19,.071,.055);
    totalEmissiveRadiance *= heat * intensity;
   `
    )
  }
}
