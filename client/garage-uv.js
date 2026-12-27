import * as T from 'three'

// One chart per box face, tube surface or unwrapped annular surface.
// Both the light baker and the runtime use the same deterministic layout.
export const size = 2048
export function charts() {
  const list = []
  function map(geometry, w, h, d, walls = false) {
    const uv = geometry.attributes.uv
    const packed = new T.BufferAttribute(new Uint16Array(uv.count * 2), 2, true)
    geometry.setAttribute('uv2', packed)
    const resolution = walls ? 27 : 19
    const add = (a, b, begin = 0, end = uv.count) => {
      list.push({
        uv,
        packed,
        begin,
        end,
        w: Math.max(2, Math.ceil(a * resolution)),
        h: Math.max(2, Math.ceil(b * resolution))
      })
    }
    if (geometry.type === 'BoxGeometry') {
      for (const [i, [u, v]] of [
        [d, h],
        [d, h],
        [w, d],
        [w, d],
        [w, h],
        [w, h]
      ].entries())
        add(u, v, 4 * i, 4 * i + 4)
    } else if (geometry.type === 'CylinderGeometry') {
      const n = geometry.parameters.radialSegments
      const band = (n + 1) * 2
      const top = band + n * 2 + 1
      add(Math.PI * w, h, 0, band)
      add(w, w, band, top)
      add(w, w, top)
    } else if (geometry.type === 'TorusGeometry') {
      const { radius, tube } = geometry.parameters
      add(2 * Math.PI * radius, 2 * Math.PI * tube)
    } else add(w, h)
  }
  function pack() {
    list.sort((a, b) => b.h - a.h || b.w - a.w)
    let x = 0,
      y = 0,
      step = 0
    const margin = 3
    for (const { begin, end, uv, packed, w, h } of list) {
      if (x + w + 2 * margin > size) {
        x = 0
        y += step
        step = 0
      }
      if (y + h + margin * 2 > size) throw new Error('Workshop atlas full at ' + y)
      for (let i = begin; i < end; i++) {
        packed.setXY(
          i,
          (x + margin + 0.5 + uv.getX(i) * (w - 1)) / size,
          (y + margin + 0.5 + uv.getY(i) * (h - 1)) / size
        )
      }
      step = Math.max(step, h + margin * 2)
      x += w + margin * 2
    }
    return { count: list.length, height: y + step }
  }
  return { map, pack }
}

export function lightSurface(m, atlas) {
  m.bayLighting = atlas
  const before = m.onBeforeCompile
  const key = m.customProgramCacheKey()
  m.customProgramCacheKey = () => key + '/baylight'
  m.onBeforeCompile = function (shader, renderer) {
    before.call(this, shader, renderer)
    shader.uniforms.bayLighting = { value: atlas }
    shader.vertexShader =
      'attribute vec2 uv2; varying vec2 vBayUV;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvBayUV=uv2;')
    shader.fragmentShader =
      'uniform sampler2D bayLighting; varying vec2 vBayUV;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
      #include <map_fragment>
      vec4 bayTexel=texture2D(bayLighting,vBayUV);
      diffuseColor.rgb*=mix(vec3(1.),bayTexel.rgb*2.25,bayTexel.a);`
      )
  }
}
