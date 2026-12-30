# Along the rail

At each of the twelve roadside stands, 12 people gather along the rail and 11 watch from the upper tier. Gaps between groups give supporters room to lift pennants. One pair in each row turns to talk while others follow the approaching camera. If a face appears twice in a stand, the two spectators have different poses. The [seating check](../test/trackside.test.js) covers all 276 places. Each player's device controls where the spectators look. Reduced motion holds both the gestures and the gaze still.

![Spectators in Via Imperia and Bellfort Vale, Spire Pass and Caldera Run, Costa Lido and Nami Crossing](racing/field/gallery-fans.webp)

Each panel shows an 800 × 450 WebGL frame with a 23-degree inspection lens. From the top left, the stands are at 3,418 m on Via Imperia, 43 m in Bellfort Vale, 3,765 m on Spire Pass, 43 m on Caldera Run, 24.5 m on Costa Lido and 35 m before the line at Nami Crossing. The usual chase lens takes in more of the road.

## What to look for

* In [the 2011 Monza crowd](https://commons.wikimedia.org/wiki/File:Tifosi_podio_Monza_2011.jpg), flags project beyond shoulders and groups face different directions. In [the Valencia crowd](https://commons.wikimedia.org/wiki/File:Dani_Pedrosa_2007_Valencia_2.jpg), hands and cameras break the outline of the heads. The line of sight changes between a supporter leaning over the rail and someone watching from the upper tier. The pennants in the game fly away from their holders' faces.
* For Via Imperia, compare the hanging folds on [Tiberius in the Louvre](https://commons.wikimedia.org/wiki/File:Tiberius_Capri_Louvre_Ma1248.jpg) with the sweep of cloth under the raised arm of [L’Arringatore](https://commons.wikimedia.org/wiki/File:L%27Arringatore.jpg). The latter guided the line from the hip to the shoulder clasp. The viewing stand sits on a stone plinth. Ropes and bronze bands secure a striped linen awning.
* Bellfort's woven trim and muted reds and blues draw on [April in the Très Riches Heures](https://commons.wikimedia.org/wiki/File:Les_Tr%C3%A8s_Riches_Heures_du_duc_de_Berry_avril.jpg). Look for the rolled wool cap in [van Eyck’s portrait](https://commons.wikimedia.org/wiki/File:Jan_van_Eyck_-_Portrait_of_a_Man_%28Self_Portrait%3F%29_1433.jpg) and the linen framing the face in [Campin's portrait](https://commons.wikimedia.org/wiki/File:RCampin.jpg). Both styles turn with the wearer's head.
* The [market hall at Lagrasse](https://commons.wikimedia.org/wiki/File:Halle_de_Lagrasse.jpg) and [timber galleries at Carcassonne](https://commons.wikimedia.org/wiki/File:France_carcassonne_hourds.jpg) guided Bellfort's exposed rafters and braces. Spire's rain shelter uses the same joints beneath a shallow corrugated roof.

The linked photographs and artworks are visual references. The [character source and licences](people.md) cover the people and motion clips shipped in the game.

## Rebuilding the audience

With the Meridian checkout alongside the racing game, run the following from the racing repository after `npm ci`. Use ImageMagick 7 with WebP support for the gallery bake. If the faces have changed, run [the head bake](people.md) first so the compact indices match.

```sh
node scripts/bake-gallery.mjs ../meridian-2050/public/people
node --test test/gallery-data.test.js test/trackside.test.js
```

The bake keeps the clothed bodies and hands of eight Meridian adults. It samples nine actions on the two original skeletons. The rail, clapping palms, phones and flag grips have additional elbow and wrist constraints. Preserving the joint weights during mesh reduction keeps bent sleeves from collapsing.

The browser loads one shared mesh file and one garment sheet. On the period courses, the sleeve folds come from the original normal maps and the hands retain their colour texture. The tunics and mantles attach to the pelvis and spine. On all six courses, the head pivots with the matching neck joint.

Each stand submits a single indexed crowd. The foreground bodies use about 1,180 triangles apiece. The upper tier uses about 520. Farther away, the renderer changes the index range to draw simpler bodies and heads. There are eight identities, so faces recur across the stands. At the longest viewing distance the individual clasps, capes and braid disappear.
