# Reading the cars in motion

This review covers the original five cars. See [racing families](car-references.md#racing-families) for the drag, touring and endurance bodies and the Formula conversion. Each road body starts from sections measured in metres and accepts the street, Circuit, six-wheel, trike, raised and hover hardware. The [photo register](coachwork-refs.json) lists the source pages and photographs used for the shape studies. The cars, badges and parts in the game are original. The reference images belong to their respective photographers and manufacturers and are separate from the playable files.

## Vespro GT

Look along the door from a low front corner. The front wing dips at the A-pillar, the roof crests ahead of the seats and the rear wheel sits under the widest point. Compare the light along the [993 front wing](https://commons.wikimedia.org/wiki/File:Porsche_911_Turbo_S_%281998%29_in_the_Porsche-Museum_%282009%29_1X7A0365.jpg), the [rear quarters](https://commons.wikimedia.org/wiki/File:1996_Porsche_993_Targa_Tiptronic_in_T%C3%BCrkis_Metallic%2C_rear_right.jpg) and the way the [992 glass](https://commons.wikimedia.org/wiki/File:2019_Porsche_911_Carrera_S_S-A_3.0_Rear.jpg) runs down into the engine lid. In the chase camera the peaks over the rear wheels bracket the engine cover.

The [GT3 RS](https://www.porsche.com/international/models/911/911-gt3-rs/911-gt3-rs/) was particularly useful for checking surface depth.

| View | What to look for | Implementation |
| --- | --- | --- |
| [Low front view](https://a.storyblok.com/f/322327/1497x1053/915892625a/911-gt3-rs-front.png) | The bright area above each headlamp continues along the wheel arch. | A ring of body panels joins the actual fender to each lamp. A single stepped projector and four slim running lights sit behind each curved cover. |
| [Bonnet from above](https://a.storyblok.com/f/322327/1700x1300/dbca0a4fd0/cz23v20ox0040-911-gt3-rs-front.jpg) | The vane and the shadow beneath it move apart as you raise the camera. | Each opening has an upturned carbon air guide, lower cross vanes and a recessed core. |
| [Side elevation](https://a.storyblok.com/f/322327/2622x716/33e9e4883a/911-gt3-rs-side.png) | The roofline reaches the rear wing in one sweep. A flared arch catches a second highlight above each wheel. | A narrow cabin rises above a deep waist. The rear shoulders are 40 cm wider across than the door centres. |
| [Bumper at racing height](https://a.storyblok.com/f/322327/1700x1300/1875d1c17e/cz23v20ox0007-911-gt3-rs-rear.jpg) | The dark part of the bumper gives the tail lamps and the painted deck distinct edges. | The light strip, cooling grille and lower diffuser occupy three different heights. |

The first lamp trial cut across the bottom of both lenses. The next exposed a crease where two painted surfaces crossed. The [finished front skin](../client/car-vespro-front.js) removes the original cells under each opening, uses the perimeter points again and shares normals across the joint. [Ray tests](../test/vespro.test.js) cover both levels of detail, including the ducts, lights, glass, rear seats and connection to the engine cover.

## Brina RS

Follow the crease from the front wing over both door handles. On the way past you can pick out a vent in the wing, its V8 bridge, a projecting sill and a second shoulder over the rear wheel. The view from behind shows why the roofline stays high. Two vanes sit over the glass on separate struts with daylight under both, and a red stop lamp spans the middle.

The [Audi and ABT study sheet](brina-refs.md) pairs the reference angles with details to check on the [body](../client/car-estate.js), [roof](../client/car-estate-aero.js) and [tail](../client/car-estate-tail.js). [Geometry tests](../test/brina.test.js) check the spoiler slots, rolled exhaust tips and wheel hardware.

## Sirena R

The long bonnet and short rear deck put the cabin behind the front half of the car. A polished edge runs out of the vent behind the front wheel and along the door. The same line rises over each rear wheel before turning into the tail light. A clear band above the diffuser separates the pipes into pairs.

The [Aston Martin study sheet](sirena-gt.md) shows the Vantage, One-77, Vanquish and Valour angles used to judge the grille, glass and stance. The [projector tests](../test/sirena-gt.test.js) measure the space under the lamp covers.

## Falco S

Trace the polished rail from the windscreen along the roof edge, around the intake and back under the door. It wraps a much smaller side window than the Brina's. From above, two clear panels reveal the five cylinders on each bank between the louvres.

The [Tourbillon side elevation](https://bugatti-newsroom.imgix.net/c735f176dc1c4b68b45fe8fc969bb1fb/BUGATTI-World-Premiere-Presskit-Images-05.jpg) shows how the bright part of a two-tone body can end well ahead of the rear wheel. Compare the length of its side window with the [Chiron Sport](https://bugatti-newsroom.imgix.net/f7d6e4c7d5ba46ffabb73f1fe07ecafb/03_chiron-sport_legendes-du-ciel.jpg) and the path of the highlight in the [front three-quarter view](https://bugatti-newsroom.imgix.net/8a123aa409bf4d3885d54f3ebdbb98a8/BUGATTI-World-Premiere-Presskit-Images-01-1.jpg). The Falco takes the curve lower into the sill, with a row of vertical blades and a V10 behind a fixed quarter panel. [Section tests](../test/pursuit.test.js) trace rays through both windows and along the intake on both body meshes. They also check that the [rear fenders carry the team colours](racing-graphics.md#from-the-chase-camera) and the lower quarters stay dark.

## Nivale E

A low beltline runs through four flush handles on the electric saloon. Look through the two banks of curved front lights for four small projectors on each side. Eight swept blades sit in each wheel. The small boot lip follows the slope of the rear glass, with separate raised flaps on the Sport build.

The [Nivale study sheet](nivale-gt.md) pairs the reference angles from Xiaomi, Porsche, Lotus and Lucid with the parts they informed. The [light tests](../test/nivale-gt.test.js) check the clearance of each row of optics and the way the brake lights fit into the rear quarters.
