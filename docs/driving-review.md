# Turbolido driving review

**Across 27 combinations of car, starter power and circuit, occasional steering averaged a finishing place of 3.7 on Sport. The driver spent 89% of the race near a rival.** Holding throttle and drift with that script earned 26 podiums in 27 runs. A driver adjusting the racing line every simulation tick won 18 runs. These are repeatable simulations. Human reaction time and enjoyment still need playtesting.

## What changed

The road supplies the base turn. Steering chooses a lane, counters outward motion and aims at a shortcut or pickup. A progressive response softens a long press beyond 5.1 m from the centre of the main road. A correction toward the centre gets the full response. The narrow split roads keep their own guidance.

Every car uses these rules. Above 14 m/s, follow another car on the same road between 3 m and 45 m ahead and within 3.6 m to either side for a full draft. A weaker wake fans out to 89 m. Drivers can break away in front. Each bot has a fixed cruising limit at a given difficulty. The limit stays constant through both laps regardless of human performance.

## A changing steering rhythm

The [variable-input benchmark](driving-variation.mjs) covers four difficulty levels, three circuits, the three factory builds, three steering sequences and four styles. The 108 Sport cases below include missing a steering check or briefly choosing the wrong side. Each row contains 27 races.

| Style | Mean place | Near a rival | Mean passes | Lap two pass | Longest isolation | Wall impacts |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Coarse steering | 4.2 | 86% | 8.7 | 22 / 27 | 22.1 s | 5.0 |
| Same with full throttle | 3.3 | 92% | 10.4 | 27 / 27 | 18.0 s | 5.1 |
| Long presses and errors | 4.5 | 82% | 8.9 | 21 / 27 | 18.1 s | 7.9 |
| Brake into sharp bends | 5.1 | 87% | 8.4 | 24 / 27 | 37.9 s | 5.0 |

Extending the same check to eight steering sequences gives 288 Sport races. The driver spent 84.1% of the race nearby and passed another car on lap two in 235 runs. The longest isolation was 37.9 s. In 5 runs it lasted at least 25 s.

Sol won 121 of those races, Enzo 97, Nova 56 and Remi 1. The scripted player won 13 and finished last in 2. These results describe the tested input sequences. They cannot estimate a new player's odds of winning.

A nearby rival is still racing on the same road within 25 m of progress, about half a second at cruising speed. Isolation counts continuous time without such a rival while outside first place. A driver who pulls clear in front does not count as isolated. Passes use the game's own full-car-length swing after the launch. Wall impacts count reported strikes, excluding scrapes.

The coarse driver chooses a direction every 433–667 ms and tries an item every 145 ticks. The long-press driver waits 583–900 ms and recentres later. The braking driver taps the brake for 300–450 ms on a tight bend. The full-throttle version models touch controls, which apply full throttle automatically. Keyboard drivers can hold W and gamepad drivers can hold RT.

## Fixed control comparisons

Run the [standard benchmark](driving-benchmark.mjs) to reproduce [these 135 races](driving-results.tsv). Each solo row covers the three factory cars on three circuits against seven Sport bots. Ranges show the best and worst run per column. The longest stretch alone includes time leading. This benchmark counts full-car-length passes from the grid, including the initial launch.

| Inputs | Place | Time | Near a rival | Longest stretch alone | Passes |
| --- | ---: | ---: | ---: | ---: | ---: |
| No input | 6–8 | 57.0–74.4 s | 46–95% | 2.1–39.4 s | 4–7 |
| Full throttle | 6–7 | 56.4–74.1 s | 85–100% | 0.0–5.3 s | 4–15 |
| Occasional boost | 4–6 | 54.7–70.2 s | 47–98% | 1.2–30.9 s | 4–11 |
| Short, frequent boosts | 5–6 | 55.3–72.9 s | 55–97% | 0.9–29.6 s | 5–8 |
| Brake at the start | 6–8 | 58.3–75.3 s | 3–23% | 33.9–62.7 s | 0–2 |
| Hold throttle and boost, tap item | 3–6 | 52.7–70.0 s | 29–99% | 0.5–25.1 s | 2–18 |
| Always turn left | 8 | 63.1–85.0 s | 7–17% | 51.4–78.0 s | 0–1 |
| Occasional steering and items | 2–4 | 52.7–69.3 s | 28–100% | 0.0–36.3 s | 2–21 |
| Add throttle and drift | 1–4 | 50.7–67.6 s | 62–100% | 0.1–19.4 s | 6–21 |
| Continuous line adjustments | 1–2 | 47.7–65.6 s | 8–95% | 1.8–45.3 s | 3–13 |

The other 45 runs model eight scripted drivers with no bots. Occasional steering and item use finished in places 3–6 and adding throttle and drift finished in places 1–4. This measures the shared simulation. It cannot measure connection quality or how a human lobby will react.

Fitting all 15 powers to all three cars on the three circuits gives 135 Sport races per control pattern. Holding throttle and boost and using an item every second without steering won 6 races. Occasional steering and timed items won 7. Continuous line adjustments with throttle, boost and drift won 99.

The boost-only driver holds boost for a second every 5.5 seconds. The short-boost driver taps it for 44 ticks every four seconds. The late driver brakes for 2.5 seconds at the start. The occasional steering script checks every 400 ms, follows the boost-only timing and tries an item every 1.5 seconds. The final driver adjusts the line every tick, holds gas, boost and drift, and tries an item every 50 ticks.

## Reproduce the runs

```sh
node docs/driving-benchmark.mjs
MATRIX=cars ROSTER=all PROFILES=hold,novice,precision node docs/driving-benchmark.mjs
node docs/driving-variation.mjs
LEVEL=sport SEEDS=1,2,3,4,5,6,7,8 node docs/driving-variation.mjs
```

[Asphalt Legends](https://asphaltlegends.com/) and [Mario Kart 8 Deluxe](https://mariokart8.nintendo.com/) informed automatic acceleration and assisted steering. [Magical Athlete](https://www.cmyk.games/products/magical-athlete) informed the powers with visible triggers. See [the handling research](vehicle-dynamics.md) and [the rival grid](rivals.md) for the physical limits and driver strategies.
