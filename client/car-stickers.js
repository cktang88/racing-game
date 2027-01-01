// Die-cut graphics use the same keyline, backing ink and safe area as the
// original badges. All lettering is drawn with paths, including in a worker.
export const stickers = {
  four: sprintFour,
  sixtythree: sprint63,
  gt12,
  lm51: prototype51,
  panel: enduranceNumber,
  rally38,
  twentyfour: numberPlate,
  roundel,
  tlsport: tlSport,
  veloce,
  tealflag: tealFlag,
  shift,
  boost,
  turbo: impeller,
  pistons,
  dial: redline,
  peaks: mountains,
  fox: foxMask,
  skull: crossbones,
  moth: luna,
  ghost: phantom,
  mecha: machine,
  kraken,
  dice,
  cherry: cherries,
  tape: cassette,
  crown,
  rose,
  atom,
  planet: saturn,
  eight: eightBall,
  popart: pow
}

const ink = '#091727'
const pearl = '#fff7e3'
const red = '#ff383f'
const pink = '#fd3983'
const blue = '#3759dc'
const aqua = '#18e5f2'
const gold = '#ffb72c'
const lime = '#afff28'

function foxMask({ cut, paint, wings, line, disc }) {
  cut(
    'M480 66 L580 92 L689 31 L659 157 L747 129 L679 210 L731 204 L585 283 L480 345 L375 283 L229 204 L281 210 L213 129 L301 157 L271 31 L380 92 Z'
  )
  wings(() => {
    paint('M0 79 L105 112 L187 51 L158 184 L127 229 L0 328 Z', pearl)
    paint('M100 124 L175 73 L149 173 Z M0 82 L46 106 L22 107 L44 140 L0 116 Z', red)
    paint('M10 169 Q75 154 139 128 Q109 203 48 199 L15 233 L24 185 Z', ink)
    paint('M35 176 L114 148 Q77 196 35 176 Z', gold)
    disc(69, 170, 9, ink)
    paint('M49 214 L141 169 L117 212 L51 243 L98 207 Z M144 218 L209 153 L189 206 Z', red)
    line('M22 264 L67 248 M42 268 L82 245', 6, red)
    paint('M255 72 L321 44 L292 118 L390 73 L292 160 L305 119 L254 148 Z', red, 6)
    disc(339, 183, 18, ink)
    disc(339, 183, 10, gold)
  })
  paint('M444 255 L480 245 L516 255 L480 282 Z', ink)
  paint('M454 286 L480 295 L506 286 L480 312 Z', red)
}

function crossbones({ cut, paint, wings, line, disc }) {
  wings(() => {
    cut(
      'M28 124 L279 64 Q294 25 332 54 Q367 21 389 69 Q434 84 385 119 Q376 145 320 127 L68 196 L337 250 Q372 216 395 248 Q438 286 393 299 Q388 345 338 329 Q295 343 281 307 L46 250 Z',
      pearl
    )
    line('M212 115 L344 82 M205 258 L331 284', 12, '#a4c3d6')
  })
  cut(
    'M480 37 Q659 37 642 177 L617 210 L613 261 L567 261 L564 325 L480 347 L396 325 L393 261 L347 261 L343 210 L318 177 Q301 37 480 37 Z',
    pearl
  )
  wings(() => {
    paint('M16 164 L116 121 Q142 209 86 214 Q32 231 16 164 Z', ink)
    line('M54 170 L95 195 M61 204 L90 156', 14, pink)
    paint('M7 195 L35 248 H2 Z M69 232 L110 218 L96 247 L73 254 Z', ink)
    for (let i = 0; i < 3; i++) line(`M${14 + 29 * i} 282 v44`, 11, ink)
  })
  paint('M431 50 L487 49 L466 86 L516 78 L474 141 L479 103 L433 116 L465 65 Z', pink)
}

function luna({ cut, paint, line, wings, disc }) {
  wings(() => {
    cut(
      'M8 152 Q197 16 412 66 Q435 177 234 226 Q289 280 371 251 Q341 347 147 328 L89 289 L7 301 Z',
      '#2c2267'
    )
    paint('M32 163 Q196 47 390 82 Q321 211 147 188 Z', '#c992ff')
    paint('M70 181 L283 94 L249 137 L316 126 L218 185 L274 157 L260 195 Z', '#4328ac')
    paint('M35 206 Q143 115 185 168 Q261 247 351 278 Q246 354 119 295 Z', aqua)
    paint('M34 198 Q153 168 165 221 Q193 297 301 294 Q234 321 131 281 Z', '#7540d8')
    for (const [x, y, r] of [
      [254, 132, 48],
      [137, 250, 32]
    ]) {
      disc(x, y, r, ink)
      disc(x, y, r * 0.8, gold)
      disc(x, y, r * 0.56, ink)
      disc(x - 6, y - 6, r * 0.21, pearl)
    }
    for (let i = 0; i < 5; i++) disc(166 + 37 * i, 81 - 0.12 * 37 * i, 7 - i * 0.5, pearl)
    line('M4 158 Q43 52 100 53', 18, ink)
    line('M4 158 Q43 52 100 53', 8, gold)
  })
  cut('M480 121 Q529 136 520 202 L480 344 L440 202 Q431 136 480 121 Z')
  paint('M480 144 L505 189 L480 290 L455 189 Z', gold)
}

function phantom({ cut, paint, line, disc }) {
  cut(
    'M86 127 L364 138 Q422 24 550 44 Q650 45 711 174 Q795 150 806 114 Q841 183 740 241 L777 321 L683 288 L614 339 L531 291 L440 329 L314 268 L134 285 L253 219 L55 206 L211 166 Z',
    pearl
  )
  paint(
    'M154 153 L418 164 Q418 91 478 64 Q401 158 482 243 L421 225 L473 290 L324 251 L210 271 L321 205 L130 194 L263 171 Z',
    aqua
  )
  paint('M506 163 L564 137 L617 162 L667 126 L702 176 L664 226 L624 197 L571 231 L520 205 Z', ink)
  line('M540 178 L570 193 L589 174 M636 172 L655 185 L677 152', 12, pink)
  paint('M564 255 L684 221 L643 267 L608 250 Z', ink)
  disc(825, 260, 29, ink)
  disc(825, 260, 18, pink)
  paint('M850 59 L875 105 L916 120 L876 133 L853 177 L836 135 L792 121 L836 105 Z', aqua, 8)
}

function machine({ cut, paint, line, wings, disc }) {
  cut(
    'M480 50 H618 L652 96 H744 L730 163 L855 110 L807 256 L677 245 L627 303 H536 L480 344 L424 303 H333 L283 245 L153 256 L105 110 L230 163 L216 96 H308 L342 50 Z'
  )
  wings(() => {
    paint('M0 67 H124 L161 109 L116 140 H0 Z M127 157 H189 V215 L132 283 H41 L0 313 V224 Z', '#798cac')
    paint('M7 72 H121 L135 90 H26 Z M151 122 H237 L217 154 H176 L147 192 Z', pearl)
    paint('M11 157 L148 143 L109 206 L33 188 Z M207 172 L349 139 L298 236 L254 235 L270 199 L195 218 Z', aqua)
    paint('M18 165 L131 159 L102 177 Z M237 180 L321 155 L313 175 Z', pearl)
    disc(192, 215, 25, ink)
    disc(192, 215, 15, gold)
    line('M39 264 L74 231 M73 266 L103 236', 10, ink)
  })
  paint('M480 59 L525 113 L480 151 L435 113 Z M480 184 L514 245 L480 300 L446 245 Z', red, 6)
}

function kraken({ cut, paint, wings, disc, line }) {
  wings(() => {
    cut(
      'M3 158 Q176 293 258 163 Q304 87 229 87 Q276 34 337 91 Q416 195 225 238 Q301 273 404 198 Q454 301 325 311 Q221 319 136 260 Q209 321 144 341 Q72 305 8 299 Z',
      '#843cf1'
    )
    paint(
      'M162 209 Q304 179 274 92 Q345 109 307 161 Q266 205 162 209 Z M213 256 Q295 301 409 227 Q378 317 213 256 Z',
      '#f590d6'
    )
    for (let i = 0; i < 5; i++) disc(208 + i * 34, 288 + 12 * Math.sin(i * 0.6), 8, aqua)
  })
  cut(
    'M480 42 Q626 48 643 171 L593 233 L587 284 L530 255 L480 324 L430 255 L373 284 L367 233 L317 171 Q334 48 480 42 Z',
    '#8c53ff'
  )
  wings(() => {
    paint('M0 61 Q94 61 121 130 L71 107 L86 126 L0 95 Z', '#bb96ff')
    paint('M4 173 L127 121 L110 210 L45 213 Z', ink)
    paint('M32 180 L100 152 L83 188 L50 194 Z', lime)
    line('M61 171 L66 189', 12, ink)
    paint('M8 210 L42 230 L0 293 Z', '#cc96ff')
  })
}

function dice({ c, cut, paint, disc, line }) {
  line('M88 279 L316 178 M104 208 L308 170 M625 211 L864 194 M606 207 L797 287', 24, ink)
  line('M88 279 L316 178 M104 208 L308 170 M625 211 L864 194 M606 207 L797 287', 10, red)
  for (const sign of [-1, 1]) {
    c.save()
    c.translate(480 + 132 * sign, 191)
    c.rotate(sign * 0.27)
    cut('M-110 -97 L38 -127 L122 -53 L115 79 L-37 133 L-114 69 Z', red)
    paint('M-110 -97 L-28 -22 L-37 133 L-114 69 Z', '#ad1652', 5)
    paint('M-110 -97 L38 -127 L122 -53 L-28 -22 Z', '#ff8c7c', 5)
    disc(-68, 16, 18, pearl)
    disc(-68, 71, 18, pearl)
    disc(5, -77, 18, ink)
    const dots =
      sign === -1
        ? [
            [2, 2],
            [89, -21],
            [41, 32],
            [0, 91],
            [89, 56]
          ]
        : [
            [2, 2],
            [42, 31],
            [89, 56]
          ]
    for (const [x, y] of dots) disc(x, y, 17, pearl)
    c.restore()
  }
  paint(
    'M83 59 L105 99 L148 114 L106 125 L83 172 L66 128 L28 114 L66 99 Z M865 49 L884 93 L925 108 L884 119 L865 160 L849 119 L807 108 L849 93 Z',
    gold,
    7
  )
}

function cherries({ cut, line, paint, wings, disc }) {
  wings(() => {
    line('M15 70 Q122 96 135 222', 37, ink)
    line('M15 70 Q122 96 135 222', 17, lime)
    cut('M232 243 Q240 141 139 173 Q46 126 31 227 Q20 314 113 332 Q203 361 232 243 Z', red)
    paint('M56 268 Q142 337 208 202 Q225 316 115 318 Z', '#c0144b')
    paint('M60 238 Q51 186 114 192 Q79 201 60 238 Z', pearl)
    disc(86, 222, 11, pearl)
    line('M255 171 L378 123 M267 212 L397 204 M263 255 L376 288', 27, ink)
    line('M255 171 L378 123 M267 212 L397 204 M263 255 L376 288', 11, pink)
  })
  cut('M337 70 Q395 24 473 67 Q548 17 672 63 Q571 118 503 97 Q424 156 337 70 Z', lime)
  paint('M361 68 L477 76 L649 63 L505 94 Z', '#177249')
}

function cassette({ cut, paint, line, disc }) {
  cut('M228 47 H732 L765 78 V297 L733 333 H227 L195 297 V78 Z')
  paint('M249 69 H706 L740 95 V243 H220 V93 Z', pearl)
  for (let i = 0; i < 4; i++) line(`M220 ${137 + i * 23} H740`, 24, [pink, '#fab629', aqua, blue][i])
  paint('M326 122 H634 Q693 167 634 217 H326 Q267 167 326 122 Z', ink)
  paint('M421 140 H542 V195 H421 Z', '#7286a6')
  for (const x of [357, 603]) {
    disc(x, 169, 35, pearl)
    disc(x, 169, 25, '#243453')
    disc(x, 169, 12, ink)
  }
  paint('M301 317 L337 260 H623 L659 317 Z', '#576d83')
  for (const x of [358, 408, 552, 602]) disc(x, 293, 13, ink)
  line('M332 92 H625', 10, ink)
  for (let i = 0; i < 3; i++) {
    paint(`M${79 + i * 31} ${64 + i * 72} l-42 58 h88 l47 -58 Z`, [pink, gold, aqua][i], 9)
    paint(`M${852 - i * 31} ${64 + i * 72} h72 l-42 58 h-73 Z`, [pink, gold, aqua][i], 9)
  }
}

function impeller({ c, paint, line, cut, disc }) {
  cut('M322 154 Q405 32 524 48 H760 L719 132 H618 Q685 229 592 305 Q483 382 373 301 L258 313 L92 225 H298 Z')
  paint('M350 154 Q409 64 516 68 H741 L722 109 H524 L454 175 Z', '#afcbe3')
  paint('M93 222 H295 L353 285 H243 Z M613 70 H643 L625 108 H595 Z M660 70 H694 L678 108 H643 Z', red)
  disc(482, 199, 135, '#bbcbe3')
  disc(482, 199, 115, ink)
  c.save()
  c.translate(482, 199)
  for (let i = 0; i < 8; i++) {
    paint('M0 -21 Q11 -81 80 -77 Q45 -70 24 -12 Z', i % 2 ? aqua : pearl)
    c.rotate(Math.PI / 4)
  }
  disc(0, 0, 35, ink)
  disc(0, 0, 27, red)
  disc(0, 0, 12, pearl)
  c.restore()
  line('M105 98 H281 M163 145 H267 M676 212 H864 M728 266 H801', 28, ink)
  line('M105 98 H281 M163 145 H267 M676 212 H864 M728 266 H801', 12, aqua)
}

function pistons({ c, paint, cut, line, disc, wings }) {
  wings(() => {
    paint('M178 198 L429 105 L321 203 L383 193 L206 276 Z', gold, 9)
    line('M197 219 L335 167', 10, red)
    c.save()
    c.translate(0, 194)
    c.scale(0.92, 0.92)
    c.rotate(-0.56)
    cut('M-188 -8 L147 -14 V-71 H214 V79 H143 V25 L-192 29 Q-265 51 -265 4 Q-262 -52 -188 -8 Z', '#c1d8e6')
    line('M185 -65 V71 M203 -65 V72 M128 -4 L-178 6', 9, ink)
    disc(-222, 6, 25, ink)
    disc(161, 4, 16, ink)
    c.restore()
  })
  disc(480, 200, 74, ink)
  disc(480, 200, 62, gold)
  disc(480, 200, 51, red)
  paint('M490 155 L440 212 H473 L464 247 L523 185 H488 Z', pearl)
}

function redline({ c, cut, line, paint, disc }) {
  cut('M121 302 L235 208 Q272 28 486 47 Q704 34 746 214 L878 310 L676 295 L614 332 H317 L263 300 Z')
  c.save()
  c.translate(483, 285)
  for (let i = 0; i < 21; i++) {
    c.save()
    c.rotate(Math.PI * (i / 20 - 0.5))
    const tint = i > 15 ? red : i > 12 ? gold : pearl
    line(`M0 -211 V${i % 2 ? -180 : -146}`, 17, tint)
    c.restore()
  }
  c.restore()
  paint('M445 262 L722 88 L510 303 Z', red, 7)
  disc(483, 276, 43, ink)
  disc(483, 276, 33, pearl)
  disc(483, 276, 19, red)
  line('M119 84 H244 M64 145 H216 M710 59 H827 M759 177 H889', 29, ink)
  line('M119 84 H244 M64 145 H216 M710 59 H827 M759 177 H889', 13, red)
}

function crown({ cut, wings, paint, line, disc }) {
  cut(
    'M480 44 L582 176 L699 80 L703 187 L846 122 L727 318 Q480 354 233 318 L114 122 L257 187 L261 80 L378 176 Z',
    gold
  )
  wings(() => {
    paint('M14 128 L91 227 L174 148 L149 244 L239 224 L300 192 L237 274 H0 Z', '#df5a1f')
    paint('M112 192 L203 111 L177 198 L151 222 L174 162 Z M189 248 L287 204 L246 252 Z', pearl)
    line('M26 292 L232 287', 15, ink)
    disc(162, 289, 18, ink)
    disc(162, 289, 10, aqua)
    disc(215, 80, 24, pearl)
    disc(215, 80, 16, red)
  })
  paint('M480 118 L540 202 L480 271 L420 202 Z', red, 10)
  paint('M480 133 L514 194 L453 199 Z', pearl)
}

function rose({ cut, paint, line, wings }) {
  wings(() => {
    cut(
      'M72 196 Q183 84 368 79 L315 121 L400 124 L306 179 Q283 246 125 254 L263 318 L92 300 L13 250 Z',
      '#23905e'
    )
    paint('M100 224 L302 120 L208 192 L267 184 L172 220 Z M105 266 L194 289 L155 264 Z', lime)
    line('M156 184 L227 156 M164 206 L283 155', 9, ink)
  })
  cut(
    'M322 141 Q351 66 420 78 Q490 11 551 73 Q639 73 634 144 Q685 197 602 238 Q610 318 528 304 Q474 364 420 310 Q344 319 347 248 Q275 195 322 141 Z',
    red
  )
  paint('M315 166 Q409 173 476 257 Q559 152 638 141 Q616 244 481 289 Q318 265 315 166 Z', '#be1549', 9)
  paint('M381 109 Q465 73 564 145 Q561 223 469 230 Q389 217 381 109 Z', pink, 9)
  line('M555 145 Q432 121 414 192 M471 126 Q535 161 482 184 L459 170', 11, ink)
  paint('M318 152 Q356 87 401 95 L374 147 Z M562 98 L617 124 L571 127 Z M382 293 L420 271 L451 310 Z', pearl)
}

function atom({ c, paint, line, disc }) {
  c.save()
  c.translate(480, 192)
  const ring = 'M-338 0 C-338 -122 338 -122 338 0 S-338 122 -338 0 Z'
  for (const size of [38, 19]) {
    for (const [r, tint] of [
      [0, gold],
      [-0.38, pink],
      [0.38, aqua]
    ]) {
      c.save()
      c.rotate(r)
      line(ring, size, size === 38 ? ink : tint)
      c.restore()
    }
  }
  disc(0, 0, 76, ink)
  disc(0, 0, 60, pearl)
  disc(0, 0, 49, '#394de5')
  paint('M0 -49 L14 -12 L50 0 L14 12 L0 48 L-14 12 L-50 0 L-14 -12 Z', pearl)
  c.restore()
  for (const [x, y, tint] of [
    [209, 54, aqua],
    [734, 133, pink],
    [338, 276, gold]
  ]) {
    disc(x, y, 27, ink)
    disc(x, y, 17, tint)
  }
}

function saturn({ cut, paint, line, disc }) {
  cut(
    'M120 280 Q134 239 319 193 Q354 32 485 42 Q596 42 635 118 Q875 67 851 128 Q836 185 638 223 Q589 375 443 333 Q367 306 347 280 Q118 342 120 280 Z'
  )
  disc(479, 190, 138, '#6135a2')
  disc(478, 169, 111, '#9f5ade')
  paint('M357 155 Q420 56 533 74 Q457 36 386 95 Z M353 197 Q458 122 584 118 Q523 101 412 137 Z', pink)
  paint('M409 295 Q558 293 610 203 Q583 298 507 315 Z', '#2f2b84')
  line('M337 213 Q-95 367 465 223 Q1015 76 624 143', 35, ink)
  line('M337 213 Q-95 367 465 223 Q1015 76 624 143', 20, gold)
  paint(
    'M226 58 L249 103 L291 118 L245 130 L226 174 L206 130 L162 118 L207 103 Z M730 208 L747 246 L797 261 L751 273 L729 316 L715 275 L668 260 L709 247 Z',
    aqua,
    8
  )
}

function mountains({ cut, line, paint, disc }) {
  cut('M58 278 L215 186 L273 204 L378 108 L433 140 Q554 -49 653 148 L710 113 L924 302 H98 Z')
  disc(552, 166, 105, gold)
  for (let i = 0; i < 4; i++) line(`M447 ${123 + i * 17} H654`, i * 2 + 3, red)
  paint('M101 271 L212 198 L275 222 L379 118 L462 193 L520 156 L623 244 L709 127 L882 281 Z', blue, 6)
  paint(
    'M165 248 L213 202 L263 231 L214 222 Z M247 271 L379 128 L417 175 L375 153 L385 205 L341 191 L342 228 L313 216 Z M635 248 L709 141 L802 231 L733 184 L728 218 L689 190 Z M433 257 L521 166 L587 221 L515 190 Z',
    pearl
  )
  paint('M184 267 L391 232 L324 272 L572 239 L461 274 L754 246 L822 288 H243 Z', aqua)
  line('M169 316 H775', 22, ink)
  line('M220 316 H728', 9, aqua)
}

function eightBall({ paint, cut, disc }) {
  cut(
    'M54 93 Q203 76 332 138 Q416 38 484 47 Q638 43 636 185 Q644 324 493 338 Q368 343 320 260 L95 299 L223 208 L79 214 L195 162 Z'
  )
  paint('M96 107 Q226 105 338 170 L332 205 L153 276 L262 184 L179 183 L229 167 Z', '#ff681b')
  paint('M177 139 L321 183 L214 238 L286 181 Z', gold)
  disc(485, 186, 128, pearl)
  disc(485, 186, 117, ink)
  disc(485, 186, 84, pearl)
  for (const [x, y, r] of [
    [475, 154, 40],
    [494, 216, 44]
  ]) {
    disc(x, y, r, ink)
    disc(x, y, r * 0.45, pearl)
  }
  paint('M645 204 L838 85 L814 148 L910 120 L782 214 L830 229 L676 266 L722 215 Z', '#ff681b', 9)
  paint('M694 207 L798 144 L762 189 L799 177 L727 237 Z', gold)
}

function numberPlate({ cut, paint, line, disc }) {
  cut('M164 47 H818 L739 337 H79 Z')
  paint('M180 61 H772 L704 316 H112 Z', '#ef302c')
  paint('M244 81 H710 L652 302 H187 Z', pearl)
  paint(
    'M285 106 H444 L470 136 L452 184 L343 237 H441 L425 282 H253 L267 220 L403 159 L400 147 H338 L326 170 H268 Z',
    ink
  )
  paint(
    'M566 105 H644 L613 207 H642 L630 244 H602 L589 282 H529 L543 244 H448 L457 206 Z M572 149 L511 207 H556 Z',
    ink
  )
  line('M817 101 L756 304', 25, ink)
  line('M858 140 L810 304', 18, red)
  disc(192, 180, 11, pearl)
}

function shift({ cut, paint }) {
  cut('M107 104 L894 41 L787 282 L67 337 Z', '#17264b')
  paint('M111 119 L872 62 L824 103 L204 154 L113 284 Z', aqua)
  paint('M96 311 L755 219 L851 112 L780 262 Z', pink)
  paint(
    'M178 165 L320 153 L301 190 L219 198 L211 211 L292 204 L260 267 L121 281 L137 246 L221 237 L229 225 L151 232 Z',
    pearl
  )
  paint(
    'M335 152 L378 149 L354 195 L393 191 L418 145 L462 142 L405 254 L361 258 L381 220 L343 224 L323 262 L278 267 Z M482 140 L532 135 L474 248 L425 252 Z',
    pearl
  )
  paint(
    'M549 133 L678 123 L661 156 L580 163 L573 179 L634 174 L619 205 L557 210 L540 242 L493 246 Z M693 121 L823 109 L805 144 L766 147 L726 227 L677 234 L717 152 L675 155 Z',
    pearl
  )
}

function boost({ c, cut, line, paint }) {
  cut('M108 112 H304 L355 51 H831 L781 110 H918 L788 269 H545 L491 333 H65 L115 258 H39 Z')
  paint('M357 69 H812 L779 101 H333 Z M94 315 L118 278 H506 L473 315 Z', lime)
  for (let i = 0; i < 4; i++) line(`M${147 + 43 * i} 308 l13 -24`, 15, ink)
  c.transform(1, 0, -0.31, 1, 51, 0)
  paint(
    'M123 122 H233 L265 147 V175 L242 191 L265 207 V235 L240 259 H123 Z M166 150 V176 H220 V150 Z M166 202 V231 H220 V202 Z',
    pearl
  )
  for (const x of [282, 437])
    paint(`M${x} 148 l27 -26 h87 l27 26 v84 l-27 27 h-87 l-27 -27 Z m46 11 v63 h49 v-63 Z`, pearl)
  paint(
    'M597 122 H727 V158 H638 V175 H727 V232 L701 259 H589 V222 H681 V206 H589 V140 Z M743 122 H865 V158 H826 V259 H781 V158 H743 Z',
    lime
  )
}

function pow({ cut, line, paint }) {
  cut(
    'M82 208 L191 183 L143 65 L309 128 L342 44 L430 112 L530 36 L559 102 L746 62 L715 137 L897 149 L773 217 L818 288 L662 264 L623 335 L533 271 L359 325 L372 277 L219 337 L239 270 L83 303 L146 227 Z',
    red
  )
  paint(
    'M162 210 L247 185 L202 118 L333 165 L356 89 L450 154 L508 85 L542 139 L706 87 L662 171 L811 176 L718 210 L755 254 L636 232 L615 294 L516 232 L318 284 L330 247 L154 272 L219 221 Z',
    gold,
    7
  )
  paint(
    'M257 145 L363 139 L382 162 L359 211 L294 218 L278 256 L220 263 Z M313 169 L306 190 L332 187 L340 166 Z',
    pearl,
    9
  )
  paint(
    'M404 135 L498 127 L526 152 L495 223 L465 240 L376 247 L356 221 L391 150 Z M430 166 L409 209 L451 204 L468 162 Z',
    pearl,
    9
  )
  paint(
    'M531 125 L578 121 L567 180 L607 119 L645 117 L637 169 L672 114 L721 109 L637 228 L595 230 L599 188 L565 232 L514 236 Z',
    pearl,
    9
  )
  line('M216 222 L197 230 M708 191 L748 184', 12, ink)
}

// High-contrast endurance number panel. Both doors read left to right.
// Cut the counters in pearl instead of relying on fonts in the worker.
function enduranceNumber({ cut, paint, line }) {
  cut('M233 23H727V358H233Z')
  paint('M251 39H709V342H251Z', pearl)
  paint('M251 39H709V97H251Z', '#ddff21')
  for (const x of [282, 483]) {
    paint('M' + x + ' 134l29 -26h134l24 26v57l-21 21 21 19v61l-30 33h-128l-29 -30v-64l24 -19 -24 -21Z', ink)
    for (const y of [151, 237]) paint('M' + (x + 56) + ' ' + y + 'h74v41h-74Z', pearl)
  }
  for (let x = 284; x < 418; x += 27) line('M' + x + ' 82l17 -28', 13, ink)
  for (let x = 535; x < 688; x += 17) line('M' + x + ' 64v14', 10, ink)
}

// The classic GT's ivory number disc. The backing is slightly narrower
// here to compensate for the difference between print and door aspect.
function roundel({ c, disc, paint }) {
  c.save()
  c.translate(480, 192)
  c.scale(0.895, 1)
  disc(0, 0, 181, ink)
  disc(0, 0, 174, pearl)
  paint(
    'M78 -74C71 -108 44 -126 8 -126C-48 -126 -84 -79 -84 9C-84 89 -49 126 2 126C54 126 85 90 85 42C85 -11 53 -39 11 -39C-10 -39 -27 -30 -38 -15C-36 -65 -20 -91 6 -91C22 -91 31 -83 34 -68Z',
    ink
  )
  paint('M-35 44C-35 15 -21 -3 2 -3C24 -3 38 15 38 44C38 73 23 90 2 90C-21 90 -35 72 -35 44Z', pearl)
  c.restore()
}

// Open counter, clipped terminal and thin pale trap keep the racing number
// legible on a dark privateer colour as well as the works white body.
function sprintFour({ paint }) {
  paint(
    'M461 23H594L363 218H511L539 136L658 36L628 218H699L681 294H613L597 362H481L495 294H230L246 219Z',
    '#101215',
    9,
    '#f4f5f7'
  )
}

// Die-cut sprint figures have independent dark and pale outlines, so
// the counters remain visible on bare carbon and on a white door.
function sprint63({ c, paint }) {
  c.save()
  c.transform(1, 0, -0.31, 1, 60, 0)
  const figures =
    'M444 33H358Q227 33 227 165V265Q227 350 313 350H376Q457 350 457 270V211Q457 143 389 143H310Q319 95 373 95H420Z' +
    'M306 202H360Q379 202 379 222V267Q379 287 359 287H327Q306 287 306 266Z' +
    'M492 33H656Q726 33 726 96V137Q726 174 687 186Q728 196 728 238V279Q728 350 645 350H471L495 285H621Q649 285 649 263V238Q649 215 622 215H533L552 157H620Q647 157 647 136V115Q647 96 624 96H471Z'
  paint(figures, ink, 20, '#f6f9ff')
  paint(figures, '#ffffff', 13, '#060b13')
  c.restore()
}

// Prototype class board. A narrow yellow LM / P1 header sits above the
// upright, high-contrast figures on a scarlet field.
function prototype51({ paint }) {
  paint('M314 24H646V360H314Z', '#ec1530', 12, '#14151b')
  paint('M314 24H646V360H314Z', '#e4102b', 5, '#ffffff')
  paint('M314 24H646V87H314Z', '#ffdd09')
  paint('M329 36H344V64H361V75H329Z M367 36H384L393 54L402 36H419V75H405V55L397 70H389L381 55V75H367Z', ink)
  paint('M438 37H550L539 47H427Z M430 54H531L520 64H419Z', ink)
  paint(
    'M557 36H585L593 43V56L586 63H571V75H557Z M571 46V54H580V46Z M599 44L612 36H625V75H611V51L599 56Z',
    ink
  )
  paint(
    'M346 104H489V149H391L388 188Q409 180 429 180Q495 180 495 238V281Q495 344 414 344Q337 344 337 284V271H392V284Q392 300 416 300Q440 300 440 280V240Q440 222 417 222Q397 222 391 234H338Z',
    '#fff'
  )
  paint('M517 143L570 104H618V341H561V164L517 192Z', '#fff')
}

// Black GT board with a fluorescent timing band and a clipped, open 2.
function gt12({ c, paint }) {
  paint('M295 21H665V363H295Z', '#090c12', 10, '#07090b')
  paint('M295 21H665V363H295Z', '#090c12', 5, '#ffffff')
  paint('M295 21H665V86H295Z', '#8dff07')
  paint(
    'M321 32H375L370 43H332L326 64H351L353 58H340L343 49H373L365 75H315L307 66L314 40Z M382 32H441L437 44H417L408 75H389L398 44H378Z',
    '#090c12'
  )
  paint('M471 32H655V74H598L605 55H462Z', '#090c12')
  for (const x of [550, 567, 584]) paint('M' + x + ' 74l9 -22h12l-9 22Z', '#090c12')
  c.save()
  c.transform(1, 0, -0.116, 1, 25, 0)
  paint(
    'M318 147L363 105H419V322H355V165L318 190Z M449 145L484 105H597L631 137V188L597 221L519 256L507 271H632V322H444V263L477 224L569 180V152H510V174H449Z',
    '#fff'
  )
  c.restore()
  paint('M308 339H542V351H308Z', '#fff')
  paint('M554 339H651V351H554Z', '#fb302c')
}

// A rectangular rally plaque pairs fluorescent timing figures with
// the angular peaks of the road series. The compressed wordmark keeps its cap height.
function rally38({ c, paint }) {
  paint('M103 63H857V321H103Z', '#f9fcff', 11, ink)
  paint('M111 71H440V313H111Z', '#101218')
  const stage = '#ff7320'
  paint('M134 91H231L258 115V171L236 191L258 209V267L231 294H134V253H206V210H146V172H206V132H134Z', stage)
  paint(
    'M312 90H391L419 117V170L398 191L419 211V266L391 294H312L284 266V211L305 191L284 170V117Z M332 129V170H371V129Z M332 211V253H371V211Z',
    stage
  )
  paint('M457 150L561 82L593 113L634 79L735 150H671L630 116L602 135L563 112L517 150Z', ink)
  paint('M693 84H846V150H778Z', stage)
  c.save()
  c.transform(0.94, 0, 0, 1, 24, 0)
  paint(
    'M455 275L476 170H536L551 185L544 219L527 232L540 275H507L498 238H490L483 275Z M499 194L495 214H516L520 194Z',
    ink
  )
  paint('M542 275L597 170H629L645 275H614L612 256H578L569 275Z M590 233H610L607 197Z', ink)
  for (const x of [650, 716]) paint('M' + x + ' 275l20 -105h29l-15 80h35l-5 25Z', ink)
  paint('M774 170H805L816 205L842 170H876L825 233L817 275H787L795 233Z', ink)
  c.restore()
  paint('M454 288H845V309H454Z', stage)
}

// A waved chequer, constructed as adjacent cells so the ribbon tapers
// across the door on both sides without relying on a canvas clip.
function tealFlag({ paint }) {
  const sea = '#02dfc4'
  paint(
    'M91 119L414 76L355 149L54 176L181 141Z M52 207L379 170L318 235L112 263L216 226Z M113 292L348 253L315 302L65 329Z',
    sea,
    10,
    ink
  )
  const point = (u, v) => {
    const roll = Math.sin((u - 0.07) * Math.PI * 2)
    return [Math.round(300 + 584 * u - 109 * v), Math.round(77 + 220 * v + 38 * roll - 23 * u + 19 * u * v)]
  }
  const cell = (u, v, w, h) => {
    const path = []
    for (const k of [0, 1])
      for (let i = 0; i <= 12; i++) path.push(point(u + (w * (k ? 12 - i : i)) / 12, v + h * k))
    return 'M' + path.map(p => p.join(' ')).join('L') + 'Z'
  }
  paint(cell(0, 0, 1, 1), '#fff', 15, '#f1ffff')
  paint(cell(0, 0, 1, 1), sea, 10, ink)
  for (let y = 0; y < 3; y++)
    for (let x = 0; x < 6; x++) {
      const tint = (x + y) % 2 === 0 ? ink : x < 2 ? '#f6ffff' : sea
      paint(cell(x / 6, y / 3, 1 / 6, 1 / 3), tint, 0.8, tint)
    }
}

// Shared between the TL door decal and the Lido windscreen band.
// A vector outline keeps the counters open in workers without fonts.
export const sportLetters =
  'M333 113H441V147H363V165H421L439 182V223L420 242H318V207H395V189H337L318 171V131Z' +
  'M451 113H540L558 132V183L538 202H492V242H451Z M492 147V171H517V147Z' +
  'M588 113H660L678 131V223L659 242H586L568 224V132Z M609 147V208H637V147Z' +
  'M689 113H774L794 131V177L774 193L803 242H756L735 198H729V242H689Z M729 146V168H754V146Z' +
  'M803 113H882V148H864V242H823V148H803Z'

// The connected TL and a wide SPORT wordmark fit a long door recess.
function tlSport({ c, paint }) {
  c.save()
  c.transform(1, 0, -0.24, 1, 46, 0)
  const team = 'M83 75H284V127H211V304H149V127H83Z M231 146H286V257H369V304H231Z'
  const name = sportLetters
  paint(team + name, ink, 17, '#fff')
  paint(team + name, ink, 12)
  paint(team, '#ff2b2e')
  paint(name, '#fff')
  paint('M393 267H869L855 293H393Z', '#ff2b2e', 6)
  c.restore()
}

// A contrasting period supplier script with a long, tapered underline.
function veloce({ paint, line }) {
  const script =
    'M83 160C152 49 212 50 197 147L177 267Q280 106 378 52' +
    'M234 226C315 242 388 139 327 141C278 142 221 261 292 261C364 261 483 93 467 65C445 31 319 252 389 256Q414 257 447 224' +
    'M504 151C444 138 392 268 468 254C537 241 546 129 504 151Q533 196 589 158' +
    'M645 165C633 121 535 184 558 238Q586 277 681 201' +
    'M684 200C754 205 789 120 735 134C687 146 650 244 715 242Q782 236 846 159'
  paint('M199 295Q408 241 884 266Q613 276 195 344Z', '#ff4926', 10, ink)
  line(script, 59, ink)
  line(script, 33, '#fff4da')
}
