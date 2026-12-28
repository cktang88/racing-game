// node scripts/bake-rails.mjs [lido caldera nami]
// Build four strips per course and three registered PBR maps. The side wall,
// kerb and coping repeat at different intervals on the same indexed batch.
// Source photographs are CC0. See docs/pavement.md and public/lido/credits.txt.
import { chromium } from 'playwright-core'
import { writeFile } from 'node:fs/promises'
import { previewServer } from './render-server.mjs'
import { railPath } from '../client/barriers.js'

const server = previewServer()
await new Promise(ok => server.listen(0, '127.0.0.1', ok))
let browser
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium' })
  const page = await browser.newPage()
  await page.goto('http://127.0.0.1:' + server.address().port)
  for (const id of process.argv.length > 2 ? process.argv.slice(2) : ['lido', 'caldera', 'nami']) {
    const maps = await page.evaluate(render, id)
    for (const [pass, data] of Object.entries(maps)) {
      const bytes = Buffer.from(data, 'base64')
      await writeFile('public' + railPath(id, pass), bytes)
      console.log(id, pass, bytes.length)
    }
  }
} finally {
  await browser?.close()
  server.close()
}

async function render(id) {
  const wet = id === 'nami'
  const desert = id === 'caldera'
  const w = 1280,
    h = 1536
  function surface() {
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    return canvas.getContext('2d', { willReadFrequently: true })
  }
  async function scan(name) {
    const pic = new Image()
    pic.src = name
    await pic.decode()
    return pic
  }
  const [stone, bronze, cement] = await Promise.all([
    scan('/lido/wall.webp'),
    scan('/road/sections/steel-diff.webp'),
    scan('/road/sections/dock-diff.webp')
  ])
  const diffuse = surface()
  const relief = surface()
  const orm = surface()
  const normals = surface()
  let seed = 932257
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const TAU = Math.PI * 2
  const pale = '#f2eede'
  const graphite = '#25272e'
  const steel = '#bbcbd0'
  const silver = '#dde7e6'
  const soot = '#080915'
  const entries = {
    lido: [
      ['#e4e9eb', '#da342e', steel],
      ['#ddc8ae', '#f2e5cc', '#d6c39c'],
      ['#e3e7db', '#07639a', '#edf1e9'],
      ['#b75532', '#f2dcb0', '#245149']
    ],
    caldera: [
      ['#2a2e33', '#ffa631', steel],
      ['#353339', '#f1ab21', '#c3b9ad'],
      ['#fffce9', '#087a7a', '#a1acb0'],
      ['#703a2a', '#dcb587', '#bb7753']
    ],
    nami: [
      ['#223042', '#84a1b9', steel],
      ['#2b3040', '#fa4a1d', '#ef6026'],
      ['#135368', '#e6e9e1', '#c9dce6'],
      ['#691635', '#fa3c31', '#df2928']
    ]
  }
  const gray = n => 'rgb(' + n + ',' + n + ',' + n + ')'
  let metal = false,
    rough = 180
  function ink(col, depth, hard, shape) {
    const paint = (c, fill) => {
      c.fillStyle = fill
      c.beginPath()
      shape(c)
      c.fill()
    }
    paint(diffuse, col)
    if (depth != null) paint(relief, gray(depth))
    if (hard != null) paint(orm, 'rgb(255,' + rough + ',' + (hard ? 205 : 7) + ')')
  }
  const rect = (x, y, dx, dy, col, depth, hard) => ink(col, depth, hard, c => c.rect(x, y, dx, dy))
  const disk = (x, y, r, col, depth, hard) => ink(col, depth, hard, c => c.arc(x, y, r, 0, TAU))
  function path(col, depth, points, hard) {
    ink(col, depth, hard, c => {
      for (const [x, y] of points) c.lineTo(x, y)
    })
  }
  function bolt(x, y, r = 4.9) {
    disk(x, y, r * 1.36, '#101926ad', 75)
    disk(x, y, r, silver, 167, true)
    disk(x, y, r * 0.74, '#788187', 184, true)
    rect(x - r * 0.45, y - r * 0.53, r * 0.65, r * 0.55, '#dae2ed', 187, true)
  }
  const material = (x, width, colour, base, texture, dy, opacity) => {
    rect(x, 0, width, h, colour, 128, metal)
    if (!texture) return
    diffuse.save()
    diffuse.translate(x, h)
    diffuse.rotate(-TAU / 4)
    diffuse.globalCompositeOperation = base
    diffuse.globalAlpha = opacity
    for (let i = 0; i < h; i += dy) diffuse.drawImage(texture, i, 0, dy, dy)
    diffuse.restore()
  }
  function flutes(x, l) {
    const g = diffuse.createLinearGradient(x, 0, x + l, 0)
    for (const [fraction, c] of [
      [0, '#1619266f'],
      [0.32, '#25314123'],
      [0.65, '#fffefc49'],
      [0.81, '#ffffffa2'],
      [1, '#19213162']
    ])
      g.addColorStop(fraction, c)
    rect(x, 0, l, h, g)
  }
  // A cast drain sits inside the verge rather than across the painted lane.
  // The strip covers 59.5 cm across its 68 texels, 3.56 m along its 1536.
  // Scale the heads and fasteners to be round when viewed on the road.
  function gutter(panel) {
    const stone = !desert && panel === 1
    const steel = desert && panel !== 2
    const y = [756, 114, 1024, 468][panel]
    const saved = seed
    seed += 6083 * panel
    const shade = diffuse.createLinearGradient(203, 0, 246, 0)
    shade.addColorStop(0, '#16112200')
    shade.addColorStop(0.58, '#17102419')
    shade.addColorStop(0.84, '#0b0e1c6b')
    shade.addColorStop(1, '#090819dd')
    rect(203, 0, 43, h, shade)
    rect(178, 0, 3.5, h, '#171421be', 62)
    rect(181.5, 0, 2, h, '#fcf7ce99', 177)
    rect(243, 0, 3, h, '#130f16ad', 46)
    for (let j = 0; j < h; j += panel ? 384 : 512) {
      // A chipped arris along the face and a soft occluded joint behind.
      const k = j + 18
      rect(182, k - 6, 62, 4, '#e1e2cb9d', 166)
      rect(178, k, 68, 9, '#10111dc9', 53)
      rect(178, k + 9, 68, 9, '#211a1956', 92)
      rect(181, k + 18, 62, 5, '#c8b1936c', 138)
      for (let d = 0; d < 9; d++) {
        const x = 180 + rand() * 53
        const depth = 3 + rand() * 16
        path('#38231b5c', 96, [
          [x, k],
          [x + 4, k - depth],
          [x + 7, k + 8]
        ])
      }
    }
    // Scraped paint, silt and deposits where the wall meets the coping.
    for (let j = 0; j < 218; j++) {
      const x = j % 3 ? 181 + rand() ** 2 * 18 : 243 - rand() ** 2 * 22
      const t = rand() * h
      const tint = rand() < 0.59 ? '#2b201f5b' : desert ? '#d889494b' : '#eedbb86e'
      rect(x, t, 0.55 + rand() * 2.7, 2.3 + rand() ** 2 * 41, tint, 108)
    }
    for (let j = 0; j < 7; j++) {
      const a = 221 + rand() * 17
      const b = 50 + rand() * (h - 100)
      const color = desert ? '#ce7f4150' : stone ? '#6b603c69' : '#62623f66'
      path(color, null, [
        [246, b - 98],
        [a + 4, b - 27],
        [a, b + 26],
        [242, b + 142],
        [246, b + 144]
      ])
    }
    // Industrial blocks get a recessed tie-down. The promenade and stone
    // town get slotted storm drains with a warm rim and dark, rough recesses.
    const lid = steel && panel !== 1
    rough = 131
    rect(201, y, 41, 244, '#2c2629ad', 89)
    rect(203, y + 5, 37, 226, '#171b23', 37, false)
    rect(205, y + 12, 33, 211, stone ? '#947762' : '#726c65', 126, true)
    rect(205, y + 12, 1.8, 209, '#e5dbbf', 177, true)
    rect(207, y + 12, 31, 6, '#c9c5ab', 168, true)
    rect(237, y + 18, 2, 209, '#272635', 81, true)
    if (lid) {
      rect(209, y + 27, 24, 183, '#40363a', 90, true)
      rect(211, y + 38, 20, 161, '#986339', 131, true)
      rect(215, y + 64, 12, 101, '#1b1920', 40, false)
      rect(210, y + 102, 22, 29, '#9a958a', 164, true)
      rect(211, y + 102, 20, 8, '#efe4bb', 187, true)
    } else {
      for (let j = 0; j < 7; j++) {
        const b = y + 41 + j * 24
        rect(209, b, 25, 16, '#1d1920', 55, false)
        rect(210, b + 1, 9, 10, '#080812', 25, false)
        rect(222, b + 1, 11, 10, '#080812', 25, false)
        rect(209, b + 16, 26, 4, '#bdb69f', 157, true)
      }
      rect(220, y + 32, 2, 173, '#938577', 147, true)
    }
    for (const x of [210, 233])
      for (const t of [y + 28, y + 208]) {
        for (const c of contexts) {
          c.save()
          c.translate(x, t)
          c.scale(1, 3.78)
        }
        bolt(0, 0, 1.63)
        for (const c of contexts) c.restore()
      }
    seed = saved
  }
  const parts = [
    [12, 156],
    [178, 246],
    [266, 310]
  ]
  const contexts = [diffuse, relief, orm]
  for (let i = 0; i < 4; i++) {
    const [base, secondary, cap] = entries[id][i]
    const stoneWall = !wet && !desert && i === 1
    const tile = !wet && !desert && i === 3
    const beam = (desert && (i === 1 || i === 3)) || (wet && i === 1)
    const quay = !wet && !desert && i === 2
    const worn = desert && i === 3
    for (const c of contexts) {
      c.save()
      c.translate(i * 320, 0)
      c.beginPath()
      c.rect(12, 0, 144, h)
      c.clip()
    }
    metal = beam || (wet && i > 0) || quay
    rough = metal ? 141 : 206
    material(12, 144, base, 'overlay', metal ? bronze : cement, 384, metal ? 0.24 : 0.27)
    if (!i) {
      rect(12, 0, 144, h * 0.5, secondary, 130)
      rect(120, 0, 28, h, '#ffffff0d')
    } else if (stoneWall) {
      // Stone laid along the wall with dressed blocks at the top.
      material(12, 144, base, 'multiply', stone, 384, 0.73)
      rect(12, 0, 138, h, '#ffdcac34')
      rect(132, 0, 29, h, pale, 160)
      rect(126, 0, 6, h, '#1b13139f', 67)
      for (let y = 0; y < h; y += 192) {
        rect(132, y, 24, 3, '#5a564e', 104)
        rect(132, y + 3, 24, 2, '#ffffef99', 130)
      }
    } else if (tile) {
      // Painted ceramic course and a stone foundation.
      material(12, 144, base, 'multiply', stone, 384, 0.42)
      rect(57, 0, 87, h, pale, 141)
      rect(54, 0, 4, h, soot, 68)
      for (let y = 0; y < h; y += 96) {
        const cy = y + 48
        rect(57, y, 85, 2, '#483021', 72)
        const fill = y % 192 ? '#215575' : '#1b695f'
        path(fill, 151, [
          [63, cy],
          [100, cy - 43],
          [137, cy],
          [100, cy + 43]
        ])
        for (let j = 0; j < 4; j++) {
          disk(100 + 14 * Math.cos((j * TAU) / 4), cy + 17 * Math.sin((j * TAU) / 4), 9.1, secondary, 166)
        }
        disk(100, cy, 9.5, '#c36b2a', 168)
      }
      rect(144, 0, 12, h, '#d49e6d', 145)
    } else if (quay) {
      rect(52, 0, 67, h, secondary, 137)
      rect(122, 0, 5, h, '#e87934', 141)
      for (let y = 0; y < h; y += 384) {
        // Three overlapping crests stamped in the hull stripe.
        for (let j = 0; j < 3; j++) {
          const cy = y + 79 + j * 38
          disk(70, cy, 21, pale, 142)
          disk(62, cy + 4, 20, secondary, 131)
        }
        rect(65, y + 185, 5, 148, pale, 139)
        rect(83, y + 197, 3, 136, pale, 139)
      }
    } else if (beam) {
      const high = worn ? '#ddd0a3' : wet ? '#ebe6dc' : secondary
      rect(26, 0, 19, h, secondary, 166)
      rect(118, 0, 27, h, secondary, 151)
      rect(144, 0, 6, h, graphite, 92)
      for (let y = -384; y < h; y += 384) {
        if (!worn)
          for (let j = 0; j < 3; j++) {
            const mark = y + 68 * j
            path(high, 146, [
              [45, mark],
              [118, mark + 56],
              [118, mark + 85],
              [45, mark + 29]
            ])
          }
        if (!worn) rect(79, y + 281, 19, 62, pale, 172)
        else {
          rect(34, y + 143, 101, 63, '#3c2323', 143, true)
          rect(64, y + 148, 53, 53, high, 160)
          disk(90, y + 175, 17, secondary, 167)
        }
      }
    } else if (desert) {
      rect(72, 0, 41, h, secondary, 134)
      rect(122, 0, 7, h, '#15d8cc', 148)
      for (let y = 0; y < h; y += 384) {
        rect(69, y + 29, 47, 18, base, 133)
        rect(69, y + 57, 47, 10, base, 133)
        rect(69, y + 77, 47, 6, base, 133)
      }
    } else if (i === 2) {
      rect(78, 0, 50, h, secondary, 140)
      rect(73, 0, 5, h, '#48d9e5', 158)
      rect(129, 0, 5, h, '#e9b45b', 154)
      for (let y = -64; y < h; y += 64) {
        // Curved overlapping fish scales in the lower enamel.
        for (const r of [30, 21, 12]) {
          disk(31, y, r, '#74d8da', 148)
          disk(31, y, r - 4, base, 134)
        }
      }
    } else {
      rect(63, 0, 67, h, secondary, 143)
      for (let y = 0; y < h; y += 128) {
        for (let a = 0; a < 3; a++) {
          path('#a31935', 127, [
            [63, y + 9 + a * 21],
            [130, y + 36 + a * 21],
            [130, y + 48 + a * 21],
            [63, y + 21 + a * 21]
          ])
        }
        disk(97, y + 99, 10, '#ffe4b0', 172)
      }
    }
    // Rubber at bumper height, a recessed toe and a slender top bevel.
    rect(12, 0, 28, h, '#0b102444')
    rect(12, 0, 13, h, '#15132569', 95)
    rect(152, 0, 4, h, '#fffbe58a', 156)
    for (let j = 0; j < 4; j++) {
      const y = (j * h) / 4
      if (!stoneWall && !tile) {
        rect(12, y, 144, 4, '#0a1027b1', 50)
        rect(12, y + 5, 144, 3, '#fff9e891', 148)
        for (const x of [38, 136]) {
          bolt(x, y + 18)
          bolt(x, y + 363)
        }
      }
      for (let n = 0; n < 26; n++) {
        const x = rand() * 90 + 19
        rect(x, y + rand() * 303, 1 + rand() ** 2 * 4, 62 + rand() * 114, '#19100e18', 110)
      }
    }
    for (const c of contexts) {
      c.restore()
      c.save()
      c.translate(i * 320, 0)
      c.beginPath()
      c.rect(178, 0, 68, h)
      c.rect(266, 0, 44, h)
      c.clip()
    }
    metal = false
    rough = 205
    const edge = stoneWall ? '#92846d' : tile ? '#aad1a7' : base
    material(178, 68, edge, 'overlay', cement, 256, 0.22)
    const stripe = i === 0 && !wet && !desert ? '#df3a30' : secondary
    if (!i || beam) {
      rect(178, 0, 68, h / 2, stripe, 137)
      for (const y of [0, h / 2]) {
        rect(178, y, 68, 7, graphite, 42)
        rect(178, y + 8, 68, 6, '#ffffff66', 160)
      }
    } else {
      rect(180, 0, 17, h, stripe, 139)
      rect(201, 0, 4, h, pale, 149)
      for (let y = 0; y < h; y += 192) {
        rect(205, y, 41, 4, '#201825b3', 72)
        rect(205, y + 4, 41, 2, '#fff9f96f', 150)
        if (i === 2)
          path(stripe, 133, [
            [205, y + 24],
            [246, y + 69],
            [246, y + 130],
            [205, y + 85]
          ])
        if (i === 3 && y % 384 === 0) rect(214, y + 12, 21, 124, wet ? '#f4b554' : '#732f1b', 154)
      }
    }
    rect(178, 0, 3, h, '#090c355b', 94)
    rect(232, 0, 16, h, '#201d314a', 102)
    if (!wet) gutter(i)
    metal = !stoneWall
    rough = stoneWall ? 198 : 95
    material(266, 44, cap, 'overlay', stoneWall ? cement : bronze, 256, worn ? 0.64 : 0.18)
    if (!stoneWall) flutes(266, 44)
    if (i === 3 && !desert) rect(299, 0, 5, h, '#f8bc54', 166, true)
    for (let y = 0; y < h; y += 384) {
      rect(266, y, 44, 4, graphite, 71)
      if (!stoneWall) bolt(287, y + 19, 3.9)
    }
    for (const c of contexts) c.restore()
  }
  const image = c => c.getImageData(0, 0, w, h)
  const put = (c, im) => c.putImageData(im, 0, 0)
  const colour = image(diffuse)
  const bump = image(relief)
  const channels = image(orm)
  const normal = image(normals)
  const d = colour.data,
    m = channels.data,
    n = normal.data,
    b = bump.data
  for (let j = 0; j < 4; j++)
    for (const [u, v] of parts) {
      const start = j * 320 + u,
        stop = j * 320 + v
      for (let y = 0; y < h; y++) {
        let scuff = 0
        for (let x = start; x < stop; x++) {
          const k = 4 * (y * w + x)
          if (rand() < 0.012) scuff = rand() > 0.38 ? -rand() * 48 : rand() * 42
          const grit = rand() * 2 - 1
          const weight = m[k + 2] > 90 ? 0.46 : 1
          for (const c of [0, 1, 2]) d[k + c] += weight * (grit * 16 + scuff) + (b[k] - 128) * 0.16
          d[k + 3] = 255
          m[k + 1] += grit * 15 - scuff * 0.42
          m[k] = 253 + Math.min(0, (b[k] - 128) * 1.23) + grit * 5
          b[k] = b[k] * 0.82 + weight * (grit * 8 + d[k + 1] * 0.19)
          scuff *= 0.8
        }
        for (const a of [d, m, b]) {
          const row = 4 * y * w
          const left = u === 12 ? 0 : u === 178 ? 167 : 256
          const right = v === 156 ? 167 : v === 246 ? 256 : 320
          for (let x = j * 320 + left; x < start; x++)
            a.copyWithin(row + 4 * x, row + 4 * start, row + 4 * start + 4)
          for (let x = stop; x < j * 320 + right; x++)
            a.copyWithin(row + 4 * x, row + 4 * stop - 4, row + 4 * stop)
        }
      }
    }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const k = 4 * (y * w + x)
      // Canvas Y is opposite to texture V and wraps along the road.
      const dx = (b[k - (x ? 4 : 0)] - b[k + (x < w - 1 ? 4 : 0)]) * 0.009
      const dy = (b[4 * (((y + 1) % h) * w + x)] - b[4 * (((y + h - 1) % h) * w + x)]) * 0.009
      const length = 127 / Math.sqrt(1 + dx * dx + dy * dy)
      n[k] = 128 + dx * length
      n[k + 1] = 128 + dy * length
      n[k + 2] = 128 + length
      n[k + 3] = 255
    }
  put(diffuse, colour)
  put(normals, normal)
  put(orm, channels)
  const pack = (c, w, h, quality) => {
    const tile = document.createElement('canvas')
    tile.width = w
    tile.height = h
    const ctx = tile.getContext('2d')
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(c.canvas, 0, 0, w, h)
    return tile.toDataURL('image/webp', quality).split(',')[1]
  }
  return {
    diff: pack(diffuse, 1024, 1280, 0.86),
    orm: pack(orm, 512, 768, 0.87),
    normal: pack(normals, 768, 1024, 0.93)
  }
}
