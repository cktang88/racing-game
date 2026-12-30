// Keep the compute pipeline out of the initial WebGL bundle. Only select it
// automatically on native desktop adapters with a full attachment budget.
export async function graphics(canvas, choice = new URLSearchParams(location.search).get('gpu')) {
  // The automatic low-core path always uses WebGL. Don't stall its first
  // picture waiting for a high-performance adapter it won't use.
  if (choice === '0' || (choice !== '1' && navigator.hardwareConcurrency < 6) || !navigator.gpu) return null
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
    if (!adapter) return null
    const software =
      adapter.info?.isFallbackAdapter || /swiftshader|llvmpipe/i.test(adapter.info?.description)
    if (
      choice !== '1' &&
      (software || !adapter.features.has('texture-compression-bc') || adapter.limits.maxColorAttachments < 8)
    )
      return null
    const gpu = await Promise.race([import('./webgpu.js'), deadline])
    if (!gpu) return null
    const request = gpu.requestDevice(adapter)
    device = await Promise.race([request, deadline])
    if (!device) {
      request.then(late => late.destroy(), () => {})
      return null
    }
    return await gpu.createGPU(canvas, device)
  } catch (error) {
    console.warn('Using WebGL for this device.', error)
    if (device) {
      device.destroy()
      // Only renderer initialisation can have claimed the canvas.
      if (canvas.replaceWith) canvas.replaceWith(canvas.cloneNode())
    }
    return null
  } finally {
    clearTimeout(timer)
  }
}
