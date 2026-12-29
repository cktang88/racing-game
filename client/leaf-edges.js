// Crossed boughs can collapse into dark needles seen edge-on. Use the
// actual triangle (even on a bent card) and let adjacent boughs show through.
// No per-frame camera updates or extra vertex data on the batched trees.
export function leafEdges(material) {
  material.leafEdges = true
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 leafView;\n' + shader.vertexShader.replace(
      '#include <project_vertex>',
      '#include <project_vertex>\nleafView = mvPosition.xyz;'
    )
    shader.fragmentShader = 'varying vec3 leafView;\n' + shader.fragmentShader.replace(
      '#include <alphatest_fragment>',
      `vec3 face = normalize(cross(dFdx(leafView), dFdy(leafView)));
       diffuseColor.a *= smoothstep(0.13, 0.51, abs(dot(face, normalize(leafView))));
       #include <alphatest_fragment>`
    )
  }
  return material
}
