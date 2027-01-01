// Original wrap artwork. The nose is at x = -640 and the sill is at y = 470.
// Most sheets are folded at y = 0. Offset designs also use the other flank.
// Specify the replaceable ink as a channel difference in linear RGB so a
// single shared texture serves every driver's accent, in both renderers.
export const patterns = {
  apex: { draw: grandPrix, ink: [1.08, -1.08, 0], full: true },
  sunset: { draw: afterglow, ink: [1.23, -1.23, 0] },
  blossom: { draw: blossom, ink: [1.15, -1.15, 0] },
  deco: { draw: gala, ink: [1.08, 0, -1.08] },
  camo: { draw: camouflage, ink: [0, 1.08, -1.08] },
  pop: { draw: comic, ink: [0, 1.14, -1.14] },
  slalom: { draw: slalom, ink: [1.09, -1.09, 0] },
  shark: { draw: warbird, ink: [1.19, -1.19, 0] },
  vortex: { draw: vortex, ink: [-1.1, 1.1, 0] },
  ridge: { draw: alpine, ink: [-1.18, 1.18, 0] },
  magma: { draw: magma, ink: [1.18, 0, -1.18] },
  tag: { draw: graffiti, ink: [1.18, -1.18, 0], full: true },
  orbit: { draw: orbit, ink: [-1.14, 0, 1.14], full: true },
  strip: { draw: superStock, ink: [1.15, -1.15, 0] },
  groupa: { draw: groupA, ink: [1.14, -1.14, 0] },
  endurance: { draw: nightStint, ink: [-1.12, 1.12, 0], full: true },
  oval: { draw: speedway, ink: [1.1, -1.1, 0], full: true },
  hive: { draw: honeycomb, ink: [-1.1, 1.1, 0] }
}

const ink = '#0b1120'
const cream = '#fff7e5'
const tau = 2 * Math.PI

// Commands draw into the existing wrap. No extra meshes or materials.
function studio(c) {
  c.lineJoin = 'round'
  function paint(d, tint, stroke = 0, trap = ink) {
    const p = new Path2D(d)
    if (stroke) {
      c.strokeStyle = trap
      c.lineWidth = stroke * 2
      c.stroke(p)
    }
    c.fillStyle = tint
    c.fill(p)
  }
  function line(d, width, tint) {
    c.strokeStyle = tint
    c.lineWidth = width
    c.stroke(new Path2D(d))
  }
  function circle(x, y, r, tint) {
    c.beginPath()
    c.arc(x, y, r, 0, tau)
    c.fillStyle = tint
    c.fill()
  }
  function box(x, y, w, h, tint) {
    c.fillStyle = tint
    c.fillRect(x, y, w, h)
  }
  function clip(d, draw) {
    c.save()
    c.clip(new Path2D(d))
    draw()
    c.restore()
  }
  function gradient(top, bottom, ...inks) {
    const g = c.createLinearGradient(0, top, 0, bottom)
    inks.forEach((tint, i) => g.addColorStop(i / (inks.length - 1), tint))
    return g
  }
  return { paint, line, circle, box, clip, gradient }
}

// Offset endurance stripe, hand-cut numerals and a single flared rear haunch.
function grandPrix(c) {
  const { paint, line, box, circle } = studio(c)
  const red = '#ff3618'
  box(-660, -157, 1320, 153, ink)
  box(-660, -148, 1320, 135, cream)
  box(-660, -121, 1320, 98, red)
  box(-660, -135, 1320, 8, red)
  box(-660, -66, 1320, 6, ink)
  for (const side of [-1, 1]) {
    c.save()
    c.scale(1, side)
    const sill = 'M-665 425 H140 Q284 425 334 306 T529 207 H664'
    line(sill, 109, ink)
    line(sill, 94, cream)
    line(sill, 58, red)
    line(sill, 9, cream)
    paint('M-655 198 H-475 Q-294 198 -251 313 Q-334 224 -477 232 H-655 Z', cream, 5)
    c.restore()
  }
  // A flag on the opposite rear quarter balances the offset stripe
  // above the bumper. It remains in view from the chase camera.
  for (let i = 0; i < 5; i++) {
    for (let j = 0; j < 3; j++) {
      box(442 + i * 41, 63 + j * 41, 42, 42, (i + j) % 2 ? cream : ink)
    }
  }
  c.translate(52, -9)
  c.scale(0.82, 0.82)
  c.rotate(Math.PI / 2)
  circle(0, 0, 128, ink)
  circle(0, 0, 120, cream)
  circle(0, 0, 110, red)
  circle(0, 0, 104, cream)
  c.transform(1, 0, -0.16, 1, -8, 0)
  paint('M-79 -55 H-18 L-5 -41 V-8 L-51 26 V31 H-5 V56 H-79 V12 L-33 -22 V-30 H-53 V-16 H-79 Z', ink)
  paint('M44 -55 H78 V8 H89 V31 H78 V56 H51 V31 H2 V10 Z M51 -26 L29 8 H51 Z', ink)
}

// A striped sun descending into haze behind a skyline and a perspective grid.
function afterglow(c) {
  const { paint, line, clip, box, circle, gradient } = studio(c)
  const pink = '#ff2386'
  const night = '#131135'
  const cyan = '#27edfa'
  const city = 'M-675 309 Q-550 253 -291 296 Q-17 345 120 178 Q268 -5 652 73 V459 H-676 Z'
  paint(city, gradient(33, 350, night, '#592484', pink, '#120d35'), 6, cyan)
  clip(city, () => {
    circle(357, 226, 147, gradient(79, 326, '#fff47d', '#ff9141', pink))
    for (let i = 0; i < 8; i++) box(203, 177 + 16 * i, 314, 3 + i, '#882582')
    for (let i = 0; i < 28; i++) {
      const x = i * 33 - 180
      const y = 280 - Math.abs(309 - x) * 0.22 + 69 * Math.sin(i * 4) ** 2
      box(x, y, 34, 345 - y, night)
      box(x + 6, y - 13, 8, 14, night)
      for (let j = 0; j < 3; j++) box(x + 17, y + 6 + j * 12, 9, 5, i % 3 ? cyan : pink)
    }
    box(-664, 331, 1328, 141, night)
    for (let i = -17; i <= 9; i++) line(`M${340 + 63 * i} 331 l${51 * i} 143`, 4, pink)
    for (const y of [335, 349, 371, 402, 445]) box(-665, y, 1330, 5, cyan)
  })
  const sun = gradient(0, 151, '#ffe978', '#ff7956', pink)
  // A smaller striped setting sun carries the horizon over the deck.
  circle(515, 0, 105, night)
  circle(515, 0, 91, sun)
  for (let i = 0; i < 5; i++) box(425, 16 + i * 16, 180, 3 + i, night)
  paint('M380 68 L473 32 L508 66 L555 45 L650 77 V96 H380 Z', night)
  line('M379 90 H650 M411 106 H650', 6, cyan)
  circle(-363, 0, 158, night)
  circle(-363, 0, 150, sun)
  for (let i = 0; i < 7; i++) box(-523, 40 + i * 16, 320, 3 + i, night)
  paint('M-645 0 H-289 L-345 34 H-645 Z M-231 149 L-76 31 H238 L85 89 Z', night)
  paint('M-645 14 H-327 L-353 25 H-645 Z M-205 131 L-65 48 H154 Z', cyan)
  for (let i = 0; i < 4; i++) box(-660, 177 + 15 * i, 453 - 53 * i, 10 - i, i % 2 ? pink : night)
}

// A sumi-brush bough and sprays of cherry flowers. Sparse pale silhouettes
// leave the owner's paint visible even on the lower doors.
function blossom(c) {
  const { paint, line, circle } = studio(c)
  const rose = '#ff3a75'
  const petal = '#ffd2dd'
  const bark =
    'M-666 455 Q-478 348 -322 348 Q-108 329 -6 198 Q78 85 322 98 Q478 115 668 27 L679 78 Q521 147 328 137 T20 227 Q-143 375 -275 382 L-499 411 L-666 511 Z'
  paint(bark, ink, 7, cream)
  line('M-651 458 Q-512 369 -261 359 M66 165 Q201 81 400 120', 6, '#d79754')
  paint(
    'M-626 40 Q-322 276 -98 18 Q-263 279 -628 74 Z M105 175 Q166 413 444 313 Q152 438 81 177 Z M-268 355 Q-393 271 -358 206 Q-367 277 -214 348 Z',
    ink
  )
  paint(
    'M-578 39 Q-455 116 -333 105 Q-462 86 -621 0 Z M-98 266 Q62 377 237 239 Q86 389 -150 287 Z M467 174 Q603 265 657 234 V321 Z',
    rose
  )
  function bloom(x, y, r) {
    c.save()
    c.translate(x, y)
    c.scale(r / 60, r / 60)
    c.rotate(0.6 * Math.sin(x))
    for (let i = 0; i < 5; i++) {
      paint('M0 6 Q-37 -28 -16 -57 L0 -49 L14 -59 Q35 -38 0 6 Z', i % 2 ? petal : cream, 3)
      paint('M0 2 Q-17 -17 -9 -41 L0 -31 L11 -45 Q18 -30 0 2 Z', rose)
      line('M0 0 L0 -24', 2, ink)
      circle(0, -23, 3, '#ffb72d')
      c.rotate(tau / 5)
    }
    circle(0, 0, 13, ink)
    circle(0, 0, 7, '#ffb72d')
    c.restore()
  }
  for (const args of [
    [-417, 92, 73],
    [-309, 131, 47],
    [-270, 69, 29],
    [-152, 66, 44],
    [-511, 377, 51],
    [-359, 251, 46],
    [-262, 356, 68],
    [-166, 311, 34],
    [14, 229, 78],
    [110, 146, 44],
    [232, 292, 58],
    [316, 339, 29],
    [354, 111, 61],
    [446, 152, 33],
    [551, 75, 67]
  ])
    bloom(...args)
  for (let i = 0; i < 27; i++) {
    const x = -607 + 47 * i
    const y = 262 + 159 * Math.sin(i * 0.94)
    paint(`M${x} ${y} q-3 -21 34 -23 q-8 23 -34 23 Z`, i % 3 ? rose : petal, 2)
  }
}

// Interlocking gilt arches with fluted shoulders and an arrowhead centre.
function gala(c) {
  const { paint, line, clip, box, gradient } = studio(c)
  const gold = gradient(0, 448, '#ffbb39', '#fff296', '#c88017', '#ffdc6c', '#e0811c')
  const fan = 'M-664 260 H-530 L-188 140 H134 L484 278 H668 V472 H-666 Z'
  paint(fan, ink, 7, gold)
  clip(fan, () => {
    for (let i = -4; i <= 4; i++) {
      const x = i * 162
      for (let j = 0; j < 5; j++) {
        const y = 144 + j * 31
        line(`M${x - 103} 489 V${y + 134} q0 -49 103 -134 q103 85 103 134 V489`, 5, gold)
      }
      paint(`M${x} 325 l35 37 -35 82 -35 -82 Z`, gold)
      paint(`M${x} 342 l21 23 -21 52 -21 -52 Z`, ink)
    }
  })
  box(-667, 0, 1334, 31, ink)
  for (const x of [-383, 18, 415]) {
    const plume = `M${x - 239} -5 l209 141 h89 l182 -141 Z`
    paint(plume, ink, 6, gold)
    for (let i = 0; i < 5; i++)
      line(`M${x - 254 + i * 46} 0 l${234 - i * 43} 119 h${40 + 6 * i} L${x + 252 - i * 45} 0`, 4, gold)
    paint(`M${x - 152} -1 l151 75 132 -75 Z`, gold)
    paint(`M${x - 98} -1 l97 46 88 -46 Z`, ink)
  }
  box(-667, 0, 1334, 9, gold)
  box(-667, 440, 1334, 13, gold)
}

// Digital camouflage in interlocking fields of three tile scales. The same
// quantised mosaic appears on both the high-detail and opponent shell.
function camouflage(c) {
  const { paint, box } = studio(c)
  const lime = '#baff22'
  const stencil = [ink, '#253841', '#7e9686', '#e7ebd6', lime]
  for (let j = 0; j < 15; j++) {
    for (let i = -20; i < 21; i++) {
      const v = Math.sin(i * 0.62 + j * 0.52) + Math.cos(i * 0.54 - j * 0.77) + Math.sin(i + j * 1.76) * 0.6
      if (v < -0.43) continue
      const tint = stencil[v < -0.17 ? 3 : v < 0.55 ? 0 : v < 1.22 ? 1 : v < 2 ? 2 : 4]
      box(i * 32, j * 32, 33, 33, tint)
      if ((i + j) % 3) box(i * 32 - 16, j * 32 + 16, 17, 33, tint)
    }
  }
  paint('M-665 103 H-64 L-13 155 H663 V228 H-39 L-90 177 H-665 Z', ink, 4, cream)
  paint('M-665 102 H-64 L-11 154 H663 V164 H-16 L-68 112 H-665 Z M-662 160 H-445 L-432 170 H-662 Z', lime)
  for (let i = 0; i < 6; i++) {
    paint(`M${-306 + 35 * i} 121 h23 l-28 43 h-23 Z`, i === 1 ? cream : lime)
    box(189 + 46 * i, 184, 29, 21, i < 2 ? lime : cream)
  }
  box(-668, 426, 1336, 32, ink)
  box(-668, 448, 1336, 9, lime)
}

// Pop-art impact frames, offset colour separations and coarse halftones.
function comic(c) {
  const { paint, circle, clip } = studio(c)
  const red = '#fc1d4d'
  const lemon = '#ffed09'
  const field =
    'M-651 177 L-383 249 L-488 122 L-117 268 L-148 157 L101 338 L494 232 L399 335 L656 296 V460 L105 404 L140 489 L-320 384 L-439 451 L-646 414 Z'
  paint(field, red, 10)
  clip(field, () => {
    for (let i = 0; i < 52; i++)
      for (let j = 0; j < 10; j++) circle(i * 26 - 679 + (j % 2) * 13, 173 + 30 * j, 3 + 0.8 * j, ink)
  })
  paint(
    'M-663 262 L-106 362 L-368 246 L-201 363 L-661 315 Z M65 112 L426 8 L349 77 L681 29 V117 L324 156 L374 99 Z',
    cream,
    9
  )
  paint('M-652 41 L-557 38 L-577 123 L-435 29 L-370 164 L-282 22 L-159 94 L-222 -12 H-652 Z', lemon, 9)
  paint('M-550 0 L-489 76 L-479 11 L-393 109 L-313 0 Z M321 131 L443 74 L415 148 L680 71 V168 Z', red, 8)
  paint(
    'M-214 292 L-38 341 L23 208 L67 308 L276 119 L206 271 L521 189 L279 320 L361 387 L193 375 L153 463 L84 373 L-54 434 L-23 379 Z',
    lemon,
    10
  )
  paint(
    'M-79 344 L22 359 L36 293 L77 338 L198 225 L169 297 L324 258 L230 314 L275 357 L159 337 L139 397 L105 345 L15 389 Z',
    cream,
    6
  )
  paint('M-480 431 L-30 472 L-299 479 Z M-73 220 L-48 191 L-17 279 Z M442 410 L638 386 V434 Z', lemon, 6)
}

// Vintage five-colour ski stripes. A single continuous ribbon spans three
// body panels. A hairline key at each edge keeps it sharp on similar paint.
function slalom(c) {
  const { line, box, circle } = studio(c)
  const colours = ['#561e43', '#e22032', '#ff6417', '#ffb50d', '#fff4af']
  const track = 'M-665 399 H-200 Q-82 399 -16 281 L44 176 Q95 88 212 88 H663'
  line(track, 151, ink)
  line(track, 141, cream)
  for (let i = 0; i < 5; i++) {
    c.save()
    c.translate(0, 26 * (i - 2))
    line(track, 27, colours[i])
    c.restore()
    box(-654, 34 + i * 21, 403 - 24 * i, 21, colours[4 - i])
    circle(-251 - 24 * i, 44.5 + 21 * i, 10.5, colours[4 - i])
  }
  line('M-672 20 H-245 Q-176 20 -140 83 L20 372 Q61 441 117 441 H656', 20, ink)
  line('M-672 20 H-245 Q-176 20 -140 83 L20 372 Q61 441 117 441 H656', 8, cream)
  for (const [r, tint] of [
    [88, ink],
    [82, cream],
    [68, colours[1]],
    [61, cream],
    [49, ink]
  ])
    circle(178, 323, r, tint)
  for (let i = 0; i < 3; i++) box(137 + 11 * i, 296 + 19 * i, 78 - i * 13, 12, colours[i + 2])
}

// Warplane nose art, with a separate eye and teeth that narrow towards
// the jaw hinge. The number of teeth stays readable on the compact shell.
function warbird(c) {
  const { paint, line, circle, box } = studio(c)
  const red = '#fe3829'
  const black = '#0f1922'
  const mouth =
    'M-661 199 C-532 262 -388 260 -185 153 Q-241 247 -353 274 Q-175 260 -51 224 Q-211 429 -489 426 L-661 389 Z'
  paint(mouth, red, 14, cream)
  paint(mouth, red, 7, black)
  paint('M-665 237 Q-483 342 -117 267 Q-366 425 -663 353 Z', black)
  for (let i = 0; i < 9; i++) {
    const x = -653 + 55 * i
    const y = 289 - (i - 4) ** 2 * 2.3
    paint(`M${x} ${y} l52 12 -46 ${55 - 2 * i} Z`, cream, 4)
    paint(`M${x + 19} ${369 - i * i * 0.91} l46 -9 -18 ${-46 + 3 * i} Z`, cream, 4)
  }
  c.save()
  c.translate(-26, 84)
  c.scale(0.91, 0.9)
  paint('M-514 15 Q-377 89 -239 26 Q-309 225 -462 138 Z', black, 8, cream)
  paint('M-478 51 Q-379 100 -275 55 Q-355 195 -437 123 Z', '#ffd431')
  circle(-394, 98, 43, black)
  circle(-410, 82, 12, cream)
  line('M-503 6 Q-371 77 -197 2', 15, red)
  c.restore()
  paint('M-265 151 L-4 15 L-123 144 L54 51 L-25 169 L137 115 L15 228 L-124 212 Z', black)
  for (let i = 0; i < 3; i++) {
    const x = 162 + i * 109
    paint(`M${x} 0 h67 l201 464 h-67 Z`, i === 1 ? cream : red, 9)
    for (let j = 0; j < 12; j++) circle(x + j * 16 - 17, j * 37 + 22, 4, black)
  }
  // Paired roundels on the tail flank the rear window.
  circle(530, 118, 65, cream)
  circle(530, 118, 58, black)
  paint('M530 66 L542 101 H579 L548 123 L560 161 L530 138 L500 161 L512 123 L481 101 H518 Z', cream)
  circle(530, 118, 13, red)
  box(-299, 439, 995, 33, black)
  box(-233, 447, 918, 8, cream)
}

// Alternating high-contrast optical ribbons. The waves tighten and fold
// towards the nose. The painted gaps are as important as the filled strokes.
function vortex(c) {
  const { paint, line } = studio(c)
  const lime = '#86ff1e'
  for (let i = -3; i < 17; i++) {
    const x = i * 102 - 591
    const d = `M${x} -2 c-245 162 316 136 86 292 s-125 126 -9 200 h54 c-168 -120 48 -109 40 -246 s-270 -148 -111 -246 Z`
    paint(d, i % 4 === 0 ? lime : i % 2 ? ink : cream, 5, i % 2 ? cream : ink)
  }
  const wave = 'M-665 332 C-441 491 -188 192 44 316 S484 465 667 199'
  line(wave, 66, ink)
  line(wave, 45, lime)
  line(wave, 13, ink)
  line('M-671 73 Q-493 6 -283 114 T159 95 T660 56', 15, ink)
}

// A snow line, glacial shadows, firs and a sun over the mountain pass.
function alpine(c) {
  const { paint, circle, gradient, box } = studio(c)
  const glacier = '#23eaff'
  circle(247, 196, 146, ink)
  circle(247, 196, 137, gradient(60, 302, '#fff69a', '#ff8033', '#e83a34'))
  const ridge =
    'M-672 180 L-518 224 L-362 110 L-233 216 L-152 172 L-23 274 L191 141 L229 187 L376 81 L457 176 L509 141 L664 188 V478 H-674 Z'
  paint(ridge, gradient(120, 397, '#192248', '#14619a', glacier), 7, cream)
  paint(
    'M-657 234 L-364 115 L-421 214 L-366 199 L-442 301 L-417 238 L-502 268 L-467 220 Z M-354 133 L-230 221 L-189 189 L-243 252 L-280 233 L-242 319 Z',
    glacier
  )
  paint(
    'M-25 285 L192 147 L161 220 L200 202 L164 275 L279 197 L379 87 L319 198 L374 161 L303 280 L332 212 L235 276 L276 220 L119 328 L132 262 Z',
    cream
  )
  paint(
    'M385 98 L456 184 L503 148 L548 196 L499 178 L429 243 L442 202 Z M-516 227 L-372 124 L-408 169 Z',
    glacier
  )
  paint('M-662 375 L-329 295 L-186 403 L172 326 L409 263 L646 304 V469 H-665 Z', '#17517a')
  box(-660, 421, 1320, 62, ink)
  for (let i = 0; i < 39; i++) {
    const x = -672 + i * 35
    const h = 40 + 61 * Math.sin(i * 0.32) ** 2 + 39 * Math.cos(i * 4.16) ** 2
    paint(`M${x} 439 l21 -44 h-14 l20 -35 h-12 l15 ${-h + 66} l15 ${h - 66} h-11 l19 35 h-13 l21 44 Z`, ink)
  }
  box(-649, 448, 1298, 9, glacier)
  paint('M-630 0 H-272 L-552 139 L-504 70 Z M69 -5 L206 103 L125 59 L124 88 L8 0 Z', ink, 7, cream)
  paint('M-648 0 H-354 L-519 54 Z M19 -4 L136 49 L56 0 Z', glacier)
}

// Broken basalt plates with layered hot seams, tapered forks and sparks.
function magma(c) {
  const { paint, line, circle, gradient, clip } = studio(c)
  const glow = '#ff5411'
  const core = '#ffc432'
  const rock =
    'M-674 382 L-431 337 L-466 273 L-291 258 L-411 77 L-567 132 L-649 94 V-3 H-250 L-152 120 L-99 83 L14 242 L251 211 L336 81 L496 126 L578 -11 H672 V471 H166 L18 345 L-180 447 L-263 403 L-649 498 Z'
  paint(rock, gradient(121, 454, '#1d1017', '#64302d', '#120f13'), 6, glow)
  clip(rock, () => {
    for (let i = 0; i < 12; i++) {
      const x = -694 + i * 116
      const y = 110 + 118 * Math.sin(17.3 * i)
      paint(`M${x} ${y} l-32 -89 51 -50 66 15 33 103 -59 94 Z M${x} ${y} l58 88 52 98 -93 28 -63 -114 Z`, ink)
      const fault = `M${x + 23} ${y - 131} l-46 76 24 54 -39 99 54 43 -16 98 69 97`
      line(fault, 17, '#ad2415')
      line(fault, 9, glow)
      line(fault, 3, core)
      paint(`M${x} ${y} l37 17 18 58 67 -87 -69 66 -8 -45 Z`, glow)
    }
  })
  const split =
    'M-648 36 L-391 7 L-308 94 L-223 112 L-92 311 L17 296 L91 330 L177 253 L286 259 L355 197 L461 211 L582 91 L660 78'
  line(split, 40, '#9c1821')
  line(split, 26, glow)
  line(split, 9, core)
  for (let i = 0; i < 41; i++) {
    const y = 226 + 207 * Math.sin(i * 9.7)
    circle(-635 + i * 31, y, 3.8 + (i % 5), i % 4 ? glow : core)
  }
}

// A two-tone throw-up over wet paint. Hand-built lettering reads upright
// from either door, even though the sides occupy opposite halves of the map.
function graffiti(c) {
  const { paint, line, circle } = studio(c)
  const pink = '#ff3373'
  const blue = '#2afbfe'
  c.lineCap = 'round'
  for (const side of [-1, 1]) {
    c.save()
    c.scale(1, side)
    paint(
      'M-654 110 L-412 204 L-507 138 L-152 256 L-222 83 L4 240 L393 97 L360 173 L652 51 V367 L374 460 L514 335 L216 405 L252 368 L-70 448 L-136 394 L-521 482 L-412 409 L-667 442 Z',
      ink
    )
    for (let i = 0; i < 38; i++) {
      const x = 33 * i - 617
      const tint = i % 3 === 1 ? blue : pink
      const y = 146 + 100 * Math.sin(7.77 * i + side)
      circle(x, y, (i % 4) * 6 + 3, tint)
      circle(x - 15, y - 24, 4, ink)
      if (i % 4 === 0) line(`M${x} ${y} v77`, 10, tint)
    }
    paint(
      'M-664 213 L-156 289 L-345 195 L-6 321 L431 182 L534 217 L651 118 V189 L118 438 L224 376 L-244 446 L-137 405 L-672 333 Z',
      pink
    )
    line('M-645 400 Q-486 345 -361 417 M120 392 L526 191', 18, blue)
    if (side > 0) c.scale(-1, 1)
    c.rotate(-0.12)
    // "ZIP" in interleaved block letters.
    const zip =
      'M-237 235 L-84 210 L-93 271 L-178 337 L-70 316 L-101 389 L-283 413 L-254 354 L-165 270 L-255 298 Z M-71 233 L6 224 L-56 394 L-116 382 Z M14 219 Q211 165 162 288 Q143 338 38 343 L26 407 L-45 424 Z M56 286 Q118 289 113 258 Q82 248 70 258 Z'
    line(zip, 41, ink)
    line(zip, 25, blue)
    paint(zip, cream, 7)
    paint('M-262 391 L-132 342 L-161 365 Z M-95 374 L-47 277 L-73 376 Z M-18 403 L16 318 L6 393 Z', pink)
    c.restore()
  }
  line('M-662 -52 Q-376 88 -18 -32 T658 60', 121, ink)
  line('M-662 -52 Q-376 88 -18 -32 T658 60', 96, pink)
  line('M-662 -31 Q-376 103 -18 -12 T658 82', 13, cream)
  paint('M-533 -68 L-401 -155 L-454 -67 L-363 -130 L-379 -50 L-289 -117 L-337 -6 L-445 39 Z', blue, 11)
}

// Ringed worlds cross the upper body on a diagonal, with exposed wedges
// of basecoat and star clusters on opposing quarters.
function orbit(c) {
  const { paint, line, circle, clip, gradient } = studio(c)
  const ice = '#1aeeff'
  const mauve = '#ec67ba'
  const sky = 'M-672 -240 L-281 -196 Q-8 -181 127 -389 L261 -504 H654 V118 Q223 54 78 263 L-102 501 H-669 Z'
  paint(sky, gradient(-364, 352, '#09172c', '#272065', '#4a2061', '#061233'), 8, ice)
  clip(sky, () => {
    for (let i = 0; i < 165; i++) {
      const x = 645 * Math.sin(i * 5.95)
      const y = 484 * Math.cos(i * 53.1)
      if (i % 12 === 0) paint(`M${x} ${y} l7 20 19 3 -18 6 -8 18 -4 -17 -22 -7 21 -3 Z`, cream)
      else circle(x, y, 2 + (i % 4), i % 4 ? cream : ice)
    }
  })
  for (const [x, y, size] of [
    [-354, 51, 1],
    [342, -161, 0.84],
    [-92, -346, 0.49],
    [192, 311, 0.65]
  ]) {
    c.save()
    c.translate(x, y)
    c.scale(size, size)
    c.rotate(-0.41)
    const ring = 'M-226 0 C-226 -63 226 -63 226 0'
    line(ring, 31, ink)
    line(ring, 20, ice)
    circle(0, 0, 139, ink)
    circle(0, 0, 132, gradient(-132, 120, '#fff5cc', mauve, '#8847bf', '#180e38'))
    paint('M-79 -94 Q-12 -69 102 -70 Q6 -30 -79 -94 Z M-118 -54 Q0 -20 102 -48 Q24 -3 -118 -54 Z', cream)
    paint('M46 120 Q147 39 73 -105 Q191 33 46 120 Z', mauve)
    const arc = 'M-226 0 C-226 63 226 63 226 0'
    line(arc, 31, ink)
    line(arc, 20, ice)
    line(arc, 5, cream)
    c.restore()
  }
  line('M-670 -418 Q-158 -339 -133 -476 M179 498 Q415 262 665 272', 16, ice)
}

// Iridescent scale tiles break into an exposed painted centre and a hard
// diagonal at the shoulder, like the cells of an aerodynamic inlet.
function honeycomb(c) {
  const { paint, line, gradient } = studio(c)
  const mint = '#23ffb1'
  const teal = gradient(19, 425, '#1c6ab2', mint, '#126164')
  for (let j = 0; j < 10; j++) {
    for (let i = -9; i <= 9; i++) {
      const x = 74 * i + (j % 2) * 37
      const y = j * 64
      const strength = Math.min(1, Math.max(0, (x + 1.9 * y - 260) / 147, (-x - 1.6 * y - 130) / 153))
      if (strength < 0.2) continue
      c.save()
      c.translate(x, y)
      c.scale(0.9 * strength, 0.9 * strength)
      paint('M0 -40 L35 -20 V20 L0 40 L-35 20 V-20 Z', ink, 4, (i + j) % 4 ? teal : cream)
      paint('M-27 -15 L0 -31 L27 -15 L0 -6 Z', (i + j) % 5 ? teal : mint)
      paint('M0 0 L28 -11 V15 L0 31 Z', '#115466')
      c.restore()
    }
  }
  const blade = 'M-654 304 H-336 L-90 439 H-19 L228 5 H666'
  line(blade, 77, ink)
  line(blade, 53, mint)
  line(blade, 12, cream)
  paint('M-657 348 H-354 L-181 462 H-234 Z M263 58 H669 V112 H307 L125 289 Z', ink)
  for (let i = 0; i < 9; i++) paint(`M${314 + i * 33} 68 h20 l-19 32 h-20 Z`, i % 3 ? mint : cream)
}

// A blacked-out cowl, narrow coach lines and a transverse tail band like
// the high-contrast quarter-panel treatments of early street/strip cars.
function superStock(c) {
  const { paint, line, box } = studio(c)
  const stripe = '#ff3021'
  // The centre must stay matte black under the scoop at every ink colour.
  paint('M-649 -4H-155L-190 129Q-198 146 -219 143L-631 119Z', '#191a20')
  line('M-614 133L-215 156Q-188 157 -182 138L-161 57', 5, cream)
  line('M-636 124L-215 147Q-194 148 -189 133L-164 28', 7, stripe)
  box(416, -4, 103, 521, stripe)
  box(403, -4, 6, 521, cream)
  box(526, -4, 6, 521, cream)
  box(510, -4, 5, 521, ink)
  paint('M-602 300L270 283Q314 282 349 256L431 197V253L373 290Q352 304 279 305L-591 315Z', stripe)
  line('M-563 320L291 310Q351 310 376 295L399 281', 4, cream)
  for (let i = 0; i < 3; i++) {
    const x = -277 + i * 19
    paint('M' + x + ' 343l8 -1 -18 46h-8Z', cream, 3)
  }
}

// Period touring-car blocking: a contrasting nose, slashes folded up
// over the back wheel, and an uninterrupted door for the race number.
function groupA(c) {
  const { paint, line, box } = studio(c)
  const red = '#ff212b'
  paint('M-650 -2H-557L-498 242L-467 334L-275 449H-650Z', red)
  line('M-549 -3L-488 241L-452 335L-265 443', 9, cream)
  paint('M-632 518V438H10L291 321L462 -3H659V518Z', red)
  paint('M-644 494V476H-8L69 451L19 494Z', cream)
  line('M-273 429H8L278 315L449 -1', 8, cream)
  paint('M130 512L233 369L365 341L248 512Z', ink)
  paint('M164 510L259 377L293 366L193 510Z', cream)
  for (let i = 0; i < 3; i++) {
    const x = 103 + i * 55
    paint('M' + x + ' 317l80 -151h33l-76 136Z', red)
  }
  box(535, -4, 10, 189, cream)
  box(553, -4, 33, 189, ink)
}

// An endurance team's asymmetrical identification strip. The bright
// corner marks pick out the nose and both rear quarters under floodlights.
function nightStint(c) {
  const { box, paint, line } = studio(c)
  const hi = '#6fff13',
    graphite = '#0f1014',
    white = '#f3f3ed'
  box(-660, -124, 1320, 47, hi)
  box(-660, -137, 1320, 6, white)
  box(-660, -73, 1320, 16, graphite)
  paint('M-481 26L-207 72L-452 151L-379 87Z', white)
  paint('M-459 38L-245 75L-413 133L-354 85Z', hi)
  for (const s of [-1, 1]) {
    c.save()
    c.scale(1, s)
    paint('M-646 162L-506 234L-442 351L-567 405L-641 390Z', hi)
    paint('M-659 461L68 426L371 233L651 151V519H-659Z', graphite)
    paint('M112 412L419 192L656 104V158L426 244L203 408Z', white)
    paint('M199 408L461 223L652 159V192L493 251L287 393Z', hi)
    line('M-626 488L79 450L222 420', 15, hi)
    for (let x = 498; x < 608; x += 26) paint('M' + x + ' 307l16 -6 -44 77 -16 6Z', hi)
    c.restore()
  }
}

// A wide double-outlined numeral ahead of the door centre and a larger
// roof number for the overhead cameras. The stencil reads on both flanks.
function speedway(c) {
  const { paint, line, box } = studio(c)
  const color = '#ff2e14'
  function eight() {
    paint('M-54 -72H54L73 -49V-20L54 0L73 18V50L54 72H-54L-73 50V20L-54 0L-73 -21V-50Z', ink, 9, cream)
    paint('M-46 -62H46L61 -45V-23L39 0L61 23V45L45 62H-45L-61 45V23L-39 0L-61 -23V-45Z', color)
    for (const y of [-31, 31]) {
      box(-29, y - 13, 58, 26, ink)
      box(-19, y - 6, 38, 12, cream)
    }
  }
  c.save()
  c.translate(30, 0)
  c.rotate(-Math.PI / 2)
  c.scale(1.53, 1.66)
  eight()
  c.restore()
  for (const s of [-1, 1]) {
    c.save()
    c.scale(1, s)
    paint('M-650 517V319L-350 364L-74 424L193 385L403 274L654 240V521Z', cream)
    paint('M-650 517V380L-37 458L268 402L496 277L656 272V519Z', color)
    line('M-625 409L-88 492L309 436L488 357L651 325', 17, ink)
    paint('M-650 122L-308 175L-178 211L-436 188Z', color, 5, cream)
    for (let i = 0; i < 4; i++) {
      const z = 206 + i * 46
      paint('M' + z + ' 314l70 -106h32l-68 102Z', cream)
    }
    c.translate(-63, 351)
    c.rotate(-0.107)
    c.scale(1.16, 0.988)
    eight()
    c.restore()
  }
}
