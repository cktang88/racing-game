# Driving line and difficulty review

**Decision.** All six forks now account for sideways momentum. The Tideway pad clears the narrowing guardrail. Nami gets an earlier outside pad, an opening through the front row, softer initial bot lane changes, two fixed pace adjustments and one rival that targets the apex. Costa Lido and Caldera Run keep their original grid and bot tactics. All drivers keep control of steering and route choice.

The first review used the frozen simulation from `6ada0d1`. The [paired check](#paired-check-with-the-expanded-roster) below compares the expanded item and power build `229fb3a` with the course changes in `895c1ac`. To measure the current build, run `node docs/driving-benchmark.mjs` from the repository root. See [driver inputs](driving-benchmark.mjs), [track coordinates](../shared/circuits.js), [fork handling](../shared/course.js), [race rules](../shared/sim.js) and [regression tests](../test/course-lines.test.js).

I ran 23 full races per circuit at 60 Hz with one scripted driver and seven bots. Proximity measures the fraction of the driver's race spent within 25 m of an unfinished opponent on the same route, along the race progress axis. Pack Leader itself needs a rival within 12 physical metres. These tests measure race spacing and contact. Human reactions, camera visibility, frame pacing and network delay need separate tests.

## Why Nami left a racer alone

| Pack Leader input | Costa Lido | Caldera Run | Nami Crossing |
| --- | ---: | ---: | ---: |
| Gas only | 94.0% | 79.8% | 53.5% |
| One second of boost every 5.5 s | 91.5% | 78.1% | 28.5% |

The Nami boost driver spent the last 40 s alone, finishing seventh. Several signals explain the gap.

- At 0.47 s the car caught the centre bot at 10.7 m/s closing speed. It stayed close behind for 1.45 s. Contact corrections pulled the car back a total of 0.71 m over the entire race.
- The unsteered Nami line missed both cuts on both laps. It encountered the tyre stacks near 330 and 527 m with a barrel in between. On Costa Lido, the same controls entered both cuts each lap.
- At 18.4 s, after missing the ramp near 894 m, the driver was travelling at 55 m/s. The nearest car ahead was doing 67 m/s and had a 24 m lead. The next car behind was 61 m away. A Bolt hit near 988 m. By 20.2 s the nearest leader was over 48 m ahead, beyond the 45 m draft limit. The two nearest cars ahead finished around 55 s and the last bot at 60.6 s. The driver finished at 58.5 s.
- Removing the 527 m stack increased boost proximity to 84.8% but reduced gas proximity to 32.5%. Removing all roadside obstacles gave just 23.8% on boost. Disabling shots gave 64.7%. Race spacing is sensitive to the order of interactions.

## Main road or shortcut

Timed solo windows start 72 m before the fork at 51.5 m/s and stop 70 m past the merge. Each uses throttle and steering with the same car and no manual boost. The centre line holds the main road, the pad line aims at visible speed strips and the cut line tries to dodge objects inside the shortcut. All times are seconds. These are sampled lines, so faster times are possible.

| Fork | Centre | Main pads | Cut | Entries / exits |
| --- | ---: | ---: | ---: | ---: |
| Costa Lido · Tideway | 4.891 | 4.498 | 4.705 | 160 / 160 |
| Costa Lido · Marina Cut | 5.125 | 4.736 | 4.910 | 204 / 204 |
| Caldera Run · Red Vein Mine | 6.691 | 6.281 | 6.005 | 158 / 158 |
| Caldera Run · Eagle Ridge | 6.577 | 6.148 | 5.877 | 204 / 204 |
| Nami Crossing · Container Row | 5.722 | 4.969 | 5.233 | 123 / 123 |
| Nami Crossing · Skyway | 5.435 | 5.132 | 5.047 | 164 / 164 |

Each fork had 368 possible entries in the eight-car races. Every recorded entry had a corresponding exit. Main-road pads rewarded precise steering on Lido and Container Row. Caldera cuts saved about 0.27 s over the main pad lines. Traffic can easily reverse that advantage.

**Tideway pad.** The strip at (392, −4.8) crossed the narrowing left guardrail by up to 2.33 m. A driver aiming for it struck the rail near 394 m at all three tested entry speeds of 45, 51.5 and 66.5 m/s. Moving it to (370, −4.4) left 1.88 m of clearance and eliminated all three strikes.

**Nami recovery strip.** The pad at (448, −3) moved to (371, −5.5). The new outside line rewards a clean pass around the first tyre stack, then gives room to dodge the barrel. At 51.5 m/s the main pad line still collected both boosts in 4.995 s.

## Divider and merge stress test

Within 10 m of the six entrances I counted 227 rail events, including 67 at Eagle Ridge alone. The six exits had four rail events. Cars still made contact at merges, including closing speeds above 20 m/s. Counts are event notifications subject to cooldown.

The revised `routeGuide` keeps the 16 m approach and original force multiplier. It estimates where the car will be at the divider and widens the influence from 1.65 to 1.95 m. Actual route selection still uses lateral position as the car crosses.

```js
const approachTime = Math.min(0.4, near / Math.max(15, car.v))
const side = car.x * cut.side - FORK_X + 0.9 * car.vx * cut.side * approachTime
return cut.side * (side >= 0 ? 1 : -1) * Math.max(0, 1.95 - Math.abs(side)) * 3.6
```

I tested 1,512 approaches per setting across all six forks, with no traffic or obstacles. Each began 32 m before a fork at 40, 53 or 68 m/s, from 12 lateral positions with seven held steering values. The lateral displacement includes the route coordinate offset.

| Per approach | Original | Projected |
| --- | ---: | ---: |
| 95th percentile peak movement in one tick | 0.842 m | 0.402 m |
| Movement above 0.8 m in one tick | 84 | 13 |
| Rail event above 2.3 m/s | 200 | 182 |
| Route choice different from the run without guidance | 77 | 45 |

The worst displacement still reached 1.33 m under forceful steering. Neutral steering produced zero jumps above 0.8 m with projection. Inspect aggressive late crossings separately before increasing the force.

## Starting grid and bot pace

Across five Pack Leader input patterns on each course, the original centre starter caught the car immediately ahead too easily. Moving only front slots 5, 6 and 7 to lateral positions +5, −5 and +2.6 m opened a passing lane. In the first five seconds mean car impact notifications for the scripted driver dropped from 7.07 to 2.00. Mean time in longitudinal closing contact fell from 0.74 to 0.06 s. The longest nose-to-tail stretch within 5.4 m longitudinally and 1.85 m laterally dropped from 4.22 to 1.43 s.

The benefit depended on bot steering. In 24 all-human scripted starts, rotating which slot held boost, the same change produced 13 impact notifications versus 12 originally. A triangular grid produced 22. Keep the full multiplayer case in the launch tests.

For Nami I paired the front row and moved pad with fixed pace changes for bot 5 from 0.885 to 0.898 and bot 7 from 0.901 to 0.884. In 32 paired boost and novice trials varying boost phase, reaction interval, steering threshold, lookahead and item timing, mean proximity rose from 81% to 90%. Mean longest spell alone fell from 8.1 to 4.3 s. Last-place finishes fell from six to two. One driver still spent 35.1 s alone. None of the changes read the human's race position or altered their inputs.

## Paired check with the expanded roster

In the 15-power snapshot, the original Nami Pack gas and boost scripts were already near opponents 91.6% and 92.8% of the time. Both finished eighth. The novice Pack driver still spent 13.5 s alone, and precision Flow spent 39 s alone at the front. Assess finishes and the longest isolated spell alongside the mean.

The selected Nami settings keep the new grid, earlier pad, projected divider and fixed bot 5 and 7 paces above. Two more changes affect bot inputs.

1. From the grid until 20 m past the start line, blend each bot's steering target toward its own lateral position by `0.4 * (1 - clamp(car.s / 20, 0, 1))`. This fades to zero before the first bend and stays off on lap two.
2. Bot 4 uses full gas, boost and drift inputs with pace 1 and ordinary item timing. Once past 10 m on the main road, sample curvature `k` 12 m ahead. Use `0.28 * (clamp(290 * k, -3.8, 3.8) - car.x) + 30 * k`, blending in 13% of ordinary steering where `abs(k) < 0.003`. Clamp the result to ±1. Retain normal branch steering.

Each pair used identical novice or boost input parameters with Pack or Flow. The last column counts eighth-place finishes. The fork stress test on these builds reproduced the table above.

| Circuit | Paired runs | Mean proximity | Mean longest isolation | Last finishes |
| --- | ---: | ---: | ---: | ---: |
| Nami Crossing | 48 | 84.5% → 91.0% | 5.3 → 3.5 s | 7 → 6 |
| Costa Lido | 24 | 90.0% → 90.3% | 2.7 → 3.4 s | 1 → 3 |
| Caldera Run | 24 | 89.0% → 90.8% | 5.0 → 4.4 s | 0 → 0 |

In the separate fixed Nami scripts, Pack gas and boost each finished fifth. Novice Pack finished third and reduced its longest isolated spell to 3.9 s. Precision Flow won and cut its longest isolated stretch to 21.7 s.

The fixed Nami Pack drift profile finished second with its longest solo spell up from 1.2 to 14.6 s. Increasing the initial blend to 100% reduced varied last-place finishes to two, but both fixed drift drivers then spent more than 33 s alone. That tradeoff favoured the milder setting.

**Limitations.** Results depend on item timing and line choice. One varied Caldera novice still spent 30.1 s alone. Across eleven fixed scripts including drift and precision, mean proximity fell from 87.2% to 82.3% on Caldera and from 76.0% to 73.2% on Lido. Keep both in playtests alongside the larger varied-input sample. These numbers isolate the course changes and exclude subsequent car handling work.
