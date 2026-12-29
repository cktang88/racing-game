# Course review from driving height

The [tour camera](../scripts/spire-tour.mjs) follows one car at 40 m/s on the centre line, using the WebGL chase lens, local paint reflections, sun shadows and final film pass. Each 800 × 450 image starts from a fixed pose. Open a sheet for the labelled frames in lap order. These views test landmark visibility and lighting. They omit the HUD and rivals, and cannot measure frame pacing or the feel of the handling.

The earlier [nine close-ups](close-ups.md), [two rounds of criticism](photo-verdict.md) and [Delta Crown references](delta-detail.md) remain available. The two historical sheets labelled “before” in their filenames use the courses at `531e739`. Delta’s replacement uses a different spline, so the same distance can put the camera in an entirely different corner.

## Spire Pass

[Big Sur reference photographs](racing/tour/spire-sources.md) · [Redwoods, lighthouse and mining equipment](spire-landmarks.md) · [Earlier mountain studies](spire-detail.md)

[![Fifteen chase views before the coastal cut](racing/tour/spire-before.jpg)](racing/tour/spire-before.jpg)

[![Fifteen matching views of the sunset coast and the return on dirt](racing/tour/spire-after.jpg)](racing/tour/spire-after.jpg)

**Spire Pass · B.** The lighthouse at 3,160 m finally gives the second climb its own silhouette. The approach to the western shelf at 2,415 m has a visible horizon beyond the bend. In the first sunset test, clouds stretched straight down into the sea. The tighter transition at the waterline and softer reflections at distance removed that band. At 2,480 m the bright strip across the pavement still makes the dirt patch hard to read.

At 550 m the redwoods give the road a convincing sense of scale. The upper branches look sparse at a distance. At 2,130 m the far stacks lose nearly all their shading in haze. Compare them with the dark headland in the Bixby rim-light photograph. The mine road at 3,900 m reads as red earth, though the towers and steep cliffs still give the course a stylized silhouette.

Across these fifteen frames the renderer submitted 76–142 draws per frame, with the maximum at 50 m. The busiest frame for geometry had 591,658 triangles at 3,410 m. The counts include the car, course, shadows and film. They measure draw complexity, and depend on the camera.

## From Delta Crown to Rome

[Roman architecture and landscape studies](racing/tour/delta-sources.md) · [Structural studies](rome-monuments.md) · [Arena, Augustus and arch close-ups](close-ups.md#via-imperia)

[![The previous tidal course in sixteen chase views](racing/tour/delta-before.jpg)](racing/tour/delta-before.jpg)

[![Via Imperia in fifteen chase views](racing/tour/delta-after.jpg)](racing/tour/delta-after.jpg)

**Via Imperia · B.** At 10 m the obelisk and stands reproduce the long sightline in the Caen model of the Circus Maximus. At 555 m the silhouette of umbrella pines and the wide joints between basalt stones recall the Appian Way. The race course has much cleaner borders and a more uniform road crown. The 1,670 m view gives the raised arm of Augustus a clear silhouette against open sky. At 2,690 m the central arch frames the ramp and leaves the exit visible.

The temple at 2,980 m almost disappears in haze. At 4,040 m the driver sees rows of columns and glare, with little of the porch depth visible in the Maison Carrée photograph. The pale, repeated clumps of foliage around the 1,320 m bend are less convincing than the umbrella pines. At 6,010 m a sharp seam marks the switch to arena sand.

The fifteen views used 176–303 draws per frame. The starting straight at 10 m had the most draws and the summit at 4,040 m the most triangles (564,365). The stand geometry and crowd make the start a good candidate for a separate frame-time test.

## Bellfort Vale

[Siege paintings, trebuchet and Sainte-Chapelle references](racing/tour/vale-sources.md)

[![Bellfort’s siege encampment, castle and abbey at twelve camera stations](racing/tour/vale-after.jpg)](racing/tour/vale-after.jpg)

**Bellfort Vale · B−.** At 670 m the opposing camp colours help separate the two sides of the road. At 770 m the long arm and timber braces are legible against the sky, much like the Castelnaud photograph. The fire above the gate is easiest to see at 831 m. The identical smoke plumes and empty camp stand out in a still image. The market has very little sign of the siege.

At 3,510 m the top of the rose window is already above the frame. The ribbed ceiling and both banks of glass frame the racing line from 3,555 m. The repeated flat colours are much simpler than the illustrated windows at Sainte-Chapelle. At 3,690 m there is a clear sightline past the breakable panel to the left turn at the exit.

The twelve frames used 97–166 draws. The 1,395 m gate exit submitted 660,587 triangles. These snapshots cannot show the timing of the volleys.

## Repeat the review

Run from the repository root with Chromium installed. Set `CHROMIUM` to its executable path if needed. Each command writes individual frames, a contact sheet and the corresponding list of photo sources. The last example selects only the three stations named on the command line.

```sh
OUT=/tmp/pass node scripts/spire-tour.mjs
TRACK=delta OUT=/tmp/rome node scripts/spire-tour.mjs
TRACK=vale OUT=/tmp/bellfort node scripts/spire-tour.mjs 670 770 831 924 1040 1395 3510 3555 3590 3630 3690 3730
OUT=/tmp/coast node scripts/spire-tour.mjs 2415 2480 3160
```
