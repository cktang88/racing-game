# Road surfaces at chase height

The [photo review](photo-review.md) uses matched frames at 40 m/s. To examine the road, compare the space between the car and each verge first, then look just beyond the roof. The first area shows individual stones. The second reveals repeating patterns and abrupt changes of material.

| Course and station | What to check | Photographic reference |
| --- | --- | --- |
| Costa Lido, 1,220 m | Old fan paving gives way to quay setts just before the ramp. The irregular edge follows the stones instead of forming a straight transverse line across the whole road. | [Cobblestone Floor 09](https://polyhaven.com/a/cobblestone_floor_09), Charlotte Baglioni |
| Caldera Run, 640 and 1,240 m | Dust gathers beside the tyre grooves. On the climb the tarmac should stay cooler than the canyon walls, and the pale slab transition should read as a surface change. | [Gravel Road](https://polyhaven.com/a/gravel_road), Amal Kumar · [Monument Valley highway](https://commons.wikimedia.org/wiki/File:Forrest_Gump_Point_Monument_Valley_November_2018_002.jpg) |
| Nami Crossing, 100, 630 and 1,430 m | The film thins along the tyre paths. The clearest reflections lie below individual lamps, with patches of exposed dark pavement between them. | [A Wet Night, Columbus Circle](https://commons.wikimedia.org/wiki/File:William_A._Fraser_-_A_Wet_Night%2C_Columbus_Circle_-_Google_Art_Project.jpg), William A. Fraser · [Worn Asphalt](https://polyhaven.com/a/worn_asphalt), Amal Kumar |
| Spire Pass, 550 and 2,480 m | Forest paving has a different dust colour from the desert. On the coast, dry asphalt scatters the sunset with a broader highlight than the wet roads in Nami. | [Asphalt 06](https://polyhaven.com/a/asphalt_06), Jan Martens · [Asphalt 07](https://polyhaven.com/a/asphalt_07), Charlotte Baglioni |
| Via Imperia, 1,670 and 3,400 m | Broad grey stones have patches of lighter mineral fines in deep joints. Individual stones stay dark where traffic has worn away the surface dust. | [Via Appia](https://commons.wikimedia.org/wiki/File:RemainsViaAppia.jpg) |
| Bellfort Vale, 945 and 2,540 m | The cobbles and earth both carry wheel paths. Loose earth develops a darker, narrower groove and a shallow ridge of lighter material beside it. | [Cobblestone Large 01](https://polyhaven.com/a/cobblestone_large_01), Rob Tuytel · [Gravel Road](https://polyhaven.com/a/gravel_road), Amal Kumar |

The comparison uses the 1K diffuse plates of the [Poly Haven scans](https://polyhaven.com/license). None of these extra references loads during a race. See [road materials](pavement.md) for the production scans and rebuild commands.

## Cost and limits

The offline baker follows curvature, deposits rubber and calculates the wheel paths separately for each lane and shortcut. The six 320 × 8,192 wear maps total 2,856,170 bytes, an increase of 33,340 bytes across all six circuits. Each race loads its own map. Both renderers reuse the packed occlusion and wear samples for stone sediment and water coverage. The low-detail diffuse path shows baked wear and omits the additional relief.

The worn joins on Lido, Spire and Caldera share one extra indexed mesh per course. For the 800 × 450 WebGL review, Lido at 1,220 m gained one draw and 252 triangles. Caldera at 1,240 m gained one draw and 228 triangles. The joints have no effect on physics. A separate geometry fix keeps Spire’s support beams beneath the track. At 550 m the beam used to cross the full lane at image row 292.

A second review of Nami at 630 m exposed an opaque patch on the left shoulder. Shallower water now reveals the tarmac underneath. Stretching and shearing the wetness mask along the road also breaks up the dark bands across the lane at 1,430 m. That frame went from 95 to 96 draw calls and retained 322,010 triangles.
