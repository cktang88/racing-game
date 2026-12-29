// One extended print sheet keeps the vertical aquarium panes, high street
// signs and marquee lettering in the existing wet-road projection pass.

const { PI, sin, cos } = Math
const white = '#e6ffff'

function wash(c, x, y, w, h, ...stops) {
  const g = c.createLinearGradient(x, y, x, y + h)
  stops.forEach((colour, i) => g.addColorStop(i / (stops.length - 1), colour))
  c.fillStyle = g
  c.fillRect(x, y, w, h)
}
function dot(c, x, y, r, ink) {
  c.fillStyle = ink
  c.beginPath()
  c.arc(x, y, r, 0, 2 * PI)
  c.fill()
}
function path(c, ink, d, w) {
  const p = new Path2D(d)
  if (w) {
    c.strokeStyle = ink
    c.lineWidth = w
    c.stroke(p)
  } else {
    c.fillStyle = ink
    c.fill(p)
  }
}

// More than a thousand highlights share this cell. The shoal tightens
// and bends around the ray, leaving blue water between the two layers.
function ray(c, x, y, size, pitch, ink) {
  c.save()
  c.translate(x, y)
  c.rotate(pitch)
  c.scale(size, size)
  path(
    c,
    ink,
    'M-137 -14Q-110 -13 -108 -22C-93 -75 -6 -54 32 -93Q58 -114 90 -104C61 -92 57 -63 26 -42Q13 -29 26 -19L78 0Q44 8 38 17Q60 51 136 57Q110 71 82 68C-19 56 -23 114 -99 55Q-112 39 -123 41L-113 28Q-118 -4 -137 -14'
  )
  path(c, ink, 'M46 0Q101 13 161 0T306 -11C232 -26 203 -9 153 -6T57 -6')
  path(c, '#66ecfa', 'M-125 -13L-107 -19C-72 -89 10 -36 46 -103Q-24 -47 -74 -62Q-94 -60 -109 -24Z')
  path(c, '#185183', 'M-113 28Q-75 34 -66 9Q-55 -6 -11 -18Q-54 19 -60 54Q-79 59 -96 39Z')
  path(c, '#3b91ac', 'M-86 -17C-38 -30 -8 -53 17 -38Q-67 -27 -69 -12Z')
  for (let i = 0; i < 4; i++) {
    path(c, '#80c2d2', 'M-97 14Q-88 6 -92 -7', 1.8)
    c.translate(4, 0)
  }
  dot(c, -117, 0, 4, '#061633')
  dot(c, -118, -1, 1.8, white)
  c.restore()
}
function tank(c, rand) {
  wash(c, 0, 0, 1024, 512, '#051831', '#0e8bac', '#1385bf', '#135a9f', '#122958', '#0a1732')
  // Surface ripples and light shafts in blue water.
  for (let i = 0; i < 80; i++) {
    const x = rand() * 1200 - 80
    c.fillStyle = 'rgba(81,251,255,' + rand() * 0.079 + ')'
    c.beginPath()
    c.moveTo(x, 4)
    c.lineTo(x + rand() * 44 + 8, 4)
    c.lineTo(x - 124, 220 + rand() * 276)
    c.lineTo(x - 175, 339)
    c.fill()
  }
  for (let i = 0; i < 510; i++) {
    const x = rand() * 1024,
      y = 8 + rand() ** 2 * 65
    c.fillStyle = i % 3 ? '#9bfafc4a' : '#b8feff7e'
    c.fillRect(x, y, rand() * 98, rand() * 4 + 0.4)
  }
  for (let i = 0; i < 1070; i++) {
    const t = rand(),
      x = t * 1050 - 10
    const y = 173 + 58 * sin(t * 7 + 1.33) + (rand() + rand() - 1) * (77 + 55 * sin(t * 11) ** 2)
    const size = rand() ** 2 * 5.8 + 1
    c.save()
    c.translate(x, y)
    c.rotate(cos(t * 7 + 1.33) * 0.44)
    c.scale(size, size)
    c.fillStyle = i % 3 === 0 ? '#0e416c98' : i % 3 === 1 ? '#affffa99' : '#6ee5f188'
    c.beginPath()
    c.moveTo(-1.3, -0.55)
    c.lineTo(1.8, 0)
    c.lineTo(0.71, 0.46)
    c.lineTo(-1.3, 0.4)
    c.lineTo(-0.88, 0)
    c.fill()
    c.restore()
  }
  ray(c, 257, 244, 0.56, 0.41, '#0f4063')
  ray(c, 439, 327, 0.92, -0.38, '#082344')
  ray(c, 774, 203, 0.78, -0.03, '#0d365f')
  for (let i = 0; i < 420; i++) {
    const x = rand() * 1024,
      y = rand() * 486
    dot(c, x, y, rand() * 1.9 + 0.2, '#b8eefe6d')
    if (i % 11 === 0) dot(c, x - 4, y + 8, rand() * 4.2, '#bdf6ff41')
  }
  for (let i = 0; i < 38; i++) {
    const x = rand() * 1024,
      y = 435 + rand() * 43
    const col = i % 4 ? '#102449' : '#173768'
    dot(c, x, y + 28, rand() * 75, col)
    c.strokeStyle = col
    c.lineWidth = 5 + rand() * 5
    for (let k = 0; k < 6; k++) {
      c.beginPath()
      c.moveTo(x, y + 58)
      c.quadraticCurveTo(x - 8, y - 17, x + rand() * 44 - 22, y - 38 * rand())
      c.stroke()
    }
  }
  wash(c, 0, 352, 1024, 160, '#050e2400', '#040f235a', '#060c22f0')
  wash(c, 0, 0, 1024, 80, '#051331dc', '#1b92be00')
  for (const x of [115, 501, 882]) {
    const g = c.createRadialGradient(x, 24, 1, x, 24, 176)
    g.addColorStop(0, '#d8fffddf')
    g.addColorStop(0.34, '#41ffff49')
    g.addColorStop(1, '#24faff00')
    c.fillStyle = g
    c.fillRect(x - 176, 0, 352, 203)
  }
}

// The apricot jellyfish are concentrated above shoulder height. Keep
// the lower metre of the exhibit dark behind the blue pickup row.
function bloom(c, rand, x, y, r, angle) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.scale(r, r)
  const haze = c.createRadialGradient(0, 0, 0.22, 0, 0, 1.87)
  haze.addColorStop(0, '#ffaf786b')
  haze.addColorStop(0.42, '#ff41284b')
  haze.addColorStop(1, '#ef261900')
  c.fillStyle = haze
  c.fillRect(-1.88, -1.88, 3.76, 3.76)
  for (let i = 0; i < 35; i++) {
    const t = i / 34
    c.beginPath()
    c.moveTo(1.25 * t - 0.63, -0.18)
    const span = rand() * 1.52 + 0.94
    const d = 0.7 * t - 0.35
    const curl = rand() * 0.42 - 0.21
    for (let j = 1; j <= 20; j++) {
      const v = j / 20
      const xx = d * (2 - v) + 0.35 * sin(v * 6) + v * curl + 0.048 * sin(v * 26 + rand())
      c.lineTo(xx, span * v)
    }
    c.lineWidth = i % 5 ? 0.014 : 0.041
    c.strokeStyle = i % 5 ? '#ffc17b7e' : '#ff823fae'
    c.stroke()
  }
  const top = c.createLinearGradient(0, -1, 0, 0.38)
  top.addColorStop(0, '#fff9bf')
  top.addColorStop(0.38, '#ffa355')
  top.addColorStop(0.84, '#ff4d1fd8')
  top.addColorStop(1, '#ffdd91a8')
  c.fillStyle = top
  c.beginPath()
  c.ellipse(0, 0.03, 1, 0.88, 0, PI, PI * 2)
  for (let i = 0; i < 6; i++) {
    const q = 1 - i / 3
    c.quadraticCurveTo(q - 0.16, 0.32, q - 1 / 3, 0)
  }
  c.closePath()
  c.fill()
  c.lineWidth = 0.028
  c.strokeStyle = '#ffdb90'
  c.stroke()
  for (let i = -4; i <= 4; i++) {
    c.beginPath()
    c.moveTo(0.24 * i, 0)
    c.quadraticCurveTo(0.21 * i, -0.64, 0.047 * i, -0.8)
    c.lineWidth = 0.013
    c.strokeStyle = '#fff2b897'
    c.stroke()
  }
  c.restore()
}
function jellyfish(c, rand) {
  wash(c, 0, 0, 1024, 256, '#16264a', '#103272', '#102156', '#071a36', '#060f2a')
  for (let i = 0; i < 27; i++)
    bloom(c, rand, rand() * 1010, rand() * 116 + 18, 6 + 14 * rand(), 0.9 * rand() - 0.45)
  for (const [x, y, r, a] of [
    [67, 103, 28, -0.16],
    [186, 66, 46, -0.48],
    [273, 121, 32, 0.43],
    [440, 54, 51, 0.28],
    [583, 85, 28, 0.39],
    [686, 58, 41, -0.41],
    [769, 133, 23, 0.61],
    [882, 61, 53, 0.03],
    [978, 99, 22, 0.63]
  ])
    bloom(c, rand, x, y, r, a)
  for (let i = 0; i < 410; i++) dot(c, rand() * 1024, rand() * 234, rand() * 1.2 + 0.24, '#ade4ff80')
  wash(c, 0, 134, 1024, 122, '#07132800', '#05133299', '#041126ed')
}

function paper(c, rand, type) {
  wash(c, 0, 0, 512, 256, '#341422', '#ed663b', '#e73826', '#640e1f')
  for (let i = 0; i < 4; i++) {
    const x = i * 128
    const g = c.createLinearGradient(x, 0, x + 128, 0)
    g.addColorStop(0, '#310721da')
    g.addColorStop(0.35, '#ffae7533')
    g.addColorStop(0.7, '#ef542900')
    g.addColorStop(1, '#250828e6')
    c.fillStyle = g
    c.fillRect(x, 0, 128, 256)
    type(c, '波浜夜市'[i], x + 64, 106, 119, '#fff3c2', 109, true)
    for (let y = 207; y < 235; y += 7) {
      c.strokeStyle = '#ffc785'
      c.lineWidth = 2
      c.beginPath()
      c.moveTo(x, y)
      c.bezierCurveTo(x + 17, y - 27, x + 40, y + 28, x + 66, y)
      c.bezierCurveTo(x + 95, y - 29, x + 115, y + 21, x + 128, y)
      c.stroke()
    }
  }
  for (let i = 0; i < 540; i++) {
    c.fillStyle = i % 2 ? '#fff4ce21' : '#26163933'
    c.fillRect(rand() * 512, rand() * 248, 1.5 + rand() * 6, 1 + rand())
  }
}
function silk(c, rand, type) {
  c.save()
  c.scale(1, 0.5625)
  const g = c.createRadialGradient(93, 237, 16, 95, 253, 272)
  g.addColorStop(0, '#fff9cd')
  g.addColorStop(0.45, '#ffac51')
  g.addColorStop(0.81, '#d7321c')
  g.addColorStop(1, '#6d1628')
  c.fillStyle = g
  c.fillRect(0, 0, 192, 512)
  for (let j = 0; j < 540; j++) {
    c.fillStyle = j % 2 ? '#fffbd536' : '#4318452e'
    c.fillRect(rand() * 181, rand() * 511, 2 + rand() * 13, 0.44 + rand())
  }
  for (let j = 0; j <= 35; j++) {
    c.fillStyle = '#7727236a'
    c.fillRect(0, j * 15 - 3, 192, 3)
    c.fillStyle = '#ffdeac52'
    c.fillRect(0, j * 15, 192, 2)
  }
  for (let i = 0; i < 2; i++) type(c, '波浜'[i], 96, 169 + 177 * i, 159, '#571832', 165, true)
  for (const y of [36, 470]) {
    c.fillStyle = '#441c33'
    c.fillRect(0, y - 4, 192, 8)
    c.fillStyle = '#ffdc7b'
    c.fillRect(0, y, 192, 3)
  }
  c.restore()
}
function playbill(c, type) {
  const light = '#ffecb6'
  wash(c, 0, 0, 192, 224, '#6c163a', '#ca152b', '#4e132c')
  c.save()
  c.translate(96, 112)
  for (let j = 0; j < 16; j++) {
    c.rotate(PI / 8)
    path(c, j % 4 ? '#e05727' : '#ffad46', 'M 0 0 L-5 -87 L 0 -104 L 5 -87 Z')
  }
  c.restore()
  dot(c, 96, 112, 39, '#bb1230')
  path(c, light, 'M96 43L104 101L149 112L104 120L96 181L88 120L43 112L88 101Z')
  dot(c, 96, 112, 9, '#f7722f')
  type(c, '星 空', 96, 49, 33, light, 138, true)
  type(c, 'E N C O R E', 96, 191, 20, light, 148)
}
function lodge(c, rand) {
  wash(c, 0, 0, 512, 256, '#271322', '#ee8b34', '#ffd098', '#ffb16c', '#63302b')
  for (let i = 0; i < 4; i++) {
    const x = i * 128
    if (i === 1 || i === 3) {
      const y = 112 + rand() * 28
      dot(c, x + 47, y, 11, '#461b29a5')
      dot(c, x + 51, y - 9, 6, '#3915278f')
      c.fillStyle = '#37172b93'
      c.beginPath()
      c.moveTo(x + 36, y + 12)
      c.lineTo(x + 58, y + 9)
      c.lineTo(x + 74, 237)
      c.lineTo(x + 17, 237)
      c.fill()
    }
    for (let k = 0; k <= 4; k++) {
      c.fillStyle = '#542723bd'
      c.fillRect(x + 32 * k, 4, 3, 246)
    }
    c.fillStyle = '#441826'
    c.fillRect(x, 0, 9, 256)
    c.fillStyle = '#ffa658'
    c.fillRect(x + 7, 0, 1, 256)
    c.fillStyle = '#57192743'
    c.fillRect(x, 63, 121, 115)
  }
  c.fillStyle = '#351627'
  for (let k = 0; k <= 7; k++) c.fillRect(0, 36 * k, 512, 5)
  c.fillRect(504, 0, 8, 256)
  c.fillRect(0, 210, 512, 46)
  c.fillRect(0, 0, 512, 10)
  c.fillStyle = '#ab5245'
  for (let k = 0; k < 63; k++) c.fillRect(k * 8, 217, 1, 32)
}
function curtain(c, rand, type) {
  wash(c, 0, 0, 832, 332, '#240e26', '#772041', '#380724', '#220d26')
  for (let i = 0; i <= 17; i++) {
    const x = i * 49
    const fold = c.createLinearGradient(x, 0, x + 49, 0)
    fold.addColorStop(0, '#1a051e91')
    fold.addColorStop(0.32, '#ed555347')
    fold.addColorStop(0.83, '#6a172747')
    fold.addColorStop(1, '#150625a6')
    c.fillStyle = fold
    c.fillRect(x, 0, 49, 332)
  }
  const opal = '#ffe39a'
  for (let i = 0; i < 60; i++) dot(c, rand() * 826, rand() * 325, rand() * 1.64 + 0.21, '#ffa56f')
  for (const sign of [1, -1]) {
    c.save()
    c.translate(416, 166)
    c.scale(sign, 1)
    for (let i = 0; i < 5; i++) {
      c.save()
      c.translate(324, -7)
      c.rotate(-0.81 + 0.405 * i)
      path(c, opal, 'M0 0 L-9 -50 L0 -98 L8 -50 Z')
      c.restore()
    }
    path(c, '#e69051', 'M324 21 L276 81 L324 56 L372 81 Z')
    path(c, opal, 'M324 44 L301 4 L324 -37 L347 4 Z')
    path(c, '#fffbe0', 'M324 32 L311 5 L324 -26 L337 5 Z')
    for (const v of [1, -1]) {
      c.save()
      c.scale(1, v)
      path(c, opal, 'M-1 -154H399V154H0', 5)
      path(c, opal, 'M-1 -139H368L385 -122V-73', 2)
      path(c, opal, 'M278 -114L366 -114L366 -65', 2)
      c.restore()
    }
    c.restore()
  }
  type(c, '星空劇場', 419, 142, 131, '#1d0b26', 478, true)
  type(c, '星空劇場', 416, 136, 131, '#ffedbd', 478, true)
  type(c, 'H O S H I Z O R A', 416, 250, 46, '#ffc26d', 486)
}

export function* nightGlass(card, rand, type) {
  yield
  card('curtain', c => curtain(c, rand, type))
  yield
  card('playbill', c => playbill(c, type))
  yield
  card('lantern', c => silk(c, rand, type))
  yield
  card('shoji', c => lodge(c, rand))
  yield
  card('noren', c => paper(c, rand, type))
  yield
  card('aquarium', c => tank(c, rand))
  yield
  card('lightwell', c => jellyfish(c, rand))
  yield
  card('tide', c => {
    wash(c, 0, 0, 832, 180, '#1b3257', '#0d273c', '#061631')
    type(c, '青波水族館', 492, 66, 89, '#c4ffff', 545, true)
    type(c, 'A O N A M I    •    A Q U A R I U M', 494, 143, 33, '#7be3fb', 590)
    for (let i = 0; i < 3; i++)
      path(c, i === 2 ? '#ffce77' : '#a9f9ff', 'M29 ' + (63 + i * 31) + ' q36 -41 71 -4 t72 -5', 11)
  })
}
