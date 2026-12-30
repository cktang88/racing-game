# Via Imperia scenery

See the [Roman architecture and planting study](racing/tour/delta-sources.md) for photographs used to check shapes and scale. The race is fictional. Buildings, dates, distances and the landscape combine features from different parts of Italy.

Look for [marching columns](roman-procession.md#marching-columns) on the inside of the bends. The first two are on the right at 872 and 2,774 m. The next two are on the left at 3,230 and 5,810 m.

| Study | Visible interpretation |
| --- | --- |
| [Roman aqueducts](https://en.wikipedia.org/wiki/Roman_aqueduct) | The double arcade carries the road past the Circus. The central bay widens for the crossing below. Each barrel has a curved soffit and pale voussoirs against a deeper brick spandrel. |
| [Pons Aelius](https://en.wikipedia.org/wiki/Ponte_Sant%27Angelo) | Low stone piers, warm retaining walls, and a narrower crossing with river traffic on the return bank. |
| [Villa of the Mysteries](https://en.wikipedia.org/wiki/Villa_of_the_Mysteries) | Warm limewash, dark openings behind the loggia, terracotta roof ridges and red lower walls. |
| [Appian Way](https://en.wikipedia.org/wiki/Appian_Way) and [stone pines](https://en.wikipedia.org/wiki/Pinus_pinea) | Long trunks, irregular umbrella crowns and interrupted rows of cypress. Trees sit beyond the fork footprint, including the sunken road. |

The course uses the licensed texture scans listed in [the Lido credits](../public/lido/credits.txt). The two crossings, the three shortcuts and the market streets are checked for clearance by the vertical probes in [the course tests](../test/delta.test.js).

## Above the Tiber

[![The car clears the jump with open stone arches below the landing road and a lower crossing beyond the bend](racing/field/imperial-arches.webp)](racing/field/imperial-arches.webp)

At 2,324 m the first ten arches come into view on the left. Across the water, nine more carry the return road. Look for the pale rings of stone around each opening, drawn from [Ponte Fabricio](https://commons.wikimedia.org/wiki/File:Ponte_Quattro_Capi.jpg) and [Ponte Sant’Angelo](https://commons.wikimedia.org/wiki/File:Ponte_St._Angelo.jpg). The arch bases stay level even where the road drops three metres between piers. At the far bank the retaining walls reach into the slope.

The [bridge tests](../test/tiber-bridges.test.js) check the support under each vault and both ends of the crossings. The [terrain checks](../test/terraces.test.js) follow the banks through the bend at both detail settings.

## The shop streets

[![The car rounds a corner past awnings and two-storey houses with an aqueduct ahead](racing/field/imperial-shops.webp)](racing/field/imperial-shops.webp)

At 5,941 m look right for the lane of shops under the aqueduct. Across the lap, 127 doorsteps meet the road at different heights. Look for grain measures in 20 courtyards, loaves at 19 bakeries and dyed cloth at 18 merchants’ stalls. There are 166 street characters in 79 groups. They use the [Meridian 2050 actors](people.md) with Roman clothing.

[![Street-level study of two townspeople and a bread counter under an arch with folded wooden shutters](racing/field/imperial-bakery.webp)](racing/field/imperial-bakery.webp)

The bakery at 1,360 m borrows the low counter and stacks of round loaves from the [Pompeian bread fresco](https://commons.wikimedia.org/wiki/File:Sale_bread_MAN_Napoli_Inv9071_n01.jpg). Compare the deep opening at [Ostia’s thermopolium](https://commons.wikimedia.org/wiki/File:Ostia_Antica_-_Caseggiato_del_Termopolio_(5154206528).jpg) with [Trajan’s Market](https://commons.wikimedia.org/wiki/File:Markets_of_Trajan_%E2%80%94_Via_Biberatica_(14673711087).jpg). The folding shutters adapt the narrow wooden panels and crossbands of a surviving [interior partition in Herculaneum](https://commons.wikimedia.org/wiki/File:1982-10-08_partition_door.jpg). Their use on these shopfronts is an artistic choice.

## From historical records to the road

[Rome’s account of the Circus Maximus](https://www.turismoroma.it/en/places/circus-maximus) describes an arena about 600 by 140 metres. The lap returns to its sand at 6,010 m and runs beside the spina through the start line. Look across the divider for the counter-straight, turning posts and the four faction colours. The [monument studies](rome-monuments.md) include the raised arm of Augustus, the triumphal arch and the seating.

The [Appia Antica Archaeological Park](https://www.parcoarcheologicoappiaantica.it/en/places/via-appia-antica/) places the original start of the road near the Circus at Porta Capena. The [paving photograph](https://commons.wikimedia.org/wiki/File:Via_appia.jpg) shows how irregular volcanic slabs fit together. The [basalt generator](../scripts/bake-basalt.mjs) builds separate faces, worn edges and recessed joints. The [mosaic generator](../scripts/bake-mosaic.mjs) supplies the patterned borders. For the arena the game uses 384 px derivatives of [Sandy Gravel 02 by Dario Barresi](https://polyhaven.com/a/sandy_gravel_02), [CC0](https://polyhaven.com/license), from the [existing sand set](references.md).

The [Aqueduct Park](https://www.turismoroma.it/en/places/park-aqueducts) preserves the high arches shared by Aqua Claudia and Anio Novus, completed under Claudius in AD 52. We used the stacked channels as inspiration for the high crossing. Driving across the aqueduct and launching from the full-width lip at 2,305 m are inventions. The timber catch deck gives a slow car a way across.
