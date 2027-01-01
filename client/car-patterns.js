import { sportLetters } from './car-stickers.js'

// Original competition graphics. See docs/racing-graphics.md for the photo
// studies. A sheet runs from nose (-640) to tail (+640). Folded sheets
// start at the car centre, cross the shoulder around 255 and end below
// the sill. 'full' designs also use the opposite half of the sheet.
const red = '#ff2419'
const white = '#f7f8f9'
const black = '#101216'
const ink = '#0b1120'
const cream = '#fff7e5'
const graphite = '#2e343b'

// The replaceable primary separation uses the red/green channel difference.
// All neutral keylines and typography thus stay neutral when the ink changes.
// Catalogue keys are stable across existing slots and old rooms.
const team = (draw, full = false, ink = [1.1, -1.1, 0]) => ({ draw, full, ink })
export const patterns = {
  stripes: team(gtOffset, true),
  wave: team(trackSpec),
  blossom: team(sprint),
  tag: team(lidoSport, true),
  groupa: team(groupA),
  endurance: team(nightStint, true, [-1.12, 1.12, 0]),
  slalom: team(touringCup, true, [-1.12, 1.12, 0]),
  tide: team(hypercar),
  shark: team(poleLap, true),
  apex: team(pole24, true),
  pop: team(gtGrid, true),
  circuit: team(electric),
  stars: team(pitLane),
  flame: team(qualifier, true),
  magma: team(worksSplit, true),
  vortex: team(slipstream),
  camo: team(testCar),
  ridge: team(hillClimb),
  sunset: team(sunset),
  shard: team(timeAttack),
  sponsor: team(cupStripe),
  deco: team(clubSport),
  topo: team(evo),
  orbit: team(velocity),
  hive: team(gtHex),
  rally: team(rally),
  strip: team(superStock),
  oval: team(speedway, true)
}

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
  // Text reads forwards when looking straight at either door. All mirrored
  // graphics that require neither lettering nor offset cuts use half a map.
  function sides(draw) {
    for (const s of [-1, 1]) {
      c.save()
      c.scale(1, s)
      draw(s)
      c.restore()
    }
  }
  return { paint, line, box, clip, sides }
}

// A single off-centre lane. The black tip at the lamp trades places with
// the primary in five steps. Repeat the transition on the rear deck.
function gtOffset(c) {
  const { paint, box, clip, sides } = studio(c)
  const lane =
    'M-662 -175Q-470 -229 -300 -218L-70 -149H218L652 -196V-89L224 -80H-74L-303 -146Q-477 -137 -662 -82Z'
  clip(lane, () => {
    box(-661, -251, 1322, 191, black)
    paint('M-271 -250L-346 -57H444L502 -250Z', red)
    for (let i = 0; i < 5; i++) {
      const w = 5 + i * 5
      paint('M' + (-434 + i * 33) + ' -247h' + w + 'l-75 182h-' + w + 'Z', red)
      paint('M' + (489 + i * 25) + ' -216h' + (23 - i * 4) + 'l-55 146h-' + (23 - i * 4) + 'Z', red)
    }
  })
  sides(() => {
    paint('M-650 518V414H-249L-109 451H86L366 278L650 212V518Z', black)
    paint('M-654 451H-260L-132 464H99L378 300L663 235V276L411 326L125 485H-654Z', red)
    paint('M137 401L352 254L619 194L354 271Z', black)
  })
}

// The wheel gets its own rotating print. Keep the side broad and open,
// reserving the luminous ink for the splitter, diffuser and wing tips.
function trackSpec(c) {
  const { paint, line } = studio(c)
  paint('M-145 -5H267L207 136L142 169H-104L-140 128Z', black)
  paint('M-643 524V359L-479 415H139L280 386L404 338L658 299V524Z', black)
  paint('M-650 365L-492 423H-248L-198 445H-650Z M305 425L473 335L658 301V324L494 366L415 413Z', red)
  line('M-642 432H248L354 422L472 402L669 365', 16, red)
  paint('M-644 136L-565 151L-453 200L-556 183L-644 174Z M446 206L648 154V177L462 214Z', red)
}

// White negative space around an independently fitted competition number.
// Sill, rake and roof are different cuts, with colour low and aft.
function sprint(c) {
  const { paint, line } = studio(c)
  paint('M-673 -6H-139L-93 163L-204 237L-464 215L-578 160L-670 145Z', graphite)
  paint('M-650 103L-339 161L-119 164L-263 205L-446 179L-660 144Z', black)
  paint('M-645 81L-378 144L-519 140L-641 116Z', red)
  paint('M-648 401H-39L30 392L111 346L301 301L70 424L-658 444Z', black)
  paint('M-651 403H6L-38 424L126 418L302 329L661 279V519H-651Z', red)
  paint('M206 409L476 257L653 190V384H285Z', red)
  paint('M271 -5H654V110L432 138L318 92Z', black)
  line('M485 -6L544 102L663 127', 30, red)
}

// Outlined by hand so the same condensed team type renders in a worker,
// on a phone and in server-baked previews. Local bounds 380 by 80.
function wordmark(c, x, y, size, facing, color) {
  c.save()
  c.translate(x, y)
  c.scale(facing * size, size)
  c.transform(1, 0, -0.24, 1, -180, -40)
  c.fillStyle = color
  c.fill(
    new Path2D(
      'M0 0H27V60H82V80H0Z M94 0H121V80H94Z ' +
        'M136 0H210Q246 0 246 31V49Q246 80 210 80H136Z M163 20V60H205Q219 60 219 46V34Q219 20 205 20Z ' +
        'M297 0H346Q380 0 380 32V48Q380 80 346 80H297Q261 80 261 48V32Q261 0 297 0Z ' +
        'M301 20Q288 20 288 34V46Q288 60 301 60H340Q353 60 353 46V34Q353 20 340 20Z'
    ),
    'evenodd'
  )
  c.restore()
}

// One 8:1 transfer shared by the race teams. Keep the type away from the
// pillars and the resting wiper on the right side of the LM windscreen.
export function printSunstrip(c) {
  const { paint, box } = studio(c)
  box(0, 0, 768, 96, '#090b10')
  paint('M-5 0H102L42 96H-5Z M116 0H133L73 96H56Z M732 0H776V96H672Z M700 0H718L658 96H640Z', red)
  wordmark(c, 263, 48, 0.61, 1, red)
  c.save()
  c.transform(0.382, 0, -0.092, 0.382, 291, -20)
  c.fillStyle = white
  c.fill(new Path2D(sportLetters), 'evenodd')
  c.restore()
}

function lidoSport(c, reserved) {
  const { paint, line, clip, sides } = studio(c)
  paint('M-674 -94L-309 -88L30 -159L232 -166L-173 -25H-671Z', red)
  paint('M-650 37H-153L236 -136L339 -121L-132 100H-650Z', black)
  line('M-655 14L-166 3L234 -157', 8, red)
  line('M-655 103L-136 111L232 -91', 5, red)
  sides(s => {
    const sign = -s
    paint('M-670 440L-122 437H134L423 286L658 240V518H-660Z', black)
    const run = 'M-564 156L-240 209L208 221L495 183L313 407L-180 444L-508 297Z'
    clip(run, () => {
      for (let i = 0; i < 24; i++) {
        const y = 146 + ((i * 31) % 74),
          len = 135 + ((83 * i) % 133),
          w = 16 + ((43 * i) % 23)
        const x = -504 + 45 * i
        paint('M' + x + ' ' + y + 'h' + w + 'l-' + len * 0.48 + ' ' + len + 'h-' + w + 'Z', red)
      }
      paint('M-260 248L257 228L189 346H-270Z', red)
      for (let j = 0; j < 8; j++)
        for (let i = -6; i <= 6; i++) wordmark(c, i * 80 + 13 * j, 227 + j * 25, 0.171, sign, '#181719a0')
    })
    if (!reserved) wordmark(c, -15, 352, 0.87, sign, white)
    paint('M-190 428L139 413L73 432L-203 443Z M338 -3H660V114L513 157L341 81Z', black)
    for (let i = 0; i < 4; i++) paint('M' + (340 + 48 * i) + ' -3h30l82 172l-37 -8Z', red)
    paint('M441 234L650 143V211L482 252L389 272Z', red)
    // Return to carbon at the trailing edge of the deck and upper foil.
    paint('M512 -4H658V251L567 236Z', black)
  })
}

// A squared touring-car shoulder. The two sides of the nose are different
// colours. The blocks get longer as they come off the flag over each arch.
// Green is the dye separation here so the small signal-red panels stay red.
function touringCup(c) {
  const { paint, sides, box } = studio(c)
  const dye = '#1cff28',
    navy = '#121740',
    scarlet = '#f51732'
  sides(side => {
    const lead = side < 0 ? dye : scarlet
    // Carry the inlet colours over the shoulder and leave the bonnet clear.
    paint('M-656 34H-563L-365 102L-293 171L-593 140L-656 155Z', navy)
    paint('M-656 113L-360 153L-272 209L-502 213L-628 300H-656Z', lead)
    paint('M-655 319L-571 275L-470 257L-542 379H-656Z', navy)
    paint('M-660 397H-224L-142 434H140L287 347L670 389V522H-660Z', navy)
    paint('M-250 412H95L37 437H-207Z', lead)
    // Leave body paint under the number panel.
    paint('M119 458L176 223H222L287 95L649 88V493Z', navy)
    paint('M144 411L174 265H237L266 181H346L366 127H559L532 201H618V381H381L354 413Z', dye)
    paint('M215 228L245 137H282L254 228Z M279 316L297 251H388L369 316Z M355 206L366 166H470L458 206Z', navy)
    paint('M146 274L167 211H207L188 274Z M256 379L266 345H322L313 379Z', white)
    paint('M100 251L128 155H169L140 251Z M153 220L173 155H193L173 220Z', scarlet)
    paint('M444 -5H660V469H571L476 387H509L537 304H475L512 194H419L457 90H414Z', scarlet)
    paint('M259 -4H437L414 53H240Z M314 64H405L390 107H300Z', dye)
    box(563, 114, 97, 41, navy)
  })
}

// One field in plan view between the rear lamps. The nose and shoulder
// take a comb of fine cuts which become a solid panel under the door.
function hypercar(c) {
  const { paint, line } = studio(c)
  paint('M-659 520V292L-375 300L-172 409L81 387L298 207L674 67V523Z', black)
  paint('M-650 264L-438 284L-212 376L-414 313L-654 301Z', red)
  paint('M-650 504L95 380L337 222L672 151V208L359 257L152 390L-647 517Z', red)
  line('M108 399L340 231L670 125', 5, white)
  paint('M392 -1H651V105L382 193L177 303Z', red)
  paint('M-654 120L-445 108L-244 146L-514 163L-658 151Z', black)
  for (let i = 0; i < 12; i++) {
    const w = 5 + i * 2
    paint(
      'M-648 ' +
        (i * 8 - 2) +
        'h' +
        (95 + w * 7) +
        'l' +
        (161 - w * 3) +
        ' ' +
        i * 3 +
        'h-' +
        (290 - w) +
        'Z',
      red
    )
  }
}

// Bright cockpit and plain aluminium flanks separated by a diagonal
// carbon spine. Carry the lower kerb marks out onto the rear deck.
function poleLap(c) {
  const { paint, line, sides } = studio(c)
  paint('M-310 -291L-84 261H302L156 -296Z', red)
  paint('M-317 -281L-135 243H-80L-231 -288Z', black)
  line('M-294 -307L-106 258', 6, white)
  sides(() => {
    paint('M-654 169L-468 171L-402 231L-288 279L-337 347H-655Z M253 247L393 122L662 109V474H397Z', black)
    paint('M-646 313H-392L-318 281L-374 227L-471 206L-391 262L-413 282H-656Z', red)
    paint('M-655 394L-342 347L-239 416L-35 408L148 245H331L106 467H-665Z', black)
    paint('M-242 390L-142 409L-68 405L109 219L237 221L67 393L109 387L318 172L365 182L138 414L-203 451Z', red)
    line('M-650 410H-404L-242 454H149L382 193', 5, white)
    paint('M-660 395L-419 354L-302 418L-532 396L-664 419Z M346 316L443 214L649 195V271L447 262Z', red)
    paint('M307 216L542 29H653V135L431 124Z', black)
    for (let j = 0; j < 3; j++) paint('M' + (368 + 63 * j) + ' 196l107 -98h35l-107 98Z', red)
  })
}

// A high contrast camera number stays inside the roof on either flank.
// The orange side of the track car is marked by one offset upper lane,
// but the front arch and leading edge of the door repeat on both sides.
function pole24(c, reserved) {
  const { paint, box, sides } = studio(c)
  box(-661, -164, 1330, 131, black)
  box(-661, -154, 1330, 116, red)
  box(-661, -45, 1330, 9, white)
  sides(() => {
    paint('M-663 156L-483 146L-263 226L-104 290L-183 403H-662Z', white)
    paint('M-663 168L-481 158L-298 230L-160 285L-247 373L-661 355Z', red)
    paint('M-662 186L-397 188L-282 244L-418 212L-663 233Z', black)
    paint('M-654 424H234L389 259L535 202H653V524H-651Z', white)
    paint('M-665 445H239L446 253L655 178V340L466 354L288 517H-658Z', red)
    paint('M-663 453H502L665 396V522H-652Z', black)
    for (let i = 0; i < 3; i++)
      paint('M' + (144 + i * 37) + ' 372l75 -132h' + (12 + i * 8) + 'l-78 132Z', i ? white : red)
    paint('M396 44H666V144L591 144L416 112Z', red)
  })
  if (reserved) return
  // Broadcast roof panel. The same race number is available for the door.
  c.translate(69, -3)
  c.rotate(-Math.PI / 2)
  c.scale(-1, 1)
  c.transform(1, 0, -0.13, 1, 0, 0)
  paint('M-116 -98H108V94H-116Z', white, 6, black)
  box(-116, -98, 224, 28, red)
  paint('M-93 -51H-29L-11 -35V-7L-64 32V40H-10V67H-93V19L-40 -21V-26H-65V-12H-93Z', black)
  paint('M47 -52H81V14H93V41H81V67H52V41H-1V15Z M52 -18L30 14H52Z', black)
}

// The white stencil fits the narrowest door and repeats across the roof
// so it reads from the chase camera as well as in the pits.
function gtGrid(c, reserved, open) {
  const { paint, line, sides } = studio(c)
  const navy = '#111730'
  function sport() {
    c.transform(1, 0, -0.18, 1, -568, -177)
    c.fillStyle = white
    c.fill(new Path2D(sportLetters), 'evenodd')
  }
  sides(s => {
    paint('M-660 -6H-255C-309 65 -436 152 -558 169L-660 180Z', red)
    paint('M-670 97Q-459 124 -327 59Q-466 169 -657 166Z', navy)
    line('M-654 187Q-515 185 -420 147', 6, navy)
    paint('M-663 429L-213 397Q2 356 136 289L401 147Q519 95 659 133V518H-663Z', red)
    paint(
      'M-651 235L-453 220C-178 210 -172 304 36 271S394 174 656 286L657 331C463 247 337 248 260 313Q124 431 -3 431H-651Z',
      navy
    )
    line('M-544 467L-15 456Q132 453 258 350T676 366', 11, white)
    paint('M275 -5H665V144C486 106 383 133 212 218Q320 115 275 -5Z', navy)
    paint('M344 -5H656V126L524 86Q419 51 301 112Q341 43 344 -5Z', red)
    paint('M-118 -4H174L123 164H-150Z', red)
    c.save()
    c.translate(-53, 362)
    c.scale(-s * 0.365, 0.461)
    if (!reserved) sport()
    c.restore()
  })
  if (open) return
  c.save()
  c.transform(0, 0.393, 0.393, 0, 60, 0)
  sport()
  c.restore()
}

// The silver shoulder remains continuous above a dark battery cover.
// A broad diagonal divides the roof and the rear deck. Parallel short
// bars echo the luminous charge markers on electric single-seaters.
function electric(c) {
  const { paint, box, line, clip } = studio(c)
  paint('M-666 -5H-285L-423 118L-669 141Z M-176 -6H-46L-276 183L-410 200Z', black)
  paint('M-659 83L-313 5L-448 112L-651 126Z M-193 -5H-146L-364 181L-415 197Z', red)
  paint('M-666 271L-487 251L-221 320H656V524H-658Z', black)
  paint('M59 -6H665V218L299 326L233 310L408 160L227 143Z', '#151c29')
  paint('M-28 -6H44L221 159L489 181L606 227L439 269L181 244Z', red)
  // The bars converge under the front wheel. Clip them at the black sill.
  clip('M-651 271L-490 268L-221 323H661V418H-648Z', () => {
    for (let i = 0; i < 18; i++) {
      const x = 211 - 36 * i
      const w = Math.max(4, 30 - i * 1.8)
      paint('M' + x + ' 425l112 -122h' + w + 'l-112 122Z', red)
    }
  })
  paint('M-626 428H201L483 291L665 310V351L225 454L-668 438Z', red)
  line('M-638 293L-498 271L-223 329L81 328L446 219', 6, white)
  box(380, -4, 281, 66, black)
  for (let i = 0; i < 4; i++) {
    paint('M' + (393 + 49 * i) + ' -4h27l-43 73h-28Z', i === 0 ? white : red)
  }
}

// The shoulder fan opens from a single point at the back of the door.
// Vary the taper with the distance to the deck instead of repeating bars.
function pitLane(c) {
  const { paint, line } = studio(c)
  paint('M-658 -6H-575L-365 132L-174 191L-335 176L-653 81Z', red)
  paint('M-656 113L-422 182L-506 210L-686 169Z', red)
  line('M-653 92L-363 178L-189 204', 5, white)
  paint('M-652 464H-202L51 377L216 466L662 389V519H-652Z', black)
  paint('M-666 416L-308 410L49 361L-152 416L-668 443Z', red)
  line('M-657 454L-170 432L-21 396', 5, red)
  paint('M26 367C132 187 148 143 1 -4H276C327 94 214 220 26 367Z', red)
  paint('M42 368Q316 91 662 64V176C395 172 217 239 42 368Z', red)
  paint('M51 373Q369 217 664 234V308C401 246 170 345 51 373Z', red)
  paint('M51 380Q361 292 661 357L651 409Q286 322 51 380Z', red)
  paint('M36 386L308 380L669 463V520H515Z', red)
  paint('M-485 -4H-276L-153 101L-352 28Z', red)
}

// Oversize, optically slanted team initials on a satin field. Draw the T
// and the L independently so the L can turn up over the rear haunch on
// both doors. Reserve the door if the driver fits a separate sticker.
function qualifier(c, reserved) {
  const { paint, line, sides, box } = studio(c)
  paint('M-683 -74L-187 -127L-144 -19L-290 16L-672 69Z', black)
  paint('M-665 9L-203 -37L-151 -3L-665 64Z', red)
  paint('M-119 -211H278L632 175L461 188L219 -78H-79Z', black)
  paint('M-115 -11H202L482 207L430 226L136 37H-151Z', red)
  sides(s => {
    paint('M-665 513V354L-477 306L-247 404L129 414L463 291L665 303V519Z', black)
    paint('M-661 167L-503 205L-247 205L-326 255L-476 258L-663 313Z', black)
    paint('M-662 184L-514 215H-317L-402 237H-515L-665 265Z', red)
    paint('M226 426L469 304L664 265V372L529 378L409 416Z', red)
    line('M-660 423H-314L-212 435H119L313 364', 8, red)
    if (!reserved) {
      c.save()
      // Shoulder graphics lean towards the rear even as the letters
      // reverse on the passenger side.
      c.translate(-14, 343)
      c.transform(-s, -0.14 * s, -0.51, 1, 0, 0)
      paint('M-196 -46H14V-11H-62V60H-121V-11H-196Z', black)
      paint('M35 -46H91V24H200V60H35Z', red)
      c.restore()
    }
    // Small pit identification marks above the sill.
    for (let i = 0; i < 3; i++) box(-160 + 11 * i, 444, 6, 12, i === 0 ? white : red)
    wordmark(c, -86, 450, 0.159, -s, white)
  })
}

// A two-colour endurance car. One lamp sits in black, the other in the
// body colour. The thin lane takes two changes of direction on the way to
// the tail. Each door carries the opposite half of the team colour split.
function worksSplit(c) {
  const { paint, line, sides, clip } = studio(c)
  const division = 'M-678 -532H671V-133L297 19L-147 -41L-662 199Z'
  paint(division, black)
  clip(division, () => {
    for (let i = 0; i < 14; i++) {
      const x = 78 + i * 43
      paint('M' + x + ' -488h' + (i * 2 + 4) + 'l-195 382h-5Z', '#292c34')
    }
  })
  paint('M-666 95L-246 -99L336 -11L661 -141V-79L318 56L-196 -18L-664 158Z', red)
  line('M-663 75L-247 -119L329 -26L665 -162', 8, white)
  // The bent white band is one continuous stroke from the rocker to
  // the rear intake. The return is narrower above the wheel centre.
  sides(s => {
    paint('M-671 273L-458 254L-330 280L-207 390H-80L147 258H263L-3 436H-237L-455 326H-662Z', white)
    paint('M-661 291L-451 272L-210 408H-39L113 311L-1 420H-230L-463 304H-660Z', black)
    paint('M-659 399L-17 433L289 242L490 199L171 339L44 457H-663Z', red)
    paint('M-661 460L85 447L357 302L652 261V511H-665Z', s > 0 ? black : '#2d323b')
    line('M-655 472L62 460L312 350L657 266', 6, white)
    paint('M438 175L659 144V196L524 216L356 260Z', white)
  })
}

// Endurance prototypes often use colour to separate the front bodywork
// from the engine cover. Extend the join down the side in staggered rows.
function slipstream(c) {
  const { paint, line } = studio(c)
  paint('M-678 -5H205Q142 120 -82 146L-131 224L87 386L-300 384L-672 300Z', red)
  paint('M-637 127L-535 80H-310L-380 97H-527L-643 165Z M-528 243L-337 206H-172L-261 224Z', black)
  paint('M-673 325H-188L-77 450H-657Z M90 239L342 162H653V516H63Z', black)
  paint('M-661 321L-197 275H-79L51 358H-641Z M-233 359H109L132 393H-189Z M-165 398H51L68 418H-149Z', red)
  // A staggered fade into carbon behind the front bodywork.
  for (let i = 0; i < 11; i++) {
    const x = 14 * i - 99
    const y = 271 + 13 * i
    paint('M' + x + ' ' + y + 'h' + (460 - i * 12) + 'l-260 6h-' + (214 - i * 12) + 'Z', red)
  }
  line('M-650 363H-235L-184 421H246L572 290', 4, '#939596')
  paint('M-657 369H-275L-246 408H-534Z M-100 434H225L661 318V349L242 445H-96Z', graphite)
  // Two stings on the tail, with a clear gap between them in chase view.
  paint('M276 196L431 142H654V209H490L393 229Z M327 128L442 104H665V123H461Z', red)
  line('M458 216L544 204H662', 6, white)
}

// Wind-tunnel development wrap. Parallel optical stripes bend over each
// wheel pod. Bright registration bands cross the gaps at the two axles.
function testCar(c) {
  const { paint, line, clip, box } = studio(c)
  const front = 'M-661 -6H-265L-107 219L-212 352L-196 460H-662Z'
  const back = 'M92 513L193 347L94 199L281 -6H660V517Z'
  for (const [mask, sign] of [
    [front, -1],
    [back, 1]
  ]) {
    clip(mask, () => {
      c.scale(sign, 1)
      for (let i = 0; i < 11; i++) {
        const x = 111 + 56 * i
        const offset = i < 4 ? (4 - i) * 7 : 0
        const curve = 'M' + x + ' -10c-82 144 ' + (235 - offset) + ' 146 73 282s-104 159 4 269'
        line(curve, 25, black)
      }
    })
  }
  paint('M-665 390L-142 420L36 421L661 371V522H-661Z', black)
  paint('M-665 -5H-561L-401 156L-436 183L-651 43Z M371 -3H492L641 210V266Z', red)
  // Stop the optical stripes short of the raised chrome lettering.
  paint('M557 -5H665V117L583 102Z', black)
  line('M-648 450L-121 439H83L658 417', 16, red)
  box(-163, -6, 345, 115, black)
  box(-163, 91, 348, 18, red)
  line('M16 0A36 36 0 0 0 88 0', 6, white)
  box(49, -4, 6, 60, white)
  box(-4, -4, 112, 8, white)
  paint('M72 450L164 302L238 280L153 425Z', red)
}

// Two changes of direction, one rising out of the front arch, one
// returning over the rear. Both follow the same dark shoulder band.
function hillClimb(c) {
  const { paint, line } = studio(c)
  const dark = '#10274b'
  paint('M-652 259L-324 180L-86 372L41 374L221 155L448 184L660 117V523H-656Z', dark)
  paint(
    'M-664 148L-352 109L-112 318L-298 217L-652 329Z M22 395L262 87L469 131L667 55V136L416 198L241 143Z',
    white
  )
  paint(
    'M-663 364L-323 227L-105 367L-330 289L-662 453Z M-44 452L259 241L427 255L654 175V245L436 328L242 282Z',
    red
  )
  line('M-651 466L-305 316L-72 395L-18 399L224 206L415 227L667 150', 8, white)
  paint('M-654 -5H-342L-109 147L-397 77L-664 124Z', dark)
  paint('M-654 -5H-497L-283 82L-471 40L-665 74Z M184 -4H391L511 63L239 92Z', red)
  paint('M396 -4H665V82L512 117Z', dark)
  paint(
    'M-416 -6H38L152 135L53 120L-65 61L-238 35Z M-373 439L-14 469L189 369L49 474L-77 489L-310 463Z',
    white
  )
  line('M-236 -5L-9 51L151 154', 16, red)
  line('M324 323L430 355L661 280', 7, white)
}

// The papaya is paint. A single carbon undercut scoops past the front
// wheel, leaving a deep orange shoulder and a narrow waist at the rear.
// A fine second ink follows the leading edge, like the reveal on a duct.
function sunset(c) {
  const { paint, line, box, clip } = studio(c)
  const intake =
    'M-670 299L-379 315Q-281 317 -198 355C-124 386 19 384 144 327Q231 288 350 270L647 235V518H-673Z'
  paint(intake, black)
  clip(intake, () => {
    paint('M-531 370L-56 473Q101 381 338 297L655 243V327L415 350L188 439L-28 485Z', '#222933')
    // Narrowing slats terminate against the inside radius of the scoop.
    for (let i = 0; i < 6; i++) {
      const x = -259 + 26 * i
      paint('M' + x + ' 321h15l-46 94h-' + (5 + i) + 'Z', '#3c434d')
    }
    line('M-675 305L-379 320Q-281 321 -198 360C-124 391 19 389 144 332Q231 293 350 275L655 240', 13, red)
    paint('M-644 485L-43 452L313 360L85 443L-138 479Z', red)
  })
  // From the chase camera the cockpit and rear deck form a dark spine.
  paint('M-283 -8H661V215Q516 188 323 104C169 38 24 55 -105 132L-233 204Z', black)
  line('M89 68Q246 56 417 144L653 190', 9, red)
  paint('M-658 85Q-397 84 -238 153L-376 146Q-504 137 -668 204Z', black)
  line('M-650 198Q-471 126 -269 155', 9, red)
  line('M-668 50L-469 26L-302 74', 5, graphite)
  box(428, -3, 201, 23, '#373e45')
  paint('M418 -2H652V9H443Z', red)
}

// A floor-to-roof field over the leading axle. The six square cuts get
// progressively shallower as they turn from the door onto the bonnet.
function timeAttack(c) {
  const { paint, line, clip } = studio(c)
  paint('M-662 366L-443 361L-345 408L182 401L620 243L660 248V518H-662Z', black)
  const expanse = 'M-663 -6H-417L-461 68L-78 275L-166 402L-658 379Z'
  paint(expanse, red)
  clip(expanse, () => {
    paint('M-653 44L-407 103L-68 327L-121 284L-601 158L-668 175Z', black)
    for (let i = 0; i < 6; i++) {
      const x = -382 + i * 48
      const y = 143 + i * 30
      paint('M' + x + ' ' + y + 'h56l-' + (96 - i * 9) + ' 96h-' + (33 - i * 5) + 'Z', '#252c34')
    }
  })
  line('M-363 -4L-410 57L-17 259L-140 395', 7, white)
  paint('M-663 440L-138 404L157 401L440 299L656 238V291L183 435H-657Z', red)
  // The two dark channels cut cleanly through a fluorescent tail at speed.
  paint('M-107 -3H184L124 118L57 121Z M140 358L332 204L511 163L183 368Z', black)
  paint('M-105 -3H-77L19 98L51 98L126 -3H208L99 130L-24 21Z', red)
  paint('M238 -3H662V220L540 192L413 161Z', red)
  paint('M336 -3H418L551 151L665 160V182L531 171Z', black)
  line('M135 399L380 209L644 201', 9, white)
}

// One pair of full-width bonnet stripes continues across the cabin. Two
// finer rules hold the iron-grey sill and the stepped arch print together.
function cupStripe(c) {
  const { paint, box, line } = studio(c)
  box(-660, 9, 1320, 59, red)
  box(-660, 76, 1320, 5, red)
  paint('M-663 321L-445 291L-165 391H94L475 256H660V525H-663Z', '#111923')
  line('M-669 296L-448 276L-147 381H82L478 242H664', 6, red)
  paint('M-665 342L-475 310L-140 397H89L404 286L216 386L126 421H-650Z', red)
  paint('M-650 432H135L327 359L135 439H-650Z', red)
  for (let i = 0; i < 4; i++) {
    const x = 265 + i * 63
    paint('M' + x + ' 364l135 -154h' + (19 + i * 8) + 'l-108 147Z', red)
  }
  // A body-coloured gap between the sill and the rear bumper.
  paint('M496 274L661 274V315L492 325L428 349Z', '#464f5a')
  paint('M-629 194L-394 148L-243 164L-358 154L-642 244Z', red)
}

// Sweep a satin band around the nose, pinch at the waist and flare
// around the haunch. A fine light edge picks up the polished rim.
function clubSport(c) {
  const { paint, line } = studio(c)
  paint(
    'M-647 112Q-554 187 -445 181L-237 154Q-125 139 -13 142L238 150L436 140Q554 131 652 76V213L310 219Q-168 184 -445 222L-653 252Z',
    '#0b191a'
  )
  paint(
    'M-652 39Q-562 175 -441 166L-264 150Q-165 140 -69 142L214 149Q494 163 656 91V153Q536 183 350 174L-103 161L-439 205Q-545 220 -654 157Z',
    red
  )
  line('M-654 32Q-558 166 -444 159L-268 143Q-154 133 -69 135L212 142Q493 156 656 84', 4, red)
  line('M-652 156Q-545 218 -439 204L-103 160L350 173Q536 182 656 151', 3, '#f7ebc6')
  paint(
    'M-663 294C-448 221 -341 246 -206 350Q-120 417 -2 402C184 383 239 246 411 248Q558 248 674 352V535H-674Z',
    '#0c1819'
  )
  paint(
    'M-655 251C-418 221 -365 210 -193 343Q-89 421 81 372C219 331 230 214 417 211Q578 207 660 284V358Q551 259 413 260C286 260 206 385 81 404Q-100 431 -213 354C-365 250 -458 226 -652 307Z',
    red
  )
  line('M-645 247C-418 217 -366 201 -190 337Q-87 413 77 366C216 323 226 207 417 204Q578 200 660 277', 4, red)
  line(
    'M-650 309C-458 228 -365 252 -213 356Q-100 433 81 406C206 387 286 262 413 262Q551 261 660 360',
    3,
    '#eee4ce'
  )
  line('M-665 436H98Q202 436 280 406L654 313', 7, red)
}

// A white cockpit between cobalt fenders. Three parallel folds carry
// the colour of the front shoulders onto the leading edges of the doors.
function evo(c) {
  const { paint, line } = studio(c)
  const navy = '#0d203d'
  paint('M-650 68H-494L-381 127L-187 156L-141 252L-42 300L-172 301L-369 286L-650 356Z', navy)
  paint('M-650 87H-512L-369 139L-262 156L-142 241L-15 290H-176L-343 273L-650 318Z', red)
  line('M-653 113H-518L-413 165', 9, white)
  for (let i = 0; i < 3; i++) {
    const y = 173 + 19 * i
    line('M-547 ' + y + 'H' + (-305 - 13 * i) + 'l95 62h' + (82 + 40 * i), 7, white)
  }
  paint('M-657 360L-451 365L-131 438H135L255 244L442 88H656V520H-658Z', navy)
  paint('M-653 382L-427 388L-166 442H163L272 254L508 50H661V324L414 352L241 426L207 465H-658Z', red)
  line('M-661 385L-427 391L-164 445H168L231 338 M331 227L403 162L665 108', 6, white)
  paint('M255 250L444 84L658 52V-4H411L356 83Z', navy)
  paint('M296 217L452 81L661 94V-6H461Z', red)
  // Inset the slanted returns on the broad part of the quarter panel.
  for (let i = 0; i < 3; i++) paint('M' + (261 + 32 * i) + ' 286l42 -65h18l-42 65Z', white)
}

// A halo around the rear fender resolves into a halftone on the door.
// The two recessed flutes on the bonnet repeat its curvature in plan.
function velocity(c) {
  const { paint, line } = studio(c)
  const carbon = '#100f22'
  paint('M-647 55Q-417 2 -136 139Q-314 142 -402 233Q-476 275 -662 268Z', carbon)
  paint('M-660 42Q-412 -2 -149 122Q-326 68 -429 174Q-501 257 -670 204Z', red)
  line('M-662 220Q-497 266 -417 180Q-330 82 -195 119', 5, white)
  paint('M-651 441L-147 427C96 424 154 261 298 226Q500 166 664 213V536H-651Z', carbon)
  paint('M212 2Q373 14 655 71V268Q398 148 168 322C272 173 442 208 443 140Q414 63 212 2Z', red)
  paint('M329 -6H651V128Q506 97 329 -6Z', carbon)
  line('M-140 451C246 421 192 115 663 289', 12, red)
  line('M278 251C344 211 418 176 654 299', 4, white)
  c.beginPath()
  for (let row = 0; row < 9; row++) {
    const y = 219 + 23 * row
    for (let i = 0; i < 8; i++) {
      const x = 166 + 22 * i - 21 * row + 1.1 * (row - 3) ** 2
      const r = (1.35 + i * 1.32) * (1 - 0.046 * (row - 4) ** 2)
      c.moveTo(x + r, y)
      c.arc(x, y, r, 0, Math.PI * 2)
    }
  }
  c.fillStyle = red
  c.fill()
  paint('M-656 336Q-389 347 -81 430Q-421 384 -656 391Z', red)
  line('M-644 410L-336 425L-151 443Q32 466 202 414', 6, red)
}

// A clear door separates the white nose mask from the box over the
// rear haunch. The bright tip wraps from the bumper onto the shoulder.
function gtHex(c) {
  const { paint, line } = studio(c)
  paint('M-661 81L-538 122L-475 230L-550 367H-656Z M-660 401L75 421L390 255H664V519H-663Z', white)
  paint('M-652 289L-497 276L-567 370L-650 399Z M-661 459L90 441L341 338L661 279V519H-665Z', black)
  paint('M-650 408L-524 404L-584 456L-666 476Z M-648 145L-538 179L-510 226L-637 203Z', red)
  line('M-500 452L87 429L305 318', 10, red)
  paint('M255 89L407 163L665 109V312L552 354L285 286L92 374L247 236Z', white)
  paint('M387 185L528 173L659 139V218L494 251Z', black)
  paint('M145 318L253 213L362 264L307 266L246 251Z M596 237L672 211V300L527 316Z', red)
  paint('M-85 -5H96L195 157L12 104Z M268 -6H372L426 81L668 139V194L396 120Z', white)
  line('M-126 -3L7 132L130 170 M316 -3L387 87L665 156', 12, red)
}

// A light roof with dark gutters, a high visibility leading edge to the
// arches, and a yellow fender dart folded through the shoulder. Keep the
// centre of the door clear for the timing board on the raised rally car.
function rally(c) {
  const { paint, line } = studio(c)
  const night = '#0c1632'
  paint('M-140 -4H316L375 163L-96 176Z', night)
  paint('M-129 -4H279L313 119L-86 137Z', white)
  paint('M33 -5H74L227 128L184 131Z', red)
  paint('M-659 466V134L-445 197L-80 276L-336 325L-195 381L-42 412H126L300 166L648 42V518H-661Z', night)
  paint('M-657 408L-434 309L-205 386L-24 425L38 435H243L664 304V519H-658Z', white)
  paint('M-663 456L-434 345L-262 410L-89 448H124L335 425L660 318V523H-663Z', red)
  paint('M-664 89L-363 187L-181 228L-411 200L-658 152Z', white)
  paint('M-652 51L-296 164L-619 119L-661 95Z M-655 198L-502 235L-149 270L-456 295L-656 271Z', red)
  paint('M53 410L237 167L355 100L305 182L612 56L403 206L197 290Z', white)
  paint('M202 298L449 182L368 263L542 215L408 296L247 346L274 300L106 398Z', red)
  line('M104 416L427 292L651 227', 9, white)
  paint('M367 -5H666V88L584 99L509 54L466 63Z', red)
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
  paint('M-654 282L113 272Q256 270 333 280Q199 293 109 294L-652 302Z', stripe)
  line('M-641 309L167 300L234 294', 4, cream)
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
function speedway(c, reserved, open) {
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
  // The roof crests ahead of the chase camera's sight line. Keep both
  // counters on the visible slope before the rear glass at +173.
  c.translate(78, 0)
  c.rotate(-Math.PI / 2)
  c.scale(1.34, 1.11)
  if (!reserved && !open) eight()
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
    c.translate(-62, 333)
    c.rotate(-0.107)
    c.scale(1.14, 0.878)
    if (!reserved) eight()
    c.restore()
  }
}
