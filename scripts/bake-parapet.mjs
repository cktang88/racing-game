// Assemble the four heritage barrier charts in the same order as barriers.js.
// Source scans and licences are in public/lido and public/caldera.
import { execFileSync } from 'node:child_process'
const w = 1280,
  h = 768
const read = name =>
  execFileSync('convert', ['public/' + name + '.webp', '-resize', '768x768!', '-depth', '8', 'rgb:-'], {
    maxBuffer: 2e6
  })
for (const part of ['diff', 'normal', 'orm']) {
  const pixels = Buffer.alloc(w * h * 3)
  const stone = read('lido/ashlar' + { diff: '', normal: '-normal', orm: '-arm' }[part])
  const timber = read('caldera/timber' + { diff: '', normal: '-n', orm: '-arm' }[part])
  for (let x = 0; x < w; x++)
    for (let y = 0; y < h; y++) {
      const kind = Math.floor(x / 320),
        u = x % 320
      const wall = u < 167,
        cap = u > 256
      const beam = kind === 2 && cap
      const scan = beam ? timber : stone
      const a = (y * (wall ? 2 : 1) + kind * 77) % h,
        b = (u + kind * 157) % h
      const source = (b * h + a) * 3,
        k = (y * w + x) * 3
      const dark = wall ? 0.56 + 0.44 * Math.min(1, u / 110) : cap ? 1 : 0.76
      const tint = [
        [0.96, 0.81, 0.62],
        [0.94, 0.91, 0.87],
        [0.81, 0.75, 0.61],
        [0.86, 0.75, 0.65]
      ][kind]
      for (let i = 0; i < 3; i++) {
        // Swap axes from the survey so joints follow the road. Image Y is down.
        const value = scan[source + i]
        pixels[k + i] =
          part === 'diff'
            ? value * dark * tint[i]
            : part === 'normal' && i < 2
              ? 255 - scan[source + 1 - i]
              : part === 'orm' && i === 2
                ? 0
                : value
      }
    }
  execFileSync(
    'convert',
    [
      '-size',
      w + 'x' + h,
      '-depth',
      '8',
      'rgb:-',
      '-quality',
      '73',
      'public/road/heritage-rail-' + part + '.webp'
    ],
    { input: pixels }
  )
}
