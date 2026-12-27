import { ITEMS } from '../shared/items.js'

// Rendered from the in-game 3D assembly by scripts/bake-items.mjs.
export const itemIcon = name =>
  Object.hasOwn(ITEMS, name)
    ? `<img src="/items/${name}.webp" alt="" width="128" height="128" draggable="false">`
    : ''
