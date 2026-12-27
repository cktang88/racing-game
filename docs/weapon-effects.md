# Reading items from the chase camera

The projectile must be recognisable from behind a car, at the edge of a bend and on approach to a jump. Shape and motion distinguish the attacks even when glare or distance obscures their colours. All geometry, relief maps, light profiles and film colours are generated locally. Item names and colours come from [the shared item rules](../shared/items.js).

| Attack    | Landmark at racing speed                                                                                                                                                        |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Bolt      | A red spindle with four swept fins, a bright circular nozzle and a single wake. Its roll leaves the guidance direction readable.                                                |
| Volley    | Three shorter orange darts with wide wings. The centre dart flies high and the outboard pair bank away from one another.                                                        |
| Siphon    | A narrow green probe, three hooked prongs and two induction rings. Twin wakes lead to the target. On a successful hit a visible charge travels back to the attacker.            |
| Backfire  | A broad, six-blade turbine travels towards the following cars. Its pink tip trails stay on opposite sides of the flight path while the body spins.                              |
| Mine      | Eight armoured lugs surround a violet beacon. Three moving arcs mark the trap and the beacon pulses faster in its final second.                                                 |
| Oil slick | Dark petrol colours, irregular edges and satellite droplets distinguish the spill from the rainwater on Nami. Twelve strips fit it to the road, including crests and shortcuts. |

Pickups draw sparks in towards the receiving car. Battery lifts a column of green streaks on both sides. Turbo fires twin yellow streaks from the rear. High jump throws a gold wash down to the deck, then sends out another when the car touches down. Shield and Phase get short activation rings. The car renderer handles the sustained protective effects. A shield block flashes cyan while a successful hit throws sparks in the attack colour.

Pulse expands to a 16 m radius from the position supplied by the server. The animation lasts 390 ms. The game resolves the effect immediately, so there is no secondary hit when the visible edge crosses a car. All these cues are cosmetic. They never change speed, steering, inventory, collision volumes or the outcome of a hit.

## Rendering and lifetime

- Each race owns one effects instance. Feed the deduplicated pickup, use, block and hit events to its event handler with the corresponding live car. Update once per displayed frame after prediction. Dispose on race replacement.
- Current projectiles come from the predicted snapshot. Each moving shot keeps a twelve-sample history of nozzle positions and right vectors in world space. A correction of more than 10 m clears that history. Removing a projectile removes both its model and wake on the same update, including removals by Pulse.
- The road sample supplies pitch, heading, height and route. The model accounts for turn radius and lateral motion. A backward disc reverses pitch and heading together. Wakes use the direction of travel before decorative roll or spin is applied.
- Five instanced model pairs share one PBR finish and one illuminated finish. The pool also has one draw for oil, one for contact shadows and one for depth-tested additive effects. The resulting limit is 13 draws when all six projectile types are visible. Empty pools skip rendering. There are no extra point lights or shadow passes.
- The renderer budgets 48 flight histories, 32 simultaneous oil spills and 32 short event animations. Excess cues can be omitted when these pools are saturated. The render window extends 12 m behind the driver and 200 m ahead along the circuit. A Siphon link stops at a route change or a gap above 115 m. Its arc is a visual indication of direction, independent of how much charge the victim had available.
- Three.js owns the geometry, texture, instance and material resources released on disposal. The generated pixel arrays are retained for rematches. Frame updates reuse the effect buffers and scratch transforms. The shared track sampler returns a fresh position record for each query.

## Review and verification

The first close-ups exposed a gap at the centre of the oil, flat metal finishes and an almost invisible Siphon transfer. Clamping the radial calculation closed the gap. The revised finishes use a mipmapped atlas of service panels, vents, woven material and illuminated lenses. A travelling light now marks the leading edge of a pair of crossed transfer ribbons.

A local eight-driver simulation ran both laps of each circuit and exercised all twelve item uses over 11,886 simulated frames. The busiest sampled view required six effects draws. Peak item geometry was 7,560 triangles. A separate test with one instance of each attack reached 13 draws and 10,884 triangles. These measurements exclude cars, track, UI and post-processing. The simulation also checked projectile removal, finite coordinates and teardown. Static close-ups used Chromium software WebGL and WebGPU with the game's road surface. The checks cover the effects in isolation and do not establish hardware frame rates or network latency.
