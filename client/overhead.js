import { DoubleSide, MeshBasicMaterial } from 'three'

// A steel strand projects to less than a third of a pixel at 80 m.
// Rasterise the space around it and integrate the actual 50 mm core
// inside each pixel. The two edges of the strip are always transparent.
export function spanWire(mesh, a, b) {
  let prev
  for (let i = 0; i <= 8; i++) {
    const t = i / 8
    const x = a[0] + (b[0] - a[0]) * t
    const y = a[1] + (b[1] - a[1]) * t - 6 * t * (1 - t)
    const z = a[2] + (b[2] - a[2]) * t
    const pair = [-0.68, 0.68].map(h => mesh.vertex([x, y + h, z], 0xffffff, 1, h, t))
    if (prev) mesh.join(prev, pair)
    prev = pair
  }
}

export function wireMaterial() {
  const mat = new MeshBasicMaterial({
    color: 0x493a33,
    depthWrite: false,
    transparent: true,
    side: DoubleSide,
    forceSinglePass: true
  })
  mat.name = 'Telegraph wire'
  mat.customProgramCacheKey = () => 'steel-strand'
  mat.onBeforeCompile = shader => {
    shader.vertexShader =
      'varying float rise;\n' +
      shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nrise = uv.x;')
    shader.fragmentShader =
      `varying float rise;
       float integratedTent(float x) {
         float t = clamp(x,-1.,1.);
         return .5+t*(1.-.5*abs(t));
       }
      ` +
      shader.fragmentShader.replace(
        '#include <alphamap_fragment>',
        `
        float density = 1. / max(1e-5, length(vec2(dFdx(rise), dFdy(rise))));
        diffuseColor.a *= integratedTent((rise+.025)*density)-integratedTent((rise-.025)*density);`
      )
  }
  return mat
}
