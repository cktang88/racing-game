# Via Imperia procession

Via uses the [eight Meridian actors](people.md) that also appear in the circuit galleries. The head meshes share the same face texture and neck pivots. The nearby and distant versions keep each person's features and facing direction. Guards with helmets use only the portion of their hair that fits under the brow. The costumes, shield decoration and poses are original to this project.

The procession responds to the approaching driver. The figures turn at the hips and neck with their feet planted on the stone steps. Reduced motion holds the ranks still. The lower graphics tier draws half of the figures at shorter range and skips their dynamic shadows. The costumes combine visual cues from several periods of imperial Rome.

Use the chase camera to check whether a driver can distinguish a person carrying a shield from another red course sign. The first detail to check is the space between the helmet and the top edge of the shield. At racing speed the band of armour in that gap matters more than the number of rivets on it.

## Costume references

The soldiers in the photographs are modern reenactors. The sources below link to the images and credits on Wikimedia Commons.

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

## Chase review

At 76 m the soldiers framed the entrance and their spear shadows crossed the road. At 96 m and again at 6,014 m, the raised shields covered nearly every face. The long line of yellow crosses on red distracted from the people carrying them. At 1,730 m the first line of senators cut into the lettering below the statue of Augustus. The backlit figures at 4,081 m showed the repetition most clearly. Eight raised arms and their shadows repeated at the same interval.

A second pass lowered the shields, moved the spectators near Augustus seven metres up the road and varied the angle of the raised arms. These crops from the chase camera at 1,730 m, 4,081 m and 6,014 m are enlarged 2×. The initial version is on the left.

![Augustus inscription, waving spectators and guards with lowered shields in the right column](racing/field/rome-ranks.jpg)

A close view from just inside the track revealed gaps through the shield faces. The mesh joined the vertical strips to the binding instead of the adjacent strip. The fix keeps the strip indices independent of the trim.

These 1:1 crops use a 25° vertical field of view, standing 6 m left of the centre line at 87 m and 131 m. After the third pass the red tunics stay behind the metal plates and the hem moves more closely with the legs. Close inspection still reveals simple hands, repeated faces and a much flatter treatment of cloth than in the sculpture studies.

![Close view of guards in segmented armour and senators in two shades of cloth](racing/field/rome-costume.jpg)

## Reproduce the comparison

```sh
TRACK=delta OUT=/tmp/rome-parade node scripts/spire-tour.mjs 76 96 117 1712 1730 4081 4110 6014 6045
```

Use `HD=1` for 1,600 × 900 frames. Check the near side of the road as the guards step back, then compare the far side a few frames later. The shields should clear the driving line throughout the animation.
