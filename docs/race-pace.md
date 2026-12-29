# Earning a lead

## Manual driving and catch-up assistance

Run `node scripts/skill-check.mjs` for 360 duels. For larger grids, run `node scripts/skill-check.mjs 1 3`, then replace the last argument with 4 and 8. Each larger grid adds 120 four-lap races. Set `JSON_RESULTS=1` for individual results.

Each race uses the same factory build for every driver. The sweep covers all five cars and three circuits, reverses the starting order and repeats each race with all catch-up effects disabled. All seats use player rules. Duels use two steering seeds, larger fields one. The skilled driver starts in the first and last roster slots, so the sweep does not cover every grid position.

The skilled script uses analog steering, targets ramps and pads, and avoids obstacles. The novice and error-prone scripts react slowly and make steering mistakes. A mixed field has one competent keyboard rival using quicker digital steering, drift and boost. The other opponents are novices.

| Drivers | Opponents | Skilled wins with help | Median lead | Skilled wins without help | Median lead |
| ---: | --- | ---: | ---: | ---: | ---: |
| 2 | Error-prone | 60/60 | 9.45 s | 60/60 | 26.63 s |
| 2 | Novice only | 60/60 | 7.77 s | 60/60 | 25.08 s |
| 2 | Competent keyboard | 35/60 | 0.41 s | 42/60 | 1.24 s |
| 3 | Novice only | 30/30 | 7.55 s | 30/30 | 24.30 s |
| 3 | Mixed | 20/30 | 0.37 s | 20/30 | 1.41 s |
| 4 | Novice only | 30/30 | 8.68 s | 30/30 | 21.55 s |
| 4 | Mixed | 23/30 | 0.64 s | 19/30 | 0.95 s |
| 8 | Novice only | 30/30 | 8.42 s | 30/30 | 21.43 s |
| 8 | Mixed | 19/30 | 0.87 s | 21/30 | 1.01 s |

With assistance enabled, the skilled driver won all 210 races against novice or error-prone fields. In the mixed three-, four- and eight-car races the skilled driver won 62 of 90. Against a competent keyboard driver in a duel the margin was narrower, with 35 wins in 60 attempts.

Across the 72 assisted races per model, the skilled driver’s median time was 171.73 s in the Sirena R, 174.51 s in the Brina RS, 177.06 s in the Falco S, 177.42 s in the Nivale E and 177.72 s in the Vespro GT. Each race used a single model across the grid, so these times compare the same script in different cars. They do not measure direct head-to-head wins between models.

The lead is the fastest opponent’s time minus the skilled driver’s time, including losses. In duels the leader and next car are the same driver. The [three-car test](../test/pace.test.js) also checks the specific case of two drivers five metres apart and about 500 m behind the leader. These scripted samples measure game balance and cannot predict human win rates.

## Historical benchmark before manual driving

The remaining figures predate the current throttle, steering and recovery rules.

## Getting more from the car

- Aim at the lead car's exhaust. A tow recharges the tank. To pass, move out and spend that charge. The effect fades away between 31 and 66 m and outside the narrow wake. Cars on another fork or well above the road can't tow you.
- Hold a slide in the direction of a corner on its inside half. The car banks more through a long, controlled arc. An early flick, wall contact, braking and leaving the racing surface can waste the exit.
- Enter a long straight on boost. A free burst from a pad, jump or Turbo carries extra speed and doesn't drain your manual reserve. Start a new manual burst with at least 17% charge. Keep the button down to use the rest.
- The road supplies the base turn and softens sustained outward steering. Choosing a quicker line and keeping clear of the barriers stays in the driver's hands.

## Earlier five-lap benchmarks

Run `node scripts/race-balance.mjs` from the project root for a 33-race check. Use `--full` for 2,322 races under the current rules. The figures below were recorded with five laps. Add `--json` to print one finish order per line. To split a long run between processes, use `--full --matched-only` and `--full --bots-only`. The scripts send normal controls to the shared simulation at 60 Hz. The results describe those scripts. Human results will depend on driving, course knowledge and equipment.

### Holding a lead

The matched test runs eight drivers using the same steering strategy, with a different line, timing seed and 2–5 ticks of input delay per seat. It rotates all five models across all eight starting slots for six seeds, three tracks, three strategies and three power configurations. One set uses Sentinel, one uses the factory power, and one rotates the available powers. The suite contains 810 races.

- The median winning time was **3:20.90**. The fastest was 3:02.42 and the slowest was 3:36.39.
- The median gap was **25.84 m** between consecutive drivers. Every half second, the test measures progress along the course for each adjacent pair while the leader is between half a lap and four and a half laps. The distance includes progress from shortcuts. A switchback can bring two cars close together on screen even when their gap along the road is large.
- The median winner held first for **80.36 s** without interruption during their longest spell in front. The average driver made 12.84 passes and spent 64.10% of the race within 25 m of another active car on the same route.
- A matched-speed car in the next lane gets no automatic speed or extra tank charge from a driver 35 m ahead. A [separate test](../test/pace.test.js) holds them there for 30 seconds, accounting for lane radius on bends.

| Circuit | Vespro GT | Falco S | Sirena R | Brina RS | Nivale E | Median winner |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Costa Lido | 61 | 56 | 52 | 49 | 52 | 3:16.3 |
| Caldera Run | 52 | 51 | 65 | 56 | 46 | 3:21.1 |
| Nami Crossing | 45 | 29 | 57 | 65 | 74 | 3:30.9 |
| Wins in 810 races | 158 | 136 | 174 | 170 | 172 | 3:20.9 |

The median winning margin was 0.80 seconds. The median gap from the winner to eighth was 6.06 seconds. Costa Lido gave Vespro and Falco their strongest results, while the longer Nami straights favoured Nivale. These margins use finish times rounded to hundredths in the JSON output. See [the ramp and fork tests](lane-probes.md) for individual racing lines.

### Can a rival simply take the lead back?

In a separate sample of 192 starts all eight seats aimed for ramps and boost strips and tried to avoid traffic. One car used Skyhook, the other seven rotated powers. The set combined 120 starts covering all five bodies in each slot on each track and 72 more with three body rotations. Each row shows how often the car first over the timing line **at that lap** won the race.

| Circuit | Starts | Lap 1 | Lap 2 | Lap 3 | Lap 4 | Lap 4 lead over one second |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Costa Lido | 64 | 49 | 54 | 59 | 63 | 41 / 41 |
| Caldera Run | 64 | 39 | 50 | 52 | 54 | 36 / 36 |
| Nami Crossing | 64 | 32 | 41 | 45 | 51 | 34 / 34 |
| Total | 192 | 120 | 145 | 156 | 168 | 111 / 111 |

Run `node scripts/final-lap.mjs` for all 192 starts. Add `--json` for every driver's split times and position. With `--stress` the last 72 starts are repeated under four changes of tactics. Of 165 leaders with a gap over one second, 164 held it. Across the original 192 starts, 1,512 of 1,536 cars completed at least one pass. Of the 24 that didn't, 21 won from the front.

When the leader entered the final lap at most a quarter of a second clear, only seven of 20 held on. Larger margins can also be lost. In a follow-up on Caldera with seven rivals hunting items, a Vespro carried a 1.17 s lead into the final lap. After a barrel strike at 3:10.117 it still led by 32 m. A Bolt hit it at 3:14.067, dropping its speed from 64.8 to 32.7 m/s in four tenths. It lost first at 3:14.850. The Brina took eight ramps that lap, finishing in 3:21.151 to the Vespro's 3:21.546.

### Tuning the five cars

Small speed differences add up over 14 km. After partial-stick drift entries became more consistent, Sirena won 220 races out of 810. Its free boost extended its already strong corner exit. I compared the extra speed from free bursts at 3.5, 3.12, 3.0 and 2.5 m/s. The first 405 matched races at each setting gave an initial comparison. The lowest value gave Sirena only 9% of wins. The 3.12 m/s setting kept the quick steering, drift reward, manual boost and tank size. It also kept Sirena ahead of the field on Caldera, where there are many drift exits. The repeat above includes the revised barrel position at 206 m on Caldera and the new Skyhook landing reward.

### Difficulty and skill

Each cell gives wins out of 45 starts against seven AI opponents, across three seeds, three circuits and all five factory combinations. The first two rows use fixed commands while rival tactics rotate on each new start. The scripts further down the table differ in response time, steering, timing of boost and items, traffic avoidance and targeting of ramps. The [input generator](../scripts/drive-inputs.mjs) specifies every decision.

| Strategy | Tour | Sport | Pro | Legend |
| --- | ---: | ---: | ---: | ---: |
| No controls | 0 | 0 | 0 | 0 |
| Throttle, boost, drift and items without steering | 0 | 0 | 0 | 0 |
| Late steering with drift held | 14 | 0 | 0 | 0 |
| Frequent corrections without drift | 14 | 0 | 0 | 0 |
| Attentive keyboard steering | 45 | 45 | 23 | 3 |
| Smooth apex line | 45 | 44 | 23 | 2 |
| Steer around traffic | 45 | 45 | 21 | 0 |
| Attack pads and ramps, avoid traffic | 45 | 45 | 45 | 32 |

In another 72 races the eight control strategies shared one grid, rotating starting positions. The pad and ramp strategy won 60. The smooth apex line took six wins, the keyboard driver four and traffic avoidance two. No other strategy won. Across the 1,440 solo tests, the fastest player time was 3:03.93 and the slowest was 5:04.47. All finished within the six-minute limit. In a live race, prolonged braking or stopping can lead to a DNF.

The [Tour rematch test](rivals.md) also tries each power on every car, without steering, through all eight opening plans. The script uses the real throttle, boost, drift and pickup buttons. The Shiftgate power requires an extra action that this test never sends.

## The first change to the pace model

Matched checkpoint against commit 385fd30. These are simulation results from the three original bodies before the revised pickup layout, further power and body work and a one-frame boost timer correction. They describe the effect of this tuning step. They don't predict a player's results.

The equal-driving suite ran 243 eight-seat races on each revision, varying circuit, input style, seed and equipment. The previous wake added speed even in another lane. It made a fast leader an easy target. The revised draft pays charge and requires alignment.

| Measurement | Previous | Revised |
| --- | ---: | ---: |
| Mean gap between consecutive cars | 5.09 m | 17.46 m |
| Median gap between consecutive cars | 3.80 m | 12.08 m |
| Median lead | 3.13 m | 23.53 m |
| Mean winning margin | 0.053 s | 0.592 s |
| Finishes within a tenth | 216 / 243 | 32 / 243 |
| Winner's longest continuous spell in first, mean | 6.11 s | 24.56 s |

A separate 738-race Sport suite varied the quality of the driving. The hardest script targeted ramps and boost strips, set up clean lines and used items. Straight running included boost. Scripted drivers used the normal controls.

| Measurement | Previous | Revised |
| --- | ---: | ---: |
| Best solo script wins | 54 / 54 | 54 / 54 |
| Straight running wins | 18 / 54 | 0 / 54 |
| Frequent steering error wins | 39 / 54 | 5 / 54 |
| Attentive script beats a novice or error-prone driver in a shared race | 98 / 108 | 107 / 108 |
| Median gap, mixed eight-driver field | 16.07 m | 38.19 m |
| Mean gap across the top four, mixed field | 8.88 m | 35.50 m |
| Longest stretch alone for a new driver, mixed field | 13.79 s | 19.03 s |

The tradeoff is real. The closest fields opened up by more than three times. Mixed fields already had large gaps near the back. Their median gap increased by 2.38 times, and less experienced drivers sometimes spent longer running alone.

Run `node --test test/pace.test.js test/prediction.test.js` to exercise the line, boost, opponent pace and network forecast checks on the current code.
