# Hogwarts • The Highlands

An original, unofficial Three.js exploration game with custom geography and architecture. Start beside the Great Lake at dawn. Fly north to the castle, walk in at the great oak doors and up the moving staircases, or visit the western village. There is no quest checklist.

## Run locally

Use Node 22.12 or newer, npm and a WebGL 2 browser with hardware acceleration.

```sh
npm ci
npm run dev
```

Open http://localhost:3000. The first load constructs the terrain, meshes and foliage. All game assets and fonts are local. The world resets on reload. Sound starts on the first click or movement. Press V or use the speaker button to mute it. The mix changes with your environment and time of day.

| Input                              | Action                                                                    |
| ---------------------------------- | ------------------------------------------------------------------------- |
| WASD, Shift                        | Walk, then jog if you keep going. Hold Shift to sprint or boost           |
| Drag, or click then move the mouse | Look around. Escape releases the pointer                                  |
| Arrows                             | Look using the keyboard                                                   |
| F                                  | Take off, or let the broom land itself. Steer or press again to take over |
| Space, C                           | Rise or descend in flight, surface or dive in water                       |
| M                                  | Open the atlas and travel to a named place                                |
| E                                  | Respond to a nearby creature or toggle the Quaffle camera at the pitch    |
| E, R                               | Board or leave the train at Hogsmeade Station, change camera while aboard |
| P                                  | Set time, speed, weather, rendering quality and sensitivity               |
| H, U, V                            | Controls, hide interface, sound                                           |

Touch controls include a movement pad, drag to look, vertical controls and contextual buttons. In flight, tap **Boost** beside the altitude arrows to accelerate while steering. Tap it again to return to normal speed. Landing or travelling switches Boost off. The **Sunken Circle** destination starts underwater. The **Great Lake** destination returns to the opening view.

## New routes

- From **The Great Lake**, walk north until you float. Hold C to dive, point where you want to swim, use Shift for speed and hold Space to surface. Touch players use the down and up buttons. The camera stays behind you above and below the water. The squid passes the southern shore and breaches roughly every 45 seconds along its route.
- Choose **Sunken Circle** to visit the merpeople at a depth of 41 metres. Swim northeast toward the masts of the Durmstrang ship.

- Choose **Whomping Willow** to arrive outside its reach below the viaduct. Watch for a lifting branch and listen for the creak. Sidestep as the branch swings or climb clear on a broom. A hit knocks you back and leaves you in control.
- Visit **Siren’s Rest** in clear weather between 07:00 and 18:30. Three mermaids swim ashore to rest on the rocks. Give them about nine seconds after the weather clears.
- Choose **Hogsmeade** to walk the winding High Street. Pass the square and the Three Owls inn, cross the stream by the stone bridge, take the lanes to Cooper’s Yard, or climb Tower Wynd to the tower house on the hill. The shop windows are worth a look: quills write, a teapot pours itself, books fly and brooms strain to be off. At dusk three sparks leave the inn and light the street lamps one by one, and there is music inside until midnight. Doves feed in the square until you come too close. Stand still near a cat and it may walk over to you.
- At **Hogsmeade Station**, press E to board. Press R once for a seat in the dining car with the students and sweets trolley, then again for a view of the viaduct. The train reaches the southern edge in 78 seconds and returns to the station. Press E to leave early.
- Select **Hogwarts Castle**. Walk up to the owl on the right of the path and use E to open the post. Watch for riders above the lake and other owls swooping past the towers.
- Visit **Unicorn Glades** and answer the forest, or look for the deer track that leaves the clearing to the east. It crosses a ridge to a hidden meadow, the **Unicorn Sanctuary**. Sit still there and the herd may come to you. Follow the main trail north to the Centaur Highlands. At **Aragog’s Hollow**, pluck the web.
- At **Hippogriff Rise**, bow and stay a few steps back. Give the hippogriff a moment to answer and take off.
- At **Quidditch Pitch**, watch the house match from the grass, fly beside the teams, or press E to track the ball. Press E again or Escape to leave that view.

The 117-second spectator match features 14 riders. Each of the eight possessions has two passes and a shot. A seeded simulation varies passing order, target hoop, keeper reaction and dive speed, and the Seeker race. Formations follow authored flight paths. Goals earn 10 points and the Snitch catch earns 150. The camera follows the final pursuit automatically. Run `node check.mjs match` against the development server for the Chromium flight and full-match test.

## Wildlife

Look on the sapling by the pumpkin fence for the Bowtruckle. The Thestrals gather between the unicorn clearing and Crystal Hollow at dusk. Dive at the Sunken Circle to meet the merpeople. The courtyard owl is the perched Meshy model. The distant flying flock uses the original flying models.

The game includes the optimized animals and all three detail levels in public/creatures. Use a modern WebGL 2 browser with DecompressionStream support. To recreate the separate offline viewer, run `node tools/study.mjs`. Run `CREATURE_STUDY=1 node check.mjs` with Vite running to check habitat and audio behavior.

To rebuild the creature exports, put the original remeshed GLBs in a separate folder using the IDs in rigs/sources.json as filenames. Run `python3 tools/creature_rigs.py /path/to/remeshes` with NumPy, SciPy and Pillow installed. Then run `blender -b -t 2 -P tools/editable.py --` using Blender 4.3.2. The original Meshy downloads are unnecessary to run the game.

The unicorn has its own two scripts. Unpack the Blend Swap file, then run `python tools/unicorn_model.py <file>.blend <work folder> mesh` and again with `normal` and `masks`. These need the `bpy` 5.3 module. Then run `python tools/unicorn_rig.py <work folder>`, which paints the coat, builds the skeleton and gaits and writes all three detail levels.

The user-supplied Meshy willow is rigged separately. To regenerate `public/creatures/willow.glb` from the original upload, run `python3 tools/willow_rig.py /path/to/Meshy_AI_Whomping_willow_20261221_texture.glb`. The GLB includes Wind and Slam clips. In game, the tree layers a targeted swing over Wind. Run `node check.mjs 18` against the development server to test a ground hit, broom hit, high pass and sidestep.

### Habitat trees

Run `node tools/import-trees.mjs thestral /path/to/dead-trees/*.glb` on self-contained static Meshy exports. The importer counts triangles across mesh primitives and repeated nodes. It skips models with 60,000 triangles or more. Use `unicorn` or `centaur` to store other trees separately for future habitat work.

The bog trees are private Meshy models supplied by the owner: Elderwood Hollow, Twisted Ancient, Twisted Ash, Bleakwood Sentinel, Majestic Tree, Weathered Sentinel, a slender dead tree and the Triad of Weathered Trunks. Their textures were reduced before import to keep the download small, using the glTF Transform CLI:

```sh
npx @gltf-transform/cli@4 resize tree.glb small.glb --width 2048 --height 2048
npx @gltf-transform/cli@4 jpeg small.glb tree-ready.glb --formats "*" --quality 88
```

The original Bleakwood Sentinel has 490,110 triangles, so the importer skips it. The bundled copy was first reduced to 14,702 with `weld`, then `simplify --ratio 0.03 --error 0.01`. The bark detail comes from its normal map.

The Triad arrived as three untextured trunks in one file. `python3 tools/split_trunks.py triad.glb weathered-sentinel.glb output-folder weathered-trunk` separates them and covers them in bark unrolled from the original Weathered Sentinel. It needs NumPy and Pillow. The slender tree's metallic factor is set to 0 and its patchy white base color is muted to grey-brown.

The models replace every procedural tree in Thestral Bog. They load as the player approaches, and the originals and their collisions stay active until then. Without any imports the bog stays unchanged. `src/world/ThestralGrove.js` controls the result:

- `stands` lists the composed trees around the herd. Elsewhere the models take over the original tree positions, thinned to suit their wider crowns.
- `character` sets how often each model is used, its height and its base tint. New imports work without an entry.
- Each site prefers the model whose nearest twin is furthest away. The tree is then mirrored and turned against that twin.
- `props` and `scatter()` place the fallen logs and stumps, also private Meshy models from the owner. Models marked `fallen` in `character` are laid down as logs. Logs follow the slope and keep clear of trails, trunks and the herd.
- The vertex shader gives each tree its own twist, lean, sway and lopsided crown. Height, width and bark tint also vary.
- `levels` sets the detail distances. Meshoptimizer builds the reduced meshes at load time, and trees hidden by fog or out of view are skipped.

### Bog ground cover

### The Forbidden Forest

The woods are one continuous forest. The glades, bog, highlands and hollow are openings and changes of character within it.

- `src/world/WoodLand.js` holds the forest's shape. Planting, ground, light, mist, sound, place names and the map all read it.
- `src/world/Wildwood.js` plants about 9,000 ancient trees and keeps them clear of paths, water and broken ground.
- `src/world/AncientTrees.js` grows the broad, fir and dead trees. Trees near the camera are full models, and simple stand-ins take over beyond 46 to 88 m, depending on the quality setting.
- `src/world/Thicket.js` grows ferns, litter, fungus, thorns, mist and watching eyes on the floor around the player only.
- `src/blob.js` sculpts smooth shapes from formulas. The wrapped prey uses it.

#### Wildlife and magic plants

- `src/world/Nightlife.js` runs the crows, owls and bats. Crows sit in bare trees or peck on the trails, and take off together when you come close. Owls use the rigged owl, turn their heads to follow you and glide to another bough if you get too near. Bats come out in deep shade and after dusk. Animals settle only behind the player or far off in the mist.
- `src/world/Dragon.js` runs the black dragon in its burnt clearing, off the trails in the middle of the forest. Its walk is made by `gait()` in `tools/menagerie.mjs`. It paces the clearing with folded wings, rests with them spread and turns to face you. It growls when you come close and breathes fire over your head if you stay. `src/world/Lair.js` holds the position, and a thin column of smoke marks it from the air.
- `src/world/SmallGame.js` runs rabbits, which graze near the trails and bolt when you hurry towards them, and monarch butterflies on open ground by day.
- `src/world/Witchflora.js` places moonflowers, crystals and giant mushrooms from a seed, mostly off the path. They glow more at night and as you come closer. It also puts a rune gate where a trail enters the forest, Unicorn Glades, Thestral Bog or the highlands. The runes flare as you walk through.
- The plants and gate in `src/assets/charms` are private Meshy models supplied by the owner: Moonlit Frostbloom, Crystal Mushroom Caverns and Runebound Archway. Their textures were reduced to 1024 px. Meshoptimizer builds lighter copies when they load.

### Aragog's Hollow

The hollow is a wooded pit about 160 m across. The path drops from the rim into permanent dusk under a closed roof of ancient trees.

- `src/world/HollowLand.js` holds the shape of the place and `gloom()`, which says how dark a point is. Light, fog, sky and sound all follow it.
- `src/world/Hollow.js` plants the pit's own trees and makes the silk, wrapped prey, bones, thorns, watching eyes, spiderlings, mist and the dropped lantern. It loads when the player comes within 480 m.
- `src/world/HollowHunters.js` runs two spiders that keep pace behind the player and freeze when seen, and one that lowers itself over the path. None of them attack.

### Animals in flocks

`tools/menagerie.mjs` turns an animated GLB into a `.flock.gz` file with two or three levels of detail, one texture sheet and the bone matrices of every frame. `src/world/Flock.js` draws any number of them from one mesh, each in its own pose. Run `node tools/menagerie.mjs <folder of GLBs> [animal ...]` to rebuild them, with `CHROME_PATH` set if Chromium is not in the usual place.

- `src/world/Geese.js` runs the greylag geese. Gaggles graze the shores of the Great Lake, fly out to the water when crowded and come back later. A skein circles the lake by day.
- `src/world/LakeLife.js` runs the shoals of roach, the sea turtles and the three glowing predators in the deepest water. They come to look at a swimmer, then dart away.

### Unicorn sanctuary

The sanctuary is a sunken meadow about 90 m east of Unicorn Glades, with a spring-fed pool under a bank and a hollow fallen giant that serves as a second way in.

- `src/world/SanctuaryLand.js` holds the plan: hollow, pool, deer track, fallen giant and resting places. It reshapes the terrain when the game loads, so the heightmap files stay as they are.
- `src/world/Sanctuary.js` builds the trees, rocks, giant, spring, plants and light. The model file loads when the player comes within 520 m, and small plants grow only in nearby cells.
- `src/world/SanctuaryHerd.js` runs the five unicorns. They graze, drink, rest and play by time of day and weather, lie down to sleep and gallop when startled. Running or flying low unsettles them. Standing still builds trust, which brings the foal and then the lead mare closer.
- `src/world/SanctuaryLife.js` adds songbirds, butterflies, dragonflies, fireflies, falling leaves and a roosting owl.

To rebuild the models, download the 1k glTF files of the sanctuary models credited under Sources and rights, then run `node tools/build-sanctuary.mjs <models folder> src/assets/sanctuary/sanctuary.glb`.

`src/world/BogFloor.js` plants sedge, reeds, dead bracken, leaf litter, twigs and mushrooms in Thestral Bog. Placement follows the water level, trails, herd and tree trunks. Cells are planted as the player nears them and always grow back the same way. The terrain shader in `src/air.js` blends the leaf litter and mud textures underneath.

## World Asset Lab

Build the lab with `npm ci` and `npm run lab`. Serve `dist-lab/` as a static website or run `python -m http.server 3000 --directory dist-lab` locally. The web build works at a domain root or a subdirectory, including GitHub Pages. Keep the generated folder structure intact. The browser downloads the selected model and any requested distance mesh on demand.

Use a current desktop or mobile browser with WebGL 2. On a narrow screen, tap a category to open the gallery. Tap the inspector button to access editing controls. To check all 49 studies in desktop and mobile Chromium, run `LAB_URL=http://127.0.0.1:3000/ node tools/lab/check-hosted.mjs` while the site is running. The report includes the transferred startup bytes, click-to-render timings, collected JavaScript heap and counts of resident WebGL resources.

**Humans → Student A–D** opens an animated fitting. Students A and C wear skirts by default, B and D wear trousers. Seeds preserve the selected outfit. Choose **Wave wand** or **Hold wand** on the timeline for any of the four students, two professors or two ghosts. The right hand grips the carved wand in those clips. The other clips leave the hands free. Students and both professors have Walk, Idle and Greet clips. The two ghosts have Float, Look around and Bow. Use the timeline to pause and scrub. Export GLB includes the skeleton, fitted clothing, wand and all five clips. Under **Design → Wardrobe**, choose a pleated skirt, trousers or the original base model. Toggle the tie and choose its house colours. The standalone uniforms and tie are under **Wardrobe**, and both professors are under **Humans**. The lab loads the shared wardrobe when you select a student and releases it when you leave the fitting.

**Humans → Quidditch rider** opens the house and position controls in Design. Use **Throw** to compare Chaser passes and shots. The six-second timeline starts in a tucked carry, releases at 2.55 s and receives at 4.47 s. Beaters strike at 2.84 s. Keepers and Seekers lift both hands from riding position and catch at 2.8 s. Set Reach to 1 to hold their hands out while inspecting the grip. The lab and match share runtime animation code in `src/quidditch.js`. The rider and Snitch GLBs contain the weighted skeletons. The procedural motion runs in Three.js. Use **Architecture → Quidditch stadium** for the six hoops and **Props** for the individual balls and bat. The source task IDs, modifications and license records are in `public/quidditch/catalog.json`. The rider includes the private Bludger and CC BY 4.0 bat, Snitch and Quaffle for role previews. Meshy did not supply creator names for the three CC BY assets. Keep private assets in the project owner's environment.

New Meshy imports add **Hogsmeade Cottage**, **Gothic Stone Church**, **Lantern Arch**, and **Lake Rowboat** from your library. They are in Architecture and Props respectively. Each entry lists its Meshy creator, source task, original model name and CC BY 4.0 attribution in Asset record. These are now available in the compact bundled GLBs.

The Meshy collection adds **Props → Clockwork Owl** (34 cm) and **Travel Pack** (64 cm), plus **Creatures → Perched Owl** (38 cm). These are static studies. Choose **Barn owl** for the animated rig. All three models are CC0 1.0 according to Meshy. Their source task IDs and original names are in `tools/lab/meshy/catalog.json`. The browser requests the reduced GLBs on selection. Saved projects reference their IDs and require this edition or later. Use Export GLB for a standalone copy.

- Select a category, then an asset. Use a star to filter favorites. In **Design**, open a section and use **Lock** to keep its current values during generation. An empty section seed follows the master. Try the same master seed on two variations with just the palette locked. Use **Seed grid** to choose a result and **Keep** to name it.
- **Open rig editor** brings up the original creature tools. Return to design for global scale, proportions, materials and the lab collection. The rig editor's own saved looks remain in the rig project. Creature anatomy adjustments affect the animated tracks. The medium and low meshes come from the game and do not include hand-edited weights or duplicated limbs.
- Use **Scene** for light, time, camera, wind and surface settings. The top menus select the habitat and weather. **Pin view** pauses and captures a reference for wipe or side-by-side inspection. Choose **Single** to resume free camera movement. **Capture** downloads a clean PNG of the current view.
- **Inspect** shows estimated memory, geometry, frame time, draw calls, distance and bounds. Change population on human or foliage studies, or select the distance mesh on built-in creatures. Large patches may take longer to export.
- **Import model** reads a local GLB or a glTF with its buffers and images selected together. Use uncompressed GLB for portability. Imported models retain their existing animation clips and expose material slots and available morphs. They do not acquire a procedural skeleton or modular building parts. **Save project** embeds the imported files in the project.
- **Open** accepts both .asset.json and legacy .rig.json projects. Save a project before closing. A built-in asset's last auto-saved edit can also be recovered from **Asset record → Restore local draft** when the browser permits local storage. A GLB is an export of the active asset, excluding the scene. Generated people and foliage export static poses. Imported clips and creature animations are retained.

### Opting designs into the game

For a built-in model, check **Approved** in **Asset record**, then use **Export approved preset**. Put the downloaded `.approved.json` in `src/approved/` and rebuild the game. The game selects from the active design and kept looks by placement or actor index. Remove the preset and rebuild to revert. No approval is required to experiment, save projects or export GLBs.

This bridge supports creature coats, scale and surface values, human colors, build and glasses, cottage finishes and roof styles, and foliage specimens. Placement, building footprints, character schedules and original rig files stay under game control. Imported meshes, tower geometry, custom rig edits and behavior previews require separate integration. Lab habitats are compact test scenes. Weather, lighting and sounds are previews, not a full world simulation.

### Creature Rig lab

Open `Creature-Viewer.html` locally in a desktop browser. Use the joint menu for bones that overlap, or click a marker. Use **Focus** to bring the selected joint to the center. **Skeleton** hides the overlay and handles for a clean preview.

- **Pose** lets you scrub a clip, pause and rotate a joint with the rings or degree fields. Corrections apply throughout one clip or all clips. A clip correction is added after the global correction.
- **Joints** shows the rest pose. Move a pivot with the arrows or metre fields. Enable **Move branch together** to move its descendants too. Select a parent and click **+ Joint** to extend the chain, then assign influence in **Weights**.
- **Copy limb with surface** duplicates the original mesh region weighted to the selected joint and its children, including their animation. Select the top joint of a leg or wing. Move the copy as a branch to place the cut edge inside the body. Check the seam from several angles during playback. The tool doesn't weld the copied surface to the body.
- **Weights** displays the selected joint's influence from dark blue to gold. Drag to paint, Shift to reverse, Alt to orbit. The brush follows connected vertices, normalizes the remaining weights and keeps up to four influences per vertex.
- **Variants** creates individuals from a shared rig. Enter a word or number and click **Generate**, or use the die for a random seed. The same seed on the same creature repeats the starting colors and markings. For example, try barn owl seeds `5` and `10` for Dusk and Frost.

Adjust **Base**, **Accent**, the marking pattern and intensity, then name the individual and click **Keep**. Use a different name to keep another look, or **Update** to replace the one with that name. Select a collection entry to preview it during playback. **Original colors** clears the active appearance while preserving your collection and rig edits. **Restore original** resets the entire creature, including the collection.

Save the project to retain the collection and all manual color adjustments. Each GLB contains just the active look, with color baked into its texture. Export each individual separately. Run `node tools/test-viewer.mjs --variants` to test repeatable seeds, saved looks and exports.

Switching creatures keeps edits in this tab. **Save project** downloads the current creature's changes as a `.rig.json` file. Use **Open project** to resume with the same viewer version. **Save GLB** exports the edited full-detail mesh, skeleton and clips. These downloads leave the game and its distance meshes unchanged. Run `node tools/test-viewer.mjs --edit` to check a project and GLB round trip.

## Build and verify

```sh
npm run build
npm test
```

Serve the generated dist directory from a web root. Tests use the running Vite development server and a local Chromium executable. Set CHROME_PATH if it is installed somewhere other than /usr/bin/chromium. Tests use a development-only manually advanced clock to capture repeatable views, exercise the controls and check collision, travel, swimming, boarding and the hidden passage. Set GAME_URL to override the local server URL. The tests also check the post owl, creature actions, scoring and nonzero Web Audio signals across five habitats. Screenshots go to /tmp. The test uses software WebGL for compatibility and takes longer than normal GPU rendering.

## Scope

This is a playable vertical slice. The hall and library have interiors. Other wings, cottages and shops are exterior models. The simulation uses procedural meshes, schedules and predefined paths with limited interactions. The railway is a short valley shuttle. The landscape has a finite outer boundary. Time advances one in-game minute per second of simulation at the natural setting. The weather follows a daily sequence. Performance and input on physical mobile devices have not been verified.

## Implementation

- The world spans 2,500 m on each axis. North is negative Z. Edit src/world/layout.js and src/refuges.js, then run `node tools/generate_heightmap.js` to regenerate both terrain textures before building.
- src/world/TerrainManager.js decodes terrain and builds the LOD grid. WaterManager.js creates lake and stream surfaces. WorldPopulator.js indexes trees for PlayerController.js. land.js defines destinations and local place names.
- kit.js batches static architecture, vegetation and props. air.js controls daylight, weather, reflections and terrain shading.
- src/player/Student.js loads the player (public/player/student.glb), blends his standing, walking, jogging, sprinting and swimming clips by speed, poses him on the broom and moves his robe as cloth. tools/player.py builds that file from the unrigged wizard model: it adds the skeleton and skin weights and fits the clips to it. src/player/Autopilot.js picks a clear, dry place and lands the broom there. flight.js keeps the camera behind him.
- castle/ builds Hogwarts, inside and out. `Outside.js` is the whole exterior; `EntranceHall.js`, `GreatHall.js`, `Staircases.js`, `Gryffindor.js` and `Library.js` are the rooms, and `Castle.js` decides which of them are drawn. `Classrooms.js` holds the eight classrooms off the staircase, `Undercroft.js` the potions cellar and two common rooms below ground, and `Loft.js` the one at the top of the west tower. `Doorway.js` opens doors and hides the short cuts, `Climb.js` livens up the staircase, `Staff.js` casts the teachers, `Clatter.js` is the resident nuisance, `Served.js` draws the suits of armour and the food, and `FlyingLesson.js` runs on the lawn. `Mason.js` lays stone, `Stone.js` lights it from a small volume baked for each room, and `Frame.js` holds the floors and walls people walk on, one storey above another.
- library.js joins the mirror in the Restricted Section to its twin in the village. castle.js keeps the lamps and gables that smaller buildings share. nature.js and region.js build the world. train.js owns train movement and view changes.
- depths.js animates the underwater ecosystem. life.js controls inhabitants and wildlife. audio.js synthesizes ambient audio.
- encounters.js handles local actions. creatures.js loads rigged wildlife and switches mesh detail, forest.js and wayside.js handle woodland behavior, post.js and skyLife.js handle owl post and student flights, and match.js stages the house match.
- main.js integrates motion, simulation and rendering. hud.js contains the map and game controls.

## Sources and rights

Eight private Meshy remeshes supplied by the owner are listed in rigs/sources.json. The unicorns are adapted from [Unicorn (of Jill Janus)](http://www.blendswap.com/blends/view/72281) by ikkiz, [CC BY 3.0](http://creativecommons.org/licenses/by/3.0/). See [the notice](public/licenses/unicorn.txt) for the changes. The unicorns and the Meshy animals use custom skeletons and animation clips.

Ten more animals come from Sketchfab. Under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/): [Monarch Butterfly (Danaus plexippus) - Animated](https://sketchfab.com/3d-models/monarch-butterfly-danaus-plexippus-animated-9682aebc9f93491b9cf1d0b2f021a87f) by Animal Animator, [Sea Turtle](https://sketchfab.com/3d-models/sea-turtle-23dcb315dea44f5082b020b04710bd31) by Eloi, [Animated Low poly Fish](https://sketchfab.com/3d-models/animated-low-poly-fish-64adc2e5a4be471e8279532b9610c878) by Atlas, [Bat](https://sketchfab.com/3d-models/bat-28af38de4d2c401d809148c7f63a73f9) by matisosanimation, [Alien Fish (animated)](https://sketchfab.com/3d-models/alien-fish-animated-f7f672a642fe4734a889d9482a3d8144) by Jungle Jim, [An Animated Cat](https://sketchfab.com/3d-models/an-animated-cat-aec25699660043a29595f9572149d1e8) by Evil_Katz, [Dove Bird Rigged](https://sketchfab.com/3d-models/dove-bird-rigged-6b91be2a28fb4404a2d57d5ca98bd4dc) by FourthGreen. Under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/), which **does not allow commercial use**: [GOOSE - Realistic 3D Model (DEMO FREE)](https://sketchfab.com/3d-models/goose-realistic-3d-model-demo-free-0f5568c57ed84f02a5cc790ba16f5abc) by WildMesh 3D, [RABBIT - Realistic 3D Model (DEMO FREE)](https://sketchfab.com/3d-models/rabbit-realistic-3d-model-demo-free-d70284ea0d7644988bdcd327c3ffb59a) by WildMesh 3D, [Black Dragon with Idle Animation](https://sketchfab.com/3d-models/black-dragon-with-idle-animation-fb0053a2e59b43868e934c239bf4eb36) by 3DHaupt. See [the notice](public/licenses/animals.txt) for the changes.

Other structures, models, foliage, interface, effects and audio were built for this project. The fictional place names belong to their respective rights holders. This is a fan project with no official affiliation. No game files, film stills or Reddit media are distributed.

New people are made by `tools/cast.py` from a Meshy model in an A-pose and a small file of joint positions in `tools/cast/`. It adds the skeleton, clips and levels of detail, and `src/people.js` dresses each one in house colours. The four students, two teachers, three villagers and two Quidditch players are also the owner's own models. Each villager is dressed in four colours, so that three can fill Hogsmeade. The two players make up both teams in the house match and the students who fly around the castle; `src/player/Rider.js` seats them on their brooms and follows the hands of the rig in `src/quidditch.js`. `tools/tailor.py` first opens each girl's closed robe, lines it and sews a whole pleated skirt under it. `tools/gown.py` opens a floor-length gown, a long skirt or an apron from below, puts legs inside, and can tie up the hair. `tools/face.py` cuts eyelids and lips into the face and adds teeth and a tongue, `tools/eye.py` flattens the owner's eyeball model into the eye picture, and `src/face.js` makes each one blink, look about and talk. The player is the owner's own Meshy wizard student model. His walking, running and swimming come from the [Universal Animation Library by Quaternius](https://quaternius.com/packs/universalanimationlibrary.html), CC0. The witch’s hat is slimmed by `tools/hat.mjs`. The castle ghosts in `src/Ghosts.js` are two more of the owner’s models, drawn as pearly mist.

The castle follows the books: the marble staircase and house hourglasses in the Entrance Hall, four long tables and a bewitched ceiling in the Great Hall, staircases that swing to new landings about every 46 seconds and carry whoever stands on them, the Fat Lady on the seventh floor, a stair to the girls' dormitories that turns into a slide, and a library with a Restricted Section. The moving portraits are painted from the game's own people: `node tools/portraits/sit.mjs <folder>` poses and renders twelve moments of each, and `python3 tools/portraits/paint.py <folder> public/art/castle/portraits` turns them into oils. The masonry uses Medieval Blocks 03, Castle Wall Varriation, Roof Slates 03, Large Floor Tiles 02, Marble 01, Dark Wooden Planks, Wood Table Worn Dark Paneled Wood and Wood Table from Poly Haven (CC0). Clatter, the suits of armour and the three breakfasts are the owner's own Meshy models, slimmed by `tools/furnish.py`, which also gives Clatter his bones and, with `tools/face.py`, his eyelids and mouth.

The castle's furniture (chairs, sofas, desks, benches, bookcases, torches, chandeliers, goblets, cauldrons, bottles, trunks, fireplace, ovens, dummies, crystals, brooms, busts, the headmistress's throne, jugs, four-poster beds, telescopes, doors, hourglasses, lectern, reading stands, apple tree, stove, cages, potted plants, fire bowl, candle stands, crystal balls and cushions), the headmistress and all the professors are Meshy models supplied by the owner. `python3 tools/furnish.py KIND MODEL.glb public/castle/KIND.glb` turns a piece the right way round, sizes it and makes its lighter copies, and `src/castle/Served.js` stands it in a room and lights it by that room. Two of the professors came with their arms held straight out: `tpose` in their `tools/cast/` files lets the arms down before the skeleton goes in.

Six more models from the Meshy Community, all CC0: the werewolf is "Feral Werewolf in Tattered Clothes" by bravedrifter872 (given bones and clips by `tools/werewolf.py`), the sweets trolley "Candy floss cart with lollipop jars" by NightFoundry, the Express's seats "Vintage Train Passenger Bench" by cobaltcanyon (recoloured), the owl cage "Crimson Gothic Birdcage" by CallyDynasty, the luggage "Stacked Vintage Luggage Suitcases" by Caleb Sterling, and the Shack's piano "Rustic Antique Upright Piano" by Soren Rowan. `tools/furnish.py` makes them ready.

The keeper's hut (`src/world/KeepersHut.js`) is furnished with "Hagrid's hut" by Katydid (https://sketchfab.com/Katydid.), under the Sketchfab Standard licence. `tools/hut.py` closes it up with walls, windows, a roof and a chimney. The keeper and his boarhound are the owner's own Meshy models. `tools/cast.py` gave him his bones, face and chores, and `tools/hound.py` gave the dog his bones, movements and brindle coat.

Photographic material is from [Poly Haven under CC0](https://polyhaven.com/license). The sky is [Kloppenheim 06 Pure Sky](https://polyhaven.com/a/kloppenheim_06_puresky). The surface maps use [Castle Brick 01](https://polyhaven.com/a/castle_brick_01), [Castle Wall Slates](https://polyhaven.com/a/castle_wall_slates), [Roof Slates 02](https://polyhaven.com/a/roof_slates_02), [Forest Ground 04](https://polyhaven.com/a/forest_ground_04), [Mossy Cobblestone](https://polyhaven.com/a/mossy_cobblestone), [Rock Face 03](https://polyhaven.com/a/rock_face_03), [Sparse Grass](https://polyhaven.com/a/sparse_grass), [Forest Leaves 03](https://polyhaven.com/a/forest_leaves_03) and [Brown Mud 03](https://polyhaven.com/a/brown_mud_03). Maps have been resized or recompressed. `src/world/GroundCover.js` lays eighteen more across the map by area, with relief from their height maps: [Ganges River Pebbles](https://polyhaven.com/a/ganges_river_pebbles), [Coast Sand 04](https://polyhaven.com/a/coast_sand_04), [Grass Ground](https://polyhaven.com/a/grass_ground), [Aerial Grass Rock](https://polyhaven.com/a/aerial_grass_rock), [Rocky Trail](https://polyhaven.com/a/rocky_trail), [Grass Path 2](https://polyhaven.com/a/grass_path_2), [Rock Ground 02](https://polyhaven.com/a/rock_ground_02), [Mossy Rock](https://polyhaven.com/a/mossy_rock), [Aerial Rocks 02](https://polyhaven.com/a/aerial_rocks_02), [Leaves Forest Ground](https://polyhaven.com/a/leaves_forest_ground), [Forest Leaves 02](https://polyhaven.com/a/forest_leaves_02), [Dry Decay Leaves](https://polyhaven.com/a/dry_decay_leaves), [Brown Mud Leaves 01](https://polyhaven.com/a/brown_mud_leaves_01), [Burned Ground 01](https://polyhaven.com/a/burned_ground_01), [Leaf Scattered Gravel](https://polyhaven.com/a/leaf_scattered_gravel), [Wood Chip Path](https://polyhaven.com/a/wood_chip_path), [Forrest Ground 03](https://polyhaven.com/a/forrest_ground_03) and [Snow 02](https://polyhaven.com/a/snow_02). `tools/ground.py` packs them. The unicorn sanctuary adds the models [Jacaranda Tree](https://polyhaven.com/a/jacaranda_tree), [Fern 02](https://polyhaven.com/a/fern_02), [Shrub Sorrel 01](https://polyhaven.com/a/shrub_sorrel_01), [Rock Moss Set 01](https://polyhaven.com/a/rock_moss_set_01), [Rock Moss Set 02](https://polyhaven.com/a/rock_moss_set_02), [Rock Face 01](https://polyhaven.com/a/rock_face_01) and [Rock Face 02](https://polyhaven.com/a/rock_face_02), simplified and with the tree crown rebuilt from its own fronds, and the textures [Forrest Ground 01](https://polyhaven.com/a/forrest_ground_01), used there, [Bark Willow](https://polyhaven.com/a/bark_willow), used in Aragog's Hollow, and [Jolcham Oak Bark 01](https://polyhaven.com/a/jolcham_oak_bark_01).

Hogsmeade is built from twelve private Meshy models supplied by the owner: five buildings, the arch bridge, parapet, street lantern, shop sign, barrel, table and bench. `src/world/VillageLand.js` plans the streets, plots, stream and terrain, and `src/world/Village.js` sets everything out. `src/world/ShopWindows.js` replaces the boards in the shop model's bay windows with glass and builds the moving displays behind them. `src/world/VillageEvening.js` lights the lamps from the hour, and `src/tavern.js` plays the inn. To pack the models again, run `python3 -I tools/village.py <models folder> <pictures folder>`, then `node tools/village.mjs <models folder> <pictures folder> public/village`. The compressed textures are read by the [Basis Universal](https://github.com/BinomialLLC/basis_universal) transcoder, [Apache 2.0](public/licenses/basis.txt).

The lake uses a Three.js WebGL adaptation of [Abyssal Garden](https://github.com/noniv/abyssal-garden) by Maksymilian Dendura. The animated wave and caustic texture, underwater surface, light integration, kelp motion, schooling paths, gliding rays and hull geometry draw on its WGSL shaders and procedural world. The game uses its own terrain, depth buffer and camera. See [the MIT notice](public/licenses/abyssal-garden.txt).

Three.js, its Reflector and BufferGeometryUtils add-ons and meshoptimizer use the MIT license. Cinzel, Cormorant Garamond and Inter are distributed through Fontsource under the SIL Open Font License. See public/licenses.

## Portable copy

Run `npm run offline` to create Hogwarts.html with code, textures and fonts embedded. Use `npm run smoke` to load its HTML in an offline Chromium page and check that the controls open. To serve the production build instead, run `npm run preview`. For a cloud preview, set PREVIEW_HOST to the hostname assigned to the server.
