# Contact and crash review

## What failed in the first build

Tests against fa25b18 exposed three ways a collision could feel wrong. A faster car could drive into another driver's rear bumper repeatedly, a side swipe could leave both cars steering through each other, and a shallow scrape cost the same as a hard strike. The table tracks velocities in metres per second. Positive lateral speed points right.

| Probe                                                     | Earlier result                 | Contact solver                              |
| --------------------------------------------------------- | ------------------------------ | ------------------------------------------- |
| Rear car at 70, leader at 30, centres 4 m apart           | 66.8 and 30, still overlapping | 46.6 and 53.4, centres 4.45 m apart         |
| Side swipe, centres 1.8 m apart, lateral speeds +8 and −7 | +8 and −7                      | −0.775 and +1.775                           |
| Right rail at 50, outward speed 1.4 or 10                 | Both took a fixed 9% loss      | 49.825 or 46.064 forward, 0 or −2.3 lateral |

The rail row isolates the response from throttle and tyre forces. The side swipe also transfers some forward speed from the faster car to the slower car. An offset strike can rotate both bodies.

## Physics and playability

All cosmetic builds use a common 4.45 × 2.08 m rounded footprint with 34 cm corners and equal effective mass. The server checks distance on the current course loop, excluding drivers on other routes and finished drivers. A separation of 1.17 m in height clears another car. Coming down on a roof interrupts the fall while the cars separate.

For a nearby pair the solver checks the axes of both rotated shells and their rounded corners. It estimates a common contact point halfway between the centres and includes yaw in closing speed. Opposing normal impulses transfer momentum, with restitution of 0.17 above 1.6 m/s. Tangential friction is limited to 22% of the normal impulse. Yaw inertia and limits on lateral speed and rotation keep glancing hits controllable. A crash never disables steering.

Position correction runs separately. The trailing car can give up part of a tick of travel. On shortcuts its local road scale converts progress into physical metres for the pair and back into progress for the correction. The previous tick and most recent split or merge bound the setback. The solver never pushes the leader forward through a checkpoint. At a rail, any unused lateral correction is passed to the other car when space permits. Up to six passes carry an impact through a pack. At rest, overlapping drivers ease apart sideways.

Rails account for shell yaw and local wall slope. A sustained scrape produces a signed intensity for the renderer. Notification cooldowns suppress repeated impact sounds while the physics continues every tick. Anchored tyre stacks use a curved envelope extending out to the rail, so there is no passable gap behind them. They redirect the car inward and absorb up to 32% of its forward speed on first contact. Loose objects use circle tests against the rotated shell. Cones, barrels and barricades cause progressively larger losses. The server owns their removal and respawn.

## Through the finish line

During a recorded 33 ms finish on Costa Lido, both drivers steered back to the centre after crossing. Within a second the trailing car was passing through the winner. Three of four close finishes showed visible overlap in a camera projection check.

Cars now ease off the rail and keep their lanes through the shot. Two finishers still exchange impulses and separate, with no new score or item events. Their positions use the full race distance to avoid a second collision with a retired driver a lap away. A driver still racing never touches a finisher. The short camera shot at room closure runs the same contact solver on a copy of the field.

The [finish test](../test/finish-shot.test.js) reproduces the close pair on both paths. It checks the result while the second car’s residual boost carries it ahead after the flag. [Contact isolation](../test/contacts.test.js) covers unfinished, lapped and retired cars.

## Verification and limitations

Run `node --test test/contacts.test.js` for the repeatable contact suite, including 3,000 seeded pairs checked for kinetic energy gain in isolation.

During development, an additional local stress run used the original driving model with this solver, before later circuit and power changes. Eight races of eight drivers mixed bots with full-lock steering, no steering, synchronized weaving and seeded inputs. All 64 finished. Across 28,607 race updates no driver moved backwards. There were 21 pair observations with overlap deeper than 1 cm, peaking near 16 cm during synchronized driving. This was a diagnostic of the isolated model. Recheck full-race behaviour after changing the driving model.

These are discrete contacts tuned for 60 Hz. Long steps can miss objects. Dense piles can retain temporary overlap because correction per step is bounded. The solver uses road coordinates, a height threshold and rigid shells. It approximates contact patches, body flex and the deformation of tyre stacks. Vehicle damage, multibody wheel collisions and full rollover dynamics are outside this model.

## References

- [Glenn Fiedler, Collision Response and Coulomb Friction](https://gafferongames.com/post/collision_response_and_coulomb_friction/) explains contact point velocity, angular response and the tangential impulse limit.
- [Box2D simulation documentation](https://box2d.org/documentation/md_simulation.html) describes contact normals, friction and low-speed restitution thresholds.
- [Erin Catto, Sequential Impulses, GDC 2006](https://box2d.org/files/ErinCatto_SequentialImpulses_GDC2006.pdf) covers propagating contact constraints through interacting bodies.
- [Erin Catto, Solver2D](https://box2d.org/posts/2024/02/solver2d/) discusses iteration limits and separating positional corrections from the velocity solve.
