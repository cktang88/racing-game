# Stone pines on Via Imperia

On the left is the chase camera at `36cb483`. The right column shows the same two views after four rounds of changes. The upper pair is at 3,400 m and the lower pair is 40 m farther along. Both use 704 × 320 crops without resampling.

![Two views of the Appian trees and distant ridge, with the earlier versions on the left](racing/field/appian.jpg)

## What the photographs revealed

In [this Appian Way photograph](https://commons.wikimedia.org/wiki/File:Appian_Way.jpg) the nearest pine leans into a broad fork. Only a few heavy branches carry the weight. [The shaded avenue](https://commons.wikimedia.org/wiki/File:Appia_Antica_way.jpg) shows smaller forks rising into dark overlapping sprays. The original game trees had long bare limbs with straight braces between them. Their crotches started at almost the same height.

The first change replaced radial branches with three or four supporting limbs and a fan of smaller shoots. The reviewer could still see matching Y shapes along the road. Lowering one fork per tree and curving each trunk broke up that pattern. A thin spur then cut across a gap like a rung. The third pass rooted the low tufts directly on the bends and replaced the distant sprays that left specks above the canopy. The bark still looks smoother in motion than in the reference. The final pass moved a tree away from the approach to the Cistern sign.

The ridge draws on [Val d’Orcia cypress groups](https://commons.wikimedia.org/wiki/File:I_cipressi_della_Val_D%27Orcia.jpg), a study of windbreak spacing on Italian farmland. A few groups interrupt the crest. Wider clusters follow the folds below. The first version had a pale scalloped edge across the summit. Pulling the taller groups down the slope left open areas between the stands. The ridge shares the existing plant atlas and skips the shadow pass.

## Repeat the checks

Use `TRACK=delta HD=1 OUT=/tmp/avenue node scripts/spire-tour.mjs 3400 3440`. The first crop starts at (140, 0), the second at (0, 0). Use `node --test test/delta.test.js` to check trunk clearance, the ridge triangle budget and sight lines to the middle of each shortcut sign.

With `PHONE=1 STATION=3400 FRAMES=14 node scripts/performance.mjs delta`, the eight-car run held at 308.5 median draws. Median triangles went from 386,152 to 388,986 (+0.73%). Chromium 156 ran SwiftShader at a 749 × 346 drawing buffer. These counts describe the render workload. Physical phone FPS remains unmeasured.
