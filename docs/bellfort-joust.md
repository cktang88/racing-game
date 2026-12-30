# At the lists in Bellfort Vale

Look left as the orchard road bends right. Two pennants mark the ends of a strip of sand. The darker horse passes on the near side of the wooden divider. The riders lower their lances, strike the shields and gallop past one another. Watch the red rider's feet leave the stirrups.

[![A yellow car approaches the tilt and the row of pickups at the bend](racing/field/joust-drive.webp)](racing/field/joust-drive.webp)

The chase view above is at 2,917 m and 40 m/s. The two shots below use a camera at the spectator rail so you can see the split and the fall less than a second apart. The race camera stays with your car. Look for a puff of pale lance fibres against the judges’ dark canopy. Listen for the crack, the crowd and the landing. If a hoofbeat and the strike fall in the same frame, the strike takes priority.

## Take a seat by the rail

After the race choose **Replay** on the results screen. Tap **Trackside** or press **T** until you see **Lance strike**. Press **R** twice from normal speed to watch at 0.5×. The camera picks up the horses just before contact and follows the red rider to the ground. Switch drivers or drag the timeline to return to the road early.

[![Lance strike highlighted on the replay timeline, with both shields and approaching riders in view](racing/field/rail-replay.webp)](racing/field/rail-replay.webp)

At 800 × 450 the two helmets span about 256 pixels at impact from this camera. In two chase recordings at the same resolution they were only 19 to 23 pixels apart. The view changes on an explicit replay selection. You keep steering through the right turn in the race.

## Close-ups

[Watch the strike and fall from the rail](racing/field/joust.mp4) (5 seconds, silent). The clip shows two seconds of the in-game animation at 40% speed. Follow the broken tips over the divider and the dust kicked up as the rider slides.

| The tips split against the shields | The bay carries on without its rider |
| --- | --- |
| [![Wood fibres fly above the horses and both riders recoil](racing/field/joust-strike.webp)](racing/field/joust-strike.webp) | [![The rider in red falls shoulder first as the blue rider passes behind the rail](racing/field/joust-fall.webp)](racing/field/joust-fall.webp) |

## How it follows your car

Your approach starts a private, 2.87-second run to contact. At a steady 40 m/s the tips hit at 2,911.8 m in the wide chase view. On a phone held upright at 390 × 844 the hit comes at 2,892.4 m, so you can see the rider fall before the bend carries the tournament off screen.

A faster driver gets an earlier start to the charge. The [cue clock](../client/course-cues.js) makes corrections on the approach, then the fall runs on race time. The [hoofbeats, impact and crowd](../client/joust-sound.js) follow that same clock. A rival driving by on another lap cannot trigger them for you. **Settings → Motion → Reduced** leaves the enclosure in place and skips the charge and its sounds.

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
TRACK=vale HD=1 SPEED=40 OUT=/tmp/bellfort-drive node scripts/spire-tour.mjs 2917
TRACK=vale HD=1 SPEED=40 TILT_DETAIL=1 OUT=/tmp/bellfort-rail node scripts/spire-tour.mjs 2916 2935
node --test test/joust*.test.js
```
