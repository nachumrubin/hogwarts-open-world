# Hogwarts • The Highlands

**Wander through the wizarding world, right in your browser.**

### [▶ Play it here](https://nachumrubin.github.io/hogwarts-open-world/)

No download and no account. It runs on a computer or a phone.

![Hogwarts castle](docs/images/castle.jpg)

## A dream of mine

I have always dreamed of a Harry Potter open world. Not one with missions, levels or a list of things to do. Just the place itself, there to be explored.

I wanted to know what it would *feel* like to push open the oak doors and look up at the ceiling of the Great Hall. To get lost on a staircase that moves. To walk down Hogsmeade's High Street as the lamps come on, or to stand in the Forbidden Forest and wish I hadn't.

So that is what this is. Nobody tells you where to go. Pick a direction and see what is there.

## Places to visit

| | |
| --- | --- |
| **Hogwarts** | The Great Hall, the moving staircases, all four common rooms, the classrooms, the library and its Restricted Section. A door on the third floor is best left alone: Fluffy guards a trapdoor, and under it lie the Devil's Snare, the winged keys, the giant chess set, the troll and the seven bottles, with the Mirror of Erised at the end. Teachers teach, ghosts drift past, and Peeves is about |
| **The greenhouses** | A mandrake class is under way in Greenhouse Three. Put your ear muffs on and repot one yourself |
| **Hogsmeade** | A village of shops you can walk into, including the Three Broomsticks, Honeydukes and Zonko's. The Shrieking Shack is up the hill |
| **The Forbidden Forest** | Unicorns, centaurs, thestrals, a dragon, and Aragog's Hollow, if you dare |
| **The Great Lake** | Swim down to the merpeople, and watch for the giant squid |
| **The Quidditch pitch** | Watch a house match from the grass, or fly beside the players |
| **Hagrid's hut** | Hagrid and Fang are at home, and the pumpkins are doing well |
| **King's Cross** | Take the Hogwarts Express between London and Hogsmeade |
| **Diagon Alley** | Find the Leaky Cauldron in the street outside King's Cross, go through to the yard, and tap the right brick. Twelve shops to walk into, Knockturn Alley, and Gringotts, where goblins write at their high desks and a cart drops you, past a dragon, to a vault only a goblin can open |
| **The Burrow** | Go by the map, or by Floo from the hearth in the Leaky Cauldron. Rooms piled on rooms round a living oak, four floors to climb, a reading nook in the branches, and gnomes in the garden |

Fly a broom, bow to Buckbeak and ride him if he lets you, cast spells, and stay for the seasons, the weather and the night.

| | |
| --- | --- |
| ![The mandrake class](docs/images/mandrakes.jpg) | ![Hogsmeade](docs/images/hogsmeade.jpg) |
| ![The Great Hall](docs/images/hall.jpg) | ![The Forbidden Forest](docs/images/forest.jpg) |

## Getting about

| | Computer | Phone |
| --- | --- | --- |
| Walk | W A S D | Left thumb pad |
| Look | Mouse | Drag |
| Broom | F to take off and land, Space and C for up and down | Buttons |
| Do something | E | The button that appears |
| Map | M | Map button |

Press H in the game for the rest.

## How it was built

I am the one with the dream. The code was written with [Claude Code](https://claude.com/claude-code), Anthropic's AI coding assistant, one conversation at a time: I described a place, walked around in it, said what felt wrong, and we went again.

- **The world** runs on [Three.js](https://threejs.org) in an ordinary web page. The hills, the castle, the forest and the weather are built by code as the game loads.
- **The people, creatures and furniture** are mostly models I made with [Meshy](https://www.meshy.ai). Scripts in this repository gave them bones, faces that blink and talk, and things to do.
- **The ground, the stone and the sky** use photographed materials from [Poly Haven](https://polyhaven.com).
- **The voices** were made with Kokoro, an open speech model, from lines written for the game. Most of the other sounds are made by the browser as you play.

To run it yourself, with Node 22.12 or newer:

```sh
npm ci
npm run dev
```

Then open http://localhost:3000. The [technical notes](docs/TECHNICAL.md) cover the rest.

## Thank you

To **J.K. Rowling**, who imagined all of this first. To the artists who shared their animals and models: ikkiz, Animal Animator, Eloi, Atlas, matisosanimation, Jungle Jim, Evil_Katz, FourthGreen, WildMesh 3D, 3DHaupt, Katydid, bravedrifter872, NightFoundry, cobaltcanyon, CallyDynasty, Caleb Sterling, Soren Rowan, pashasouly, IcyPhonetober, 2adanieleneroni and Lena Nix. And to Poly Haven, Quaternius, hexgrad, Maksymilian Dendura and everyone behind Three.js.

Every work, with its link and licence, is in **[CREDITS.md](CREDITS.md)**.

---

*This is an unofficial, non-commercial fan project. Harry Potter and all related names, characters and places belong to J.K. Rowling, Warner Bros. Entertainment and their respective rights holders, who have not endorsed it and are not connected with it.*
