# Via Imperia procession

Watch the two lines of soldiers at the Circus entrance. The spears come upright in a ripple. The guards lift the shields off the step, keeping one hand over the curved rim. Farther up the road the senators turn towards the car. Some keep one arm low while others raise a hand in greeting. **Settings → Motion → Reduced** holds the ranks still.

## Marching columns

Two crimson standards rise above 16 legionaries in two staggered files. The men march towards you on the inside of the turn. Look right at **872 m** and **2,774 m**, then left at **3,230 m** and **5,810 m**. The Circus guard still holds its ground.

[![Legionaries carrying two gold sun standards on the rising left bend at 3,208 m](racing/field/rome-march.webp)](racing/field/rome-march.webp)

The [march](../client/procession-march.js) follows the distance your car has travelled. A planted sandal stays on the same paving stone as the knee bends, even on a hill. Rewinding returns the column to the same stride. Reduced motion keeps the soldiers in place.

## From the car

The first four rows show the 640 × 360 chase view at **51, 52, 76 and 92 m**, enlarged 2×. The earlier build is on the left throughout. At 52 m a lone soldier used to appear on the empty step, already 17 pixels tall. At 76 m the old compact build drew five people. All 22 heads now project into the chase view at both levels of detail. At 92 m the count rises from six to 18.

The bottom row is a native-size crop from the same phone profile, looking across the steps at **4,093 m**. The two additional spectators flank the man in brown. The nearest one keeps his elbow bent as he turns.

![Matched phone views of both guard ranks at the Circus and spectators by the temple](racing/field/rome-chase.webp)

## From the road edge

These are 1:1 crops from 1,600 × 900 frames at **106 and 139 m**. The same car, road, sun and race clock drive each pair. The inspection camera sits 5.8 m from the centre line.

![The centurion’s spear and shield grips and a waving spectator’s collar, sleeve and gathered toga](racing/field/rome-portraits.webp)

The [eight Meridian actors](people.md) keep their original head pivots and face textures. The costume fits around the neck as the head turns. The [hand bake](../scripts/bake-roman-hands.mjs) samples the shading on the palms and keeps the fingers aligned with the wrist through detail changes. Only the baked meshes ship with the game.

| Meridian rig | Clip | Pose |
| --- | --- | --- |
| `Female_Adult_09` | `wave` at 1.56 s | Open palm of a spectator |
| `Male_Adult_14` | `knock_door` at 3.55 s | Fist around the spear |
| `Male_Adult_14` | `listen` at 3.61 s | Relaxed fingers over the shield binding or gathered cloth |

Two independent changes shape the toga. The supporting hand travels with the long fold from the shoulder to the opposite hip. The other sleeve gathers as the elbow rises. Skin follows the actor’s complexion even when the wool is dyed. Faces still repeat along the course. Close inspection shows angular fingers and simplified creases, particularly on the compact meshes.

## Costume references

The costumes combine details from several periods. The reference photographs show modern reenactors, surviving armour and sculpture. The links lead to the photographs and credits on Wikimedia Commons. The game uses original costume meshes.

| Source | What to look for |
| --- | --- |
| [Legio III Cyrenaica reenactment](https://commons.wikimedia.org/wiki/File:Wells_0706_054.jpg) | The standing guards rest forearms on their shields at belly height. The bright shoulder plates sit well above the red field. |
| [Three reconstructed scuta](https://commons.wikimedia.org/wiki/File:Scutum_1.jpg) | The red face curves away at the edges. The bright square plate behind the hemispherical boss interrupts the wings. |
| [Legionaries in profile](https://commons.wikimedia.org/wiki/File:Roman_holiday_birthplace_of_rome_roman_soldiers-883133.jpg%21d.jpg) | The row of overlapping shoulders gives the formation depth. Spear angles vary, and cheek guards frame the faces. |
| [Centurion in Boulogne](https://commons.wikimedia.org/wiki/File:Centurion_2_Boulogne_Luc_Viatour.jpg) | The high crest and the way a shield leans away from the bearer make the silhouette easy to pick out. |
| [Marching column with standard bearers](https://commons.wikimedia.org/wiki/File:Roman_soldiers_with_aquilifer_signifer_centurio_70_aC.jpg) | The eye follows the gaps between the leading figures into the tightly spaced ranks. |
| [Segmented armour detail](https://commons.wikimedia.org/wiki/File:Roman_soldier_in_lorica_segmentata_1-cropped.jpg) | Dark gaps under the shoulder plates and leather across the chest break up the highlights on the metal. |
| [Tiberius from Capri, Louvre Ma 1248](https://commons.wikimedia.org/wiki/File:Tiberius_Capri_Louvre_Ma1248.jpg) | The folds sag into several long loops. Their weight gathers at one hip and continues down one side of the body. |
| [François Tomb painting at Vulci](https://commons.wikimedia.org/wiki/File:Contemporary_portrayal_of_a_toga_picta.jpg) | Dark ceremonial cloth and a contrasting border show how the drape can read at a distance. |
| [L’Arringatore](https://commons.wikimedia.org/wiki/File:L%27Arringatore.jpg) | One raised hand leaves open space beside the head. The fold from shoulder to opposite hip follows the gesture. |
| [Reenactors throwing pila](https://commons.wikimedia.org/wiki/File:Pilensalve.jpg) · [Pilum detail](https://commons.wikimedia.org/wiki/File:Pilum.jpg) | Follow the changing angle of the long shaft above each grip. The iron point is narrower than the wooden shaft. |
| [Testudo formation](https://commons.wikimedia.org/wiki/File:Testudo_formation.jpg) | The highlights on the curved shield rims repeat in a tight line. Even a distant gap breaks that rhythm. |
| [Armour fragments beside a reconstruction](https://commons.wikimedia.org/wiki/File:Lorica_segmentata_remains_and_recreation.jpg) | The plates narrow towards the waist. The small brass fittings stand proud of the iron. |
| [Troops crossing a bridge on Trajan’s Column](https://commons.wikimedia.org/wiki/File:007_Conrad_Cichorius%2C_Die_Reliefs_der_Traianss%C3%A4ule%2C_Tafel_VII_%28Ausschnitt_01%29.jpg) | The tops of the helmets and the line of the tunic hems stay readable where the figures overlap. |
| [Togato Barberini](https://commons.wikimedia.org/wiki/File:Togato_Barberini.jpg) | The fabric near the throat pulls to one side and gathers over the left arm. |
| [Togate figure from the Nymphaeum at Olympia](https://commons.wikimedia.org/wiki/File:Statue_of_a_man_in_Toga%2C_probably_Appius_Annius_Gallius%2C_father_of_Regilla%2C_from_the_Nymphaeum_of_Herodes_Atticus_at_Olympia%2C_dating_from_between_149_and_153_AD_%28posthumous%29%2C_Olympia_Archaeological_Museum%2C_Greece_%2814003830641%29.jpg) | One long diagonal fold cuts across the shorter hanging loops. The upper sleeve bunches above the elbow. |
| [Genius wearing a toga, Walters 54.2329](https://commons.wikimedia.org/wiki/File:Roman_-_Genius_Wearing_a_Toga_-_Walters_542329_-_Three_Quarter_Left.jpg) · [Rear view](https://commons.wikimedia.org/wiki/File:Roman_-_Genius_Wearing_a_Toga_-_Walters_542329_-_Back.jpg) | The heavy panel runs over the left shoulder, around the arm and down the side. The right hand moves freely. |
| [Via Labicana Augustus](https://commons.wikimedia.org/wiki/File:August_Labicana_Massimo_Inv56230.jpg) · [Gordian III in Berlin](https://commons.wikimedia.org/wiki/File:Roman_Emperor_Gordian_III%2C_238-242_CE._Marble._Acquired_in_Paris%2C_France%2C_in_1742_CE._Altes_Museum%2C_Berlin.jpg) | Compare the large hanging loop over the thigh with the tighter band across the chest. |

## Rendering cost

Both tiers keep the same people on each step. The compact meshes preserve the shoulder, wrist, shield rim and helmet positions with fewer triangles. Software rendering also skips people outside the camera’s field of view and omits dynamic shadows. Stationary sandals and step blocks reuse their transforms between changes to the visible group.

A half-metre sweep of Via counted active procession meshes before camera culling and extra shadow passes. The comparison below predates the four marching columns. The peaks for draws and triangles can occur at different stations.

| Detail | Peak draws before → after | Peak triangles before → after | Mean triangles per frame before → after |
| --- | ---: | ---: | ---: |
| Compact | 17 → 20 | 42,781 → 35,025 | 1,034 → 2,046 |
| Full | 23 → 25 | 115,407 → 115,232 | 4,681 → 4,176 |

With all four columns, a second sweep at 12,219 positions found the same peaks. The mean rose to 4,154 triangles in compact and 8,773 in full detail because more of the lap now has a procession. The [chase test](../test/procession.test.js) checks that all 16 helmets are in frame at 44 and 24 m on the 640 × 360 approach. At 390 × 844, at least 14 are visible at 44 m and eight at 30 m. Each compact formation stays within 14 draws and 28,000 triangles.

Keeping the distant people visible costs more on the approach. In the 640 × 360 chase at 76 m, the whole frame went from 237,461 to 246,148 submitted triangles. At 92 m the count fell from 246,807 to 236,144. These are SwiftShader submissions. They do not predict phone frame rates.

## Reproduce the comparison

The left column used the procession from `f5c39f3`. To repeat the current pass, use Chromium at the default 40 m/s. The inspection option saves lossless PNG frames. Stations without an inspection lens use the chase camera.

```sh
TRACK=delta HD=1 OUT=/tmp/via-march node scripts/spire-tour.mjs 855 2754 3208 3214 5791
TRACK=delta PORTRAIT=1 OUT=/tmp/via-upright node scripts/spire-tour.mjs 828 2730 3186 3200 5766
TRACK=delta ROME_DETAIL=1 PHONE=1 OUT=/tmp/via-phone node scripts/spire-tour.mjs 51 52 76 92 87 106 124 139 4075 4093 6058
TRACK=delta ROME_DETAIL=1 HD=1 OUT=/tmp/via-desktop node scripts/spire-tour.mjs 51 76 92 87 106 124 131 135 139 4075 4093 6058
node --test test/{procession,roman-civic,roman-hands,course-action,faces,instance-uploads}.test.js
```

To rebuild the hands, use the [Meridian checkout and ImageMagick setup](people.md) from the face bake.

```sh
node scripts/bake-roman-hands.mjs ../meridian-2050/public/people
```

The [early chase crops](racing/field/rome-ranks.jpg) and [first costume study](racing/field/rome-costume.jpg) record the earlier shield height and the placement of the spectators near Augustus.
