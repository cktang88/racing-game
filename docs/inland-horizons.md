# Via Imperia and Bellfort Vale horizons

At 2,260 m on Via Imperia, the clouds used to form a symmetrical V over the ramp. Both inland circuits folded a strip of the same seascape back and forth six times. The fold also duplicated a distinctive spike on the horizon.

The two courses now have different mountain ranges. The clouds make one continuous turn above the terrain. The [shared sky capture](lido.md) starts above the coastal town, and each valley fades into its own scene fog.

## Landscape studies

- **Via Imperia.** [Monte Cavo](https://commons.wikimedia.org/wiki/File:Monte_Cavo_Visto_da_castel_gandolfo.jpg) shows the broad top and shallow flanks of a volcanic hill. [The Aniene valley](https://commons.wikimedia.org/wiki/File:Vall%C3%A9e_de_l%27Aniene_et_Monts_Pr%C3%A9nestiens.JPG) shows the change from olive slopes to pale, distant spurs. The first render looked like smooth grey cutouts over the aqueduct. Breaking up the forest canopy and adding sunlit fields brought detail back to the slopes.
- **Bellfort Vale.** [Caudeval](https://commons.wikimedia.org/wiki/File:Caudeval_%282%29.jpg) and [Quillan](https://commons.wikimedia.org/wiki/File:Quillan.jpg) show near hills overlapping in front of a cooler ridge. The rock along [Pic de Bugarach](https://commons.wikimedia.org/wiki/File:Pic_de_Bugarach1.jpg) informed the steeper limestone skyline. The first version looked serrated in every direction. Rounding the narrowest folds and lowering some summits opened more sky behind the mill.

These photographs informed the terrain design. The [offline generator](../scripts/bake-inland-ranges.mjs) produces the mountains from two seeded height fields, sampling at 7 m intervals. It traces terrain shadows toward the same sun as the car and takes two rays per column to resolve the crest. Each course loads a 4,096 × 192 WebP with transparent sky. Its first upload uses a 256 × 12 miniature. The far ridges stay fixed as the car moves. The nearer hills and trees supply parallax.

## Rebuild and review

Run the first two commands with ImageMagick and Chromium installed to regenerate the maps and bundled miniatures. The last three check dimensions and course selection, then capture the aqueduct and mill approaches.

```sh
node scripts/bake-inland-ranges.mjs
node scripts/bake-starters.mjs
node --test test/inland-horizon.test.js test/course-stream.test.js
TRACK=delta OUT=/tmp/rome-sky node scripts/spire-tour.mjs 2205 2260 2980 4040
TRACK=vale OUT=/tmp/vale-sky node scripts/spire-tour.mjs 780 1240 2190 2230 3390
```

The crest at the wrapping edge differed by zero texels in Rome and one texel in Bellfort, measured where opacity first exceeded 50%. In separate 640 × 360 sky renders every 45°, WebGL and WebGPU differed by at most one level per 8-bit channel on SwiftShader.
