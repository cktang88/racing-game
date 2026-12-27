# Turbolido driving review

**The biggest change was keeping a rival close to a beginner.** In the initial [ramp build](https://github.com/cktang88/racing-game/commit/fae9f94), a driver holding only the accelerator finished eighth with 58.7–59.4 seconds of uninterrupted isolation. After tuning, the longest gap for that same input was 8.9 seconds. A driver tapping boost for one second every 5.5 seconds made 8–12 passes without steering.

The changes start gentle steering assistance at 3.5 m from the centre, extend the slipstream from 26 to 32 m and widen it by half a metre on each side. Bots have fixed pace limits and different driving habits. One spends boost at launch, another consistently drifts through tight corners, and slower drivers leave more passing opportunities. Their pace limits stay constant regardless of the player's place.

## What the simulation measured

Run `node docs/driving-benchmark.mjs` from the repository root to repeat the [45 scripted races](driving-benchmark.mjs). Each run uses the same starting slot and two laps at 60 simulation steps per second. The first 30 pair one scripted driver with seven bots. Each row below shows the range across Pack Leader, Pursuit and Flow.

| Input | Finish | Race time | Time near a rival | Longest stretch alone | Passes |
| --- | ---: | ---: | ---: | ---: | ---: |
| No input | 6–7 | 63.2–63.3 s | 94–99% | 0.9–2.5 s | 4–8 |
| Accelerator only | 5–6 | 59.4–62.1 s | 80–98% | 0.8–8.9 s | 4–8 |
| Boost only, 1 s every 5.5 s | 5–7 | 60.0–60.1 s | 95–99% | 0.5–2.8 s | 8–12 |
| Occasional steering, boost and item use | 3 | 55.9–57.9 s | ~100% | 0–0.1 s | 9–10 |
| Same inputs plus accelerator and drift | 1–2 | 54.0–55.4 s | 86–100% | 0.1–5.1 s | 8–9 |
| Continuous racing-line adjustments | 1–2 | 53.1–54.7 s | 65–83% | 3.5–12.7 s | 5–9 |

“Near” means another unfinished racer is within 25 m along the track, roughly half a second at cruising speed. That includes drivers behind and in other lanes. A pass counts when a rival moves from at least 2.35 m ahead to at least 2.35 m behind, filtering out small rank changes. Recapturing the same place counts again. Percentages round to the nearest whole number.

The occasional steering script checks its lane and curvature 14 m ahead every 400 ms. It steers away from the edges or into sharp bends, boosts on the same timer as the boost-only test, and attempts item use every 1.5 seconds. The precision script reads curvature every tick and aims toward the inside of each bend. These deterministic tests helped tune the game. They omit human reaction time, visibility, touch precision and network delay.

## What changes in a full room

The other 15 runs replace all bots with scripted players. The seven rivals use one accelerator-only script, one boost-only script, two occasional steering scripts, two drift scripts and one precision script.

- Occasional steering finished fourth to sixth with 5–8 passes and a rival nearby for 98–100% of the race.
- Adding throttle and drift earned second to fourth with 6–14 passes. Precision driving finished first to third with 7–17 passes.
- Boost alone dropped to 61% proximity in two runs. A group of stronger players can drive away. The full room has no slower bots to fill those gaps.

## Where the experience can break down

| Comparison | Stress test and finding | What to watch in playtests |
| --- | --- | --- |
| [Asphalt Legends](https://asphaltlegends.com/) combines assisted driving with nitro choices. | Moving the boost taps to 0.73 s every 4 s pushed the longest solo stretch to 19.9 s. Braking for the opening 2.5 s stretched it to 31.7 s. | Check that players know they can let go of the brake and use boost to get back to a draft. |
| [Mario Kart 8 Deluxe](https://mariokart8.nintendo.com/) offers steering assistance and attacks with different directions. | Holding hard left for the entire race finished eighth every time with zero pickups. A more useful strategy, holding boost and gas while pressing use once a second, reached third to fifth without steering. | Make sure the player can see the different pickup types before committing to a lane. A missed attack should still leave room to steer. |
| [Magical Athlete](https://www.cmyk.games/products/magical-athlete) lets individual powers change how competitors interact. | Pack Leader was quickest on accelerator alone at 59.4 s. Flow was quickest on the precision line at 53.1 s. Pursuit depends on spending the extra charge. | Check whether drivers notice when each passive activates. Never pressing boost wastes much of Pursuit's benefit. |
| [Hot Wheels Unleashed 2](https://store.steampowered.com/app/2051120/) rewards timed maneuvers. | The [physics tests](../test/sim.test.js) verify that a ramp can clear both mud and a mine and that a missed line through mud costs speed. | Check the ramp lip, landing and sightline to the next pickup from the chase camera, especially behind another car. |

The strongest driver can still pull clear. A useful next playtest is a room of mixed-experience friends swapping starting slots and powers between races. Ask each driver to name one pass they planned and one hazard they had time to dodge.
