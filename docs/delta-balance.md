# Delta Crown balance retest

Falco S won **19 of 20** races on `75fdcf7` and **6 of the same 20** after the change. On six fresh seeds it won **15 of 60**. A separate set of drivers who followed the red braking cues added nine wins in twenty starts, for **30 of 100** overall on the revised course.

Delta now has lower lateral grip and a separate sustained cornering limit. At speed, a tight arc costs enough traction to reward early braking, a controlled drift or a grippier chassis. The same limit applies to all players and bots. Falco keeps its speed advantage on the long straights. The HUD warns before additional apexes and fork entries. Falco sheds an extra 3 m/s of target speed at maximum corner scrub on Delta. The [corner-aware catch-up adjustment](recovery.md) applies on every course. These figures supersede the first retest after that adjustment.

## Five cars with identical driver policies

Each seed runs five starting-grid rotations per policy, one of each model per race. Each model takes each seat and its driver seed once. All use factory power, Sport rules and no AI fill. Both original policies run without braking. The last row adds braking at the red HUD cue to both policies. All 500 revised entries finished. Times average all finishers over two laps.

| Cohort | Races | Vespro GT | Falco S | Sirena R | Brina RS | Nivale E | Mean time |
|---|---:|---:|---:|---:|---:|---:|---:|
| Before, seeds 1–2 | 20 | 1 | 19 | 0 | 0 | 0 | 167.00 s |
| Revised, seeds 1–2 | 20 | 2 | 6 | 4 | 3 | 5 | 190.35 s |
| Revised, seeds 8–13 | 60 | 8 | 15 | 8 | 12 | 17 | 190.37 s |
| Revised, braking, seeds 14–15 | 20 | 2 | 9 | 0 | 0 | 9 | 192.96 s |

[Results by driver and seat](delta-results/rotations.csv). Seeds 3–7 were used for tuning. Driving style still matters. On seeds 8–13 Falco won 14 of the 30 keyboard runs and only one of the other 30. Brina won 12 of the latter. Falco and Nivale split 18 of the 20 runs using red brake cues. These scripted results cannot establish human win rates.

## Named opponents

With eight stock opponents, Nova and Sol both use Falco. They swept **32 of 32** races at baseline. The revised roster has fixed Delta throttle targets by pilot and tier, capped at full throttle. The client uses the same targets when predicting a server frame. They do not change with player position. Across all eight rematch plans on Tour, Sport, Pro and Legend, Falco won **10 of 32**, Vespro 14, Brina six and Nivale two. The roster has unequal model counts and different powers, personalities and braking habits.

[Before](delta-results/bots-before.csv) · [After](delta-results/bots-after.csv)

## Reproduction

Run the first and last commands on both versions. Copy the new delta-bots script into the old checkout for the baseline.

```sh
JSON_RESULTS=1 node scripts/grid-check.mjs 2 delta 1
JSON_RESULTS=1 node scripts/grid-check.mjs 6 delta 8
BRAKE_CUES=1 JSON_RESULTS=1 node scripts/grid-check.mjs 2 delta 14
node scripts/delta-bots.mjs
```
