// An OffscreenCanvas has the same upload orientation and alpha rules as
// an HTML canvas, including when a scan doubles as the source for a decal.
export const inWorker =
  typeof DedicatedWorkerGlobalScope !== 'undefined' && globalThis instanceof DedicatedWorkerGlobalScope

export function paintCanvas() {
  return inWorker ? new OffscreenCanvas(1, 1) : document.createElement('canvas')
}

// WebGPU can copy a decoded bitmap straight into a texture. Safari is slow
// to copy from a canvas (WebKit bug 294602). WebGL ignores the vertical flip
// for bitmaps, so it keeps the canvas, which adopts the pixels uncopied.
let direct = false
export function directImages(enabled) {
  direct = enabled
}

export async function readImage(url) {
  if (!inWorker) {
    const image = new Image()
    image.src = url
    await image.decode()
    return image
  }
  let blob
  // A starter image is already downloaded and may not be fetched again
  // through connect-src. Decode its WebP bytes directly.
  if (url.startsWith('data:image/webp;base64,')) {
    const text = url.slice(url.indexOf(',') + 1)
    const bytes = Uint8Array.fromBase64
      ? Uint8Array.fromBase64(text)
      : Uint8Array.from(atob(text), c => c.charCodeAt(0))
    blob = new Blob([bytes], { type: 'image/webp' })
  } else {
    const response = await fetch(url)
    if (!response.ok) throw new Error('Missing image ' + url)
    blob = await response.blob()
  }
  const image = await createImageBitmap(blob)
  if (direct) return image
  const canvas = new OffscreenCanvas(image.width, image.height)
  const surface = canvas.getContext('bitmaprenderer')
  if (surface) surface.transferFromImageBitmap(image)
  else {
    canvas.getContext('2d').drawImage(image, 0, 0)
    image.close()
  }
  return canvas
}

export async function webpPortrait(canvas) {
  if (!inWorker) return canvas.toDataURL('image/webp', 0.91)
  const picture = await canvas.convertToBlob({ type: 'image/webp', quality: 0.91 })
  return new FileReaderSync().readAsDataURL(picture)
}
