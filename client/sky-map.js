import { imageLoader } from './surface-loader.js'
import { Texture } from 'three'
import { asset } from './assets.js'

// Watch the original key, so a slow compact request still displays the
// bundled sky. One texture remains bound to both rendering paths.
export function skyMap(group, loader, id, path) {
  if (!group.compactSky) return loader.load(path)
  const stream = group.courseStream
  const map = new Texture()
  const images = imageLoader()
  let requested = false
  function show(image) {
    if (group.promoteSky !== promote) return
    map.image = image
    map.needsUpdate = true
    stream.upgrade(map)
    group.userData.sceneryRevision = (group.userData.sceneryRevision || 0) + 1
  }
  // Maximum can finish before the compact image. Ignore late requests
  // after installing the full sky or unloading this circuit.
  function promote() {
    if (requested || group.promoteSky !== promote) return
    requested = true
    images.load(
      asset(path),
      image => {
        show(image)
        group.promoteSky = undefined
      },
      undefined,
      () => {
        requested = false
      }
    )
  }
  group.promoteSky = promote
  stream.watch(map, path)
  images.load(asset('/light/' + id + '-horizon.webp'), show, undefined, promote)
  return map
}
