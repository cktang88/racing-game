// Keep the compute pipeline out of the initial WebGL bundle. Only select it
// automatically on native desktop adapters with a full attachment budget.
export async function graphics(canvas, choice = new URLSearchParams(location.search).get('gpu')) {
  // The automatic low-core path always uses WebGL. Don't stall its first
  // picture waiting for a high-performance adapter it won't use.
  if (choice === '0' || (choice !== '1' && navigator.hardwareConcurrency < 6) || !navigator.gpu) return null
  try {
    // A driver may never answer. Fall back before the online grid starts,
    // while the canvas is still unclaimed. A late answer cannot switch it.
    let timer
    const adapter = await Promise.race([
      navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }),
      new Promise(resolve => {
        timer = setTimeout(() => resolve(null), 4000)
      })
    ]).finally(() => clearTimeout(timer))
    if (!adapter) return null
    const software =
      adapter.info?.isFallbackAdapter || /swiftshader|llvmpipe/i.test(adapter.info?.description)
    if (
      choice !== '1' &&
      (software || !adapter.features.has('texture-compression-bc') || adapter.limits.maxColorAttachments < 8)
    )
      return null
    const { createGPU } = await import('./webgpu.js')
    return await createGPU(canvas)
  } catch (error) {
    console.warn('Using WebGL for this device.', error)
    // A canvas can only acquire a single rendering context type.
    if (canvas.replaceWith) canvas.replaceWith(canvas.cloneNode())
    return null
  }
}
