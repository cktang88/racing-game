# Earlier Turbolido driving review

> Historical benchmark. [Earning a lead](race-pace.md) describes the newer handling, boost and drafting rules. The following measurements and rules refer to the previous build.

**Across 27 combinations of car, starter power and circuit, occasional steering averaged a finishing place of 3.4 on Sport. The driver spent 95% of the race near a rival.** Holding throttle and drift with that script earned 26 podiums in 27 runs. A driver adjusting the racing line every simulation tick won 22 runs. These are repeatable simulations. Human reaction time and enjoyment still need playtesting.

## What changed

The road supplies the base turn. Steering chooses a lane, counters outward motion and aims at a shortcut or pickup. A progressive response softens a long press beyond 5.1 m from the centre of the main road. A correction toward the centre gets the full response. The narrow split roads keep their own guidance.

Every car uses these rules. Above 14 m/s, follow another car on the same road between 3 m and 45 m ahead and within 3.6 m to either side for a full draft. A weaker wake fans out to 89 m. Drivers can break away in front. Each bot has a fixed cruising limit at a given difficulty. The limit stays constant through both laps regardless of human performance.

## A changing steering rhythm

The [variable-input benchmark](driving-variation.mjs) covers four difficulty levels, three circuits, the three factory builds, three steering sequences and four styles. The 108 Sport cases below include missing a steering check or briefly choosing the wrong side. Each row contains 27 races.

| Style | Mean place | Near a rival | Mean passes | Lap two pass | Longest isolation | Wall impacts |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Coarse steering | 4.3 | 80% | 7.3 | 19 / 27 | 29.0 s | 6.4 |
| Same with full throttle | 3.1 | 89% | 9.7 | 24 / 27 | 15.6 s | 5.8 |
| Long presses and errors | 4.6 | 85% | 8.2 | 18 / 27 | 18.6 s | 8.1 |
| Brake into sharp bends | 5.1 | 87% | 7.9 | 24 / 27 | 15.3 s | 6.1 |

Extending the same check to eight steering sequences gives 288 Sport races. The driver spent 84.2% of the race near a rival and passed another car on lap two in 225 runs. The longest isolation was 33.55 s. In 7 runs it lasted at least 25 s.

Sol won 123 of those races, Enzo 108, Nova 45 and Jett 1. The scripted player won 11 and finished last in 2. These results describe the tested input sequences. They cannot estimate a new player's odds of winning.

A nearby rival is still racing on the same road within 25 m of progress, about half a second at cruising speed. Isolation counts continuous time without such a rival while outside first place. A driver who pulls clear in front does not count as isolated. Passes use the game's own full-car-length swing after the launch. Wall impacts count reported strikes, excluding scrapes.

The coarse driver chooses a direction every 433–667 ms and tries an item every 145 ticks. The long-press driver waits 583–900 ms and recentres later. The braking driver taps the brake for 300–450 ms on a tight bend. The full-throttle version models touch controls, which apply full throttle automatically. Keyboard drivers can hold W and gamepad drivers can hold RT.

## Fixed control comparisons

Run the [standard benchmark](driving-benchmark.mjs) to reproduce [these 135 races](driving-results.tsv). Each solo row covers the three factory cars on three circuits against seven Sport bots. Ranges show the best and worst run per column. The longest stretch alone includes time leading. This benchmark counts full-car-length passes from the grid, including the initial launch.

| Inputs | Place | Time | Near a rival | Longest stretch alone | Passes |
| --- | ---: | ---: | ---: | ---: | ---: |
| No input | 6–8 | 57.8–74.5 s | 33–99% | 0.8–29.1 s | 3–10 |
| Full throttle | 5–8 | 56.3–73.6 s | 56–100% | 0.0–10.7 s | 3–10 |
| Occasional boost | 5–7 | 54.0–71.2 s | 73–100% | 0.0–8.0 s | 3–26 |
| Short, frequent boosts | 4–6 | 54.0–72.9 s | 71–100% | 0.0–15.4 s | 5–10 |
| Brake at the start | 5–8 | 58.3–74.8 s | 3–40% | 27.7–62.9 s | 0–6 |
| Hold throttle and boost, tap item | 2–5 | 52.8–69.3 s | 29–100% | 0.0–35.4 s | 2–18 |
| Always turn left | 8 | 63.2–85.1 s | 7–17% | 51.4–78.1 s | 0–1 |
| Occasional steering and items | 2–5 | 51.9–69.3 s | 83–100% | 0.0–5.3 s | 5–18 |
| Add throttle and drift | 1–2 | 50.4–67.6 s | 42–100% | 0.0–28.7 s | 3–19 |
| Continuous line adjustments | 1–2 | 47.4–65.8 s | 8–96% | 1.8–45.4 s | 3–12 |

The other 45 runs model eight scripted drivers with no bots. Occasional steering and item use finished in places 4–6 and adding throttle and drift finished in places 2–5. This measures the shared simulation. It cannot measure connection quality or how a human lobby will react.

Fitting all 15 powers to all three cars on the three circuits gives 135 Sport races per control pattern. Holding throttle and boost and using an item every second without steering won 6 races. Occasional steering and timed items won 6. Adding throttle and drift won 80. Continuous line adjustments with throttle, boost and drift won 105.

The boost-only driver holds boost for a second every 5.5 seconds. The short-boost driver taps it for 44 ticks every four seconds. The late driver brakes for 2.5 seconds at the start. The occasional steering script checks every 400 ms, follows the boost-only timing and tries an item every 1.5 seconds. The final driver adjusts the line every tick, holds gas, boost and drift, and tries an item every 50 ticks.

## Reproduce the runs

```sh
node docs/driving-benchmark.mjs
MATRIX=cars ROSTER=all PROFILES=hold,novice,drift,precision node docs/driving-benchmark.mjs
node docs/driving-variation.mjs
LEVEL=sport SEEDS=1,2,3,4,5,6,7,8 node docs/driving-variation.mjs
```

[Asphalt Legends](https://asphaltlegends.com/) and [Mario Kart 8 Deluxe](https://mariokart8.nintendo.com/) informed automatic acceleration and assisted steering. [Magical Athlete](https://www.cmyk.games/products/magical-athlete) informed the powers with visible triggers. See [the handling research](vehicle-dynamics.md) and [the rival grid](rivals.md) for the physical limits and driver strategies.
