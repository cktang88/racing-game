import { sans, serif as mincho } from './nami-lettering.js'
import { nightGlass } from './nami-nightglass.js'

// Original sign shop for the harbour. All graphics are painted once at load.
// Atlas rectangles use top-left pixel coordinates. The small UV insets guard
// against bleed when the view is oblique and the sampler uses a coarse mip.
export function tile([x, y, w, h], size = 2048, height = size) {
  return [(x + 2) / size, 1 - (y + h - 2) / height, (x + w - 2) / size, 1 - (y + 2) / height]
}
export const signHeight = 3200
export const boards = {
  station: [0, 3072, 704, 128],
  service: [704, 3072, 608, 128],
  metro: [1312, 3072, 608, 128],
  pier: [1920, 3072, 128, 128],
  hibana: [0, 2816, 896, 256],
  ferry: [896, 2816, 672, 256],
  repair: [1568, 2816, 480, 128],
  furnace: [1568, 2944, 480, 128],
  aquarium: [0, 2048, 1024, 512],
  tide: [1024, 2048, 832, 180],
  curtain: [1024, 2228, 832, 332],
  lantern: [1856, 2048, 192, 288],
  playbill: [1856, 2336, 192, 224],
  lightwell: [0, 2560, 1024, 256],
  shoji: [1024, 2560, 512, 256],
  noren: [1536, 2560, 512, 256],
  bridge: [0, 0, 1024, 256],
  port: [1024, 0, 512, 256],
  market: [1536, 0, 512, 256],
  koi: [0, 1280, 1280, 768],
  album: [1280, 1280, 768, 768]
}
const tall = [
  ['波浜会館', 'NAMI HALL', '#143652', '#7efaff'],
  ['月の湯', 'MOON BATH', '#ffc85f', '#391443'],
  ['銀河遊戯場', 'ARCADE', '#a50b53', '#fff3c1'],
  ['すし大波', 'ŌNAMI', '#fff0c8', '#e33b3f'],
  ['カラオケ', 'KARAOKE', '#391873', '#fd8ad1'],
  ['海風旅館', 'UMIKAZE', '#08788d', '#effdff'],
  ['青空電気', 'AOZORA', '#293357', '#fff5b3'],
  ['喫茶あさぎ', 'ASAGI', '#ea6667', '#281841']
]
const strips = [
  ['港町食堂', 'MINATOMACHI', '#f15d31', '#ffedc3'],
  ['海王水産', 'KAIŌ SEAFOODS', '#1475ae', '#e8ffff'],
  ['星空劇場', 'HOSHIZORA', '#41204d', '#ffc561'],
  ['波浜急行', 'NAMI EXPRESS', '#e6faff', '#163b80']
]
for (let i = 0; i < tall.length; i++) boards['blade' + i] = [i * 256, 256, 256, 768]
for (let i = 0; i < strips.length; i++) boards['shop' + i] = [i * 512, 1024, 512, 256]
export const signUV = name => tile(boards[name], 2048, signHeight)

// Paint synchronously so the first frame is complete on devices without
// Japanese fonts. Share paths across blades, shutters, hulls and posters.
const paths = new Map()
// Advance on Noto CJK JP's 1000 units per em grid, including the two
// space-separated bay numbers at the drydock and foundry.
const advance = letter => (letter === ' ' ? 273 : /[0-9]/.test(letter) ? 590 : 1000)
function lettering(c, text, x, y, size, width, serif) {
  const face = serif ? mincho : sans
  let units = 0
  for (const letter of text) units += advance(letter)
  c.save()
  // Stroke extremes sit about 0.84 em above the baseline and 0.08 below it.
  c.translate(x, y + size * 0.38)
  c.scale(Math.min(size * 0.001, width / units), size * 0.001)
  c.translate(-units * 0.5, 0)
  for (const letter of text) {
    if (letter !== ' ') {
      const outline = face[letter]
      if (!paths.has(outline)) paths.set(outline, new Path2D(outline))
      c.fill(paths.get(outline))
    }
    c.translate(advance(letter), 0)
  }
  c.restore()
}

export function type(c, text, x, y, size, color, width, serif = false, weight = 900) {
  c.fillStyle = color
  if (/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(text))
    return lettering(c, text, x, y, size, width, serif)
  c.font = weight + ' ' + size + 'px ' + (serif ? 'serif' : 'Arial,sans-serif')
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillText(text, x, y, width)
}
function rectangle(c, color, x, y, w, h) {
  c.fillStyle = color
  c.fillRect(x, y, w, h)
}
function circle(c, color, x, y, r) {
  c.fillStyle = color
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  c.fill()
}
function line(c, color, width, d) {
  c.strokeStyle = color
  c.lineWidth = width
  c.stroke(new Path2D(d))
}
function path(c, color, d) {
  c.fillStyle = color
  c.fill(new Path2D(d))
}

// A leaping koi curling around the moon. Curved scale rows follow the taper
// of the body, and the rings in the foam echo the motif on the tower.
function koi(c) {
  const ivory = '#ffecd3',
    ink = '#102747',
    orange = '#fb552f'
  const sky = c.createLinearGradient(0, 0, 0, 768)
  sky.addColorStop(0, '#0a1835')
  sky.addColorStop(1, '#134568')
  rectangle(c, sky, 0, 0, 1280, 768)
  circle(c, '#fd7387', 568, 334, 305)
  for (let i = 0; i < 17; i++) rectangle(c, ink, 242, 296 + i * 21, 656, 1 + i * 0.45)
  for (let j = 0; j < 5; j++)
    for (let i = -1; i < 9; i++) {
      const x = i * 180 + 90 * (j % 2),
        y = 562 + j * 65
      circle(c, ink, x, y, 102)
      for (let r = 92; r > 24; r -= 13) {
        c.strokeStyle = j === 0 ? '#eece9d' : '#44bdc8'
        c.lineWidth = 4
        c.beginPath()
        c.arc(x, y, r, Math.PI, 2 * Math.PI)
        c.stroke()
      }
    }
  path(
    c,
    ink,
    'M280 414Q187 310 354 184Q396 261 463 269Q683 198 777 434Q831 573 999 401Q972 570 818 580Q756 654 584 616Q698 573 640 492Q437 513 280 414'
  )
  path(
    c,
    orange,
    'M415 249Q327 165 409 61Q458 198 601 188L539 301ZM664 499Q748 645 573 642Q659 582 601 510ZM737 483Q874 516 1005 352Q998 489 879 526Q974 591 1009 680Q809 658 737 483'
  )
  for (let j = 0; j < 7; j++) {
    line(c, ivory, 3, 'M761 504Q883 ' + (572 + j * 9) + ' ' + (975 + j * 3) + ' ' + (386 + 44 * j))
    line(c, ink, 3, 'M435 250Q429 ' + (154 + j * 6) + ' ' + (395 + j * 27) + ' ' + (98 + 16 * j))
  }
  const body =
    'M226 242C365 83 626 162 750 389C781 450 795 491 860 514Q770 575 680 503C564 396 366 514 249 353Q210 348 192 299L256 291Q216 278 226 242'
  const fish = new Path2D(body)
  c.strokeStyle = ink
  c.lineWidth = 24
  c.stroke(fish)
  c.fillStyle = ivory
  c.fill(fish)
  c.save()
  c.clip(fish)
  for (let j = 0; j < 8; j++)
    for (let i = 0; i < 10; i++) {
      const x = 431 + i * 39 + 19 * (j % 2),
        y = 165 + j * 43 + (x - 460) ** 2 * 0.00125
      c.strokeStyle = i > 5 ? '#fa9870' : '#b56556'
      c.lineWidth = 4
      c.beginPath()
      c.arc(x, y, 27, -1.06, 1.06)
      c.stroke()
    }
  path(
    c,
    orange,
    'M200 207Q364 150 366 210Q381 235 294 259Q260 266 255 244ZM474 141Q435 217 517 231Q640 235 528 321Q595 361 672 302Q719 230 632 173ZM721 399Q761 366 798 393L885 562Q717 515 721 399'
  )
  path(
    c,
    ink,
    'M305 368Q400 381 406 255Q434 388 300 390M453 200Q457 265 506 267Q454 286 441 255M639 336Q705 290 734 377Q692 332 639 363'
  )
  c.restore()
  circle(c, ink, 300, 247, 35)
  circle(c, '#ffd66a', 300, 247, 26)
  circle(c, ink, 293, 248, 18)
  circle(c, ivory, 299, 235, 7)
  path(c, orange, 'M393 351Q487 322 556 390Q481 509 367 522Q429 429 393 351')
  for (let j = 0; j < 8; j++)
    line(
      c,
      ink,
      3,
      'M' + (417 + j * 13) + ' 370 Q' + (443 + j * 13) + ' 411 ' + (397 + j * 19) + ' ' + (487 - j * 13)
    )
  line(c, ivory, 7, 'M225 318Q27 290 88 166Q132 100 158 159M243 339Q162 350 144 434')
  for (let i = 0; i < 21; i++) {
    circle(c, ivory, 74 + ((i * 149) % 900), 78 + ((i * 157) % 366), 3 + ((i * 11) % 9))
  }
  rectangle(c, ivory, 1052, 39, 177, 542)
  rectangle(c, ink, 1061, 48, 159, 524)
  for (const [i, glyph] of [...'波の音'].entries()) type(c, glyph, 1140, 137 + i * 169, 136, ivory, 145, true)
  rectangle(c, '#d6383d', 1060, 604, 154, 115)
  type(c, '波浜', 1137, 660, 66, ivory, 130, true)
}
function vinyl(c) {
  const fill = c.createLinearGradient(50, 0, 550, 768)
  fill.addColorStop(0, '#ff915b')
  fill.addColorStop(0.48, '#ef4172')
  fill.addColorStop(1, '#47237c')
  rectangle(c, fill, 0, 0, 768, 768)
  for (let i = 0; i < 30; i++) rectangle(c, '#411461', 0, 390 + 13 * i, 768, i * 0.3)
  circle(c, '#111437', 343, 395, 303)
  for (let i = 0; i < 68; i++) {
    c.strokeStyle = i % 8 === 0 ? '#6d559b' : '#312855'
    c.lineWidth = 2
    c.beginPath()
    c.arc(343, 395, 90 + i * 3, 0, 2 * Math.PI)
    c.stroke()
  }
  path(c, '#80d0f031', 'M343 395L263 105L368 96ZM343 395L458 665L341 701Z')
  circle(c, '#71f4f8', 343, 395, 102)
  circle(c, '#101427', 343, 395, 14)
  line(c, '#ffebc5', 28, 'M660 101V498L526 611')
  circle(c, '#222337', 660, 99, 60)
  circle(c, '#a1ebef', 660, 99, 40)
  type(c, '深夜放送', 326, 118, 121, '#fffbe4', 592)
  type(c, 'FM  84.7', 368, 649, 110, '#fffbe4', 565)
  type(c, 'MIDNIGHT  •  NAMI RADIO', 370, 733, 37, '#ffbadd', 681)
}
export function* signSheet(c, rand) {
  function card(name, draw) {
    const [x, y, w, h] = boards[name]
    c.save()
    c.translate(x, y)
    c.beginPath()
    c.rect(0, 0, w, h)
    c.clip()
    draw(c)
    // Fine pixel rows and a glass highlight remain visible near the bridge.
    const gloss = c.createLinearGradient(0, 0, 0, h)
    gloss.addColorStop(0, '#ffffff24')
    gloss.addColorStop(0.32, '#ffffff00')
    gloss.addColorStop(1, '#04112529')
    rectangle(c, gloss, 0, 0, w, h)
    for (let y = 4; y < h; y += 5) rectangle(c, '#07132719', 0, y, w, 1)
    c.restore()
  }
  yield
  card('bridge', () => {
    rectangle(c, '#0a2441', 0, 0, 1024, 256)
    rectangle(c, '#71f7ec', 0, 6, 1024, 8)
    rectangle(c, '#71f7ec', 0, 242, 1024, 8)
    for (let i = 0; i < 3; i++)
      line(
        c,
        i === 2 ? '#f55b95' : '#6affff',
        14,
        'M41 ' + (114 + i * 35) + 'Q75 ' + (41 + i * 35) + ' 124 ' + (107 + i * 35) + 'T232 ' + (103 + i * 35)
      )
    type(c, '水 鏡 大 橋', 629, 93, 132, '#f2fdff', 700)
    type(c, 'M I Z U K A G A M I   B R I D G E', 629, 201, 41, '#79f0fd', 691)
  })
  for (const [name, jp, en, bg, fg] of [
    ['port', '波浜港', 'NAMI PORT', '#ec5326', '#fffcd9'],
    ['market', '海湾荷役', 'KAIWAN CARGO', '#f8dc85', '#183d4d']
  ]) {
    yield
    card(name, () => {
      rectangle(c, bg, 0, 0, 512, 256)
      type(c, jp, 256, 92, 138, fg, 465)
      type(c, en, 256, 205, 46, fg, 453)
    })
  }
  yield
  tall.forEach(([jp, en, bg, fg], i) =>
    card('blade' + i, () => {
      rectangle(c, bg, 0, 0, 256, 768)
      rectangle(c, fg, 11, 12, 234, 744)
      rectangle(c, bg, 17, 18, 222, 732)
      const k = [...jp]
      k.forEach((letter, n) =>
        type(
          c,
          letter,
          128,
          46 + ((n + 0.5) * 616) / k.length,
          Math.min(170, 602 / k.length),
          fg,
          188,
          i % 2 === 1
        )
      )
      rectangle(c, fg, 35, 678, 186, 3)
      type(c, en, 128, 711, 40, fg, 185)
    })
  )
  yield
  strips.forEach(([jp, en, bg, fg], i) =>
    card('shop' + i, () => {
      rectangle(c, bg, 0, 0, 512, 256)
      rectangle(c, fg, 10, 12, 492, 232)
      rectangle(c, bg, 14, 17, 484, 222)
      type(c, jp, 256, 96, 129, fg, 460, i % 2 === 0)
      type(c, en, 256, 205, 40, fg, 436)
    })
  )
  yield
  card('koi', () => koi(c))
  yield
  card('album', () => vinyl(c))
  yield* nightGlass(card, rand, type)
  yield
  card('ferry', () => {
    rectangle(c, '#053750', 0, 0, 672, 256)
    rectangle(c, '#207b89', 0, 8, 672, 8)
    rectangle(c, '#70fff7', 0, 241, 672, 7)
    circle(c, '#ffa047', 98, 92, 41)
    for (let i = 0; i < 3; i++) {
      const y = 104 + i * 29
      path(
        c,
        '#4ff7ea',
        'M28 ' +
          y +
          ' Q74 ' +
          (y - 25) +
          ' 113 ' +
          (y + 9) +
          ' T184 ' +
          y +
          'v16 Q149 ' +
          (y + 55) +
          ' 95 ' +
          (y + 16) +
          ' T28 ' +
          (y + 18) +
          'Z'
      )
    }
    type(c, '青凪汽船', 424, 94, 115, '#d8ffff', 417)
    type(c, 'A O N A G I   F E R R I E S', 424, 196, 35, '#ffcf8b', 431)
  })
  for (const [id, name, colour, text] of [
    ['repair', '南港造船   08', '#e45d31', '#fff5dc'],
    ['furnace', '東港製鉄   03', '#41162f', '#ffebc4']
  ])
    card(id, () => {
      rectangle(c, colour, 0, 0, 480, 128)
      for (const y of [4, 120]) rectangle(c, text, 4, y, 472, 4)
      type(c, name, 240, 66, 86, text, 441)
    })
  const mint = '#45ffe5',
    azure = '#0b2664',
    railway = '#f63949',
    glass = '#f3fff6'
  const roundel = x => {
    circle(c, railway, x, 64, 61)
    circle(c, glass, x, 64, 47)
    type(c, 'N', x, 44, 27, azure, 67)
    type(c, '01', x, 75, 49, azure, 69)
  }
  yield
  card('pier', () => {
    rectangle(c, glass, 0, 0, 128, 128)
    roundel(64)
  })
  yield
  card('station', () => {
    rectangle(c, glass, 0, 0, 704, 128)
    roundel(73)
    rectangle(c, railway, 158, 104, 538, 13)
    type(c, '１号埠頭', 294, 55, 74, azure, 247)
    type(c, 'PIER ONE', 569, 56, 46, azure, 234)
  })
  yield
  card('service', () => {
    rectangle(c, '#071422', 0, 0, 608, 128)
    type(c, '急行', 76, 38, 53, '#ff9043', 117)
    type(c, '海洋館前', 308, 38, 52, mint, 217)
    type(c, '23.19', 529, 38, 49, '#ff9043', 126)
    rectangle(c, '#4f8680', 19, 71, 568, 3)
    type(c, 'EXPRESS', 79, 101, 28, '#ff9043', 132)
    type(c, 'AQUARIUM', 310, 101, 30, glass, 218)
    type(c, 'NOW', 524, 101, 30, mint, 117)
  })
  yield
  card('metro', () => {
    rectangle(c, azure, 0, 0, 608, 128)
    circle(c, railway, 84, 63, 52)
    line(c, glass, 9, 'M13 89 L58 34L103 89L147 34')
    for (let i = 0; i < 3; i++) rectangle(c, glass, 7, 76 + i * 11, 41, 5)
    type(c, '波浜急行', 382, 49, 68, glass, 349)
    type(c, 'N A M I   E X P R E S S', 382, 101, 28, mint, 374)
  })
  yield
  card('hibana', () => {
    rectangle(c, '#381e44', 0, 0, 896, 256)
    rectangle(c, '#ff8545', 0, 7, 896, 7)
    rectangle(c, '#ffb856', 0, 241, 896, 6)
    c.save()
    c.translate(130, 118)
    for (let j = 0; j < 14; j++) {
      c.rotate(Math.PI / 7)
      line(c, j % 2 ? '#ffbb51' : '#fff2ad', 7, 'M0 22L0 71')
      circle(c, '#ff8841', 0, 86, 6)
    }
    c.restore()
    type(c, '火 花 大 橋', 543, 94, 128, '#fff4c4', 585)
    type(c, 'H I B A N A   B R I D G E', 543, 201, 42, '#ffbc79', 578)
  })
}
