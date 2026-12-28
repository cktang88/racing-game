# How the cars handle

The goals are a quick response to one key, a controllable slide and immediate recovery from an impact. A five-lap race lasts about three to six minutes. We use the road tangent to handle the basic arc of the turn and simulate the forces of changing a line relative to that arc. This lets players approach a 35 m corner at 180 km/h and fight for a pickup with one hand free.

## Simulation references and decisions

| Source | What it models | Decision here |
| --- | --- | --- |
| [iRacing's V7 tire model](https://www.iracing.com/physics-modeling-ntm-v7-info-plus/) | Detailed behavior of tread rubber and the forces that develop at the track surface | Keep progressive breakaway and grip recovery. Each race starts with fresh tyres. Grip depends on slip and road conditions. |
| [Assetto Corsa](https://store.steampowered.com/app/244210/) and [Competizione](https://store.steampowered.com/app/805550/) | Grip, suspension, driver aids, wear and track conditions | Weight transfer moves the body. Mud reduces attainable lateral force and speed. Every starter gets fresh tyres. |
| [BeamNG.drive](https://www.beamng.com/game/) and [Wreckfest](https://store.steampowered.com/app/228380/) | Deformable vehicles and damage | Short contact impulses and separating forces keep passing lanes open. Repairs and permanent mechanical damage would prolong a novice's first mistake. |
| [NVIDIA PhysX vehicles](https://archive.docs.nvidia.com/gameworks/content/gameworkslibrary/physx/guide/Manual/Vehicles.html) | Sprung masses, per-wheel contact, slip, steering geometry | Use four virtual load points and rolling radii. Sample the known track and ramp profiles analytically. All cosmetic wheel counts share the same collision and grip rules. |
| [Unity suspension](https://docs.unity3d.com/Manual/wheel-colliders-suspension.html) and [friction curves](https://docs.unity3d.com/Manual/wheel-colliders-friction.html) | Spring and damper response, peak grip and sliding friction | Step a damped spring at each corner. Allow a little overshoot at landing. Limit lateral response past peak slip. |
| [Vehicle Physics Pro tyre curves](https://vehiclephysics.com/blocks/tires/) | Force as a function of slip velocity | Use relative speed in m/s. Reduce rear grip during drift and blend in countersteer. |

## Boundaries of the model

The 60 Hz server and predicted driver share [traction and yaw](../shared/vehicle.js). Steering requests a lateral velocity. The front and rear axles respond to the difference between requested and actual velocity with a saturating force curve. Acceleration transfers grip toward the rear. The damped yaw response tracks movement, steer and breakaway. One driving line can shorten the corner by up to 6%. Assisted guidance progressively nudges an idle car away from the outside rail. All players and bots use those rules.

The car body and visible wheels respond on the client. Four damped corners support a nominal 1,240 kg body. Each wheel uses its own radius and position relative to the turn, including steering geometry for the inside wheel. Wheelspin, suspension travel, brake dive and kerb rumble are visual. Landing excites the springs once. Near opponents also have rotating assemblies with stationary brake calipers. The rim segments and tyres are instanced, and distant cars switch to an integrated model. In full presentation mode, the shutter follows the visible wheel faces through a turn. A hover body uses the same underlying ground contacts.

This arcade model omits a free rigid-body chassis, tyre temperature, clutch, differential and fuel simulation. Its force limits are tuned for the compressed track and are unsuitable for predicting a real car's stopping distance.

## Raised ramp edges

The [launch solver](../shared/launch.js) follows the 12 m incline up to the 1.7 m lip. In the 6.5 m painted taper, the solver projects a car's lateral motion one wheelbase onto the deck. A slight miss when moving in can catch the ramp. Steering out to pass takes priority, even with some inward momentum on a bend. A centred car, a clear outside line and a jump over the taper retain their paths. The first 17 cm of rise are forgiving enough to drive onto from the side. Beyond that point a missed approach rubs against the raised edge. Side clearance also depends on yaw so the front corner can make contact first. An inward strike transfers a lateral impulse and a small speed loss, and interrupts a drift. Driving off the side carries the vertical speed gained along the incline into a ballistic arc. Only crossing the lip grants the minimum jump speed, launch boost and eligibility for a Skyhook landing.

An airborne car can land on the ramp from above. If it passes the lip during a step, the solver evaluates height and lateral position at the crossing. Falling through deck height after clearing the lip leaves the flight intact. The [regression suite](../test/ramp-contacts.test.js) includes the second-lap Caldera scrape at 942 m that once raised the body 1.566 m in a single tick, both sides of the 26 launchers, and a compact multiplayer snapshot.

## Tyre contact in the chase view

The [road pose](../client/road-pose.js) rotates the car around the **road normal** during a slide. Pitch is calculated at the car’s lateral position. The inside of a bend covers less horizontal ground for the same rise. A shortcut supplies its own grade and curvature. At ramp entry the nose rises with the front tyres, then the back axle joins it. The shadow and exhaust light stay on the deck until takeoff. An airborne car keeps its directional shadow where enabled.

An earlier transform lifted the car 35 mm above the centre line and applied yaw around a vertical axis. At 1,120 m on Nami’s Skyway, a 0.4 radian slide left the right front tyre 157 mm above the spline. A comparison of 190,224 tyre positions across all three courses brought mean absolute separation from 36.3 to 2.4 mm and the maximum from 157 to 22 mm. The check used a stock wheelbase, clear sections of asphalt, both shortcuts on each circuit, and all 15 inclined ramp decks. It compared the base of each tyre with the spline surface directly underneath. It excludes kerbs, mud, boost plates, the seams at ramp entry and landings, where suspension or a raised surface changes the result. The [regression tests](../test/road-pose.test.js) use an independent bisection along the centre line and check the ramp entrance separately. The [chase camera tests](../test/chase-camera.test.js) project points on the same car transform the game uses.

### Wheel clearance during hops and launches

At a standstill, the hop item points the velocity vector roughly 21° upward in one tick. The car centre has risen just 20 cm by then. Following that angle immediately drove the longer rear wheel of the trike through the road. The visible body now rotates into the flight angle as it gains height. Wheel droop reaches 48 mm after 12 cm of lift and recedes as the car comes down. Over 72 controlled hops at 870 m on the three circuits, the smallest tyre clearance in the first tick changed from −56.3 cm to +15.0 cm. The last airborne tick changed from −2.1 cm to +2.2 cm. Those measurements use the spline beneath each tyre. Mud relief, kerbs and tread detail can narrow the visible gap.

A second check followed the wheelbase across the ramp lip. A street car has a rear axle 1.41 m behind the centre. On a trike that distance is 2.05 m. The visible body follows the incline until the rear tyre leaves the deck, then eases into flight. A rising car can receive up to 22 cm of visual lift to clear the steel edge. This correction leaves the server trajectory, impacts, items and launch rewards unchanged.

To reproduce the sharpest example, start a Vespro GT trike at 490 m on Caldera, 3.8 m left of centre, at 15 m/s. Accelerate toward the 506 m launcher and fire a hop on the first tick that starts beyond 505.8 m. Inspect the back wheel from the side on ticks 43 and 44. The tyre should remain above the yellow arrow as the exhaust lights.

| Launch type | Contacts measured | More than 25 mm below surface before | After |
| --- | ---: | ---: | ---: |
| Street | 6,364 | 244 | 0 |
| Street with hop | 51,052 | 1,551 | 0 |
| Trike | 4,773 | 413 | 0 |
| Trike with hop | 38,289 | 3,053 | 0 |

The comparison holds the speed, steering and item inputs fixed between `9641e0f` and `2a9e1ca`. Initial speeds were 15, 35, 55 and 65 m/s at four metres before each of the 15 ramps. The driver accelerated up the centre of the ramp. Eight additional runs per approach triggered the item 0, 1.5, 3, 6, 9, 10.5, 11.8 or 13 m past the foot. The check includes suspension travel and the 33 mm deck thickness. It excludes side rails and decorative geometry. Across all 100,478 wheel positions, worst penetration fell from 26.2 cm to 9.7 mm. The largest change in body pitch over one tick fell from 8.04° to 3.17°. The largest vertical step rose from 19.0 cm to 20.8 cm.

### Steering past a launch

The first layout had fifteen launchers. I tested both sides of each one from 20 m before the lip, at 18, 35, 48, 61 and 72 m/s. Each scripted car started 2.2, 2.4 or 2.6 m off the ramp centre. The steering command at each tick was 0.52 times lateral error plus 22 times track curvature. The baseline used the solver at `95a5fbb`. Each row is a separate group of 450 runs.

| Aim from ramp centre | Baseline launches | Revised launches | Baseline runs with impact | Revised runs with impact |
| --- | ---: | ---: | ---: | ---: |
| Centre | 400 | 418 | 33 | 0 |
| 1.35 m | 361 | 403 | 42 | 0 |
| 2.48 m | 93 | 162 | 8 | 0 |
| 4 m | 0 | 0 | 9 | 8 |

An aim 38 cm beyond the edge still catches the ramp in some cases. At that distance a tyre can overlap the ramp even when the centre misses it. Drivers passing on the outside have a cleaner line at 4 m. Steering out at 72 m/s on the first Lido turn is now a regression test. Simply extrapolating sideways speed pulled two of those cars onto the deck against their steering.

There is still some wheel clipping during extreme manoeuvres. In a separate seeded stress test of 4,500 trajectories, including item hops and hard side exits, tyre samples penetrating more than 26 mm fell from 9,424 to 317 on the ground beside the deck and from 2,785 to 720 airborne beside it. On the central line the grounded count stayed at zero. The airborne count there increased from 274 to 281, mostly at the trailing wheel on abrupt descents near the lip. These counts cover 167,574 baseline and 167,516 revised car poses. The inputs match and the resulting trajectories differ. They do not estimate the frequency during normal racing.

The road pose also limits changes in pitch during continuous flight. On the fourth Nami launcher, using a hop while falling previously flipped the body through 18 degrees in one frame. The regression now checks gradual rotation at 30, 60 and 120 Hz, and immediate alignment when resuming at a different point on the road.
