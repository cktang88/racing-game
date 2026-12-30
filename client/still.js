import {
  LinearSRGBColorSpace,
  Mesh,
  MeshBasicMaterial,
  OrthographicCamera,
  PlaneGeometry,
  WebGLRenderTarget
} from 'three'

// Centres of a rotated four-sample grid, then its reflection. Every
// complete set has zero mean and keeps the photographed car in place.
const taps = [
  [-1, -3],
  [1, 3],
  [-3, 1],
  [3, -1],
  [-1, 3],
  [1, -3],
  [-3, -1],
  [3, 1]
]
export function exposeStill(camera, index, w, h, draw) {
  const [x, y] = taps[index]
  const p = camera.projectionMatrix.elements
  const left = p[8],
    top = p[9]
  // The view offset already accounts for the space taken by the editor.
  // Move the image by less than half a drawing-buffer pixel per exposure.
  p[8] = left + x / (4 * w)
  p[9] = top + y / (4 * h)
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
  try {
    draw()
  } finally {
    p[8] = left
    p[9] = top
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
  }
}

// Both renderers can blend the developed frame in a small RGBA8 buffer.
// The display transform has already been applied, including on WebGPU.
// Only idle, stationary cameras need this pair of colour attachments.
function accumulate(renderer) {
  const canvas = renderer.domElement
  const target = () => new WebGLRenderTarget(canvas.width, canvas.height, { depthBuffer: false })
  const current = target(),
    sum = target()
  const lens = new OrthographicCamera(-1, 1, 1, -1, 0, 2)
  const plane = new PlaneGeometry(2, 2)
  const copy = tex =>
    new Mesh(
      plane,
      new MeshBasicMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        depthTest: false,
        toneMapped: false
      })
    )
  const layer = copy(current.texture),
    screen = copy(sum.texture)
  function show() {
    const space = renderer.outputColorSpace
    renderer.setRenderTarget(null)
    try {
      renderer.outputColorSpace = LinearSRGBColorSpace
      renderer.render(screen, lens)
    } finally {
      renderer.outputColorSpace = space
    }
  }
  function blend(weight, draw) {
    current.setSize(canvas.width, canvas.height)
    sum.setSize(canvas.width, canvas.height)
    const clear = renderer.autoClear
    const shadows = renderer.shadowMap.autoUpdate
    try {
      renderer.shadowMap.autoUpdate = false
      draw(current)
      layer.material.opacity = weight
      renderer.setRenderTarget(sum)
      renderer.autoClear = weight === 1
      renderer.render(layer, lens)
    } finally {
      renderer.autoClear = clear
      renderer.shadowMap.autoUpdate = shadows
      renderer.setRenderTarget(null)
    }
    show()
  }
  function dispose() {
    current.dispose()
    sum.dispose()
    plane.dispose()
    layer.material.dispose()
    screen.material.dispose()
  }
  return { blend, show, dispose }
}
export function stillPlate(renderer, software, create = accumulate) {
  const scene = renderer.domElement
  let layers,
    position = 0,
    quiet = 0,
    total = 0,
    done
  function exportShot(canvas) {
    if (!done) return
    const send = done
    done = null
    try {
      if (canvas.convertToBlob) canvas.convertToBlob({ type: 'image/png' }).then(send, () => send(null))
      else canvas.toBlob(send, 'image/png')
    } catch {
      send(null)
    }
  }
  function reset(leave = false) {
    position = quiet = total = 0
    if (!leave) return
    done?.(null)
    done = null
    layers?.dispose()
    layers = null
  }
  function request() {
    done?.(null)
    return new Promise(resolve => {
      done = resolve
      if (position && position === total) {
        layers.show()
        exportShot(scene)
      }
    })
  }
  function step(dt, quality, camera, draw) {
    if (total && position === total) return
    if (!done && (software || quality === 'speed')) return
    quiet += dt
    if (!done && quiet < 0.22) return
    layers ??= create(renderer)
    if (!position) total = quality === 'ultra' ? 8 : 4
    exposeStill(camera, position, scene.width, scene.height, () => {
      layers.blend(1 / (position + 1), draw)
    })
    if (++position === total) exportShot(scene)
    return true
  }
  // Wait through the quiet interval and the final exposure before the
  // page reduces its polling rate. A requested photograph always wins.
  function settled(quality) {
    return !done && (software || quality === 'speed' || (total > 0 && position === total))
  }
  return { reset, step, request, settled }
}
