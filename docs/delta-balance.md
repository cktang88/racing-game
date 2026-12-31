# Via Imperia balance retest

The measurements below predate shared catch-up. See the [192-race comparison](bots.md) for the effect of extending the same assistance to bots, which has since been removed.

Falco S won **27 of 100** scripted races on Via Imperia. On the retired Delta Crown course at `75fdcf7` it won **19 of 20**. The route, corner physics, impacts and acceleration changed together, so the comparison cannot isolate the effect of any one change.

Via Imperia limits sustained cornering grip. At maximum corner scrub, Falco sheds an additional 3.8 m/s of target speed and Nivale 1.2 m/s. Falco keeps its straight-line advantage but takes three seconds to reach 100 km/h, twice as long as Vespro. The [corner-aware catch-up adjustment](recovery.md) applies on every course.

## Five cars with identical driver policies

Each seed runs five starting-grid rotations per policy, one of each model per race. Each model takes each seat and its driver seed once. All use factory power, Sport rules and no AI fill. Both original policies run without braking. The last row adds braking at the red HUD cue to both policies. All 500 revised entries finished. Times average all finishers over two laps.

| Cohort | Races | Vespro GT | Falco S | Sirena R | Brina RS | Nivale E | Mean time |
|---|---:|---:|---:|---:|---:|---:|---:|
| Before, seeds 1–2 | 20 | 1 | 19 | 0 | 0 | 0 | 167.00 s |
| Revised, seeds 1–2 | 20 | 2 | 6 | 3 | 6 | 3 | 214.24 s |
| Revised, seeds 8–13 | 60 | 7 | 16 | 15 | 9 | 13 | 213.88 s |
| Revised, braking, seeds 14–15 | 20 | 7 | 5 | 1 | 0 | 7 | 217.23 s |

[Results by driver and seat](delta-results/rotations.csv). On seeds 8–13 Falco won 16 of the 30 keyboard runs and none of the 30 hunter runs. Sirena won 15 of the hunter runs. Driving style still matters. Scripted results cannot establish human win rates.

## Named opponents

With eight stock opponents, Nova and Sol both use Falco. They swept **32 of 32** races at baseline. The revised roster has fixed Via Imperia throttle targets by pilot and tier, capped at full throttle. The client uses the same targets when predicting a server frame. They do not change with player position. Across all eight rematch plans on Tour, Sport, Pro and Legend, Falco won **15 of 32**, Vespro nine, Brina five and Nivale three. The roster has unequal model counts and different powers, personalities and braking habits.

[Before](delta-results/bots-before.csv) · [After](delta-results/bots-after.csv)

## Reproduction

Run the first and last commands on both versions. Copy the new delta-bots script into the old checkout for the baseline.

```sh
JSON_RESULTS=1 node scripts/grid-check.mjs 2 delta 1
JSON_RESULTS=1 node scripts/grid-check.mjs 6 delta 8
BRAKE_CUES=1 JSON_RESULTS=1 node scripts/grid-check.mjs 2 delta 14
node scripts/delta-bots.mjs
```
