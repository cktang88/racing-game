# Photographic checks from the chase camera

Start with the dark band across Spire Pass at 550 m, the blue wash on Nami’s wet bridge at 100 m and the tree line to the right of Via Imperia at 3,400 m. Compare each pair at full image size, then again at phone width to check which details remain legible.

## Matched frames

Each strip runs left to right in metres from the start line. The [chase capture script](../scripts/spire-tour.mjs) places the same car on the centre line at 40 m/s. It renders 800 × 450 WebGL frames with shadows and the film pass, then makes smaller labelled copies for these strips. The baseline uses the renderer from `b7c22b2`. The HUD and opponents are absent. The stills can reveal abrupt changes across an image. Frame pacing, steering response and moving reflections need separate checks.

| Circuit | Camera positions in metres | First capture | Revised |
| --- | --- | --- | --- |
| Costa Lido | 110, 635, 1,220 | [Before](racing/light/lido-before.jpg) | [After](racing/light/lido-after.jpg) |
| Caldera Run | 140, 640, 1,240 | [Before](racing/light/caldera-before.jpg) | [After](racing/light/caldera-after.jpg) |
| Nami Crossing | 100, 630, 1,430 | [Before](racing/light/nami-before.jpg) | [After](racing/light/nami-after.jpg) |
| Spire Pass | 550, 2,480, 3,160 | [Before](racing/light/spire-before.jpg) | [After](racing/light/spire-after.jpg) |
| Via Imperia | 95, 1,670, 3,400 | [Before](racing/light/delta-before.jpg) | [After](racing/light/delta-after.jpg) |
| Bellfort Vale | 565, 945, 2,540 | [Before](racing/light/vale-before.jpg) | [After](racing/light/vale-after.jpg) |

To repeat a strip, run `TRACK=spire OUT=/tmp/spire node scripts/spire-tour.mjs 550 2480 3160` from the repository root with dependencies installed. The script expects Chromium at `/usr/bin/chromium` or the path given by `CHROMIUM`. For another course, use the first part of the strip filename as the track ID and pass the three distances in order. The output folder contains the original frames for inspecting details.

## First review

**Costa Lido.** In [Atrani][2] the building faces catch direct light while the recesses and trees stay dark. Across the bay several ridges remain legible through the haze. At 635 m the game’s facades have that distinction, but at 1,220 m the far mountain and sky merge. A straight break between the two road surfaces cuts through the ramp. Check the road immediately above the rear window.

**Caldera Run.** The [highway toward Monument Valley][7] stays cool in shadow even with red sunlight on the mesas. At 1,240 m the road, car glass and sand all pick up a similar warm cast. At 640 m the track loses the fine, uneven ruts and gravel tongues visible on the [Moab road][39]. Check that the shaded route is still distinct from the amber jump markers.

**Nami Crossing.** [Shinjuku at blue hour][21] has a deep blue sky with near-black spaces between signs. At 100 m, the bridge shadow and wet tarmac share a diffuse blue wash. The reflections at 1,430 m follow the lamps convincingly, but the alternating bright and dark bands run across most of the road. Compare the narrow pools of reflected light and broad dark intervals in [Fraser’s wet street photograph][20]. Use that monochrome image to judge shape only.

**Spire Pass.** A crossbeam intersects the running surface at 550 m. Look across row 292 of the full frame, including the mud to the right of the car. Beyond it, the tall trees meet a nearly vertical bank with visible cuts at their bases. On [Avenue of the Giants][23], smaller branches, dark ground cover and fallen leaves hide the exact trunk bases. At 2,480 m, bright streaks spread from the ocean onto the road. Compare the values of sheltered and exposed rock under the [Bixby bridge][15].

**Via Imperia.** At 95 m, look at the pale undersides of the stands beside the obelisk. [Rome’s amphitheatre][25] shows how deep the shade beneath a stone gallery can be in full sun. At 1,670 m a white sponsor flag cuts across the legs of Augustus. At 3,400 m the pale rounded trees on the right sit above nearly uniform grass. [Appian Way paving][17] has dark grey slab faces, irregular light sediment between stones and much deeper shade beside the hedge. The surviving road is a material reference. Its modern state of repair differs from the game’s historical setting.

**Bellfort Vale.** At 565 m the nearest pennant obscures part of the 60 m brake marker. At 945 m the pale masonry from parapet to foundation is noticeably cleaner than the [outer defences of Carcassonne][28]. At 2,540 m the nearest four orchard trees to the right have matching heights, blunt crowns and very little space between their branches. Compare the different trunk angles, open interiors and short shadows in the [orchard photograph][36]. Check the [vaulted return](racing/stone/vault.jpg) separately. The car’s sunlit rear panel conflicts with the shaded road beneath it. [Saint-Denis][31] shows strong window light fading beneath the ribs.

## What changed in the same views

**Costa Lido.** At 1,220 m the cobbles finish in a worn strip beneath the jump. The old hard joint at the beginning of the ramp has softened. The first pass left the far shore pale. After a further adjustment to haze, the shaded cliff faces stand out against the clouds. At 635 m the paving stays visible in shadow under the crosswalk.

**Caldera Run.** The neutral roadway and pale patches at the start of the concrete deck at 1,240 m separate the highway from the surrounding rock. At 640 m, dirt remains warm beside the cyan pad. At 140 m the fixed camera test initially placed the car at road level inside a ramp. For both strips the capture script must account for the same 1.13 m of lift that a driver gets eight metres up the deck.

**Nami Crossing.** At 100 m the bridge deck looks less blue while the cables stay bright. A second pass exposed the asphalt under shallow water on the left at 630 m. At 1,430 m two columns of amber light remain visible to the right of the car. Fewer stripes extend across both columns. In the patch at x 520–638, y 201–291, the standard deviation of average brightness per row dropped from 19.2 to 8.3. The spread across all pixels stayed close to the original, dropping from 32 to 30. The reflections retain their local contrast.

**Spire Pass.** The beam has cleared the road at 550 m. New undergrowth breaks up the line where trunks meet the cut bank. The distant trees still bunch together on the cliff. A first lighting pass at 2,480 m made the shaded face of the smaller sea stack brighter than the water to its left. Reducing the added haze brought back the shaded face and the ridges in the rock. At 3,160 m the lighthouse remains a smooth column against the sky.

**Via Imperia.** At 1,670 m the full figure of Augustus and the inscribed base are visible past the ramp. Compare the road at 3,400 m with the [Appian Way][17]. Pale lines of grit now separate darker stones. Uneven groups of deep green trees give the right hillside more depth. The smooth pale hill to the left and the uniform dirt surface inside the circus at 95 m still look bare.

**Bellfort Vale.** Both digits of the 60 m board are clear on the approach to the ramp. The shadow at 945 m leaves the individual paving stones visible. The castle walls still repeat the same clean stone. Rain stains under the battlements and darker stone near the ground would help. A further pass on the orchard at 2,540 m lowered the crowns beside the wagon and opened a view of the pasture between the forked branches.

The [lighting study](lighting-photo-study.md) and [surface study](surface-photo-study.md) describe the changes behind these frames.

## A second look at the vault

The first lighting pass put the columns into shade. A daylight reflection still crossed the back window. The 24 evenly spaced reflection samples placed the nearest two cameras just outside opposite ends of the vault. Five additional views now cover the entry, interior and exit.

| [Before, 3,630 m](racing/light/vault-before.jpg) | [After, 3,630 m](racing/light/vault-after.jpg) |
| --- | --- |
| ![Sky reflected in the car beneath the vault](racing/light/vault-before.jpg) | ![The car reflects the dim interior and warm windows](racing/light/vault-after.jpg) |

At the same camera pose, mean rear glass brightness fell from 81 to 33 on a 0–255 scale. The roof fell from 161 to 96, with gold still visible along the shoulders. The glass sample covers pixels x 348–436, y 232–280. The roof sample covers x 367–423, y 214–227. Both use the same full-size JPEG coordinates and weights of 0.2126 red, 0.7152 green and 0.0722 blue. These measurements confirm a local change in exposure. They cannot score photographic realism.

## Other photographs consulted

Links open the original source pages with photographer and licence details. These images informed the review and are outside the game download.

| Study | Further views |
| --- | --- |
| Coastal distance and facade shadows | [Amalfi Coast][0] · [Waterfront][1] · [Positano][3] |
| Sandstone and ambient light | [Daylight][4] · [After sunset][5] · [Sunrise][6] |
| Night exposure | [Kabukicho gate][8] · [Street signs][9] · [Street shadows][10] · [Shibuya crossing][11] |
| Highway and forest margins | [Mugu Rock][12] · [Bixby Creek][13] · [Marin County][14] · [Redwood trunks][22] · [Roadside view][24] |
| Roman stone and shadow | [Umbrella pines][16] · [Minturno][18] · [Verge][19] · [Colosseum outer wall][26] · [Arcade][27] |
| French masonry and glass | [Carcassonne bridge][29] · [Saint-Denis interior][30] · [Chartres choir][32] · [Triforium][33] · [Lagrasse][40] |
| Field spacing and dust | [Orchard lane][34] · [Blossom][35] · [Distant fields][37] · [Apple trees][38] · [Gravel][41] |

[0]: https://commons.wikimedia.org/wiki/File:Amalfi_Coast_%28Italy%2C_October_2020%29_-_75_%2850558355441%29.jpg
[1]: https://commons.wikimedia.org/wiki/File:Amalfi_Coast_from_boat.jpg
[2]: https://commons.wikimedia.org/wiki/File:Atrani_%28Costiera_Amalfitana%2C_23-8-2011%29.jpg
[3]: https://commons.wikimedia.org/wiki/File:Positano_Panoramic_view.jpg
[4]: https://commons.wikimedia.org/wiki/File:Monument_Valley%2C_Utah%2C_USA_%2823611451292%29.jpg
[5]: https://commons.wikimedia.org/wiki/File:Mittens_and_Merrick_after_Sunset.jpg
[6]: https://commons.wikimedia.org/wiki/File:Monument_Valley%2C_6AM.jpg
[7]: https://commons.wikimedia.org/wiki/File:Forrest_Gump_Point_Monument_Valley_November_2018_002.jpg
[8]: https://commons.wikimedia.org/wiki/File:Kabukicho_red_gate_and_colorful_neon_street_signs_at_night%2C_Shinjuku%2C_Tokyo%2C_Japan.jpg
[9]: https://commons.wikimedia.org/wiki/File:Colorful_neon_street_signs_in_Kabukich%C5%8D%2C_Shinjuku%2C_Tokyo.jpg
[10]: https://commons.wikimedia.org/wiki/File:%E6%96%B0%E5%AE%BF_%E6%AD%8C%E8%88%9E%E4%BC%8E%E7%94%BA_Shinjuku_Tokyo%2C_Japan_Sigma_35mm_Canon_6D_%2833795009235%29.jpg
[11]: https://commons.wikimedia.org/wiki/File:Early_summer_night_Shibuya.jpg
[12]: https://commons.wikimedia.org/wiki/File:Mugu_Rock_on_California_Route_1.jpg
[13]: https://commons.wikimedia.org/wiki/File:Bixby_Creek_Bridge%2C_California%2C_USA_-_May_2013.jpg
[14]: https://commons.wikimedia.org/wiki/File:California_State_Route_1_in_Marin_County.jpg
[15]: https://commons.wikimedia.org/wiki/File:Bixby_Bridge_%282%29.jpg
[16]: https://commons.wikimedia.org/wiki/File:Appian_Way.jpg
[17]: https://commons.wikimedia.org/wiki/File:RemainsViaAppia.jpg
[18]: https://commons.wikimedia.org/wiki/File:Minturno_Via-Appia.jpg
[19]: https://commons.wikimedia.org/wiki/File:Via_appia.jpg
[20]: https://commons.wikimedia.org/wiki/File:William_A._Fraser_-_A_Wet_Night%2C_Columbus_Circle_-_Google_Art_Project.jpg
[21]: https://commons.wikimedia.org/wiki/File:Buildings_with_colorful_neon_street_signs_at_blue_hour%2C_Shinjuku%2C_Tokyo.jpg
[22]: https://commons.wikimedia.org/wiki/File:CA_254_Avenue_of_the_Giants.jpg
[23]: https://commons.wikimedia.org/wiki/File:Avenue_of_The_Giants_road.jpg
[24]: https://commons.wikimedia.org/wiki/File:Riders_POV_in_Avenue_of_the_Giants%2C_California.jpg
[25]: https://commons.wikimedia.org/wiki/File:Colosseum%2C_Eastern_Interior.jpg
[26]: https://commons.wikimedia.org/wiki/File:Colosseum_exterior%2C_inner_and_outer_wall_AvL.jpg
[27]: https://commons.wikimedia.org/wiki/File:Exterior_of_the_Colosseum_01.JPG
[28]: https://commons.wikimedia.org/wiki/File:Carcasonneouterwall.jpg
[29]: https://commons.wikimedia.org/wiki/File:Carcassonne_Cite.jpg
[30]: https://commons.wikimedia.org/wiki/File:Balisila_of_Saint-Denis%2C_Paris%2C_interior.jpg
[31]: https://commons.wikimedia.org/wiki/File:SaintDenisInterior.jpg
[32]: https://commons.wikimedia.org/wiki/File:Chartres_Cath%C3%A9drale_Notre-Dame_de_Chartres_Innen_Chor_4.jpg
[33]: https://commons.wikimedia.org/wiki/File:Triforium_Chartres.jpg
[34]: https://commons.wikimedia.org/wiki/File:Orchard_Lanes.jpg
[35]: https://commons.wikimedia.org/wiki/File:Streuobstwiesen%2C_Blick_auf_Traufgang_und_Lochenh%C3%B6rnle.jpg
[36]: https://commons.wikimedia.org/wiki/File:Orchard3.jpg
[37]: https://commons.wikimedia.org/wiki/File:Tuebingen_Streuobstwiese.jpg
[38]: https://commons.wikimedia.org/wiki/File:AppleOrchard.jpg
[39]: https://commons.wikimedia.org/wiki/File:Moab_Utah_roadtrip.jpg
[40]: https://commons.wikimedia.org/wiki/File:Lagrasse_overview.jpg
[41]: https://commons.wikimedia.org/wiki/File:Tamsa.JPG
