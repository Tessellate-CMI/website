# `src/lib/scene/`: the 3D world

The three.js code that draws every page's world. How the pieces fit together is in
[`docs/how-it-works.md`](../../../docs/how-it-works.md); this is the file list.

Two rules for the whole folder:

- **Units and axes:** one grid cube (`CELL`) is 6 units; z is up; the room's corner is
  the origin, the floor z = 0 with x ≥ 0, y ≤ 0. Floor cell (i, j) is (x, −y) / 6.
- **Imports keep their `.ts` extension** (`import { CELL } from './iso.ts'`), or
  `svelte-check` cannot find them.

## The page world: `page-world/`

`page-world.ts` is the entry the site imports; it re-exports `page-world/index.ts`.

| File                     | What it does                                                                     |
| ------------------------ | -------------------------------------------------------------------------------- |
| `index.ts`               | `createPageWorld`: builds the parts in order, the layout pass, the frame loop    |
| `types.ts`               | The options a page passes in, and the handle it gets back                        |
| `constants.ts`           | Fixed measures: camera, lettering sizes, the stand, the clock, the logo          |
| `view.ts`                | Screen size, and sums between page pixels and the world (`floorPoint`, …)        |
| `camera.ts`              | The camera and the sun's shadow camera; fitting the view to a narrow window      |
| `kit.ts`                 | The materials, and `solid()`: geometry → shaded, inked, outlined mesh            |
| `lettering.ts`           | The title lettering: a letter body with its front plate                          |
| `room.ts`                | Floor and walls, the page's name and number on them, the pipes                   |
| `terrain.ts`             | The cubes on the floor (in strips) and walls, and the rules that keep them clear |
| `edge-masks.ts`          | Which edges of each cube get an ink line                                         |
| `stations.ts`            | Each section's exhibit: Blender models, merch tees, where they stand             |
| `fallback-exhibits.ts`   | Exhibits built from primitives (stand-ins, the gears, the team logo)             |
| `headings.ts`            | Section headings set in 3D on the floor                                          |
| `boards.ts`              | The boards the page's text stands on                                             |
| `home-stand.ts`          | Home: the logo on its stand in its halo, the machines piped to it, the 2027      |
| `home-clock.ts`          | Home: the countdown clock on its plinth and a block for every day left           |
| `registration-ribbon.ts` | Home: the ribbon under the clock, folded along the terrain                       |
| `logo-motion.ts`         | Home: the logo turning to face the pointer, and the sun turning with it          |
| `portrait.ts`            | Home on tall screens: the name in two rows, the stand moved under it             |
| `motion.ts`              | Easing and a spring                                                              |
| `screen-shapes.ts`       | Boxes and outlines on screen, overlap and line-of-sight tests                    |

### The menu tower: `page-world/menu/`

| File            | What it does                                                               |
| --------------- | -------------------------------------------------------------------------- |
| `menu.ts`       | The controller: raising and lowering, the page's trip, what sinks, the API |
| `plan.ts`       | Where the tower stands and how big it is (bunker, mid-screen, covering)    |
| `tower.ts`      | Builds it: the cubes, the rack, the gear                                   |
| `name-tiles.ts` | The page names as a split-flap board                                       |
| `bunker.ts`     | Home's bunker: the ground over it sinking, the hole and the pit            |
| `clearing.ts`   | Finds what stands in front of the tower, to send it down                   |
| `constants.ts`  | Timings, tile sizes, the name tiles' colours (`NAME_TONES`)                |
| `parts.ts`      | Mesh helpers whose pieces are disposed of when the tower is rebuilt        |

## Shared building blocks

| File             | What it does                                                                 |
| ---------------- | ---------------------------------------------------------------------------- |
| `iso.ts`         | The camera's angle, the palette, `CELL`, noise and hash                      |
| `materials.ts`   | Entry for `materials/` (below)                                               |
| `cubes.ts`       | `CubeField`: thousands of cubes in one draw call, grown in on the GPU        |
| `geometry.ts`    | Extruded lettering (from `data/glyphs.json`) and the logo (`data/logo.json`) |
| `edges.ts`       | Fast crease lines and vertex merging                                         |
| `factory.ts`     | Pipes, vats, tanks, a hopper, a control panel                                |
| `clockwork.ts`   | The countdown clock (from `assets/models/clock.glb`) and gear geometry       |
| `campus.ts`      | The campus plan used by the campus stand-in                                  |
| `stillness.ts`   | Draws only what changed since the last frame                                 |
| `frame.ts`       | The canvas's size, and how far it reaches past the screen                    |
| `true-limits.ts` | Ignores WebGL limits a privacy add-on reports below WebGL 2's minimum        |
| `exhibits.ts`    | Entry for `exhibits/` (below)                                                |

### `materials/`

| File                                           | What it does                                                          |
| ---------------------------------------------- | --------------------------------------------------------------------- |
| `toon.ts`                                      | `toonMaterial`: the shader nearly everything uses                     |
| `ink-lines.ts`                                 | `hullMaterial` (outlines round silhouettes), `lineMaterial` (creases) |
| `cloth.ts`, `halo.ts`                          | The tees' cloth; the halo round the logo                              |
| `uniforms.ts`                                  | What every material shares: the sun, the clock, the ink's weight      |
| `glsl/toon-vertex.ts`, `glsl/toon-fragment.ts` | The toon shader, put together from the pieces below                   |
| `glsl/ink.ts`                                  | The soft ink stroke (`INK_ALPHA`, `inkVary`)                          |
| `glsl/cube-grow.ts`                            | A `CubeField` cube's size as it grows in (`cubeGrow()`)               |
| `glsl/lettering.ts`                            | The lettering's hatched fronts and streaked sides                     |
| `glsl/noise.ts`, `glsl/grid-shadow.ts`         | Blender's Perlin noise; shadows stepped through a height map          |

### `exhibits/`

| File                                | What it does                                                            |
| ----------------------------------- | ----------------------------------------------------------------------- |
| `index.ts`                          | `loadExhibit`: load a `.glb`, use the scene's materials, run its actors |
| `home-actors.ts`                    | Motions on the home and About exhibits (bars, wheel, cube, rook, …)     |
| `event-actors.ts`                   | Motions on the Events exhibits (bean, buzzer, crane, meeple, …)         |
| `tee-actors.ts`                     | The tee riding in on its rail, and its print                            |
| `model-parts.ts`                    | Finding parts by name; merging, pivoting, measuring them                |
| `actor.ts`, `types.ts`, `timing.ts` | The actor type, the public types, easing                                |

## `data/`

`glyphs.json` holds the FUNGIS letter outlines: capitals A–Z, digits and the colon. There
is no script in this repository that makes it. A heading with any other character
drops it. `logo.json` is the logo mesh from the Blender file.
