# Racing the regulars

Each of the seven solo rivals has a garage build, a favourite move and a weakness. You can equip every combination in the garage. The car colours stay consistent between races. If you choose a rival's colour, that rival takes a spare one.

| Driver | Look for | Counterplay |
| --- | --- | --- |
| Nova, Shadow | A red Falco in your slipstream. Nova pulls sideways to boost past. | Save Backfire for the straight section before the pass. |
| Jett, Test Pilot | A blue hovering Sirena lining up early for ramps. Jett uses boost to catch a distant slipstream and Skyhook adds thrust on landing. | Take the inside while Jett moves toward the ramp. |
| Remi, Ambusher | A violet three-wheeler collecting mines, oil or Backfire and waiting for a pursuer. | Approach to one side or jump the trap. |
| Sol, Ace | A pearl Falco sliding across the inside of the bend. Flow extends the boost at drift release. | Take the pickup Sol leaves outside the apex. |
| Kira, Firebrand | A green six-wheeler hunting offensive pickups and squeezing into smaller gaps. Ricochet rewards recovery. | Use Phase in traffic or save a shield for the next straight. |
| Enzo, Collector | A pink Vespro with Lodestone crossing toward a valuable item. | Draft behind Enzo during the opening sprint to charge your own boost. |
| Aya, Wayfinder | A raised Falco crossing the mud and entering side roads. | Take a different route to break the line of fire. Watch for the merge. |

The solo player takes the first grid slot. Luca runs that slot with Pack Leader in a fully automated race. Each additional online player takes another grid slot. During a disconnect, a substitute drives the player's existing car and power. Returning drivers get immediate control.

## What changes with difficulty

The [driver logic](../shared/rivals.js) sees the road, item rows, neighbouring cars and nearby threats. It scores pickup lanes by preference, distance and how much lateral travel is possible before the row. Rivals can choose a shortcut, leave space for a car alongside, or brake before a large closing impact. A late decision can still miss a ramp or leave a driver boxed in.

Each driver holds a decision for several physics ticks. Entering or exiting a shortcut changes the meaning of steering coordinates, so the driver takes a fresh reading. At higher levels, drivers react sooner, look farther ahead and use boost and drift more often. Jett takes a shorter run-up on tracks with frequent jumps, saving charge for the next one.

The [race simulation](../shared/sim.js) applies a fixed cruising speed limit to each rival for the chosen difficulty. No limit exceeds the car's normal speed. Rank, the identity of a nearby driver and the gap to a human never change this limit. Every driver uses the same grip, thrust, slipstream, power, contact and item rules. A strong driver can pull clear. Drivers who miss the start or ride the barrier can lose contact with the field.

## Track tests

The grid ran 540 two-lap races. Each cell covers the three circuits, three handling packages and three starter powers in all 27 combinations. The two numbers give the **mean finishing place** and the **percentage of race time near a rival**. A nearby rival is still racing on the same route within 25 m of progress. Driving clear of the field and falling behind both reduce that percentage.

| Level | Gas only | Boost only | Occasional steering | Add gas and drift | Continuous line |
| --- | ---: | ---: | ---: | ---: | ---: |
| Tour | 3.8 / 87% | 3.2 / 83% | 1.8 / 77% | 1.0 / 21% | 1.0 / 11% |
| Sport | 6.5 / 85% | 5.4 / 79% | 3.7 / 89% | 1.4 / 92% | 1.4 / 54% |
| Pro | 6.7 / 75% | 6.2 / 72% | 5.2 / 65% | 3.3 / 88% | 1.8 / 95% |
| Legend | 7.0 / 72% | 6.4 / 62% | 6.0 / 64% | 4.4 / 78% | 2.2 / 95% |

The boost-only script holds boost for one second every 5.5 seconds. The occasional steering script adds a steering decision every 400 ms and tries an item every 1.5 seconds. The next script holds gas and drift as well. The continuous driver adjusts the line every simulation tick, holds gas, boost and drift, and tries an item every 50 ticks.

- **Tour** gave the occasional steering driver 27 podiums in 27 runs. The continuous driver won 27 of 27.
- **Sport** gave the occasional steering driver 9 podiums in 27 runs. The continuous driver won 18 of 27.
- **Pro** gave the occasional steering driver 0 podiums in 27 runs. The continuous driver won 13 of 27.
- **Legend** gave the occasional steering driver 0 podiums in 27 runs. The continuous driver won 8 of 27.

Across 135 Sport runs, Jett averaged 7.3 ramp launches, Sol 16.7 charged drift releases, Enzo 15.0 pickups and Aya 3.2 completed shortcuts. Remi deployed 3.9 traps or rearward discs per race. Kira used 7.5 forward attacks or pulses.

These scripts measure repeatable controls. A driver can still lose the field after a missed start or a hard hit. The Sport boost-only driver spent up to 30.9 seconds continuously outside first place without a nearby rival. See the [variable steering cases](driving-review.md) for less precise inputs.

## Reproduce the checks

`node --test test/rivals.test.js` checks loadouts, reaction delay, overtaking, pickup priorities, defensive decisions, replay, reconnect and the opening launch. The [driving benchmark](driving-benchmark.mjs) uses the online default of Sport. From the repository root, run all four levels without editing the benchmark.

```sh
results=$(mktemp -d)
for level in tour sport pro legend
do
  LEVEL=$level MATRIX=cars PROFILES=gas,boost,novice,drift,precision \
    node docs/driving-benchmark.mjs > "$results/$level.tsv"
done
echo "$results"
```

## Design references

- [iRacing's opponent roster guide](https://www.iracing.com/ai-rosters/) separates pace, aggression, spacing, steering and reaction time. Here a riskier line can help a slower car take a place.
- [Craig Reynolds on steering behaviours](https://www.red3d.com/cwr/steer/gdc99/) informed the combination of path following, pursuit and local collision avoidance.
- [Sony AI's introduction to GT Sophy](https://ai.sony/archive/unveiling-gran-turismo-sophy-an-ai-breakthrough) describes overtaking as an exchange between drivers. Nova's approach and pullout respond to the gap and the other car's line.
- [Sony AI on sportsmanship](https://ai.sony/archive/peeking-under-the-hood-of-gt-sophy) informed the tests for holding a line without driving into a car alongside.
- [GT Sophy’s public release](https://ai.sony/archive/from-research-to-deployment-in-one-year-gt-sophy-is-now-available-to-all-gt7-players) offered multiple difficulty levels and opponents who could leave the usual line. These rivals use deterministic steering rules.
