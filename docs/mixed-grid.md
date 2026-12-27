# Can friends with different skill levels race side by side?

**Hold Boost and Drift from the lights. Turn into a bend, then straighten for a burst.** The car can refill charge while drifting. Leave Boost held to spend available charge as you go. Save it for a specific pass by lifting off Boost. A long slide needs a real bend, speed and room to turn. A rail hit or braking can spoil the exit.

In a two-player test, the newcomer spent almost 85% of the race near someone. The friend they started with was nearby for only 3% of the race. Six Sport bots filled the grid. We kept the steering policy, throttle and item attempts the same and varied how often the newcomer used Boost and Drift.

![Driver separation throughout two races on Caldera Run, with a closer view of the last 11 seconds](mixed-grid-caldera.svg)

In this example, the newcomer picked up a Bolt at 54.40 seconds and hit the inside-line driver at 56.10. The two traded the lead again before a jump and an airborne Turbo. This pair appears under `caldera`, `pack`, seed 4 and rotation 0 in the raw results. This is one particularly eventful win.

## Two human slots and six bots

Each row covers 36 two-lap races across three circuits, all three matching factory builds, both starting positions and two steering sequences. At 60 ticks per second, the inside-line driver adjusts every 10 ticks, holds full throttle, Drift and Boost, and tries a pickup every 50 ticks. The newcomer makes a steering decision every 26–40 ticks, sometimes misses or turns the wrong way, holds full throttle and tries a pickup every 145 ticks. Both use the same rules. Near time and side-by-side running are measured against the other human slot. The gap is the absolute difference between the two finish times.

| Newcomer | Near friend | Side by side | Mean gap between friends | Newcomer wins | Inside-line wins |
| --- | ---: | ---: | ---: | ---: | ---: |
| Occasional boost | 2.95% | 0.00 s | 5.231 s | 0 | 36 |
| Add boost at launch | 15.07% | 0.29 s | 4.284 s | 0 | 35 |
| Hold Boost | 19.14% | 0.65 s | 3.748 s | 0 | 34 |
| Hold Drift with occasional boost | 6.20% | 0.10 s | 3.340 s | 0 | 31 |
| Alternate Drift on turns with Boost when centred | 21.71% | 0.52 s | 2.176 s | 3 | 32 |
| Hold both | 68.08% | 3.06 s | 0.244 s | 13 | 22 |
| Hold Drift and take breaks from Boost | 63.12% | 2.13 s | 0.405 s | 17 | 18 |

The two drivers finished within one second in 34 of the 36 races with both held. They spent at least one second alongside each other in 24. A bot won once. The inside-line driver averaged 53.85 seconds, down from 54.29 against the newcomer using occasional boost.

The occasional boost starts after 1.5 seconds and lasts about 0.8 seconds every 6.3 seconds. The launch version also spends boost through the opening 110 ticks. The last row holds Boost for 2.75 seconds and releases it for 0.75 seconds. A repeating rhythm can do well against one racing line. The sample is too small to call a single rhythm optimal.

## Eight human slots

Each row covers 72 races. Six scripts vary their use of Drift and Boost while the two inside-line drivers stay the same. One inside-line driver uses binary keys and the other uses proportional steering. Each starts once from each grid slot per matching build and track. Reports below cover the six other drivers, giving 432 starts per row.

| Driving pattern | Wins out of 72 | Gap to winner | Near an inside-line rival | Side by side | Starts with a lap-two pass |
| --- | ---: | ---: | ---: | ---: | ---: |
| Occasional boost | 0 | 6.71 s | 9.95% | 0.31 s | 291 |
| Hold both | 17 | 0.94 s | 62.64% | 3.52 s | 393 |
| Hold Drift and take breaks from Boost | 14 | 1.06 s | 57.23% | 2.99 s | 382 |
| Hold both at full throttle | 22 | 0.59 s | 76.26% | 4.80 s | 408 |

The long-press driver and the driver who brakes into sharp turns still won zero races with both held. They spent 45% and 48% of race time near an inside-line driver. Their average gaps to the winner were 1.51 and 1.68 seconds. Between them, these two drivers took last in 53 of the 72 races.

With both held, average rail impacts for the six drivers fell from 4.32 to 3.05 per start. Car impacts rose from 22.58 to 36.08 and hard impacts from all sources rose from 9.73 to 12.05. Watch how the pack feels on Caldera before tightening it any further. Keeping several buttons pressed while steering can be difficult on a phone or gamepad. [Xbox Accessibility Guideline 107](https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/107) covers both simultaneous buttons and toggles.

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
```

Omit `--summary` for a TSV with one row per scripted human start. Near means a rival still racing on the same route within 25 m of progress. The columns `near%` and `expert%` give the share of a driver's race near any rival and near an inside-line driver, respectively. `sideSeconds` counts time alongside an inside-line driver after the opening three seconds. Both cars must be racing on the same route, moving at 15 m/s or more, outside Phase, less than half a car length apart in progress, within 5.2 m laterally and within 1.17 m vertically. It is a measure of proximity, independent of camera visibility. `lap2` uses the game’s pass counter. The impact totals exclude scrapes. `hard` counts reported impacts with strength at least 0.6.

The full grid includes automatic cruise, long steering holds, the full-throttle newcomer, a regular steering correction every 24 ticks, braking on bends and a developing drifter. The last driver holds Drift in every test. The last row brings everyone up to full throttle. The [handling review](driving-review.md) and [rival profiles](rivals.md) cover solo races. These repeatable runs use the shared simulation without rendering or transport. They cannot measure human reaction time, dexterity or enjoyment.
