import * as T from 'three'
import { CALDERA_SUN } from './daylight.js'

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
      float optical = d * (.00251+.00129*dust+.00046*hot);
      float veil = 1.-exp(-optical*optical);
      vec3 air = mix(vec3(.239,.295,.398),vec3(.73,.486,.278),dust);
      air += hot*vec3(.52,.254,.084);
      outgoingLight = mix(outgoingLight,air,veil);
      #include <opaque_fragment>
      `
        )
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
  }
}
