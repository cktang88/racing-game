// Offline only. Keep sharp highlights in the downsample and let alpha
// weight the cutout edges of the Nami skyline in linear light.
import { execFileSync } from 'node:child_process'
import { statSync } from 'node:fs'

const skies = { lido: 'lido/sky', nami: 'nami', caldera: 'caldera' }
for (const [id, path] of Object.entries(skies)) {
  const dest = 'public/light/' + id + '-horizon.webp'
  execFileSync('magick', [
    'public/' + path + '.webp',
    '-colorspace',
    'RGB',
    '-filter',
    'Lanczos',
    '-resize',
    '50%',
    '-colorspace',
    'sRGB',
    '-quality',
    '95',
    dest
  ])
  console.log(id, statSync(dest).size)
}
