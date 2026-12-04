# Motion: concept and philosophy

How things move in the Tessellate world, and why the menu moves the way it does.

## What went wrong before

The grid-menu attempts (pistons, then a camshaft wave, a lift and an escapement) all moved thousands of cubes at once, across a scene that is already dense with gridded cubes, hatching, pipes and lettering. They had four problems:

- **No focal point.** With the whole screen moving, nothing told the eye where to look.
- **No visible cause.** The lever was pulled, and then the world changed by itself.
- **No silhouette.** The block was bigger than the screen and stood on a floor below it, so it never read as an object.
- **Wrong weight.** The motion was either stepped (strokes, ticks) or bouncy, which made a building-sized block feel weightless.

## Philosophy

1. **The machine does the work.** Every motion has a cause the viewer can see, and the cause moves first: the driver leads and the driven follows. The hand turns the crank, the crank drives the gears, and the gears drive the world. Nothing changes by magic.
2. **One idea at a time.** The world is visually dense, so its motion has to be sparse: few moving bodies, each big and rigid, each moving on one axis. Detailed designs call for simple motion (IBM's inverse-complexity rule). Each beat of the sequence does one thing.
3. **Heavy things move like heavy things.** Cubes are stone. They start slowly (inertia), run steadily and stop firmly. No rubber, no cartoon overshoot, no stepped motion. Small parts move fast and big parts move slowly: a small gear spins quickly while the block it drives rises slowly. That contrast in speed is what sells the weight.
4. **Beat, move, rest.** A sequence is a chain of beats with a rest between them, so the viewer can follow each link the first time, the way a Rube Goldberg machine reads. Attention travels from the trigger to the result along that chain.
5. **Show the silhouette.** A change should end as one clear shape that fits in the frame and stands on visible ground. Monument Valley frames each level as a small world in space, and works each screen as a mechanism, a structure and a composition at once.
6. **Everything lands on the grid.** Moving parts can be between lattice positions while they move, but every rest pose is square on the lattice.
7. **Be consistent.** The same verbs everywhere: things come up out of the floor (the exhibits rise out of their plinths as they come into view) and go back down into it. Gears turn, racks climb, props sink like stage scenery.

## The menu: the lift

The menu is a small tower of the grid's own cubes that the trigger raises out of the floor beside it. The page names are on its right face and their numbers on its left. A gear half sunk in the floor lifts it by a rack running up the tower's left face. The gear is drawn like the clock's gears, and the trigger's gears turn with it tooth for tooth.

1. **Wind** (240 ms, the trigger): the crank turns (or the lever is thrown). This is the anticipation. If the page has to travel to the menu's place, the crank winds it there first.
2. **Make ready** (about 0.3 s): the stacks where the tower will stand go down flush with the floor. So does anything standing in front of it, like stage scenery. Things behind it stay where they are. The gear comes up out of its slot into mesh.
3. **Lift** (about 0.8 s): the gear turns and the tower rises as one piece. It is heavy: slow to start, steady, firm to stop. The trigger's small gears spin quickly while the big gear turns slowly.
4. **Lock and rest** (about 0.15 s): the tower settles a hair onto its catch, then rests.
5. **Names** arrive row by row, like split-flap panels.

Closing runs the sequence backwards, with the tower a little quicker going down. With reduced motion, each pose is shown at once.

Sizes follow the screen. A page is a row one cube high where a cube is big enough to set the names in, and two cubes where it is not (narrow screens). The gear and rack scale with the tower.

## Sources

- The twelve principles of animation (Johnston and Thomas), as applied to games in Jonathan Cooper's _Game Anim_. Excerpt: https://www.gamedeveloper.com/production/the-12-principles-of-animation-in-video-games
- IBM Design Language, animation tips and techniques (inverse complexity, rhythm with rests, cause and effect, no cartoon overshoot, snap to the grid): https://www.ibm.com/design/language/animation/tips-and-techniques
- Monument Valley: one core mechanic per level, framing the silhouette, each screen as puzzle, structure and composition. https://www.wallpaper.com/tech/monument-valley-at-10-the-story-of-the-most-meticulous-puzzle-game-ever-created and https://www.pocketgamer.biz/feature/58906/stairway-to-heaven-the-making-of-monument-valley/
- Staging, one idea at a time: https://education.siggraph.org/static/HyperGraph/animation/character_animation/principles/staging.htm
- Arthur Ganson's machines (no unnecessary parts, chains of energy): https://lemelson.mit.edu/resources/arthur-ganson
