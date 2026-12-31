// Keep the compute pipeline out of the initial WebGL bundle. Only select it
// automatically on native desktop adapters with a full attachment budget.
export async function graphics(canvas, choice = new URLSearchParams(location.search).get('gpu'), note = () => {}) {
  // Tell the player why this device draws with WebGL. Null means WebGL.
  const webgl = reason => {
    note(reason)
    return null
  }
  // The automatic low-core path always uses WebGL. Don't stall its first
  // picture waiting for a high-performance adapter it won't use.
  if (choice === '0') return webgl('WebGL was requested')
  if (!navigator.gpu) return webgl('This browser has no WebGPU')
  if (choice !== '1' && navigator.hardwareConcurrency < 6) return webgl('Fewer than 6 processor cores reported')
  let timer, device
  try {
    // Keep the canvas unclaimed through all three waits. A missing module
    // or a silent device request should not hold up the online grid either.
    const deadline = new Promise(resolve => {
      timer = setTimeout(() => resolve(null), 4000)
    })
    const adapter = await Promise.race([
      navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }),
      deadline
    ])
    if (!adapter) return webgl('The browser offered no WebGPU device')
    const software =
      adapter.info?.isFallbackAdapter || /swiftshader|llvmpipe/i.test(adapter.info?.description)
    if (choice !== '1') {
      if (software) return webgl('WebGPU runs without graphics hardware here')
      if (!adapter.features.has('texture-compression-bc') || adapter.limits.maxColorAttachments < 8)
        return webgl('This GPU lacks desktop WebGPU features')
    }
    const gpu = await Promise.race([import('./webgpu.js'), deadline])
    if (!gpu) return webgl('WebGPU took too long to start')
    const request = gpu.requestDevice(adapter)
    device = await Promise.race([request, deadline])
    if (!device) {
      request.then(late => late.destroy(), () => {})
      return webgl('WebGPU took too long to start')
    }
    const { description, vendor, architecture } = adapter.info ?? {}
    return Object.assign(await gpu.createGPU(canvas, device), {
      name: description || [vendor, architecture].filter(Boolean).join(' ')
    })
  } catch (error) {
    console.warn('Using WebGL for this device.', error)
    if (device) {
      device.destroy()
      // Only renderer initialisation can have claimed the canvas.
      if (canvas.replaceWith) canvas.replaceWith(canvas.cloneNode())
    }
    return webgl('WebGPU failed to start')
  } finally {
    clearTimeout(timer)
  }
}
