# Course review from driving height

The [tour camera](../scripts/spire-tour.mjs) follows one car at 40 m/s on the centre line, using the WebGL chase lens, local paint reflections, sun shadows and final film pass. Each 800 × 450 image starts from a fixed pose. Open a sheet for the labelled frames in lap order. These views test landmark visibility and lighting. They omit the HUD and rivals, and cannot measure frame pacing or the feel of the handling.

The earlier [nine close-ups](close-ups.md), [two rounds of criticism](photo-verdict.md) and [Delta Crown references](delta-detail.md) remain available. The first two sheets below use the courses at `531e739`. Delta’s replacement uses a different spline, so the same distance can put the camera in an entirely different corner.

## Spire Pass

[Big Sur reference photographs](racing/tour/spire-sources.md) · [Redwoods, lighthouse and mining equipment](spire-landmarks.md) · [Earlier mountain studies](spire-detail.md)

[![Fifteen chase views before the coastal cut](racing/tour/spire-before.jpg)](racing/tour/spire-before.jpg)

## From Delta Crown to Rome

[Roman architecture and landscape studies](racing/tour/delta-sources.md)

[![The previous tidal course in sixteen chase views](racing/tour/delta-before.jpg)](racing/tour/delta-before.jpg)

## Repeat the review

Run from the repository root with Chromium installed. Set `CHROMIUM` to its executable path if needed. Each command writes individual frames, a contact sheet and the corresponding list of photo sources. The last example selects only the three stations named on the command line.

```sh
OUT=/tmp/pass node scripts/spire-tour.mjs
TRACK=delta OUT=/tmp/rome node scripts/spire-tour.mjs
OUT=/tmp/coast node scripts/spire-tour.mjs 2415 2480 3160
```
