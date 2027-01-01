import { Color, Vector3 } from 'three'
import { patterns } from './car-patterns.js'

// Each wrap has an ink that can be replaced. Project the sampled pixel onto
// the ink axis in linear light. Greys and labels remain legible, and the
// anti-aliased transition carries over to every mip level. The supplier
// design uses dark bands with a white number, selected by luminance.
const keys = {
  stripes: [1.06, -1.06, 0],
  flame: [1.04, 0, -1.04],
  sponsor: [-0.23, -0.71, -0.06],
  wave: [-1.09, 1.09, 0],
  stars: [1.07, 0, -1.07],
  rally: [1.05, -1.05, 0],
  tide: [-1.19, 0, 1.19],
  topo: [1.11, 0, -1.11],
  shard: [-1.1, 1.1, 0],
  circuit: [1.08, -1.08, 0]
}

// Every accent variation shares the unmodified RGBA map. There is no
// palette cache indexed by hex string, and no CPU canvas read-back.
export function recolour(material, livery, hex) {
  if (hex === 'factory') return material
  const m = material.clone()
  m.vinylInk = new Color(hex)
  m.vinylAxis = new Vector3(...(keys[livery] ?? patterns[livery].ink))
  m.vinylBias = livery === 'sponsor' ? 1 : 0
  m.customProgramCacheKey = () => 'selective-vinyl'
  m.onBeforeCompile = shader => {
    shader.uniforms.vinylInk = { value: m.vinylInk }
    shader.uniforms.vinylAxis = { value: m.vinylAxis }
    shader.uniforms.vinylBias = { value: m.vinylBias }
    shader.fragmentShader =
      'uniform vec3 vinylInk, vinylAxis; uniform float vinylBias;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
      #include <map_fragment>
      float coverage = smoothstep(.06,.92, dot(diffuseColor.rgb,vinylAxis)+vinylBias);
      diffuseColor.rgb = mix(diffuseColor.rgb, vinylInk, coverage);`
      )
  }
  return m
}

// Offset artwork uses the entire sheet, with the centreline halfway down.
export function fullPrint(id) {
  return patterns[id]?.full === true
}

export function mirroredPrint(id) {
  return Object.hasOwn(patterns, id)
    ? !fullPrint(id)
    : ['rally', 'tide', 'topo', 'shard', 'circuit'].includes(id)
}

// Coordinates follow the vehicle from nose (-640) to tail (+640). A
// shoulder is roughly 255 px from the roof centre, each sill about 470 px.
export function printLivery(c, id) {
  if (Object.hasOwn(patterns, id)) {
    if (fullPrint(id)) c.translate(0, 512)
    return patterns[id].draw(c)
  }
  const navy = '#0b172a',
    ivory = '#fff5de'
  const paint = (d, ink) => {
    c.fillStyle = ink
    c.fill(new Path2D(d))
  }
  const trace = (d, w, ink) => {
    c.strokeStyle = ink
    c.lineWidth = w
    c.stroke(new Path2D(d))
  }
  const dot = (x, y, r, ink) => {
    c.fillStyle = ink
    c.beginPath()
    c.arc(x, y, r, 0, Math.PI * 2)
    c.fill()
  }
  c.lineJoin = 'round'
  if (id === 'rally') {
    // A competition cut in three weights. Drop-shadow strokes follow the
    // stripe around the shoulder, with a chequered transition at the sill.
    const vermilion = '#ff3929'
    const flight = 'M-656 438 H-259 Q-197 438 -155 388 L54 144 Q115 72 209 72 H682'
    trace(flight, 146, navy)
    trace(flight, 126, ivory)
    trace(flight, 108, vermilion)
    trace(flight, 51, navy)
    trace(flight, 37, ivory)
    trace('M-680 68 H-194 L-104 22 H93 L2 96 H-666 Z', 10, ivory)
    paint('M-680 68 H-194 L-104 22 H93 L2 96 H-666 Z', navy)
    paint('M-660 0 H-141 L-248 54 H-660 Z M-660 115 H-173 L-236 148 H-660 Z', vermilion)
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 12; i++) {
        c.save()
        c.translate(220 + i * 29 - j * 17, 269 + j * 29)
        c.transform(1, 0, -0.57, 1, 0, 0)
        c.fillStyle = (i + j) % 2 ? navy : ivory
        c.fillRect(0, 0, 29.5, 29.5)
        c.restore()
      }
    paint('M186 375 H648 V430 H156 Z', navy)
    paint('M119 472 L142 444 H656 V472 Z', vermilion)
    paint('M-563 233 L-513 178 H-102 L-153 233 Z', navy)
    for (let i = 0; i < 5; i++) {
      c.save()
      c.translate(-542 + i * 61, 0)
      paint('M0 226 L36 184 H68 L33 226 Z', i === 0 ? vermilion : ivory)
      c.restore()
    }
  }

  if (id === 'tide') {
    // Layered wave crests and repeating scallops on a tapered sea wash.
    const cyan = '#0fe2fd',
      deep = '#0a214a',
      ice = '#d9fafe'
    const tide =
      'M-693 387 C-470 130 -393 522 -59 255 S354 2 660 39 V349 Q517 487 241 392 T-192 427 Q-440 515 -693 452 Z'
    c.save()
    c.clip(new Path2D(tide))
    const base = c.createLinearGradient(244, 12, 244, 466)
    base.addColorStop(0, '#0d2454')
    base.addColorStop(1, '#061729')
    c.fillStyle = base
    c.fillRect(-666, -4, 1332, 544)
    for (let j = 0; j < 11; j++)
      for (let i = -8; i <= 8; i++) {
        const x = i * 88 + (j % 2 ? 44 : 0),
          y = 44 + j * 46
        c.beginPath()
        c.arc(x, y, 43.8, Math.PI, 2 * Math.PI)
        c.fillStyle = deep
        c.fill()
        for (const r of [39, 30, 21, 12]) {
          c.beginPath()
          c.arc(x, y, r, Math.PI, 2 * Math.PI)
          c.lineWidth = r === 39 ? 5 : 3
          c.strokeStyle = r === 39 ? '#0b9ac2' : '#0f7294'
          c.stroke()
        }
      }
    c.restore()
    trace(tide, 8, ivory)
    trace(tide, 3, deep)
    const crest =
      'M-686 297 C-410 148 -244 464 -5 263 Q121 151 235 167 Q149 173 141 220 Q170 192 221 210 Q148 230 183 266 Q220 301 325 262 C428 222 396 64 634 103 C559 105 506 150 530 175 Q571 125 659 166 L662 223 C520 140 538 382 234 349 Q151 345 89 293 C-41 381 -224 449 -446 315 Q-544 259 -686 353 Z'
    trace(crest, 11, deep)
    paint(crest, cyan)
    paint(
      'M-638 307 Q-501 240 -344 331 Q-495 265 -638 341 Z M82 208 Q129 159 228 165 Q153 172 142 216 Q129 186 82 208 Z M181 276 C358 362 384 128 510 132 Q426 174 398 243 Q325 359 181 276 Z',
      ice
    )
    for (let i = 0; i < 23; i++) {
      const t = i / 22
      dot(-466 + 206 * t, 227 + 77 * t + 17 * Math.sin(11 * i), 9 - t * 5, i % 3 ? ice : cyan)
      dot(199 + t * 175, 154 - 68 * t + 21 * Math.cos(i * 9), 5 + 4 * Math.sin(i), i % 3 ? cyan : ivory)
    }
    const top = 'M-690 39 Q-493 186 -288 81 T100 33 Q-14 4 -246 135 Q-443 253 -690 118 Z'
    trace(top, 10, deep)
    paint(top, cyan)
    trace('M-690 61 Q-481 211 -255 88', 8, ice)
    for (const [x, y] of [
      [-386, 153],
      [421, 315],
      [480, 227]
    ]) {
      dot(x, y, 37, ivory)
      dot(x, y, 32, '#fb5138')
    }
  }

  if (id === 'topo') {
    // Contour lines wrap the fenders. Vary line weight and spacing around
    // three ridges, with a narrow survey stripe crossing the peaks.
    const ochre = '#ff9820'
    const border =
      'M-670 88 Q-363 28 -31 199 Q109 269 293 176 T668 96 L668 446 C381 402 244 522 -44 390 S-446 398 -670 427 Z'
    paint(border, '#20212a')
    c.save()
    c.clip(new Path2D(border))
    for (const [cx, cy, tilt] of [
      [-410, 258, 0.29],
      [112, 313, 0.09],
      [532, 289, -0.26]
    ]) {
      c.save()
      c.beginPath()
      const left = cx < 0 ? -655 : cx > 300 ? 334 : -147
      const right = cx < 0 ? -154 : cx > 300 ? 655 : 327
      c.moveTo(left + 30, 0)
      c.lineTo(right + 30, 0)
      c.lineTo(right - 30, 512)
      c.lineTo(left - 30, 512)
      c.clip()
      c.translate(cx, cy)
      c.rotate(tilt)
      for (let k = 0; k < 18; k++) {
        c.beginPath()
        for (let i = 0; i <= 72; i++) {
          const t = (i * Math.PI) / 36
          const r =
            (14 + k * 11) * (1 + 0.14 * Math.sin(3 * t + k * 0.071) + 0.07 * Math.cos(6 * t - 0.09 * k))
          c.lineTo(Math.cos(t) * r * 1.24, Math.sin(t) * r)
        }
        c.closePath()
        c.lineWidth = k % 5 ? 2.7 : 5.4
        c.strokeStyle = k % 5 ? '#85919a' : ochre
        c.stroke()
      }
      c.restore()
    }
    c.restore()
    trace(border, 7, ochre)
    paint('M-646 0 H-355 L-154 382 L-194 401 Z M-317 0 H-287 L-94 352 L-131 387 Z', ochre)
    paint('M-602 0 H-414 L-248 299 Z', navy)
    paint('M19 0 H277 L495 469 H377 Z', ochre)
    paint('M71 0 H211 L390 417 Z', navy)
    for (const x of [-458, 418]) {
      for (const [r, tint] of [
        [46, ivory],
        [41, navy],
        [32, ochre],
        [24, navy],
        [13, ivory]
      ])
        dot(x, 273, r, tint)
      c.fillStyle = ivory
      c.fillRect(x - 62, 271, 124, 4)
      c.fillRect(x - 2, 211, 4, 124)
    }
  }

  if (id === 'shard') {
    // Long irregular facets gather into a darker trailing edge. A raster
    // of staggered points changes size along the rear quarter.
    const lime = '#8bff0d'
    const ink = '#11131b'
    for (const [d, colour] of [
      ['M-660 0 H-543 L-473 123 L-608 96 L-465 283 L-658 298 Z', ink],
      ['M-652 56 L-523 62 L-431 142 L-639 127 Z', lime],
      ['M-610 331 L-362 221 L-428 332 L-243 240 L-278 408 L-483 465 Z', ink],
      ['M-565 357 L-391 246 L-446 393 L-353 321 L-384 454 Z', ivory],
      ['M-388 51 L-208 82 L-47 314 L-301 175 L-190 310 L-382 203 Z', ink],
      ['M-433 18 L-289 42 L-103 252 L-362 110 L-204 272 L-456 156 Z', lime],
      ['M-350 280 L-164 423 L-7 357 L126 494 L-269 477 Z', lime],
      ['M-126 8 L52 149 L309 0 L389 0 L258 195 L414 128 L258 404 L91 308 Z', ivory],
      ['M-59 112 L97 170 L297 63 L223 219 L357 168 L174 355 L67 248 Z', ink],
      ['M-3 157 L115 208 L236 135 L195 237 L321 180 L137 325 Z', lime],
      ['M295 245 L459 4 H659 V113 L532 249 L584 417 L327 511 L392 308 Z', ink],
      ['M314 227 L497 59 L465 169 L687 99 V199 L428 292 L484 202 Z', lime],
      ['M62 399 L312 315 L275 432 L449 369 L355 499 H132 Z', ink],
      ['M60 447 L298 373 L247 451 L412 402 L339 478 Z', ivory]
    ])
      paint(d, colour)
    for (const [x, y] of [
      [332, 137],
      [-512, 259],
      [91, 342]
    ]) {
      for (let i = 0; i < 12; i++)
        for (let j = 0; j < 6; j++)
          dot(x + i * 18 - j * 7, y + j * 15, 1 + (i + j) * 0.35, i % 4 ? ivory : ink)
    }
    for (let i = 0; i < 12; i++) {
      const x = -147 + 31 * i
      trace('M' + x + ' 136 l26 40', 6, i % 3 ? ivory : ink)
      trace('M' + (433 + 17 * i) + ' 345 l-37 63', 7, i % 3 ? ivory : ink)
    }
  }

  if (id === 'circuit') {
    // Etched tracks fan across the body, with solder pads at the turns.
    const pink = '#ff2573',
      dark = '#141837',
      cold = '#c8f6ff'
    // Eight-pixel lateral shifts keep parallel forty-five degree elbows
    // at the same pitch as the straight sections.
    paint(
      'M-660 155 H-388 L-226 317 H-128 L-37 226 H252 L358 332 H445 L564 213 H662 V337 H592 L489 440 H277 L179 342 H47 L-71 460 H-292 L-462 290 H-660 Z',
      dark
    )
    for (let i = 0; i < 4; i++) {
      const h = i * 19,
        k = i * 8
      const upper =
        'M-656 ' +
        (12 + h) +
        ' H' +
        (-307 - k) +
        ' l94 94 H' +
        (22 + k) +
        ' l93 -93 H' +
        (349 - k) +
        ' l71 71 H674'
      const side =
        'M-650 ' +
        (196 + h) +
        ' H' +
        (-398 - k) +
        ' l166 166 H' +
        (-91 + k) +
        ' l107 -107 H' +
        (219 - k) +
        ' l101 101 H' +
        (414 + k) +
        ' l106 -106 H662'
      for (const path of [upper, side]) {
        trace(path, 16, dark)
        trace(path, 9, i === 1 ? cold : pink)
      }
    }
    for (const [x, y] of [
      [-612, 303],
      [365, 479],
      [-192, 266],
      [322, 207]
    ]) {
      for (let i = 0; i < 3; i++) {
        const d = 'M' + x + ' ' + (y + i * 21) + ' h' + (44 + i * 11) + ' l57 -57 h49'
        trace(d, 14, dark)
        trace(d, 6, cold)
        dot(x, y + i * 21, 11, dark)
        dot(x, y + i * 21, 7, pink)
      }
    }
    for (const [x, y] of [
      [-520, 220],
      [-61, 144],
      [161, 280],
      [497, 109]
    ]) {
      c.save()
      c.translate(x, y)
      c.rotate(Math.PI / 4)
      for (const [w, t] of [
        [129, dark],
        [104, cold],
        [94, pink],
        [71, dark],
        [48, cold],
        [32, dark]
      ]) {
        c.fillStyle = t
        c.fillRect(-w / 2, -w / 2, w, w)
      }
      for (const dx of [-1, 1])
        for (let y = -42; y <= 42; y += 14) {
          c.fillStyle = dark
          c.fillRect(dx * 65, y, 22 * dx, 9)
          c.fillStyle = pink
          c.fillRect(dx * 65, y + 2, 19 * dx, 5)
        }
      c.restore()
    }
  }
}

// Render a rival's ink, clear gaps and basecoat in one pass. Keep the
// tint in linear light before multiplying by the shell's ambient shadow.
// Blending at the cutout edge keeps distant lettering from flickering
// between two mip levels. WebGPU uses the same mix in webgpu.js.
export function printedPanel(paint, vinyl) {
  paint.map = vinyl.map
  paint.vinylInk = vinyl.vinylInk ?? new Color()
  paint.vinylAxis = vinyl.vinylAxis ?? new Vector3()
  paint.vinylBias = vinyl.vinylBias ?? 0
  paint.panelPrint = true
  const compile = paint.onBeforeCompile
  const key = paint.customProgramCacheKey() + '/printed-panel'
  paint.customProgramCacheKey = () => key
  paint.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer)
    shader.uniforms.vinylInk = { value: this.vinylInk }
    shader.uniforms.vinylAxis = { value: this.vinylAxis }
    shader.uniforms.vinylBias = { value: this.vinylBias }
    shader.fragmentShader =
      'uniform vec3 vinylInk, vinylAxis; uniform float vinylBias;\n' +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `vec4 sheet = texture2D(map, vMapUv);
        float ink = smoothstep(.06, .92, dot(sheet.rgb, vinylAxis) + vinylBias);
        float cover = smoothstep(.22, .63, sheet.a);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(sheet.rgb, vinylInk, ink), cover);`
        )
        .replace(
          '#include <metalnessmap_fragment>',
          `#include <metalnessmap_fragment>
        metalnessFactor = mix(metalnessFactor, .24, cover);
        roughnessFactor = mix(roughnessFactor, .32, cover);`
        )
  }
  return paint
}
