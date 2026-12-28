// Run with a directory holding 1K Poly Haven JPEGs, named
// <asset>_Diffuse.jpg, <asset>_arm.jpg and <asset>_nor_gl.jpg.
// Convert the source survey patches to the game's mip base resolution.
import { mkdir } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { scans, scanPath } from '../client/districts.js'
const source = process.argv[2]
if (!source) throw new Error('Pass the original texture directory')
await mkdir('public/road/sections', { recursive: true })
for (const [name, key] of Object.entries(scans)) {
  for (const [suffix, component, size, quality] of [
    ['diff', 'Diffuse', 512, 87],
    ['orm', 'arm', 384, 90],
    ['normal', 'nor_gl', 512, 92]
  ]) {
    execFileSync('magick', [
      join(source, key + '_' + component + '.jpg'),
      '-strip',
      '-resize',
      size + 'x' + size,
      '-quality',
      String(quality),
      'public' + scanPath(name, suffix)
    ])
  }
  console.log(name, key)
}
