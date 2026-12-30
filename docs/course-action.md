# On the approach

[Earlier chase studies](racing/field/course-action.jpg) · [Real-world references](course-action-references.md) · [Roman costume studies](roman-procession.md) · [Car lighting comparisons](performance.md#car-shadows-at-reduced-resolution)

## Eight passes in 32 seconds

[Watch the driving reel with stereo sound](racing/field/ride.mp4). Each cut lasts four seconds.

| Start | Circuit | Look and listen for |
| --- | --- | --- |
| 0:00 | Costa Lido | Marea 7 lifts off the bay as the car takes the jump. |
| 0:04 | Spire Pass | Butterflies catch the sun between the redwoods. Listen for the change in tyre noise on the forest track. |
| 0:08 | Via Imperia | Water jets frame the launch. The jump reveals the Tiber and both rows of stone arches. |
| 0:12 | Bellfort Vale | The replay camera moves to the rail as the lances meet. Follow the broken shafts and the empty saddle. |
| 0:16 | Costa Lido | A wave clears the wall by the market. The car passes the spray and reaches open sand. |
| 0:20 | Caldera Run | The right flank brushes a wooden ramp. Lava bursts into view as the car crosses the steel span. |
| 0:24 | Spire Pass | Watch the formation sweep across the cables above the Pacific. |
| 0:28 | Nami Crossing | Fireworks light the wet road as the car hits the port jump. |

These are single-car WebGL captures with the HUD hidden. Scripted steering and throttle inputs run the game simulation at 60 Hz. The camera records every other tick, giving 30 frames per second. The engine, tyres and local events use the same inputs and positions for the stereo mix. These clips render offline. To measure performance on your device, drive for a few seconds and check **Pause → Settings → Last drive**.

## Your own pass

Each player gets a separate run through the scenery. If someone reaches a bridge first, the fireworks on their screen leave yours ready to launch. The renderer and sound mixer read the same local clock. A camera cut to a rival cannot pass control of the show to their car. Race positions, collisions and ordinary engine sounds still work as usual. Choose **Settings → Motion → Reduced** to keep the walls and crowd still and silence the scripted events.

The [current chase gallery](../README.md#a-lap-in-pictures) includes highlights from all six circuits. These additional frames show what to look for at the next corner.

| On approach | In the car |
| --- | --- |
| [Spire, 488 m](racing/field/spire-grove.webp) and [2,042 m](racing/field/spire-flight.webp) | Monarchs rise through sunbeams on the redwood trail. Three aircraft cross at the high bridge. Their engines pan with the planes. |
| [Via, 2,226 m](racing/field/imperial-fountain.webp) | Alternating spouts throw water into bowls on the opposite parapet. Sunlight catches a narrow rainbow in the spray from certain angles. |
| [Bellfort, 2,865 and 3,275 m](bellfort-joust.md) | Lances split above the timber divider. The bay passes the judges with an empty saddle. |
| [Bellfort, 3,556 m](racing/field/abbey-flight.webp) | Wind carries chaff from the mill earlier in the lap. At the abbey, watch the three clappers swing as the doves lift. |
| [Nami, 93 m](racing/field/nami-shells.webp) | Two shells bloom on the opening straight. Listen for seven separate reports on the later bridge. |
| [Lido, 651 m](racing/field/lido-crest.webp) | The crest curls, throws spray over the wall and drains in streams. There’s a second break on the return leg. |
| [Lido, 1,253 m](racing/field/lido-marea.webp) | As the car leaves the ramp, Marea 7 banks across the road. Two streams of water break into spray above the boats. |
| [Caldera, 2,001 m](racing/field/caldera-vent.webp) | The two flanged release valves open in succession. The wind carries the jets away from the pipe. |
| [Caldera, 2,541 m](racing/field/caldera-rim.webp) | Watch the steel take on an orange reflection as the first three vents fire. Three more follow along the curve beyond the arch. |

## Find a scene in Replay

After the race, select your car in **Replay**. Tap **Trackside** or press **T** to skip to the approach before the next gold diamond. A diamond records the moment the effect reached you. Changing speed or taking a shortcut can change the time. The ordinary highlights still include passes and impacts at the same corner.

| Circuit | First diamond | Later diamonds |
| --- | --- | --- |
| Costa Lido | Breaking wave | Marea 7 takeoff |
| Caldera Run | Steam release | Rim eruption |
| Spire Pass | Monarch flight | Bridge flypast |
| Bellfort Vale | Wall breach | [Lance strike · Return tilt](bellfort-joust.md) |
| Via Imperia | Aqueduct fountains | Starling flock |
| Nami Crossing | Harbour fireworks | Bridge salute |

When you select a scene, the picture and sound follow the time recorded on your lap. Braking to a stop after the action starts or rotating your phone during playback keeps the moment in sync. Ordinary playback leaves the scripted sound off. Dragging the timeline or changing drivers ends the selection. Other cars have no trackside shortcuts in your replay.

[Replay controls](driving.md#watch-the-pass)

## Earlier camera studies

![Six rows of three chase shots, in circuit order below](racing/field/course-action.jpg)

| Top to bottom | What to watch | Camera stations in metres |
| --- | --- | --- |
| Bellfort Vale | Three stones cross the road in succession. The curtain wall breaks beside the car. Look left on the way out for the next section coming down. | 918, 1098, 1330 |
| Via Imperia | Guards brace at the Circus, senators turn on the hill beside Augustus and water arcs over the aqueduct lip. A flock of starlings wheels around the temple later in the lap. | 76, 1712, 2235 |
| Nami Crossing | Watch for shells over the bridge and the harbour. A curtain of sparks falls onto the wet road at the steelworks. | 83, 1530, 2360 |
| Spire Pass | A seam breaks high on the right at 1,394 m. Four slabs hit the shoulder in sequence before the fork. Condors bank over the water and cross the road again at the lighthouse. | 1334, 1354, 1377, 2410, 3145 |
| Caldera Run | A line of four blasts splits the sandstone shelf on the right. A second shelf gives way on the left beyond Eagle Ridge. Low powder spreads around the falling flakes. Farther up the road steam escapes from the main. | 638, 654, 1260, 1272, 2013 |
| Costa Lido | Surf clears the breakwater, gulls lift off in front of the car and another swell hits beside the promenade. | 663, 1241, 2510 |

The earlier gallery uses the game renderer at 40 m/s. [Watch the updated Bellfort breach](racing/field/siege.mp4) in a four-second run with stereo sound. A scripted driver steers from 952 to 1,162 m through the gate and past the breaking wall. The initial high-speed recording showed the car passing the wall before impact. The incoming volley now launches earlier for a faster approach. The [cue list](../client/course-cues.js) includes five separate breakable sections at Bellfort. Race time drives the motion and stereo sound once a sequence starts, so a stone keeps falling if you brake. The scattering debris and pedestrians are scenery. They cannot take a position away from another driver or block the track.

## What changed after the photo review

The first version of Bellfort sent up almost identical dust rings at every hit. The revised wall loses irregular pieces of its upper courses while the base stays in place. Separate bursts of lime dust rise at ground level. At Nami the reviewer found a low golden burst competing with the apex, so it now opens higher. Caldera's distant eruption disappeared behind the cooling towers in the chase view. Two staggered releases on the exposed steam main replaced it. The aqueduct originally used the same spray as the sea wall. Three thinner jets now break up at different heights.

![Spire conifers above the bend and the Bellfort orchard lane](racing/field/foliage.jpg)

The upper crop at 615 m shows [Spire's redwood branches](spire-detail.md#redwoods-at-550-and-615-m). A second tier of saplings breaks up the wall of bare rock. The lower crop at 2,540 m shows the new low scrub in the hollows at Bellfort. Compare the gaps between the [orchard trees](https://commons.wikimedia.org/wiki/File:Orchard3.jpg) and the [Appian Way tree studies](appian-woods.md). The distant canopy still uses cutouts and some crowded silhouettes repeat. [Close views of the Romans](roman-procession.md) show how the guards grip their shields and how the senators’ sleeves move with their arms.

## Repeat the checks

Run the following from the repository root with Chromium installed. The first command makes individual frames at fixed distances. The second drives a simulated race with steering and throttle inputs. The third measures a phone-sized eight-car workload.

```sh
HD=1 TRACK=spire OUT=/tmp/redwoods node scripts/spire-tour.mjs 488 2034
TRACK=delta OUT=/tmp/rome node scripts/spire-tour.mjs 76 1712 2226 3990
FRAMES=29 OUT=/tmp/gate node scripts/course-film.mjs vale 988
PHONE=1 STATION=550 FRAMES=14 node scripts/performance.mjs spire
node --test test/{course-action,driver-show,action-audio,car-sun,flock,harbour-show}.test.js
```

In an earlier check with Chromium 156 and SwiftShader at 749 × 346, the 14-frame runs at Spire 550 m and Bellfort 2,540 m submitted medians of 377,332 and 410,987 triangles respectively. At 86 m in the Circus, a four-frame check with eight cars submitted a median of 405 draws and 468,893 triangles for the entire frame. These are software renderer measurements. They do not predict frame rates on phone hardware. The [current procession measurements](roman-procession.md#rendering-cost) cover the full cast on both tiers. The compact version peaks at 20 draws and 35,025 triangles before extra passes.
