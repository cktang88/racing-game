import { asset } from './assets.js'
import { ITEMS, RACE_ITEMS } from '../shared/items.js'

const path = name => asset('/items/' + name + '.webp')

// Rendered from the in-game 3D assembly by scripts/bake-items.mjs.
export const itemIcon = name =>
  Object.hasOwn(ITEMS, name)
    ? `<img src="${path(name)}" alt="" width="128" height="128" draggable="false">`
    : ''

// Start on the grid. Reuse the decoded image itself so that even a quick
// catch and throw has art on its first frame. Leave the menu path cold.
export function instrumentIcons() {
  const images = new Map()
  function get(name) {
    const cached = images.get(name)
    if (cached && (!cached.complete || cached.naturalWidth)) return cached
    const image = new Image(128, 128)
    image.draggable = false
    image.alt = ''
    if (Object.hasOwn(ITEMS, name)) image.src = path(name)
    images.set(name, image)
    return image
  }
  for (const name of RACE_ITEMS)
    get(name)
      .decode()
      .catch(() => {})
  return get
}
