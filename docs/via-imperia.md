# Via Imperia scenery

See the [Roman architecture and planting study](racing/tour/delta-sources.md) for photographs used to check shapes and scale. The race is fictional. Buildings, dates, distances and the landscape combine features from different parts of Italy.

| Study | Visible interpretation |
| --- | --- |
| [Roman aqueducts](https://en.wikipedia.org/wiki/Roman_aqueduct) | The double arcade carries the road past the Circus. The central bay widens for the crossing below. Each barrel has a curved soffit and pale voussoirs against a deeper brick spandrel. |
| [Pons Aelius](https://en.wikipedia.org/wiki/Ponte_Sant%27Angelo) | Low stone piers, warm retaining walls, and a narrower crossing with river traffic on the return bank. |
| [Villa of the Mysteries](https://en.wikipedia.org/wiki/Villa_of_the_Mysteries) | Warm limewash, dark openings behind the loggia, terracotta roof ridges and red lower walls. |
| [Appian Way](https://en.wikipedia.org/wiki/Appian_Way) and [stone pines](https://en.wikipedia.org/wiki/Pinus_pinea) | Long trunks, irregular umbrella crowns and interrupted rows of cypress. Trees sit beyond the fork footprint, including the sunken road. |

The course uses the licensed texture scans listed in [the Lido credits](../public/lido/credits.txt). The two crossings, the three shortcuts and the market streets are checked for clearance by the vertical probes in [the course tests](../test/delta.test.js).

## From historical records to the road

[Rome’s account of the Circus Maximus](https://www.turismoroma.it/en/places/circus-maximus) describes an arena about 600 by 140 metres. The lap returns to its sand at 6,010 m and runs beside the spina through the start line. Look across the divider for the counter-straight, turning posts and the four faction colours. The [monument studies](rome-monuments.md) include the raised arm of Augustus, the triumphal arch and the seating.

The [Appia Antica Archaeological Park](https://www.parcoarcheologicoappiaantica.it/en/places/via-appia-antica/) places the original start of the road near the Circus at Porta Capena. The [paving photograph](https://commons.wikimedia.org/wiki/File:Via_appia.jpg) shows how irregular volcanic slabs fit together. The [basalt generator](../scripts/bake-basalt.mjs) builds separate faces, worn edges and recessed joints. The [mosaic generator](../scripts/bake-mosaic.mjs) supplies the patterned borders. For the arena the game uses 384 px derivatives of [Sandy Gravel 02 by Dario Barresi](https://polyhaven.com/a/sandy_gravel_02), [CC0](https://polyhaven.com/license), from the [existing sand set](references.md).

The [Aqueduct Park](https://www.turismoroma.it/en/places/park-aqueducts) preserves the high arches shared by Aqua Claudia and Anio Novus, completed under Claudius in AD 52. We used the stacked channels as inspiration for the high crossing. Driving across the aqueduct and launching from the full-width lip at 2,305 m are inventions. The timber catch deck gives a slow car a way across.
