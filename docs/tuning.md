# Wheels and vinyl

## Choose a kit

The garage has **16 wheel designs** including Factory. Each also has a horizontal fan interpretation on Hover. Select **Wheels** or **Fans** and use the **Wheel** camera to compare the face and fasteners. **Rim paint** or **Fan paint** affects only the selected metal. The [racing builds](racing-graphics.md) also use 12 aero choices, four finishes, 28 team wraps plus Stock and 41 separate door graphics plus Factory and None.

**Triad** and **Twinjet** have large open areas. Compare them with the dense lacing of **Wire** and the almost closed face of **Moon disc**. **Snow stage** has fourteen arms, **Gold star** has paired tips and **Clover** has five stamped circular ports. **Crosscut**, **Scythe**, **Bead lock** and **Prism** use different spoke sections and fasteners. Each [casting](../client/car-castings.js) supplies the plan of its matching rotor. Stationary guide vanes remain visible through the wide openings.

## Reading the cars at speed

A player can choose an alloy shape, a wheel colour, a second paint colour, a wrap and a door badge independently of their body, power, finish, aero and chassis. Factory keeps each artist-selected colour. Stock uses the second colour for the narrow centre stripes. Other wraps replace one ink, leaving the rest of the artwork intact. Resetting the tint restores the wrap’s original ink. **Match** also restores the suggested body and wheel colours.

| Kit | Road car | Hover conversion |
| --- | --- | --- |
| Factory | Split pairs specific to the vehicle | Original staggered turbine |
| Monoblock | Five forged arms with flared heels and recessed centres | Five broad, lightly twisted blades |
| Sabre | Seven swept arms with polished leading edges | Seven swept compressor blades |
| Cross lace | Open diamonds, recessed flange, 24 fasteners and a rolled outer lip | Two interlaced rows of vanes |
| Turbofan | Printed centre cover and 18 air channels | Enlarged hub and a dense annular fan |

## Original wheel review

This table records the earlier artwork and five wheel designs. [The current field](racing-graphics.md) uses competition graphics and [separate stickers](../shared/styles.js).

The [wheel reference index](tuning-refs.json) records 22 manufacturer photographs across eight product and motorsport pages. The [game index](modern-refs.json) records the publisher screenshots. These links document the study. The game draws its own geometry, patterns and illustrations.

| Study | Problem at the camera | Revision |
| --- | --- | --- |
| Enkei TS-5, OZ Superturismo GT, The Crew Motorfest 2698940-04 | In the first wheel macro the five arms met the barrel at sharp tips. A bright disc competed with the spokes. | Widened the mounting shoulders and heels, deepened the channel and gave the custom wheels a darker brushed rotor. A separate turned edge catches light at an angle. |
| Enkei92 | The first braid made a star-shaped void near the hub. Its outer ends converged in pairs. | Cross the adjacent arms twice and terminate them at the mounting flange. Keep the brake visible through the open diamonds. |
| Rotiform AeroDisc, OZ Rally Racing | The initial smooth cover had three oversized sectors. | Added a concentric face, a printed tyre-maker legend and a set of radial witness marks. The legend occupies a free section of the existing tyre atlas. |
| Bentley GT3, NFS Unbound 1846380-01, Screamer 2814990-06 | The original patterns relied heavily on long horizontal bands. Small graphics alone disappeared at chase distance. | Add a chequered rear quarter, scalloped waves, contour lines, halftone shards and a circuit pattern. Carry large colour shapes across shoulders and roof. Reserve detailed drawings for the door camera. |
| Door crops on all three bodies | A fresh analytic projection cut through the coarser opponent door. On the reverse side, a directional fish swam towards the tail. | Derive the print from the final door vertices, stand it off by 2 mm, and orient the directional designs towards the nose. Preserve ordinary reading direction for labels. |
| Six-wheel inspection view | Two overlapping arch bands under a short bridge exposed a dark trapezoid and slivers of paint. | Replace both bands and the bridge with one rolled panel per side. Shape the lower edge around the tandem tyres and place the cooling slots along the same profile. |

## Ownership and replication

The server accepts a known scalar wheel key and two six-digit RGB colours or `factory`. Both the authoritative grid and the solo race use the same options. A rejoining client receives the normal grid with the driver's current appearance. The compact per-tick wire format is unchanged. Chassis hard points, contact response, power, engine and grid order are unchanged.

The same folded wheel profile supplies the detailed car and the reduced silhouette. Tints replace only marked vertex ranges, excluding rubber, calipers, rotors and fasteners. Each car owns at most one tinted copy per wheel profile. This allows different front and rear dishes on the drag car and two halves of an exposed trike wheel. The full set of custom body and wheel colours never becomes a texture or model cache key.

Both shaders replace one ink in linear colour space. Each wrap shares a map across colour variants. The two door prints share their own map. Symmetric designs use a 1280 × 512 image mirrored across the roof. This costs about 3.33 MiB per RGBA8 map including mipmaps. Directional type and offset stripes need a 1280 × 1024 sheet, about 6.67 MiB. The two Lido header designs share one 768 × 96 transfer. Releasing a car retains one idle wrap and one idle badge for immediate garage changes and frees older idle maps. An occupied map stays live until the last driver releases it.

The tests cover the garage resources and tyre clearance in `test/custom-cars.test.js`, solo and simulation equivalence in `test/paint.test.js`, and actual lobby, grid and reconnect payloads in `test/network.test.js`. The canvas mock checks mesh and material ownership. Browser captures exercise the real canvas paths, environment lighting and shaders.
