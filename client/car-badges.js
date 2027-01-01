import { stickers } from './car-stickers.js'

// Original cut-vinyl art. An ivory keyline and a dark trap isolate the
// silhouette on both bare bodywork and busy wraps. Letters and sponsor
// marks on the car are kept upright on the opposite door.
const ink = '#091727',
  pearl = '#fff7e3'

// Each print is a 960 × 384 image, including space for the mip filter.
export function emblem(c, id) {
  const custom = Object.hasOwn(stickers, id)
  if (!custom && !['koi', 'ray', 'tiger', 'viper'].includes(id)) return false
  c.lineJoin = 'round'
  c.lineCap = 'round'
  function paint(d, tint, edge = 0, trap = ink) {
    const p = new Path2D(d)
    if (edge) {
      c.strokeStyle = trap
      c.lineWidth = edge * 2
      c.stroke(p)
    }
    c.fillStyle = tint
    c.fill(p)
  }
  function cut(d, tint = ink) {
    paint(d, pearl, 19)
    paint(d, tint, 11, pearl)
  }
  function line(d, width, tint) {
    c.strokeStyle = tint
    c.lineWidth = width
    c.stroke(new Path2D(d))
  }
  function disc(x, y, r, tint) {
    c.beginPath()
    c.arc(x, y, r, 0, Math.PI * 2)
    c.fillStyle = tint
    c.fill()
  }
  function wings(draw) {
    for (const side of [-1, 1]) {
      c.save()
      c.translate(480, 0)
      c.scale(side, 1)
      draw()
      c.restore()
    }
  }

  if (custom) {
    stickers[id]({ c, paint, line, cut, disc, wings })
    return true
  }

  if (id === 'koi') {
    const red = '#fe4425',
      gold = '#ffb421',
      foam = '#20b8c1'
    // A carp swimming through three breaking waves.
    cut(
      'M39 237 Q183 254 297 195 Q227 181 143 211 Q181 150 283 141 Q223 69 85 77 Q209 -3 372 110 Q495 35 725 52 Q803 50 887 117 L918 118 L890 145 L902 167 Q870 191 813 193 Q726 245 636 236 Q561 307 458 294 Q533 250 539 217 L389 166 Q216 371 39 237 Z'
    )
    paint('M95 72 Q236 5 384 137 Q321 147 269 198 Q209 238 65 253 Q263 331 379 157 Q259 52 95 72 Z', red)
    paint(
      'M154 200 Q199 153 295 156 L264 172 Z M367 132 Q488 11 675 74 L566 153 Z M553 183 Q586 229 503 278 Q632 250 656 192 Z',
      gold,
      7
    )
    paint(
      'M292 174 Q397 75 615 70 Q780 30 890 128 L868 143 L883 163 Q708 261 492 158 Q387 108 292 174 Z',
      pearl,
      8
    )
    paint(
      'M311 156 Q388 85 527 79 Q501 130 448 110 Q436 127 387 131 Z M506 163 Q545 94 621 153 Q642 169 671 145 Q682 192 640 212 Z M659 69 Q774 44 854 110 Q802 105 767 155 Q743 100 682 118 Z',
      red
    )
    paint('M556 73 Q578 40 621 76 Q641 126 570 120 Z', red)
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 6 - j; i++) {
        const x = 456 + 42 * i + 21 * j,
          y = 93 + 32 * j
        line(`M${x} ${y} q20 28 41 -1`, 5, '#a33d2a')
      }
    line('M700 104 Q650 185 728 194 M886 138 Q854 131 828 159 M868 156 Q894 223 812 223', 9, ink)
    disc(796, 122, 26, ink)
    disc(796, 122, 19, gold)
    disc(801, 125, 12, ink)
    disc(793, 119, 5, pearl)
    paint('M660 143 Q597 125 537 223 Q572 198 647 186 Z', red, 7)
    line('M594 187 L632 163 M212 78 L279 109 M177 251 L263 220', 5, gold)
    cut(
      'M246 318 Q314 263 381 303 Q435 354 555 291 Q648 234 774 274 Q703 263 678 308 Q725 285 841 299 Q869 304 906 270 Q894 337 774 331 Q667 317 603 347 Q620 302 669 279 Q460 374 383 335 Q333 300 246 318 Z',
      foam
    )
    for (const [x, y, r] of [
      [80, 164, 21],
      [419, 242, 16],
      [346, 270, 9],
      [810, 249, 10]
    ]) {
      disc(x, y, r + 6, ink)
      disc(x, y, r, pearl)
      disc(x, y, r - 6, foam)
    }
  }
  if (id === 'ray') {
    // Manta viewed from above, with a field of bright caudal markings.
    const cyan = '#16e2fd',
      cobalt = '#3354d4'
    cut(
      'M480 81 Q513 82 544 42 L560 107 L681 104 Q807 108 912 224 Q755 179 630 259 L580 308 L524 273 Q511 310 480 347 Q449 310 436 273 L380 308 L330 259 Q205 179 48 224 Q153 108 279 104 L400 107 L416 42 Q447 82 480 81 Z'
    )
    wings(() => {
      paint('M44 124 L64 69 L64 131 Q166 82 330 153 Q226 142 138 228 L91 276 Q72 229 23 232 Z', cyan)
      paint('M108 125 Q258 98 384 202 Q247 168 181 203 Z', pearl)
      paint('M68 183 Q159 116 286 158 Q221 150 129 236 L93 283 Q44 231 21 240 Z', cobalt)
      paint('M34 224 Q98 153 220 150 Q128 162 86 235 L51 228 Z M62 116 L38 155 L85 137 Z', ink)
      for (let i = 0; i < 8; i++) disc(104 + i * 24, 148 + (i - 4) ** 2 * 1.25, 7 - i * 0.5, pearl)
      for (let i = 0; i < 4; i++) line(`M${16 + i * 10} ${215 + i * 10} l56 ${-41 + i}`, 5, cyan)
      paint('M13 102 Q61 121 41 165 Q11 169 13 102 Z', pearl)
      disc(36, 129, 9, ink)
      disc(33, 125, 4, cyan)
      paint('M42 238 Q64 244 79 264 L92 287 L63 263 Z', pearl)
    })
    paint('M480 89 L503 159 L480 242 L457 159 Z', cyan)
    paint('M480 116 L493 155 L480 182 L467 155 Z', pearl)
    paint('M464 241 Q480 261 496 241 L480 323 Z', cyan)
    line('M147 96 L250 64 M186 274 L300 293 M813 96 L710 64 M774 274 L660 293', 16, ink)
    line('M147 96 L250 64 M186 274 L300 293 M813 96 L710 64 M774 274 L660 293', 7, cyan)
  }
  if (id === 'tiger') {
    const orange = '#ff7416',
      lime = '#e3ff27'
    cut(
      'M480 55 L550 72 L637 42 Q687 61 673 123 L914 77 L808 168 L877 152 L706 280 L747 228 L616 284 L588 329 L543 294 L480 344 L417 294 L372 329 L344 284 L213 228 L254 280 L83 152 L152 168 L46 77 L287 123 Q273 61 323 42 L410 72 Z'
    )
    wings(() => {
      paint('M181 150 L404 97 L211 193 L318 180 L228 220 L172 210 Z', orange)
      paint('M207 162 L354 119 L236 167 Z M228 205 L276 191 L237 209 Z', pearl)
      paint(
        'M0 69 L77 88 L151 58 Q185 72 165 133 L192 193 L155 182 L179 240 L117 186 L57 203 L35 175 L0 181 Z',
        orange
      )
      paint(
        'M93 103 L145 73 L152 87 L146 126 Z M0 81 L73 105 L18 107 L45 137 L0 118 Z M79 103 L120 136 L62 119 L81 142 L37 116 Z M167 139 L104 163 L140 155 L145 181 L115 167 L76 182 L49 173 L35 150 L0 126 L0 169 L29 194 L64 200 L148 193 L156 176 L168 184 Z',
        ink
      )
      paint('M35 152 L86 159 L119 145 L91 174 L67 179 L50 174 Z', lime)
      line('M70 158 l5 14', 9, ink)
      paint('M47 128 L73 143 L28 139 Z M124 93 L149 80 L141 109 Z', pearl)
      paint(
        'M32 195 Q72 225 112 187 L150 231 L109 214 L163 266 L117 250 L102 278 L79 256 L33 251 L0 231 Z',
        pearl
      )
      paint(
        'M79 255 L135 294 L162 230 L124 265 L93 244 L62 251 Z M41 213 L113 205 L72 217 L116 228 L42 225 Z M88 188 L55 220 L13 208 L0 218 L0 187 L19 181 L31 192 Z',
        ink
      )
      paint('M93 251 Q112 269 97 305 L63 250 Z', pearl)
      paint('M6 268 L48 286 L17 287 L27 306 L1 318 Z', orange)
    })
    paint('M480 136 L510 180 L480 189 L450 180 Z', orange)
    paint('M450 190 Q480 179 510 190 L480 212 Z', '#df3931')
    paint('M480 223 L523 246 L480 236 L437 246 Z', ink)
    paint('M450 289 Q480 264 510 289 L480 317 Z', '#ef3f2b')
  }
  if (id === 'viper') {
    const lime = '#bbf71e',
      jade = '#17bc69'
    // Venom green cobra, coiled over a cutaway black shield.
    cut(
      'M91 147 Q38 124 64 86 Q101 32 274 91 Q473 24 602 49 Q740 79 682 208 Q786 155 911 232 Q832 193 768 258 Q803 317 634 322 Q530 360 375 328 L297 341 L265 304 Q238 238 371 207 L344 156 L244 146 L196 223 L186 132 L144 125 L111 163 Z'
    )
    paint(
      'M84 129 Q48 45 269 112 Q520 28 619 72 Q767 124 529 288 L379 323 Q330 268 492 188 Q429 132 244 167 L206 131 L126 124 Z',
      lime
    )
    paint('M317 113 Q507 57 615 78 Q708 114 601 212 Q648 132 543 152 Q523 106 317 113 Z', jade)
    paint(
      'M367 114 Q483 65 609 83 L484 103 Q570 134 620 115 Q564 147 607 175 L538 187 Q541 237 405 282 Q415 227 471 193 L444 164 L373 149 Z',
      ink
    )
    paint('M86 93 Q158 66 249 119 Q306 113 389 127 L356 163 L314 139 L246 147 L211 124 L108 116 Z', ink)
    paint('M178 96 Q205 101 241 124 Q189 127 178 96 Z', '#fd641d')
    disc(199, 109, 7, ink)
    paint('M174 123 L210 131 L188 202 Z M242 144 L291 141 L269 172 Z', pearl)
    paint('M99 114 L127 113 L125 124 L109 141 Z', pearl)
    paint('M367 187 Q468 147 494 192 Q345 259 436 311 Q325 305 302 277 Q266 240 367 187 Z', jade, 9)
    for (let i = 0; i < 4; i++) line(`M${333 + i * 31} ${211 - i * 9} q0 24 ${33 - i * 3} 25`, 6, ink)
    paint(
      'M347 219 Q224 318 526 296 Q689 200 756 213 Q835 192 882 228 Q799 223 742 283 Q691 349 439 321 Q266 322 287 261 Z',
      lime,
      7
    )
    paint('M470 308 Q534 305 675 239 Q596 286 623 298 Q695 266 738 246 Q731 320 470 308 Z', jade)
    line('M143 134 Q196 233 108 248 L44 203 L84 253 L43 298 L119 266 Q218 277 143 134', 15, ink)
    paint('M143 134 Q196 233 108 248 L44 203 L84 253 L43 298 L119 266 Q218 277 143 134 Z', '#fb342c')
    for (let i = 0; i < 3; i++) paint(`M${704 + i * 54} 87 l27 -26 h34 l-28 26 Z`, lime, 5)
  }
  return true
}
