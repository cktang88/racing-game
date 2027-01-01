# Contact and crash review

## What failed in the first build

Tests against fa25b18 exposed three ways a collision could feel wrong. A faster car could drive into another driver's rear bumper repeatedly, a side swipe could leave both cars steering through each other, and a shallow scrape cost the same as a hard strike. The table tracks velocities in metres per second. Positive lateral speed points right.

| Probe                                                     | Earlier result                 | Contact solver                              |
| --------------------------------------------------------- | ------------------------------ | ------------------------------------------- |
| Rear car at 70, leader at 30, centres 4 m apart           | 66.8 and 30, still overlapping | 46.6 and 53.4, centres 4.86 m apart         |
| Side swipe, centres 1.8 m apart, lateral speeds +8 and −7 | +8 and −7                      | −0.775 and +1.775                           |
| Right rail at 50, outward speed 1.4 or 10                 | Both took a fixed 9% loss      | 49.825 or 46.064 forward, 0 or −2.3 lateral |

The rail row isolates the response from throttle and tyre forces. The side swipe also transfers some forward speed from the faster car to the slower car. An offset strike can rotate both bodies.

## Physics and playability

The Nami hairpin showed why race progress alone cannot determine physical contact. Two cars on its inside line at stations 575 and 579.451 m were only 2.97 m apart along the trailing car's heading. On the outside line the old test triggered while a visible gap remained. [The solver](../shared/contacts.js) now samples both centres, road heights and headings and projects them into a shared frame. Both shortcut thresholds stay solid while either car straddles the split or merge. Two cars on opposite sides of an established divider stay isolated.

All eight models and every chassis use a common 4.86 × 2.30 m footprint with 31 cm rounded corners and equal effective mass. Ramps, hops and opposing jumps use a 1.72 m roof envelope that tapers over the bonnet and boot. A roof catches the descending car at the relative vertical speed of the two bodies. If both are airborne they share that speed. The upper car slides toward the nearer open lane. If the shortcut is fully blocked, it stays supported until the lower cars give it room.

For a nearby pair the solver checks the axes of both rotated shells and their rounded corners. It estimates a common contact point halfway between the centres and includes yaw in closing speed. Opposing normal impulses transfer momentum, with restitution of 0.17 above 1.6 m/s. Tangential friction is limited to 22% of the normal impulse. Yaw inertia and limits on lateral speed and rotation keep glancing hits controllable. A crash never disables steering.

Position correction runs separately. The trailing car can give up part of a tick of travel. On shortcuts its local road scale converts progress into physical metres for the pair and back into progress for the correction. The previous tick and most recent split or merge bound the setback. The solver never pushes the leader forward through a checkpoint. At a rail, any unused lateral correction is passed to the other car when space permits. Up to sixteen passes carry an impact through a pack. At rest, overlapping drivers ease apart sideways. On each crossing tick the server checks the settled position before awarding a lap or a finish.

Rails account for shell yaw and local wall slope. A sustained scrape produces a signed intensity for the renderer. Notification cooldowns suppress repeated impact sounds while the physics continues every tick. Anchored tyre stacks use a curved envelope extending out to the rail, so there is no passable gap behind them. They redirect the car inward and absorb up to 48% of its forward speed on first contact. Loose objects use circle tests against the rotated shell. A square hit costs 5.5% for cones, 24% for barrels or 36% for a barricade. Catching just the outer edge costs less. Rail impacts also account for forward speed, with the extra loss applied once per strike. The server owns their removal and respawn.

## Through the finish line

During a recorded 33 ms finish on Costa Lido, both drivers steered back to the centre after crossing. Within a second the trailing car was passing through the winner. Three of four close finishes showed visible overlap in a camera projection check.

Cars now ease off the rail and keep their lanes through the shot. Two finishers still exchange impulses and separate, with no new score or item events. Their positions use the full race distance to avoid a second collision with a retired driver a lap away. A driver still racing never touches a finisher. The short camera shot at room closure runs the same contact solver on a copy of the field.

The [finish test](../test/finish-shot.test.js) reproduces the close pair on both paths. It checks the result while the second car’s residual boost carries it ahead after the flag. [Contact isolation](../test/contacts.test.js) covers unfinished, lapped and retired cars.

## Verification and limitations

Run `node --test test/contact*.test.js test/roof-contacts.test.js test/prediction.test.js test/race-film.test.js test/chase-camera.test.js`. The tests cover 3,000 seeded impacts, both directions of nine forks, pinned landings, opposing hops, close finishes, a wide chase lens and 20 Hz recordings. [Rendered geometry checks](../test/contacts-world.test.js) cast opposing rays at the actual Nami bumpers and from the moving tyre tread onto the Caldera roof.

In multiplayer, [prediction](../client/prediction.js) preserves a common correction across touching cars. A driver cannot ease independently into another bumper. [Replay](../client/race-film.js) checks intermediate poses between clear recorded frames. Only the display poses move. Timestamps, wins and contact events belong to the original simulation.

Run `node scripts/contact-stress.mjs --full` for 144 eight-car heats, up to 265 seconds per heat. The script checks every pair after each simulation step. It also checks that only a Shiftgate exchange can move a driver backwards. The test uses the shorter of the vertical and horizontal separations for a roof contact.

The first run after changing finish timing caught six frames over 1 cm. At Nami a car that had just crossed was already 20.32 cm inside a finisher on the same frame. A second pass restricted to scored cars removed that gap in coverage. On the same 1,971,030 simulation steps the largest remaining overlap measured 1.08 mm at a three-car squeeze in Caldera. These figures use the handling before the hairpin retune.

The solver assumes the game's fixed 60 Hz step. The shared outline protects steering and collision fairness across liveries and chassis. A wide wheel, mirror or decorative wing can extend beyond it. A completely blocked road can keep a car on top of another. The model has no body deformation or rollover damage.

## References

- [Glenn Fiedler, Collision Response and Coulomb Friction](https://gafferongames.com/post/collision_response_and_coulomb_friction/) explains contact point velocity, angular response and the tangential impulse limit.
- [Box2D simulation documentation](https://box2d.org/documentation/md_simulation.html) describes contact normals, friction and low-speed restitution thresholds.
- [Erin Catto, Sequential Impulses, GDC 2006](https://box2d.org/files/ErinCatto_SequentialImpulses_GDC2006.pdf) covers propagating contact constraints through interacting bodies.
- [Erin Catto, Solver2D](https://box2d.org/posts/2024/02/solver2d/) discusses iteration limits and separating positional corrections from the velocity solve.
