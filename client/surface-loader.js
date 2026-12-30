import { DefaultLoadingManager, ImageLoader, Texture, TextureLoader } from 'three'
import { inWorker, readImage } from './paint-source.js'

// Preserve the standard loading manager (including URL modifiers and
// failure accounting) when the renderer has no HTMLImageElement.
export function imageLoader(manager = DefaultLoadingManager) {
  if (!inWorker) return new ImageLoader(manager)
  return {
    manager,
    load(path, ready, _progress, failed) {
      const url = manager.resolveURL(path)
      manager.itemStart(url)
      readImage(url)
        .then(ready, error => {
          failed?.(error)
          manager.itemError(url)
        })
        .finally(() => manager.itemEnd(url))
    }
  }
}

export function surfaceLoader(manager = DefaultLoadingManager) {
  if (!inWorker) return new TextureLoader(manager)
  const images = imageLoader(manager)
  return {
    manager,
    load(path, ready, progress, failed) {
      const map = new Texture()
      images.load(
        path,
        image => {
          map.image = image
          map.needsUpdate = true
          ready?.(map)
        },
        progress,
        failed
      )
      return map
    }
  }
}
