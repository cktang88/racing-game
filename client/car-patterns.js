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
  flame: team(qualifier),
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

function lidoSport(c) {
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
    wordmark(c, -15, 352, 0.87, sign, white)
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

function pole24(c) {
  const { box, paint, sides } = studio(c)
  box(-656, -176, 1320, 118, black)
  box(-656, -148, 1320, 83, red)
  box(-656, -161, 1320, 7, white)
  sides(() => {
    paint('M-667 447L-177 415H26L315 274L420 266L119 425L36 458L-662 485Z', white)
    paint('M-650 506V465L50 446L480 227L658 185V336L256 398L102 504Z', red)
    paint('M-656 140L-483 224L-224 200L-351 250L-648 244Z', black)
  })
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

function electric(c) {
  const { paint, line } = studio(c)
  paint('M-660 -3H-60L209 99L465 10H656V182L473 203L323 152L-21 215L-492 330L-666 297Z', black)
  const linework =
    'M-672 116L-375 111Q-337 111 -281 87L-126 21Q-94 7 -49 31L171 150Q215 174 260 157L482 71H672'
  line(linework, 28, red)
  line(linework, 6, white)
  paint('M-665 395L-301 416L5 398L187 322L430 208L280 324L78 429L-651 473Z', black)
  paint('M-651 458L55 411L298 295L180 372L101 422L-663 488Z M303 336L463 227L668 149L661 224L475 266Z', red)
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

function qualifier(c) {
  const { paint, line } = studio(c)
  paint('M-663 93L-175 188L-562 167L-265 270L-515 250L-667 195Z', red)
  paint('M-659 136L-286 258L-482 214L-657 213Z M-645 342L-143 416L392 186L-20 409L-162 438Z', white)
  paint('M-658 372L-181 444L660 104L367 251L67 407L383 314L671 176L545 284L305 399L65 457L-662 497Z', red)
  paint('M-609 441L-230 473L102 434L498 345L230 422L-194 494L-651 486Z', black)
  line('M115 356L534 162L653 79', 7, white)
}

// Carbon on the pit-wall side, exposed colour on the other, and one
// long swage through both sides of the split.
function worksSplit(c) {
  const { paint, line, sides } = studio(c)
  paint('M-672 -523H672V-115L377 15L-230 -49L-673 87Z', black)
  paint('M-670 86L-215 -69L397 0L667 -149V-37L412 57L-190 -23L-667 192Z', red)
  line('M-670 60L-219 -83L390 -15L661 -170', 9, white)
  sides(s => {
    paint('M-650 322H-397L-147 418H64L488 256L650 230V365L75 460H-660Z', red)
    paint('M-659 453L88 434L497 333L661 297V445L249 432L-663 500Z', s === 1 ? black : graphite)
    line('M-662 455L61 441L433 350L669 306', 6, white)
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

// Warm gradient of unbroken body colour to fluorescent orange at the
// trailing edge. The dye separation controls only the streaks on top.
function sunset(c) {
  const { paint, line } = studio(c)
  const shade = c.createLinearGradient(-201, 0, 592, 0)
  shade.addColorStop(0, '#13151a')
  shade.addColorStop(0.59, '#262933')
  shade.addColorStop(1, '#c3c7cf')
  paint('M-663 401C-124 425 132 286 411 -5H665V526H-651Z', shade)
  for (let i = 0; i < 5; i++) {
    const y = 431 + i * 17
    paint(
      'M-669 ' +
        y +
        'Q137 ' +
        (y - 34) +
        ' 442 ' +
        (36 + i * 54) +
        'L665 ' +
        (i * 65 - 55) +
        'V' +
        (i * 65 - 8) +
        'L421 ' +
        (119 + i * 52) +
        'Q104 ' +
        y +
        ' -668 ' +
        (y + 3) +
        'Z',
      red
    )
  }
  line('M-659 73L-409 87L-186 163', 31, red)
  line('M-659 104L-424 120L-216 179', 6, white)
}

function timeAttack(c) {
  const { paint, line } = studio(c)
  paint(
    'M-653 -9H-222L-197 108L-400 224L-271 218L-654 423Z M-222 459L146 341L75 308L293 54L668 150V516H-651Z',
    black
  )
  paint(
    'M-671 121L-376 131L-450 181L-234 109L-573 265L-511 194L-650 215Z M-663 447L187 355L126 322L453 112L381 223L674 172L301 299L337 241L220 320L285 379L-650 473Z',
    red
  )
  line('M-661 73L-374 83L-448 123 M-642 496L364 397L292 355L655 233', 9, white)
  paint('M223 -7H668V120L500 21L563 80Z', red)
}

// Twin full-length GT stripes and straight door rules. Leave the
// 50 mm strip between them clear so paint choices show on the roof.
function cupStripe(c) {
  const { paint, box } = studio(c)
  box(-668, 8, 1336, 57, red)
  box(-668, 73, 1336, 5, red)
  paint('M-656 391H664V410H-656Z M-656 417H664V421H-656Z', red)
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

function rally(c) {
  const { paint, line } = studio(c)
  paint('M-642 523V328L-433 302L-143 421L161 347L399 89L670 62V523Z', '#121d32')
  paint(
    'M-660 127L-454 132L-278 191L-452 187L-660 239Z M-666 345L-410 313L-145 409L62 360L420 132L-7 439L-136 447L-467 362L-659 388Z',
    red
  )
  paint('M178 470L288 317L518 148L654 143V304L447 275Z', red)
  line('M-659 450L-147 483L52 455L504 90L658 82', 11, white)
  paint('M-664 -3H-238L-341 49L-658 56Z M204 -4H664V41L329 83Z', red)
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
    c.translate(-62, 333)
    c.rotate(-0.107)
    c.scale(1.14, 0.878)
    eight()
    c.restore()
  }
}
