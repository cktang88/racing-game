# Can friends with different skill levels race side by side?

**Hold Boost and Drift from the lights. Turn into a bend, then straighten for a burst.** The car can refill charge while drifting. Leave Boost held to spend available charge as you go. Save it for a specific pass by lifting off Boost. A long slide needs a real bend, speed and room to turn. A rail hit or braking can spoil the exit.

In a two-player test, the newcomer spent 82% of the race near someone. The friend they started with was nearby for only 3% of the race. Six Sport bots filled the grid. We kept the steering policy, throttle and item attempts the same and varied how often the newcomer used Boost and Drift.

![Driver separation throughout two races on Caldera Run, with a closer view of the last 11 seconds](mixed-grid-caldera.svg)

Here the newcomer’s Bolt hits at 53.65 seconds with 20.4 m to close. A second later they lead. The inside-line driver uses Turbo at 59.18, takes the ramp at 60.83 and pulls ahead at 61.95. They win by 0.299 seconds. This pair appears under `caldera`, `pack`, seed 4 and rotation 0 in the raw results. The lines show progress along the course, which can change order while cars are still alongside each other.

## Two human slots and six bots

Each row covers 36 two-lap races across three circuits, all three matching factory builds, both starting positions and two steering sequences. At 60 ticks per second, the inside-line driver adjusts every 10 ticks, holds full throttle, Drift and Boost, and tries a pickup every 50 ticks. The newcomer makes a steering decision every 26–40 ticks, sometimes misses or turns the wrong way, holds full throttle and tries a pickup every 145 ticks. Both use the same rules. Near time and side-by-side running are measured against the other human slot. The gap is the absolute difference between the two finish times.

| Newcomer | Near friend | Side by side | Mean gap between friends | Newcomer wins | Inside-line wins |
| --- | ---: | ---: | ---: | ---: | ---: |
| Occasional boost | 2.90% | 0.00 s | 5.018 s | 0 | 33 |
| Add boost at launch | 16.20% | 0.48 s | 4.182 s | 0 | 32 |
| Hold Boost | 19.70% | 0.53 s | 3.983 s | 0 | 31 |
| Hold Drift with occasional boost | 9.54% | 0.19 s | 3.299 s | 0 | 30 |
| Alternate Drift on turns with Boost when centred | 23.20% | 0.73 s | 2.222 s | 2 | 32 |
| Hold both | 65.80% | 2.61 s | 0.410 s | 18 | 18 |
| Hold Drift and take breaks from Boost | 65.70% | 2.44 s | 0.261 s | 15 | 21 |

With both held, the two drivers finished within a second of each other in 32 of the 36 races. They spent at least a second alongside each other in 27. One of them won every time. The inside-line driver averaged 53.81 seconds, down from 54.44 against the newcomer using occasional boost.

The occasional boost starts after 1.5 seconds and lasts about 0.8 seconds every 6.3 seconds. The launch version also spends boost through the opening 110 ticks. The last row holds Boost for 2.75 seconds and releases it for 0.75 seconds. A repeating rhythm can do well against one racing line. The sample is too small to call a single rhythm optimal.

## Eight human slots

Each row covers 72 races. Six scripts vary their use of Drift and Boost while the two inside-line drivers stay the same. One inside-line driver uses binary keys and the other uses proportional steering. Each starts once from each grid slot per matching build and track. Reports below cover the six other drivers, giving 432 starts per row.

| Driving pattern | Wins out of 72 | Gap to winner | Near an inside-line rival | Side by side | Starts with a lap-two pass |
| --- | ---: | ---: | ---: | ---: | ---: |
| Occasional boost | 0 | 6.66 s | 10.69% | 0.40 s | 316 |
| Hold both | 18 | 1.05 s | 61.75% | 3.51 s | 390 |
| Hold Drift and take breaks from Boost | 16 | 1.06 s | 58.40% | 3.01 s | 372 |
| Hold both at full throttle | 35 | 0.54 s | 77.06% | 5.11 s | 411 |

The long-press driver and the driver who brakes into sharp turns still won zero races with both held at automatic cruise. They spent 41% and 48% of race time near an inside-line driver and averaged 1.90 and 1.80 seconds behind the winner. Between them they took last in 61 of the 72 races. At full throttle the gaps narrowed to 0.83 and 0.90 seconds. The second driver won three races, and the pair took last in 58.

With both held, average rail impacts for the six drivers fell from 4.69 to 3.32 per start. Car impacts rose from 22.69 to 36.99 and hard impacts from all sources rose from 10.12 to 11.91. Full throttle brought the six drivers closer still, with 45.08 car impacts and 14.20 hard impacts per start. This is a reason to test crowding as well as finish gaps.

Keeping several buttons pressed while steering can be difficult on a phone or gamepad. [Xbox Accessibility Guideline 107](https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/107) covers both simultaneous buttons and toggles.

## What informed the test

- [Asphalt Legends](https://asphaltlegends.com/) offers different ways to drive. We varied steering frequency and throttle separately.
- [Mario Kart 8 Deluxe](https://www.nintendo.com/en-gb/Games/Nintendo-Switch-games/Mario-Kart-8-Deluxe-1173281.html) and [Mario Kart World](https://www.nintendo.com/en-gb/Games/Nintendo-Switch-2-games/Mario-Kart-World-2790000.html) describe Smart Steering. We checked how often long steering holds still reached a rail.
- [Magical Athlete](https://www.cmyk.games/products/magical-athlete) ties distinct powers to driver choices and events. Matching factory equipment gives both drivers the same trigger in each race.
- [Formula E](https://www.fiaformulae.com/en/what-is-formula-e) asks drivers to leave the fastest line to gain power in Attack Mode. The Caldera example shows how a late ramp changes a fight for first.
- [Team Sonic Racing](https://store.steampowered.com/app/785260/) rewards cooperation. The full grid includes two precise drivers who can draft each other.
- [iRacing's AI rosters](https://www.iracing.com/ai-rosters/) separate skill and aggression. We counted passes, nearby rivals and impacts separately from finish times.
- [Xbox Accessibility Guideline 108](https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/108) covers the difficulty of individual actions. [Guideline 116](https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/116) excludes in-game race deadlines. The [finish window](network-review.md#the-final-lap) comes from measured race times.

## Reproduce

Run the [benchmark](mixed-grid.mjs) from the repository root.

```sh
node docs/mixed-grid.mjs --summary
GRID=8 node docs/mixed-grid.mjs --summary
node docs/mixed-grid.mjs --trace > caldera.tsv
```

The third command exports every simulation tick for the two illustrated races. Finish times interpolate across the line within the final tick. Omit `--summary` from either of the first two commands for a TSV with one row per scripted human start. Near means a rival still racing on the same route within 25 m of progress. The columns `near%` and `expert%` give the share of a driver's race near any rival and near an inside-line driver, respectively. `sideSeconds` counts time alongside an inside-line driver after the opening three seconds. Both cars must be racing on the same route, moving at 15 m/s or more, outside Phase, less than half a car length apart in progress, within 5.2 m laterally and within 1.17 m vertically. It is a measure of proximity, independent of camera visibility. `lap2` uses the game’s pass counter. The impact totals exclude scrapes. `hard` counts reported impacts with strength at least 0.6.

The full grid includes automatic cruise, long steering holds, the full-throttle newcomer, a regular steering correction every 24 ticks, braking on bends and a developing drifter. The last driver holds Drift in every test. The last row brings everyone up to full throttle. The [handling review](driving-review.md) and [rival profiles](rivals.md) cover solo races. These repeatable runs use the shared simulation without rendering or transport. They cannot measure human reaction time, dexterity or enjoyment.
