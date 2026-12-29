# A closer look at Bellfort, Spire and Via Imperia

Open the [comparison at full size](racing/field/closeups.jpg) to inspect the arch windows, the gaps between fruit trees, and the branch tips against the rock face. Both columns show the same part of a WebGL chase frame at 40 m/s. The left column uses `bc956c6`. The photos linked below are separate visual references. Their source pages identify the photographers and licence terms.

![Matching areas from the gate, orchard, redwood bend and Appian Way](racing/field/closeups.jpg)

## Bellfort Vale

**Gatehouse, 945 and 987 m.** Look directly below the left banner in the first row. The original arched windows frame bright patches of blue, and every course of stone has almost the same colour. In [bmsgator’s photograph of Carcassonne](https://commons.wikimedia.org/wiki/File:Carcasonneouterwall.jpg), the arrow loops and beam sockets remain dark even on a sunlit tower. Dark lines mark the junctions with the curtain wall. Pale blocks interrupt patches of smaller, darker rubble.

The first revision replaced the uniform blocks and darkened the openings. In the second, look for uneven rain marks below the sockets and shade along each projecting support. The pale line around the central arch also catches less light. At 987 m the centre of the second full opening on the right fell from 146 to 19 on a 0–255 brightness scale. This tests whether the bright sky reflection disappeared. The aperture is a shaded recess with a dark back, so the camera cannot see into the tower.

**Orchard, 2,540 to 2,585 m.** Follow the trunk of the nearest fruit tree into its crown. Most of the old crowns hide the fork behind two dark ovals. In [Graham Burnett’s orchard](https://commons.wikimedia.org/wiki/File:Orchard3.jpg) you can trace individual limbs nearly to the tips. Even the dense foliage in [M. Rehemtulla’s photograph](https://commons.wikimedia.org/wiki/File:AppleOrchard.jpg) leaves gaps between the low, uneven branches. The grass brightens beyond the shade of the lowest limbs.

The new forks extend up into uneven leaf clusters. The first revision overexposed the surrounding woods, particularly above the gate. In the 945 m frame the foliage behind the arch rose from 122 to 145 in average brightness. The clear sky above the wall measured 135. The final canopy measures 115, allowing the tower to stand out through the haze. The next pass staggered the height of the lateral shoots. A shallow Y shape remains visible on some adjacent trees.

## Spire Pass

**Redwoods, 550 and 615 m.** The first trees have the outlines of whole upright firs growing high on other trunks. Against the rock face the bottom of each fir ends in a straight line. In [Daderot’s Founders Grove photograph](https://commons.wikimedia.org/wiki/File:Founders_Grove_Loop_Trail_-_Humboldt_Redwoods_State_Park_-_DSC02496.JPG), small lateral branches interrupt the trunks at uneven intervals. The bark in [Adbar’s roadside close-up](https://commons.wikimedia.org/wiki/File:CA_254_Avenue_of_the_Giants.jpg) has wide irregular furrows, grey highlights and isolated warm patches. In [Jason Sturner’s Rockefeller Forest view](https://commons.wikimedia.org/wiki/File:Rockefeller_Forest_Sequoia_sempervirens.jpg), the dark undergrowth overlaps the foot of each trunk.

The first branch change cleared the straight edges at the tops but left small green patches cut off by the cliff. In the second pass the branches varied in pitch and the steep banks got darker. A third change removed the most conspicuous hanging patches. The last pass drew on a [bark scan](../public/spire/redwood-credits.txt). Look for the cool ridges alternating with deep brown furrows on the foreground trunk in the third row. The angled limbs in the fourth row break up the bare rock. A repeated curved branch profile remains visible farther down the bend.

## Via Imperia

**Roadside, 550, 3,400 and 3,440 m.** The old cypress texture stretches into vertical streaks. In [Nicolò Musmeci’s view along the Appia](https://commons.wikimedia.org/wiki/File:Appia_antica_2-7-05_048.jpg), fine branches break through the edges of the narrow crowns, particularly near the tips. [Flavia Verona’s view](https://commons.wikimedia.org/wiki/File:Appia_Antica_way.jpg) shows short exposed trunks, deep shadows on one side of the cypresses and a high canopy on the umbrella pines. See also the branching structure in [Livioandronico2013’s photograph](https://commons.wikimedia.org/wiki/File:Appian_Way.jpg).

The overlapping cypress sprays restore a dark side and a broken tip. At 3,400 m a broad pine crown now rises over the right verge. Following the road another 40 m exposed a defect on the left. In the first revision, long straight branches ended in isolated hanging twigs. The next pass replaced rings of palm bark with [a continuous bark chart](foliage-research.md) and softened the angular joints. The judge then caught a cypress tip projecting through the pine and a bare bank behind it. The last two rows show the shorter cypresses, olive rows on the bank and secondary forks below the pine canopy. Some long limbs still look too straight and evenly spaced.

## Repeating the check

Use [the fixed chase script](../scripts/spire-tour.mjs) from the repository root. Set `HD=1` for 1600 × 900 frames at JPEG quality 0.99. For example, run `HD=1 TRACK=vale OUT=/tmp/vale-review node scripts/spire-tour.mjs 945 987 2540 2585`. Use the same capture script for both revisions and keep the distances in the order below. The left and top coordinates below are pixels measured from the top left. Extract a 708 × 320 rectangle directly from each specified frame before arranging the pairs. No sharpening, recolouring or rescaling is needed.

| TRACK | Distances in metres | Frame and crop origin |
| --- | --- | --- |
| vale | 945 987 2540 2585 | 945 at (294, 0) and 2585 at (871, 60) |
| spire | 550 615 | 550 at (66, 0) and 615 at (407, 0) |
| delta | 3400 3440 | 3400 at (884, 56) and 3440 at (0, 0) |

For the aperture reading, average the original 987 m frame over pixels x 1129–1136 and y 176–200, inclusive. In the 945 m frame, sample the foliage at x 710–764, y 178–219 and the sky at x 430–519, y 50–104. Use 0.2126 red + 0.7152 green + 0.0722 blue on the JPEG channels. This is a local check of the rendering change.

To see past the motion blur, use [the roadside cameras](../scripts/course-detail.mjs) separately. The tree forks and leaf edges stand out in the narrow angle views at 550 m on Via Imperia and 2,579 m in Bellfort. These static checks reveal repetition and placement. A moving run on a phone is still needed to judge shimmer and frame pacing.
