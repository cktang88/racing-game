// node scripts/bake-paint.mjs. Use Chromium with Noto Sans CJK JP for
// baked port signage. The game itself doesn't need the font installed.
import { chromium } from 'playwright-core'
import { writeFile } from 'node:fs/promises'
import { streetPaintPath } from '../client/street-paint.js'

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium' })
try {
  const page = await browser.newPage()
  for (const id of ['lido', 'caldera', 'nami']) {
    const data = await page.evaluate(stencil, id)
    const bytes = Buffer.from(data, 'base64')
    await writeFile('public' + streetPaintPath(id), bytes)
    console.log(id, bytes.length)
  }
} finally {
  await browser.close()
}

function stencil(id) {
  const canvas = document.createElement('canvas')
  canvas.width = 2048
  canvas.height = 1536
  const c = canvas.getContext('2d', { willReadFrequently: true })
  const sea = id === 'lido',
    salt = id === 'caldera'
  let seed = 80877
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const sand = '#f9bb40',
    coral = '#dc4624',
    pale = '#f7f2de',
    slate = '#202433',
    ocean = '#cfe9ee'
  const azure = sea ? '#026ea3' : salt ? '#137980' : '#6ad2e8'
  const rect = (col, x, y, w, h) => {
    c.fillStyle = col
    c.fillRect(x, y, w, h)
  }
  const line = (col, width, ...pts) => {
    c.beginPath()
    c.strokeStyle = col
    c.lineWidth = width
    for (const p of pts) c.lineTo(...p)
    c.stroke()
  }
  const shape = (col, ...pts) => {
    c.beginPath()
    c.fillStyle = col
    for (const p of pts) c.lineTo(...p)
    c.fill()
  }
  function ring(col, x, y, r, width = 7, from = 0, to = 2 * Math.PI) {
    c.beginPath()
    c.lineWidth = width
    c.strokeStyle = col
    c.arc(x, y, r, from, to)
    c.stroke()
  }
  function text(col, word, x, y, size, w, font = 'Arial') {
    c.font = '900 ' + size + 'px ' + font
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = col
    c.fillText(word, x, y, w)
  }
  function hatch(col, every, w = 24) {
    for (let y = -every; y < 1536; y += every)
      shape(col, [17, y + 132], [125, y + 12], [125, y + 12 + w], [17, y + 132 + w])
  }
  function berth(y) {
    rect(slate, 0, y, 136, 8)
    rect(pale, 8, y + 10, 120, 8)
    rect(slate, 0, y + 17, 136, 8)
    for (const x of [27, 104]) {
      ring(slate, x, y + 47, 11, 8)
      ring(pale, x, y + 47, 6, 5)
    }
  }
  function rail(x) {
    rect(slate, x, 0, 42, 1536)
    rect('#efe8cd', x + 3, 0, 5, 1536)
    rect('#363842', x + 8, 0, 13, 1536)
    rect('#9e8677', x + 22, 0, 8, 1536)
    rect('#fff9ee', x + 30, 0, 9, 1536)
  }
  for (let i = 0; i < 6; i++) {
    c.save()
    c.translate(16 + i * 168, 0)
    c.beginPath()
    c.rect(0, 0, 136, 1536)
    c.clip()
    if (sea) {
      if (i === 0) {
        // Ivory cliff edges and vitreous yellow cats' eyes.
        rect(pale, 24, 0, 13, 1536)
        rect(pale, 70, 0, 37, 1536)
        for (const y of [112, 880]) {
          rect(slate, 35, y - 9, 37, 59)
          rect(sand, 41, y, 24, 40)
        }
      } else if (i === 1) {
        rect(azure, 12, 0, 23, 1536)
        rect(pale, 37, 0, 9, 1536)
        for (let y = 0; y < 1536; y += 192) {
          rect(pale, 37, y, 81, 13)
          rect(pale, 40, y + 62, 26, 8)
          rect(pale, 40, y + 124, 26, 8)
        }
        for (const y of [98, 866]) {
          ring(pale, 94, y, 25, 5)
          line(pale, 7, [93, y - 22], [93, y + 22])
          line(pale, 6, [71, y + 2], [117, y + 2])
        }
      } else if (i === 2) {
        for (const y of [0, 768]) {
          rect(pale, 12, y, 18, 672)
          for (const j of [0, 1, 2]) rect(j === 1 ? pale : coral, 34, y + j * 55, 83, 54)
        }
      } else if (i === 3) {
        rail(15)
        for (let y = 0; y < 1536; y += 384) berth(y)
      } else if (i === 4) {
        // Interlocking lengths of limestone in the piazza.
        rect('#d0b592', 9, 0, 8, 1536)
        rect('#d0b592', 119, 0, 8, 1536)
        for (let y = 0; y < 1536; y += 128) {
          const col = y % 256 ? '#8c7561' : '#e3d2b7'
          line(col, 13, [68, y + 3], [115, y + 62], [68, y + 124], [21, y + 62], [68, y + 3])
          ring(col, 68, y + 62, 16, 7)
        }
      } else rail(51)
    } else if (salt) {
      if (i === 0) {
        rect(sand, 27, 0, 17, 1536)
        rect('#c2711a', 75, 0, 10, 1536)
        for (let y = 0; y < 1536; y += 384) rect(pale, 80, y, 36, 138)
      } else if (i === 1) {
        rect(sand, 9, 0, 12, 1536)
        hatch('#e0a456', 256, 72)
      } else if (i === 2) {
        rail(14)
        rail(86)
        for (let y = 0; y < 1536; y += 256) berth(y)
      } else if (i === 3) {
        rect(azure, 33, 0, 26, 1536)
        for (let y = 0; y < 1536; y += 192) {
          rect(pale, 68, y, 15, 122)
          rect(azure, 62, y, 53, 19)
        }
      } else if (i === 4) {
        // Knobbly impressions from the three metre service tyres.
        for (let y = 0; y < 1536; y += 64) {
          line('#3f2419a1', 19, [4, y], [51, y + 31])
          line('#402215a1', 23, [73, y + 40], [132, y + 16])
        }
      } else {
        rect(sand, 16, 0, 18, 1536)
        for (const y of [0, 768]) rect(sand, 78, y, 34, 364)
      }
    } else {
      if (i === 0) {
        rect(sand, 8, 0, 11, 1536)
        hatch('#f2bb56', 192, 37)
        rect(sand, 118, 0, 9, 1536)
      } else if (i === 1) {
        rail(6)
        rect(pale, 73, 0, 24, 1536)
        for (const y of [70, 838]) rect(coral, 67, y, 63, 205)
      } else if (i === 2) {
        for (const y of [0, 512, 1024]) {
          rect(ocean, 20, y, 38, 188)
          rect(ocean, 66, y, 38, 188)
        }
      } else if (i === 3) {
        rect(ocean, 5, 0, 16, 1536)
        hatch(ocean, 256, 81)
      } else if (i === 4) {
        rect('#df9238', 19, 0, 28, 1536)
        rect('#ffbe59', 62, 0, 9, 1536)
        for (const y of [0, 768]) rect(ocean, 82, y, 33, 183)
      } else {
        for (const y of [0, 768]) rect(ocean, 47, y, 33, 282)
      }
    }
    c.restore()
  }
  function crosswalk(col) {
    // Broken stop line and 18 bars, masked drain in either gutter.
    for (let x = 9; x < 972; x += 55) rect(col, x, 71, 31, 295)
    rect(col, 8, 12, 976, 13)
    for (const x of [8, 343, 679]) rect(col, x, 436, 305, 20)
  }
  for (let i = 0; i < 3; i++) {
    c.save()
    c.translate(1040, 16 + 512 * i)
    c.beginPath()
    c.rect(0, 0, 992, 480)
    c.clip()
    if (sea) {
      if (i === 0) crosswalk('#e8d8b5')
      if (i === 1) {
        // Three rows of road studs on the regatta approach.
        for (const y of [26, 213, 400])
          for (let j = 0; j < 43; j++) {
            rect(slate, 4 + j * 23, y, 12, 26)
            rect(pale, 4 + j * 23, y + 8, 12, 18)
          }
      }
      if (i === 2) {
        for (const x of [174, 818]) {
          c.save()
          c.translate(x, 240)
          c.scale(1, 1.82)
          ring(ocean, 0, 0, 110, 10)
          shape(ocean, [-10, -91], [-89, 26], [-10, 26])
          shape(ocean, [2, -68], [74, 26], [2, 26])
          shape(ocean, [-91, 38], [90, 38], [48, 63], [-40, 63])
          c.restore()
        }
        rect(ocean, 415, 52, 14, 366)
        rect(ocean, 561, 52, 14, 366)
      }
    } else if (salt) {
      if (i === 0) {
        // Wide steel expansion plates, lead-in and three rows of rivets.
        for (const y of [45, 199, 353]) {
          rect('#171823c6', 0, y, 992, 82)
          for (const n of [0, 9, 25, 42, 66, 75]) rect(n === 42 ? '#d8c9b0' : '#605347', 0, y + n, 992, 6)
          for (let x = 10; x < 992; x += 40) ring('#baa790', x, y + 32, 4, 5)
        }
      }
      if (i === 1) {
        c.save()
        c.translate(496, 240)
        c.scale(1, 1.99)
        text('#e69e42', 'H A U L', 0, 0, 157, 551)
        for (const side of [-1, 1]) {
          for (let x = 311; x < 482; x += 40) rect(sand, side * x - 8, -75, 16, 143)
        }
        c.restore()
      }
      if (i === 2) {
        // Distance ticks near the edge of the salt testing ground.
        for (const side of [1, -1]) {
          for (let j = 0; j < 12; j++) {
            const width = [6, 11].includes(j) ? 185 : j % 4 === 0 ? 110 : 56
            rect(azure, side === 1 ? 0 : 992 - width, j * 39 + 5, width, j === 11 ? 25 : 12)
          }
        }
        rect(pale, 487, 0, 13, 474)
      }
    } else {
      if (i === 0) crosswalk(ocean)
      if (i === 1) {
        // Open yellow box at active dock crossings.
        for (let x = -450; x < 1460; x += 188) {
          line(sand, 11, [x, 0], [x + 480, 480])
          line(sand, 11, [x, 480], [x + 480, 0])
        }
        for (const x of [8, 984]) rect(sand, x - 7, 0, 14, 480)
        for (const y of [3, 463]) rect(sand, 0, y, 992, 14)
      }
      if (i === 2) {
        for (const x of [164, 496, 828]) {
          c.save()
          c.translate(x, 224)
          c.scale(1, 1.41)
          text(ocean, '東港', 0, 0, 147, 260, '"Noto Sans CJK JP"')
          c.restore()
          rect(ocean, x - 126, 392, 252, 18)
        }
      }
    }
    c.restore()
  }
  // Thin, intermittent abrasion, longitudinal tyre scuffs and flecks of
  // the exposed substrate. Keep overspray off the adjacent atlas strips.
  const im = c.getImageData(0, 0, 2048, 1536)
  const d = im.data
  let grain = 0
  for (let x = 0; x < 2048; x++) {
    const scuff = rand() * 0.31 + Math.sin(x * 0.107) * 0.044
    const wheel = x > 1024 && [1140, 1264, 1468, 1581, 1788, 1917].some(r => Math.abs(x - r) < 21)
    for (let y = 0; y < 1536; y++) {
      const j = (y * 2048 + x) * 4
      if (!d[j + 3]) continue
      const portion = rand()
      if (portion < 0.026) grain = rand() ** 2 * 1.24
      const a = (0.99 - scuff * 0.72 - rand() ** 5 * 0.72 - grain) * (wheel ? 0.64 : 1)
      d[j + 3] *= a
      grain *= 0.785
    }
  }
  c.putImageData(im, 0, 0)
  // The alpha plane in a WebP is lossless. Quantise the ragged paint
  // coverage once at export to keep high-entropy grit off the wire.
  const tile = document.createElement('canvas')
  tile.width = 1280
  tile.height = 960
  const out = tile.getContext('2d', { willReadFrequently: true })
  out.imageSmoothingQuality = 'high'
  out.drawImage(canvas, 0, 0, 1280, 960)
  const sampled = out.getImageData(0, 0, 1280, 960)
  const pixels = sampled.data
  for (let p = 3; p < pixels.length; p += 4) pixels[p] = 51 * Math.round(pixels[p] / 51)
  out.putImageData(sampled, 0, 0)
  return tile.toDataURL('image/webp', 0.85).split(',')[1]
}
