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
  slalom: team(touringCup),
  tide: team(hypercar),
  shark: team(poleLap, true),
  apex: team(pole24, true),
  pop: team(gtGrid),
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

// One 8:1 transfer for both race teams. Keep the type away from the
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

// Two principal colours bleed from the back of the roof over the rear
// arch. The widening third band picks out the rocker on the touring wagon.
function touringCup(c) {
  const { paint, line } = studio(c)
  paint('M-652 458L128 410L353 144L284 -5H646V523H-643Z', '#15274b')
  paint('M-659 420L56 390L257 155L162 -4H243L321 156L113 403L-667 446Z', red)
  paint('M16 496L145 431L348 164L391 186L203 459L154 500Z', '#00a5ea')
  paint('M-653 247L-510 218L-352 156L-248 195L-375 229L-530 320L-661 348Z', '#15274b')
  paint('M-655 192L-362 122L-250 173L-399 146L-668 231Z', red)
  line('M-651 356L-500 318L-379 242L-299 222', 13, '#0097dd')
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

function poleLap(c) {
  const { paint, line, sides } = studio(c)
  // One diagonal runs the full width of the car. The start and finish
  // are tipped a different colour so a pair of team cars can be told apart.
  paint('M-355 -528L237 529H450L-171 -528Z', black)
  paint('M-263 -528L327 524H405L-211 -528Z', red)
  line('M-340 -522L250 523', 13, white)
  sides(() => {
    paint('M-669 174L-483 171L-534 233L-420 289L-658 264Z M405 145L597 80H661V265L471 237Z', red)
    paint('M-675 467L-326 394L-254 421L-651 512Z M207 404L660 286V456L458 381Z', black)
    line('M-650 483L-338 426L-280 451 M370 385L650 312', 10, white)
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

// A flag breaks up into an accelerating field of parallelograms. The
// diagonal is continuous over both sides of the front wheel cut.
function gtGrid(c) {
  const { paint, box, clip } = studio(c)
  paint('M-652 272L-151 404L96 414L662 101V520H-652Z', black)
  clip('M-680 162L-209 296L99 396L661 -64V303L140 454L-681 465Z', () => {
    for (let i = -7; i <= 11; i++) {
      for (let j = 0; j < 7; j++) {
        const x = 67 * i - 39 * j
        if ((i + j) % 2 !== 0) continue
        c.save()
        c.translate(x + 159, 8 + j * 66)
        c.transform(1, 0, -0.59, 1, 0, 0)
        box(0, 0, 68, 67, red)
        c.restore()
      }
    }
  })
  paint('M-679 -4H-241L-496 124L-660 154Z M-664 472L-225 442H74L119 481L-653 501Z', red)
  paint('M-668 50L-392 42L-552 98L-662 114Z', black)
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

// Graduated pit-box bars leave clear space on the leading half of each door.
function pitLane(c) {
  const { paint, line, box } = studio(c)
  box(-660, -3, 1320, 68, black)
  box(-660, 67, 1320, 12, red)
  box(-660, 88, 1320, 4, white)
  paint('M-669 231L-331 270L-507 331L-672 350Z', red)
  for (let i = 0; i < 7; i++) {
    const x = 63 + i * 73,
      w = 15 + i * 8
    paint('M' + x + ' 421l166 -271h' + w + 'l-166 271Z', i === 0 ? white : red)
  }
  line('M-654 456H-169L309 410H669', 32, black)
  line('M-654 456H-169L309 410H669', 9, red)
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

// A pinched radius at the door hinge opens over both wheel arches.
function slipstream(c) {
  const { paint, line } = studio(c)
  paint(
    'M-664 61C-380 72 -254 396 -22 396C230 396 248 41 655 32V181C231 85 230 469 -51 447C-352 420 -439 148 -664 226Z',
    red
  )
  line('M-660 152C-381 123 -313 429 -25 421C231 430 253 84 666 101', 15, black)
  line('M-660 174C-399 150 -323 445 -39 434C248 444 248 103 666 119', 5, white)
  paint('M-646 364Q-546 316 -351 402Q-82 563 226 390Q479 225 661 259V537H-658Z', black)
}

// Directional camouflage for a development mule. Repeat four weights on
// a common grid so no two photo sessions or LODs change the placement.
function testCar(c) {
  const { paint, box } = studio(c)
  const inks = [black, '#d7dcde', graphite, '#6e757a']
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 14; x++) {
      const slot = (x * 7 + y * 5 + ((x * y) % 7)) % 4
      c.save()
      c.translate(-661 + x * 117 - (y % 3) * 45, y * 66)
      c.transform(1, 0, -0.68, 1, 0, 0)
      box(0, 0, 118, 67, inks[slot])
      if ((x + y) % 3 === 0) paint('M0 0H117L67 66H38L71 22H0Z', inks[(slot + 2) % 4])
      c.restore()
    }
  paint(
    'M-668 165H-460L-237 23L-335 159L-650 228Z M-649 434L196 384L372 216L239 434L-647 466Z M448 116L562 -9H663L513 116Z',
    red
  )
}

function hillClimb(c) {
  const { paint, line } = studio(c)
  paint('M-650 480L-255 420L109 324L280 35L653 80V512H-650Z', white)
  paint(
    'M-246 505L31 378L312 113L671 163V227L423 188L181 327L438 247L654 285V341L369 320L136 396L342 380L665 452V509Z',
    graphite
  )
  paint('M-649 -6H-113L-469 92L-655 296Z M-598 331L-315 184L-457 312L-649 413Z', red)
  line('M-678 465L102 362L312 112L671 171', 24, red)
  line('M-657 481L128 375L335 136L656 192', 8, black)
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

function clubSport(c) {
  const { paint, line } = studio(c)
  paint('M-660 133L-400 136Q-176 160 -198 18L-206 -4H-655Z', black)
  line('M-660 152L-409 155Q-154 175 -180 -3', 9, red)
  line('M-660 175H-330L-191 133', 4, red)
  paint('M-666 446L209 376L551 208L655 177V526H-666Z', black)
  line('M-656 407L143 367Q202 364 244 341L567 179L668 153', 11, red)
  line('M-656 426L140 388Q210 384 266 357L583 196L668 174', 4, red)
  line('M363 -5L461 154L669 128', 29, red)
}

// The primary cut starts behind the front tyre, its two narrow returns
// spiral over the bonnet, leaving the entire rear shoulder in bare paint.
function evo(c) {
  const { paint, line, box } = studio(c)
  paint('M-655 -6H-66L-123 134L-32 260L122 446L-138 425L-343 251H-659Z', '#0a1c34')
  paint('M-655 -5H-238L-274 102L-104 292L-13 413L-176 397L-319 246L-657 177Z', red)
  paint('M-645 21H-453L-398 103L-324 154L-474 98L-647 97Z', black)
  line('M-647 112L-401 160L-154 388L-39 394', 12, white)
  paint('M-662 450L52 424L412 398L668 304V453L448 435L101 466H-662Z', '#0a1c34')
  line('M-662 464L475 419L668 347', 10, red)
  box(474, -4, 35, 239, red)
  box(520, -4, 14, 239, '#0a1c34')
}

function velocity(c) {
  const { paint, line } = studio(c)
  paint(
    'M-645 8L-189 119L284 134L-41 244Q-231 282 -661 212Z M-667 453L17 377L651 69V486L223 433L-652 511Z',
    black
  )
  paint(
    'M-662 49L60 167L-322 200L-185 167L-670 143Z M-651 421L-37 381L608 77L223 332L461 273L657 115V205L510 305L65 416L267 279L66 379Z',
    red
  )
  line('M-651 100L-172 163 M-649 478L97 442L478 336L655 231', 8, white)
  line('M-656 489L105 454L465 357L660 251', 6, red)
}

function gtHex(c) {
  const { paint, clip, line } = studio(c)
  const body = 'M-663 119L-279 202L-88 414H41L443 -8H669V534H-658Z'
  paint(body, black)
  clip(body, () => {
    for (let i = -11; i <= 11; i++)
      for (let j = 0; j <= 6; j++) {
        const x = i * 65,
          y = 83 * j + (i % 2) * 41
        const colour = (i - j + 15) % 7 === 0 ? red : graphite
        paint('M' + x + ' ' + y + 'l19 -34h38l19 34l-19 34h-38Z', colour)
      }
  })
  line('M-664 111L-272 198L-80 406H36L438 -15', 14, red)
  line('M-680 486L154 450L550 179L661 81', 17, red)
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
  c.translate(30, 0)
  c.rotate(-Math.PI / 2)
  c.scale(1.53, 1.66)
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
