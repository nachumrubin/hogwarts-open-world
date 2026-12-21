# Highlands wildlife collection

Nine animated creatures adapted from the owner's private Meshy models. See sources.json for the exact remeshes used. The two spiders come from separate designs. Each folder of exports uses the same short names as the game.

- **GLB** files include the high detail game mesh, skin, animation clips, UVs and three embedded JPEG texture maps. They open directly in glTF 2 viewers. Units are metres and forward is +Z. Movement clips run in place. The game handles travel and turning.
- **Blender** files open in Blender 4.3.2 or later. Select the armature and open Nonlinear Animation to inspect one action at a time. Unmute the desired track and mute the others. Each file includes three packed texture maps. The editable skeleton and actions are imported from the corresponding animated GLB.
- The original files stay in the owner's Meshy library. The build uses the remeshed surfaces and resized texture maps. The game derives smaller meshes using Blender decimation. Short names are used to keep the build paths stable.

| File | Creature | Main use |
| --- | --- | --- |
| griff | Hippogriff | Bow, flight and landing at Hippogriff Rise |
| owl | Barn owl | Courtyard perch and letter |
| twig | Bowtruckle | Garden and forest |
| night | Thestral | Crystal Hollow approach |
| unicorn | White unicorn | Mare and a smaller foal variant |
| centaur | Centaur | Woodland patrols |
| mer | Merperson | Sunken Circle |
| weaver | Hairy spider | Silkwood Hollow |
| spider | Wood spider | Small spiders around the webs |

These are original custom animation cycles. The owl has folded wings and remains perched. The merperson has an articulated fin chain. The centaur's upper body moves as a unit around the chest, with the supplied hand pose retained. The smaller unicorn uses a scaled rig. The game does not simulate individual feather, hair or cloth strands.
