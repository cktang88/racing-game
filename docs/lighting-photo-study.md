# Light and atmosphere on the six circuits

Compare the [matched chase frames](photo-review.md) at the same distance and camera angle. Follow the changes in shadow colour, the separation of distant ridges from sky and the amount of light that reaches the car under cover.

| Circuit | Photographic study | What to check |
| --- | --- | --- |
| Costa Lido | [Simon's Town road panorama](https://polyhaven.com/a/simons_town_road) and [Atrani across the water](https://commons.wikimedia.org/wiki/File:Atrani_%28Costiera_Amalfitana%2C_23-8-2011%29.jpg) | The coastal panorama already contains haze. At 1,220 m the near shore, distant peaks and cloud layer should retain distinct values. |
| Caldera Run | [Quarry sky](https://polyhaven.com/a/quarry_01_puresky) and [Monument Valley highway](https://commons.wikimedia.org/wiki/File:Forrest_Gump_Point_Monument_Valley_November_2018_002.jpg) | At 1,240 m the clear sky cools the shaded road. Dust and walls facing sunlight keep warmer tones. |
| Nami Crossing | [Minato Mirai in blue](https://commons.wikimedia.org/wiki/File:Minato_Mirai_In_Blue.jpg) and [Kabukichō after dark](https://commons.wikimedia.org/wiki/File:Colorful_neon_street_signs_in_Kabukich%C5%8D%2C_Shinjuku%2C_Tokyo.jpg) | The wet bridge deck at 100 m should have dark intervals between lamp reflections. The brighter sky and signage supply most of the blue. |
| Spire Pass | [Bixby Creek Bridge](https://commons.wikimedia.org/wiki/File:Bixby_Creek_Bridge%2C_California%2C_USA_-_May_2013.jpg) | At 2,480 m check the dark side of each offshore rock beside the sun path. Low-angle haze in the existing sunset makes this view particularly sensitive to additional scattered light. |
| Via Imperia | [Remains of the Via Appia](https://commons.wikimedia.org/wiki/File:RemainsViaAppia.jpg) and [orchard sky](https://polyhaven.com/a/citrus_orchard_puresky) | Keep shade under overhangs and darker foliage beside the bright road. The shadow projection now covers both shoulders along the full lap. |
| Bellfort Vale | [Saint-Denis interior](https://commons.wikimedia.org/wiki/File:SaintDenisInterior.jpg) and [Chartres triforium](https://commons.wikimedia.org/wiki/File:Triforium_Chartres.jpg) | At 3,630 m the side windows and rib ceiling should appear in the car's reflections. The road receives coloured light from windows in the walls. |

The WebGL and WebGPU film passes use the existing depth and sun direction to tint distant scenery. They skip the foreground inside 18 m, the panorama, the night course and the workshop. The old coastal light field missed the outer reaches of both inland circuits. The revised bake shifts and rescales the horizontal projection within the same 1,536 × 640 temporary depth buffer.

## Rebuilding the abbey reflections

Run `CAPTURES=29 node scripts/bake-local-light.mjs vale` and then `TRACK=vale OUT=artifacts/abbey node scripts/spire-tour.mjs 3574 3590 3630 3704 3718`. Inspect the glass and roof as the car crosses each portal. The old 24 uniformly spaced capture points bracketed the entire 132 m interior. Five new captures sample both sides of the doors and the middle of the nave. The runtime interpolates the two adjacent captures into the same 128 KiB cubemap and retains all four roughness levels. The player and rivals still share a single local reflection probe, so a distant rival can reflect the player's surroundings.
