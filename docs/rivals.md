# Racing the regulars

Each of the seven solo rivals has a garage build, a favourite move and a weakness. You can equip every combination in the garage. The car colours stay consistent between races. If you choose a rival's colour, that rival takes a spare one.

| Driver | Look for | Counterplay |
| --- | --- | --- |
| Nova, Shadow | The red Falco S with white GT twin stripes and number 12 follows a tow, then pulls out. Pursuit builds charge when the leader pulls clear. | Take the inside when Nova swings wide. Leave a Mine if you have one. |
| Jett, Test Pilot | The blue hovering Sirena R, number 51, approaches jumps early. Skyhook adds thrust at touchdown. | Try the ground-level strip while Jett is airborne and keep your item for the merge. |
| Remi, Ambusher | The violet three-wheeled Nivale E with a white 63 uses Live Wire to feed off your boost and hunts for Mines. | Leave a lane of space or jump a trap. |
| Sol, Ace | The pearl Corsa T24 with a red tail and number 24 follows the inside of the bend. Flow stretches the boost on drift release. | Take the pickup Sol leaves outside the apex. |
| Kira, Firebrand | The green Aster LM with a black engine cover and number 88 hunts for Pulse and Bolt. Ricochet can turn a heavy hit into a fast recovery. | Keep your shield ready in traffic. Wait for the attack before triggering it to get a counterboost. |
| Enzo, Collector | The pink Ruggito 440 with the number 6 roundel cuts across toward a better item. Lodestone can reach an extra-wide line. | Draft Enzo during the opening sprint to charge your tank. |
| Aya, Wayfinder | The raised Brina RS with yellow arches and a 38 board aims for rough patches and the side roads. Mudlark keeps its grip and pays a burst on exit. | Take the other route to break the line of fire. Watch for the merge. |

The solo player takes the first grid slot. Luca runs that slot in the gold number 07 Vespro GT with Pack Leader in a fully automated race. Each additional online player takes another grid slot. During a disconnect, a substitute drives the player's existing car and power. Returning drivers get immediate control.

## What changes with difficulty

The [driver logic](../shared/rivals.js) sees the road, item rows, neighbouring cars and nearby threats. It scores pickup lanes by preference, distance and how much lateral travel is possible before the row. Rivals can choose a shortcut, leave space for a car alongside, or brake before a large closing impact. A late decision can still miss a ramp or leave a driver boxed in.

Each driver holds a decision for several physics ticks. Entering or exiting a shortcut changes the meaning of steering coordinates, so the driver takes a fresh reading. At higher levels, drivers react sooner, look farther ahead and use boost and drift more often. Jett takes a shorter run-up on tracks with frequent jumps, saving charge for the next one.

The [race simulation](../shared/sim.js) applies a fixed cruising speed limit to each rival for the chosen difficulty. No limit exceeds the car's normal speed. Rank, the identity of a nearby driver and the gap to a human never change this limit. Every driver uses the same grip, thrust, slipstream, power, contact and item rules. A strong driver can pull clear. Drivers who miss the start or ride the barrier can lose contact with the field.

## Race again

After a race, the next heat on that circuit advances to one of eight plans. A restart repeats the same heat. The first 90 metres stay predictable for the grid launch. Then drivers vary their lanes and stagger when they spend boost. Remi and Kira alternate their fork choices by lap and plan. Aya aims at every shortcut. The code sets the plan before the start. A racing decision depends on the road, the current traffic and the driver's style.

### Testing the easy grid

An early round of five-lap testing turned up an exploit. A Brina with Mudlark won on Nami in all eight plans with the wheel left straight. The combination could turn an accidental puddle crossing into a long burst. Aya, who has exactly this loadout, was ending many useful straights with boost in reserve. On Tour she now spends some of that reserve above 55%, attempts shorter controlled drifts and uses a fixed cruise limit of 85.7% of the car's regular pace. No player's speed changes in response.

That change alone left Aya first in all 696 runs on Nami. Jett now reads the wet road earlier, links strips while the tank is above 35% and saves a 45% reserve for aligned jumps on the short run-ups in Caldera. Both drivers use ordinary boost inputs. Their results depend on the skill and loadout of the rest of the field.

The new Skyhook landing reward changed the order of a close pack on Lido. A straight-running Nivale E with Pursuit blocked an attack, fired Pulse at two leaders and won the opening race by 0.324 seconds. Both leaders had spare boost. Jett now spends a nearly full tank above 90% on a long dry approach instead of leaving it unused. The repeat on Lido covered all 696 held-input combinations. None won. The closest came within 0.009 seconds. Changing item timing can change that outcome.

To test that result with different timing, the two Pursuit builds (Nivale and Brina) ran each of the eight Lido plans with twelve item policies. This included never firing, holding the button, firing every 80 ticks, moving that key press by one tick, using different cadences and watching for an opportunity in traffic. These cases overlap the regular suite. Two of 192 won before the change and none won after it.

The table covers 2,088 Tour races with one scripted car and seven AI opponents. The first two rows run the starter Vespro in all three circuits and eight plans. The other two try every car in each of those races. The last row selects each of the 16 individual powers, so it includes some repeats of the factory combinations. Proximity measures time within 25 metres of an active opponent in lap progress, including on parallel routes. A pass needs a swing of at least 4.7 metres.

| Commands without steering | Runs | Wins | Mean place | Time near another car | Mean passes | Mean finish |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Gas | 24 | 0 | 6.46 | 37.98% | 12.00 | 4:32.81 |
| One second of boost every 5.5 seconds, coast otherwise | 24 | 0 | 6.42 | 46.19% | 14.96 | 4:32.49 |
| Factory power, hold throttle, boost and drift, use items every 80 ticks | 120 | 0 | 4.69 | 27.03% | 7.97 | 4:11.59 |
| Same controls, select each power | 1,920 | 0 | 4.61 | 26.35% | 8.21 | 4:11.47 |

Without steering, drivers still made the podium in 161 of 2,088 starts. The median gap to the winner was 21.77 seconds. Ten finished within 1.5 seconds, all in a Brina RS. Eight of those ten had Pursuit. One driver on Caldera placed fourth despite finishing only 1.427 seconds behind first.

The held-input runs favour the bot that knows how to pick through mud. Aya won 668 of the 696 starts on Nami, with the other 28 going to Jett. On Caldera Aya took 620, Jett 66, Sol seven and Nova three. On Lido Sol won 428, Jett 185 and Aya 83. The closest run had Aya take High Jump at 3:48.317, land under boost and pass a Brina RS from 12 m behind. The Brina started a burn at about 3:50.4 and nearly retook the lead. Aya crossed at 3:51.172 and Brina at 3:51.181.

Steering still makes a difference on Tour. With imprecise corrections and no drifts, the novice script won 14 of 45 and reached 39 podiums. A late-steering script holding drift won 14 and made the podium 37 times. An attentive keyboard script won all 45. Each set uses the five factory cars, three tracks and three starting plans. See the [complete difficulty comparison](race-pace.md) for the other styles and levels. These are deterministic inputs. They cannot predict an individual player's results.

## Reproduce the checks

- `node --test test/rivals.test.js test/pace.test.js` checks loadouts, reaction delay, overtaking, pickup priorities, defence, reconnects, the grid launch and steering-free attempts.
- `node scripts/rival-plans.mjs` runs the first three rows. Add `--full` for all four or `--json` for one result per line.
- `node scripts/final-lap.mjs --tour` tries twelve item policies with two Pursuit builds and eight Lido plans. Add `--json` to see each gap.
- `node scripts/race-balance.mjs --full --tour-only` exercises eight control styles in 360 races. Omit `--tour-only` to include Sport, Pro, Legend and the multiplayer grid tests.

## Design references

- [iRacing's opponent roster guide](https://www.iracing.com/ai-rosters/) separates pace, aggression, spacing, steering and reaction time. Here a riskier line can help a slower car take a place.
- [Craig Reynolds on steering behaviours](https://www.red3d.com/cwr/steer/gdc99/) informed the combination of path following, pursuit and local collision avoidance.
- [Sony AI's introduction to GT Sophy](https://ai.sony/archive/unveiling-gran-turismo-sophy-an-ai-breakthrough) describes overtaking as an exchange between drivers. Nova's approach and pullout respond to the gap and the other car's line.
- [Sony AI on sportsmanship](https://ai.sony/archive/peeking-under-the-hood-of-gt-sophy) informed the tests for holding a line without driving into a car alongside.
- [GT Sophy’s public release](https://ai.sony/archive/from-research-to-deployment-in-one-year-gt-sophy-is-now-available-to-all-gt7-players) offered multiple difficulty levels and opponents who could leave the usual line. These rivals use deterministic steering rules.
