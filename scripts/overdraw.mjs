// Run only in the isolated benchmark tab, after the real timings. Count
// colour writes *surviving* discard and depth. This cannot measure rejected
// fragments or how many GPU shader invocations the driver schedules.
export async function overdraw(screenshot) {
  const T = await import('three')
  const before = T.Scene.prototype.onBeforeRender
  let captured
  T.Scene.prototype.onBeforeRender = function (renderer, scene, camera, target) {
    before.apply(this, arguments)
    if (captured || !camera.isPerspectiveCamera || !target?.depthTexture) return
    if (target.texture.type !== T.HalfFloatType || target.samples !== 0 || scene.background)
      throw new Error('The overdraw pass needs a single-sample floating-point race target')
    const { width, height } = target
    const gl = renderer.getContext()
    const pixels = new Float32Array(width * height * 4)
    const counts = [0, 0, 0]
    const direct = renderer.renderBufferDirect
    // Start at white, then multiply the existing value in exactly one
    // channel by 0.75 at every write. Keep the real shaders, geometry,
    // draw order, alpha tests, polygon offsets and depth writes intact.
    renderer.setClearColor(0xffffff, 1)
    renderer.renderBufferDirect = function (view, root, geometry, material) {
      if (renderer.getRenderTarget() === target && material.colorWrite) {
        const k = material.transparent ? 2 : material.alphaTest > 0 ? 1 : 0
        counts[k]++
        material.blending = T.CustomBlending
        material.blendEquation = T.AddEquation
        material.blendSrc = T.ZeroFactor
        material.blendDst = T.ConstantColorFactor
        material.blendColor.setRGB(k === 0 ? 0.75 : 1, k === 1 ? 0.75 : 1, k === 2 ? 0.75 : 1)
      }
      return direct.apply(this, arguments)
    }
    const after = scene.onAfterRender
    scene.onAfterRender = function () {
      renderer.renderBufferDirect = direct
      scene.onAfterRender = after
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.FLOAT, pixels)
      if (gl.getError() !== gl.NO_ERROR) throw new Error('Cannot read the overdraw target')
      captured = { width, height, pixels, counts }
      after.apply(this, arguments)
    }
  }
  // The tab closes after this sample. Never run normal measurements with
  // the diagnostic blend state or count its readback as gameplay latency.
  try {
    await window.sample(1)
  } finally {
    T.Scene.prototype.onBeforeRender = before
  }
  if (!captured) throw new Error('No 3D colour pass')
  const { width, height, pixels, counts } = captured
  const size = width * height
  const sums = [0, 0, 0]
  const distribution = new Uint32Array(97)
  const shade = [0x101828, 0x154679, 0x00b3a0, 0xffc34a, 0xff7827, 0xe73342, 0xbf2963, 0xf64cba, 0xfff2fa]
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  const picture = screenshot && ctx.createImageData(width, height)
  let max = 0, clipped = 0
  for (let p = 0; p < size; p++) {
    let total = 0
    for (let k = 0; k < 3; k++) {
      const x = pixels[4 * p + k]
      const n = Math.min(32, Math.round(Math.log(x) / Math.log(0.75)))
      if (!(n >= 0 && Math.abs(x - 0.75 ** n) < 0.01)) throw new Error('Invalid overdraw value ' + x)
      if (n === 32) clipped++
      sums[k] += n
      total += n
    }
    distribution[total]++
    max = Math.max(max, total)
    if (picture) {
      const i = 4 * ((height - 1 - Math.floor(p / width)) * width + p % width)
      const rgb = shade[Math.min(total, shade.length - 1)]
      picture.data[i] = rgb >> 16
      picture.data[i + 1] = (rgb >> 8) & 255
      picture.data[i + 2] = rgb & 255
      picture.data[i + 3] = 255
    }
  }
  if (picture) ctx.putImageData(picture, 0, 0)
  const mean = x => +(x / size).toFixed(3)
  let q95 = 0, count = distribution[0]
  while (count < size * 0.95) count += distribution[++q95]
  return {
    calls: { opaque: counts[0], cutout: counts[1], transparent: counts[2] },
    writes: { opaque: mean(sums[0]), cutout: mean(sums[1]), transparent: mean(sums[2]) },
    mean: mean(sums[0] + sums[1] + sums[2]),
    q95, max, clipped,
    once: mean(distribution[1]),
    upToThree: mean(distribution[1] + distribution[2] + distribution[3]),
    png: picture ? canvas.toDataURL('image/png').split(',')[1] : undefined
  }
}
