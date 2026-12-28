# Nivale E

The Nivale is an electric four-door GT with a long boost reserve. From the chase camera the two red hooks, the black window arch and the blue slots in the diffuser pick it out of a pack. A silver rail runs from the windscreen over both doors and meets a painted wedge at the base of the rear glass.

## Design studies

| View | Source frames | Details to look for |
| --- | --- | --- |
| Nose | Taycan Turbo GT 24-04 and Emeya 26-03 | The corner inlets turn down below the headlights. Two curved running lights occupy separate pockets on each front wing. A strip of body colour follows the bend between the pockets. Four lower projectors sit behind each smoked cover. |
| Doors | SU7 Ultra 25-03 and 25-04, Emeya 26-04 | A hard shoulder catches the light under the four flush handles. The rear doors end just ahead of the wheel openings. The roof peaks over the front seats and slopes down past the rear headrests. The shared 2.815 m wheelbase stays fixed. |
| Wheels | Air Grand Touring 27-00 and rolling chassis 27-03 | Eight two-tone blades sweep out from a recessed hub. Each intake gives a glimpse of the disc behind it. Changing the rim colour leaves a dark lip around each opening. |
| Brake lamps | Taycan Turbo GT 24-05 and Air Sapphire 27-06 | A bank of fourteen faceted reflectors fills the space between the upper and lower guides on each side. The outer ends curl down into the corner vents. A third stop lamp sits on the roof above the rear screen. |
| Rear aero | SU7 Ultra 25-04 and SU7 25-07 | A folded lip sits in a dark recess at the edge of the boot. Sport adds two raised leaves on short hinged supports. The slot between them stays open across the car. These are fixed visual choices with the same handling. |

## Geometry checks

[Body and glass](../client/car-volt.js), [nose](../client/car-volt-face.js), [tail](../client/car-volt-tail.js), [joins](../client/car-volt-rails.js) and [wheels](../client/car-volt-wheels.js) use the same materials as the rest of the [grid](coachwork.md). Traffic retains the split daylight guides, seven brake reflectors per side and the open turbine rims. Close views add individual projector cups, transparent covers and polished rim bevels.

The first daylight guide prototype clipped through the rolled edge of the wing. The mesh now has openings cut into both wings, with painted returns, dark lamp trays and curved covers. The [section tests](../test/nivale-gt.test.js) trace rays through the tray, guide and cover, across the projector rims and along the gaps in the Sport wing. The [mount tests](../test/nivale.test.js) check the support feet on the street car and on the narrower trike.

Run `node --test test/nivale.test.js test/nivale-gt.test.js test/trike-clearance.test.js test/sky-wing.test.js` after changing the surfaces. Refresh both traffic meshes with `node scripts/bake-distance.mjs` and check them with `node --test test/traffic.test.js test/rival-detail.test.js`.

## Source photographs

The frame numbers follow the [reference register](coachwork-refs.json). Each link opens the original Commons file page with author and licence information. The photos were used for visual study. The game builds the body, lettering, rims and lighting from geometry.

### Porsche Taycan

[24-00](https://commons.wikimedia.org/wiki/File:2020_Porsche_Taycan_4S_79kWh_Front.jpg) · [24-01](https://commons.wikimedia.org/wiki/File:2020_Porsche_Taycan_4S_79kWh_Rear.jpg) · [24-02](https://commons.wikimedia.org/wiki/File:Porsche_Experience_%2848776297423%29.jpg) · [24-03](https://commons.wikimedia.org/wiki/File:2024_Porsche_Taycan.jpg) · [24-04](https://commons.wikimedia.org/wiki/File:Porsche_Taycan_Turbo_GT_MYLE_Festival_2025_DSC_9442.jpg) · [24-05](https://commons.wikimedia.org/wiki/File:Porsche_Taycan_Turbo_GT_MYLE_Festival_2025_DSC_9441.jpg) · [24-06](https://commons.wikimedia.org/wiki/File:2024_Porsche_Taycan_GTS_IAA_2025_DSC_1988.jpg) · [24-07](https://commons.wikimedia.org/wiki/File:Porsche_Taycan_Cross_Turismo.jpg) · [24-08](https://commons.wikimedia.org/wiki/File:Porsche_Taycan_Turbo_S_Cross_Turismo_Rear.jpg) · [24-09](https://commons.wikimedia.org/wiki/File:2024_Porsche_Taycan_Sport_Turismo_IMG_9326.jpg) · [24-10](https://commons.wikimedia.org/wiki/File:2024_Porsche_Taycan_Cross_Turismo_IMG_9332.jpg) · [24-11](https://commons.wikimedia.org/wiki/File:Porsche_Taycan_Sport_Turismo_Auto_Zuerich_2023_1X7A1355.jpg) · [24-12](https://commons.wikimedia.org/wiki/File:Porsche_Taycan_Sport_Turismo_GTS_1X7A0416.jpg) · [24-13](https://commons.wikimedia.org/wiki/File:Porsche%2C_Auto_2024%2C_Zurich_%28PANA0858%29.jpg) · [24-14](https://commons.wikimedia.org/wiki/File:Porsche%2C_Auto_2024%2C_Zurich_%28PANA0859%29.jpg)

### Xiaomi SU7

[25-00](https://commons.wikimedia.org/wiki/File:%28CHN-Shanghai%29_Private_Xiaomi_SU7_%E6%B2%AAA7WE106_2024-11-24.jpg) · [25-01](https://commons.wikimedia.org/wiki/File:Xiaomi_SU7_Max_grey_rear_view_%28August_16%2C_2025%29.jpg) · [25-02](https://commons.wikimedia.org/wiki/File:Interior_of_of_Xiaomi_SU7_Max-20240413.jpg) · [25-03](https://commons.wikimedia.org/wiki/File:Xiaomi_SU7_Ultra_0001_China_2025-03-28.jpg) · [25-04](https://commons.wikimedia.org/wiki/File:Xiaomi_SU7_Ultra_0002_China_2025-03-28.jpg) · [25-05](https://commons.wikimedia.org/wiki/File:Xiaomi_SU7_Ultra_prototype_001.jpg) · [25-06](https://commons.wikimedia.org/wiki/File:Xiaomi_SU7_MY2026_IMG01.jpg) · [25-07](https://commons.wikimedia.org/wiki/File:Xiaomi_SU7_MY2026_IMG02.jpg)

### Lotus Emeya

[26-00](https://commons.wikimedia.org/wiki/File:Lotus_Emeya_IMG_4142.jpg) · [26-01](https://commons.wikimedia.org/wiki/File:Lotus_Emeya_IMG_4137.jpg) · [26-02](https://commons.wikimedia.org/wiki/File:Lotus_Emeya_Auto_Zuerich_2024_DSC_6791.jpg) · [26-03](https://commons.wikimedia.org/wiki/File:Lotus_Emeya_001_%28cropped%29.jpg) · [26-04](https://commons.wikimedia.org/wiki/File:Lotus_Emeya_004_%28cropped%29.jpg)

### Lucid Air

[27-00](https://commons.wikimedia.org/wiki/File:2022_Lucid_Air_Grand_Touring_in_Zenith_Red%2C_front_left.jpg) · [27-01](https://commons.wikimedia.org/wiki/File:2023_Lucid_Air_Touring%2C_rear_7.23.23.jpg) · [27-02](https://commons.wikimedia.org/wiki/File:Lucid_Air_IAA_2023_1X7A0513.jpg) · [27-03](https://commons.wikimedia.org/wiki/File:Lucid_Air_Chassis_-_center_and_rear.jpg) · [27-04](https://commons.wikimedia.org/wiki/File:Lucid_Air_Electric_Drive_Unit_and_Battery.jpg) · [27-05](https://commons.wikimedia.org/wiki/File:Lucid_Air_Dream_edition%2C_IAA_Open_Space_2023%2C_Munich_%28P1120054%29_%28cropped%29.jpg) · [27-06](https://commons.wikimedia.org/wiki/File:Lucid_Air_Sapphire%2C_GIMS_2024%2C_Le_Grand-Saconnex_%28GIMS0087-2%29.jpg)
