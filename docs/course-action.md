# On the approach

[Open the full chase gallery](racing/field/course-action.jpg) · [Real-world references](course-action-references.md) · [Roman costume studies](roman-procession.md) · [Car lighting comparisons](performance.md#car-shadows-at-reduced-resolution)

![Six rows of three chase shots, in circuit order below](racing/field/course-action.jpg)

| Top to bottom | What to watch | Camera stations in metres |
| --- | --- | --- |
| Bellfort Vale | Three stones cross the road in succession. The curtain wall breaks beside the car. Look left on the way out for the next section coming down. | 918, 1098, 1330 |
| Via Imperia | Guards brace at the Circus, senators turn on the hill beside Augustus and water arcs over the aqueduct lip. A flock of starlings wheels around the temple later in the lap. | 76, 1712, 2235 |
| Nami Crossing | Watch for shells over the bridge and the harbour. A curtain of sparks falls onto the wet road at the steelworks. | 83, 1530, 2360 |
| Spire Pass | Falling rock marks the cliff bend. Condors bank over the water and cross the road again at the lighthouse. | 1572, 2410, 3145 |
| Caldera Run | A blast lifts blocks of sandstone. The dark centre breaks up into a trail of dust. Farther up the road steam escapes from the main. | 620, 654, 2013 |
| Costa Lido | Surf clears the breakwater, gulls lift off in front of the car and another swell hits beside the promenade. | 663, 1241, 2510 |

The gallery uses the game renderer at 40 m/s. [Watch the Bellfort breach](racing/field/siege.mp4) in a short silent clip driven with simulated steering and throttle inputs. The initial high-speed recording showed the car passing the wall before impact. The incoming volley now launches earlier for a faster approach. The [cue list](../client/course-cues.js) has 21 triggers across the six circuits, including five separate breakable sections at Bellfort. Each driver sees the action on approach. Race time drives the motion and stereo sound once a sequence starts, so a stone keeps falling if you brake. The scattering debris and pedestrians are scenery. They cannot take a position away from another driver or block the track. Reduced motion keeps the walls and spectators still and silences these effects.

## What changed after the photo review

The first version of Bellfort sent up almost identical dust rings at every hit. The revised wall loses irregular pieces of its upper courses while the base stays in place. Separate bursts of lime dust rise at ground level. At Nami the reviewer found a low golden burst competing with the apex, so it now opens higher. Caldera's distant eruption disappeared behind the cooling towers in the chase view. Two staggered releases on the exposed steam main replaced it. The aqueduct originally used the same spray as the sea wall. Three thinner jets now break up at different heights.

![Spire conifers above the bend and the Bellfort orchard lane](racing/field/foliage.jpg)

The upper crop at 615 m shows [Spire's redwood branches](spire-detail.md#redwoods-at-550-and-615-m). A second tier of saplings breaks up the wall of bare rock. The lower crop at 2,540 m shows the new low scrub in the hollows at Bellfort. Compare the gaps between the [orchard trees](https://commons.wikimedia.org/wiki/File:Orchard3.jpg) and the [Appian Way tree studies](appian-woods.md). The distant canopy still uses cutouts and some crowded silhouettes repeat. [Close views of the Romans](roman-procession.md) show where repeated faces and simple hands remain visible.

## Repeat the checks

Run the following from the repository root with Chromium installed. The first command makes individual frames at fixed distances. The second drives a simulated race with steering and throttle inputs. The third measures a phone-sized eight-car workload.

```sh
TRACK=delta OUT=/tmp/rome node scripts/spire-tour.mjs 76 1712 2235 3990
FRAMES=29 OUT=/tmp/gate node scripts/course-film.mjs vale 988
PHONE=1 STATION=550 FRAMES=14 node scripts/performance.mjs spire
node --test test/{course-action,action-audio,car-sun,flock,harbour-show}.test.js
```

With Chromium 156 and SwiftShader at 749 × 346, the 14-frame runs at Spire 550 m and Bellfort 2,540 m submitted medians of 377,332 and 410,987 triangles respectively. At 86 m in the Circus, a four-frame check with eight cars submitted a median of 405 draws and 468,893 triangles for the entire frame. These are software renderer measurements. They do not predict frame rates on phone hardware. The reduced-detail Roman procession uses at most six batches. A one-metre sweep of Via Imperia peaked at 40,363 procession triangles before additional rendering passes.
