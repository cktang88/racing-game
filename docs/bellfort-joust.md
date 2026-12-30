# At the lists in Bellfort Vale

Look right as you turn out of the orchard. Two knights lower their lances on a strip of sand behind the roadside rope. The darker horse passes on the near side of the divider. Watch the red rider’s feet leave the stirrups. The knights ride again at the market, just before the Belfry fork.

| Orchard bend · 2,910 m | Market bend · 3,320 m |
| --- | --- |
| [![The knights meet on the right as a yellow car climbs past the orchard](racing/field/joust-drive.webp)](racing/field/joust-drive.webp) | [![The return joust beside the market turn and the approach to the raised Belfry route](racing/field/joust-return.webp)](racing/field/joust-return.webp) |

The two chase views show the car at **2,870 m** and **3,280 m**, travelling at 40 m/s. Both fields sit inside the right-hand exits of S-bends. The judges’ dark canopy makes the pale lance fibres easier to see. Listen for the crack, the crowd and the landing. If a hoofbeat and a strike fall in the same frame, the strike takes priority.

## Take a seat by the rail

After the race choose **Replay** on the results screen. Tap **Trackside** or press **T** to choose **Lance strike** for the orchard or **Return tilt** for the market. Press **R** twice from normal speed to watch at 0.5×. The camera picks up the horses just before contact and follows the red rider to the ground. Switch drivers or drag the timeline to return to the road early.

[![Lance strike highlighted on the replay timeline, with both shields and approaching riders in view](racing/field/rail-replay.webp)](racing/field/rail-replay.webp)

[![Return tilt selected on the timeline at the market field, with the abbey in the background](racing/field/rail-return.webp)](racing/field/rail-return.webp)

Only selecting a joust in replay moves the camera to the rail. During a race you keep steering through the turn in your normal view.

## Close-ups

[Watch the strike and fall from the rail](racing/field/joust.mp4) (5 seconds, silent). This earlier clip shows the choreography at 40% speed. The stills below show the current market field. Follow the broken tips over the divider and the dust kicked up as the rider slides.

| The tips split against the shields | The bay carries on without its rider |
| --- | --- |
| [![Wood fibres fly above the horses and both riders recoil](racing/field/joust-strike.webp)](racing/field/joust-strike.webp) | [![The rider in red falls shoulder first as the blue rider passes behind the rail](racing/field/joust-fall.webp)](racing/field/joust-fall.webp) |

## How it follows your car

Each approach starts a private charge with a 2.87-second run to contact at steady speed. On an upright phone, the knights meet earlier so the fall stays in view as the car turns. At a steady 40 m/s the car reaches these positions when the lances strike.

| Field | Landscape | Portrait at 390 × 844 |
| --- | ---: | ---: |
| Orchard | 2,864.8 m | 2,837.4 m |
| Market | 3,274.8 m | 3,228.0 m |

A faster driver gets an earlier start to the charge. The [cue clock](../client/course-cues.js) makes corrections on the approach, then the fall runs on race time. The [hoofbeats, impact and crowd](../client/joust-sound.js) follow that same clock. A rival driving by on another lap cannot trigger them for you. **Settings → Motion → Reduced** leaves both enclosures in place and skips the charges and their sounds.

The [two fields](../client/tournaments.js) share [one animated pair](../client/joust.js). When you pass the first field or seek in replay, the horses, riders and splinters move together to the active field. Outside the camera’s view, the game skips their animation work. The market crowd follows its own event clock, so a boost into the abbey leaves the bells free to ring.

## What we studied

- [Bentheim tournament footage](https://commons.wikimedia.org/wiki/File:Jousting_Ritterfestspiele_Bentheim_2026.webm) and [riders at the divider](https://commons.wikimedia.org/wiki/File:Lachute_–_joust_at_the_tilt_barrier.jpg) show the separate lanes, level approach and how little time there is to see the hit.
- [The stands at Middelaldercentret](https://commons.wikimedia.org/wiki/File:Jousting_at_Middelaldercentret.JPG) informed the spectator canopy and the separation between the horses and the crowd.
- [First contact](https://commons.wikimedia.org/wiki/File:Knights_jousting,_lance_tips_breaking.jpg), [fragments in the air](https://commons.wikimedia.org/wiki/File:Knights_jousting,_pieces_of_broken_lance_tips_flying.jpg) and [broken shafts](https://commons.wikimedia.org/wiki/File:Broken_lances.jpg) show the long strips of pale wood that peel off a lance. In the game the thicker split sections tumble while the fine fibres fan out near the shield.
- [A horseball fall](https://commons.wikimedia.org/wiki/File:Horseball_fall.jpg) and [Badminton Horse Trials](https://commons.wikimedia.org/wiki/File:Badminton_Horse_Trials,_Gloucestershire_2019_-_geograph.org.uk_-_6145724.jpg) helped with the separation of the rider's hips from the saddle and the forward motion after release. Bellfort's fall is choreographed.
- The [Met's jousting helm](https://commons.wikimedia.org/wiki/File:Helm_for_the_Joust_of_Peace_(Stechhelm)_MET_DP271142.jpg) and [Maximilian I's armour in Vienna](https://commons.wikimedia.org/wiki/File:KHM_Wien_S_III_-_Jousting_armour_of_Maximilian_I,_1490-95,_side.jpg) informed the projecting visor, throat plate and posture. These are later designs than Bellfort's fictional 1380 setting.

The horses use the [englandrpg pony, coats and skeleton](https://github.com/cktang88/englandrpg/tree/2d4a622644ac2e38969aa01e5fb52654dc294978/tools/beasts) and [gait](https://github.com/cktang88/englandrpg/blob/2d4a622644ac2e38969aa01e5fb52654dc294978/src/beasts/gait.rs), adapted under the [MIT licence](../public/vale/LICENSE-englandrpg.txt). The [baker](../scripts/bake-coursers.py) samples a 0.45-second stride at 120 Hz for both levels of detail. The two horses lead with different legs. Dust rises as each hoof lands.

## Repeat the camera check

With Chromium installed, run these from the repository root. Each station is in metres. The [approach test](../test/joust-approach.test.js) drives four styles with three seeds apiece and projects both helmets, both shields and the falling rider into the chase camera.

```sh
TRACK=vale HD=1 SPEED=40 OUT=/tmp/bellfort-drive node scripts/spire-tour.mjs 2870 3280
TRACK=vale HD=1 SPEED=40 TILT_DETAIL=1 OUT=/tmp/bellfort-rail node scripts/spire-tour.mjs 2869 2890 3279 3300
TRACK=vale PORTRAIT=1 SPEED=40 OUT=/tmp/bellfort-phone node scripts/spire-tour.mjs 2838 2867 3228 3257
CIRCUIT=vale npm run test:replay
node --test test/joust*.test.js test/vale-lists.test.js
```
