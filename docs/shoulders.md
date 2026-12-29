# Where the asphalt ends

Costa Lido has six mud banks, Caldera Run has eight stretches of loose sand and Nami Crossing has six areas of standing water. Each has three independent widths between two zero-width ends. Some swell early and fall away, others narrow before a second passable pocket. The largest reaches roughly 7.2 m across the 18 m deck. The outer rail stays put. The change trades some asphalt for a choice of grip on the way through.

The mesh, paint, client prediction and server use the same profile in [surfaces.js](../shared/surfaces.js). All pickup centres stay on the dry side of the new boundary. Jumping clears the surface penalty. A grounded Mudlark can carry speed through and earn an exit burst. Sustained wall contact costs speed even with this power.

## Visual studies

- [Forza Motorsport at night](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2440510/ss_d9f549928c600d752594ba317185ef4bf9cfb0f4.600x338.jpg?t=1747073895) and [grass beside the pack](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2440510/ss_fd78b7798a8bc66f554da67f756d26e13727d3a8.600x338.jpg?t=1747073895) show a kerb tracking the road while the barrier takes its own path. Follow the inner lip with paint.
- [Assetto Corsa EVO village bend](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3058630/95711c7591b2506599388d249798bd50bf9d1475/ss_95711c7591b2506599388d249798bd50bf9d1475.600x338.jpg?t=1797852484) and [road junction](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3058630/c332e79a2ccd54fb0b66d700af6ed761c50d764a/ss_c332e79a2ccd54fb0b66d700af6ed761c50d764a.600x338.jpg?t=1797852484) show grass filling uneven spaces between converging roads. Let one side open up while the other stays tight.
- [Forza Horizon 5 dirt road](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1551360/ss_78e4f63e05d50e59b9966ba8da9a53dbf84fd8f4.600x338.jpg?t=1788546569) and [EA Sports WRC gravel](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1849250/ss_e3b8fa89479dcd2e70bd493eeacb6f4ac58ba0bd.600x338.jpg?t=1779987212) show rough edges and different shades of disturbed ground. Use the course materials and break up the shoulder outline.
- [Yoshi Circuit overhead](https://mario.wiki.gallery/images/4/4f/MKDD_Yoshi_Circuit_Overhead.png) and [Toad Circuit approach](https://mario.wiki.gallery/images/5/5a/ToadCircuitoverview2.png) show how a grassy inside line can give a different approach to a bend. The [Toad Circuit](https://mario.wiki.gallery/images/a/af/Toad_Circuit_Map.png), [Cheep Cheep Beach](https://mario.wiki.gallery/images/8/83/MKDS_Cheep_Cheep_Beach_layout.png) and [Dry Dry Desert](https://mario.wiki.gallery/images/9/98/DryDryDesertMap-MKDD.png) maps show corner spacing only.

## Wall contact

[SuperTuxKart](https://github.com/supertuxkart/stk-code/blob/1.4/src/karts/kart.cpp#L2358-L2399) handles repeated contact and recovery toward the course. [Ring Racers](https://github.com/KartKrewDev/RingRacers/blob/master/src/p_map.c#L4102-L4162) treats immediate repeat bounces separately. Turbolido keeps the initial deflection, then increases drag and cuts boost effectiveness after 0.22 s of grinding. Steering clear releases the extra penalty.

Run `node scripts/rail-check.mjs` to compare two seconds of wall grinding with a clean run. Across the five models the mean cost is 45.0 m under gas and 65.9 m on boost. These are Turbolido measurements.
