# How the site works

This is the map of the code: what happens when a page loads, how the 3D world is laid out
round the page's text, how a frame is drawn, and how the menu works. Read it before
changing anything in `src/lib/scene/` or `src/lib/world/`. For the file-by-file list, see
[`src/lib/scene/README.md`](../src/lib/scene/README.md) and
[`src/lib/world/README.md`](../src/lib/world/README.md).

## The idea

Every page of the fest site is a piece of one 3D world, drawn in the style of the fest's
key art (the Blender file `Tessy.blend`):

- A **canvas behind the whole page** shows a room: two walls meeting in a corner, and a
  floor of stepped grid cubes running down the page. The camera follows the scroll one
  page pixel to one scene pixel, so the world scrolls exactly with the text.
- The **page's name** is lettered on the right-hand wall, in the title lettering.
- The **text stands on white boards** in the world, one behind each block of text.
- Each **section has an exhibit** (a small 3D model) standing on the floor beside it, and
  its **heading is built in 3D** lettering on the floor.
- The **menu** is a small machine on the left edge (the _trigger_). Clicking it winds the
  page to the menu's place, where a tower of the world's own cubes rises out of the floor
  with the page names on its face.

Without WebGL, none of this is drawn: the page stays plain aqua with ordinary text.

## Folders

```
src/routes/(site)/     the fest's pages; each uses <World> and the content files
src/lib/components/    Svelte components: World, Trigger, Section, Opening, Footer, ...
src/lib/content/       the words and data (see editing-content.md)
src/lib/world/         glue between the page and the 3D world, and the menu trigger
src/lib/scene/         the 3D world itself (three.js)
src/lib/assets/        fonts, photos, tee images, 3D models (.glb)
tools/                 scripts that build the 3D models and the tee prints
docs/mockups/          design mockups and the v7 "lab" the site was built from
```

`src/routes/stems/` (and `src/lib/stems/`, `static/stems/`) is the STEMS contest's site,
brought over with its own look. It is outside the world and shares nothing with the rest.

## From a page to its world

```
routes/(site)/about/+page.svelte
  ├─ <Opening>, <Section> ...        the HTML, marked up for the world (below)
  └─ <World title="ABOUT" stations={[...]} />
        │  components/World.svelte: makes the canvas, on mount
        ▼
     world/setup.ts  buildWorld()
        │  waits for the fonts, then loads three.js and the scene (a separate chunk)
        ▼
     scene/page-world/index.ts  createPageWorld(canvas, options)
        │  builds the room, terrain, exhibits, headings, boards and menu tower
        ▼
     world.place(getLayout)          lays the world out round the page's markup
```

**The markup tells the world where things are.** `world/setup.ts` measures these
elements on every layout pass:

| Marker                    | Meaning                                                                                                     |
| ------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `[data-keep]`             | A block of text: the floor keeps clear of it, a board stands behind                                         |
| `[data-head="WORD"]`      | A heading to build in 3D                                                                                    |
| `.head-spot` (after it)   | Keeps the room the 3D word stands in (sized by the world)                                                   |
| `[data-station]`          | Where a section's exhibit stands (in one column, its base stops short of its section's 3D heading below it) |
| `footer`, `footer .panel` | The foot of the page keeps clear; the footer gets a board                                                   |

`Section.svelte` and `Opening.svelte` already carry these markers, so a page built from
them needs no extra work.

**The layout is redone** whenever the page's text reflows (a `ResizeObserver` on `#main`)
or the window is resized. Crossing the phone width (600 px) or the two-row width (see
[Phones and narrow windows](#phones-and-narrow-windows)) rebuilds the whole world.
Leaving a page destroys its world and frees its WebGL context.

## Inside `createPageWorld`

`scene/page-world/index.ts` builds the parts in this order (the order matters: some
parts read others):

1. **View and camera** (`view.ts`, `camera.ts`): the screen size, the scene units per
   pixel, and the sums between page pixels and the world.
2. **Kit** (`kit.ts`): the materials, and `solid()`, which turns any geometry into a
   shaded, inked, outlined mesh. Everything else builds with it.
3. **Room** (`room.ts`): floor and walls, the page's name lettered on the right wall, its
   number on the left (the home page's TESSE), and the pipes along both walls.
4. **Terrain** (`terrain.ts`): the floor's stacks of cubes and the wall cubes.
5. **Home stand and clock** (`home-stand.ts`, `home-clock.ts`): the home page only.
6. **Stations** (`stations.ts`): each section's exhibit.
7. **Headings** and **boards** (`headings.ts`, `boards.ts`).
8. **Menu** (`menu/`): the tower and what it needs.

Then each **layout pass** (`layoutWorld` in `index.ts`):

1. measures the page (`world/setup.ts`'s `get()`): text boxes, exhibit spots, heading spots;
2. stands the boards behind the text, the exhibits on their spots and the headings on theirs;
3. works out the menu's place (`menu/plan.ts`);
4. builds the wall cubes, then the floor, which keeps out of everything placed so far
   (`terrain.rules`);
5. builds the menu tower.

The terrain is rebuilt from scratch on every pass, so there is no state to keep in step.

## Coordinates and units

- **Scene units.** One grid cube (`CELL`) is 6 units across. A wide screen shows 140 units
  across (`HERO_WIDTH`).
- **Axes.** z is up. The room's corner is the origin; the floor is z = 0 with x ≥ 0 and
  y ≤ 0. The right wall (the title's) is the plane y = 0, the left wall x = 0.
- **Cells.** Floor cell (i, j) is x = i·6 … (i+1)·6, y = −j·6 … −(j+1)·6. **i** runs
  along the right wall, **j** along the left; towards the viewer is +i and +j.
- **The camera** is orthographic, turned 45° and tilted 41° below the horizon, exactly as
  the Blender file's (`iso.ts`: `VIEW_DIR`, `SCREEN_RIGHT`, `SCREEN_UP`).
- **Page pixels** are measured from the top of the page with it scrolled to the top.
  `View` converts: `floorPoint(px, py)` is the floor under a page pixel, `cellPixel(i, j)`
  where a cell is drawn, `pageBox(box)` where a 3D box lands on the page.

## Drawing a frame

`draw()` in `index.ts` runs only while something moves; otherwise the world sleeps until
it is woken (`wake()`: a scroll, the pointer, a model finishing loading).

Each frame: carry the page if it is travelling to the menu → point the camera at the
scroll → grow in the cubes that came into view → move the menu → turn the logo (home) →
pose the exhibits → sink what the menu sends down → draw.

**Only what changed is drawn.** `scene/stillness.ts` fingerprints the camera, the light,
every material's uniforms and every object near the view. If nothing changed, nothing is
drawn; if a few things moved, only their part of the screen is redrawn. The catch: a
change it cannot see (a value a shader reads that is not a uniform, a texture changed
without `needsUpdate`) leaves a stale picture. Put such values in a uniform, or call
`still.invalidate()`.

The canvas itself scrolls with the page (`#world-frame`), so between drawings it moves
with the text; each drawing puts it back where the camera sees it.

## The look

All shading is in `scene/materials/`:

- **`toon.ts`**: one shader for nearly everything. Colours step through the palette's
  ramps by light (aqua in light, light pink in shade; pink cubes in four steps), cast
  shadows come from a shadow map, and grid lines are drawn in the shader in the key art's
  soft, half-transparent ink. With the `TEXT` defines it is instead the Blender file's two
  lettering materials (hatched fronts, streaked sides). The GLSL is in `materials/glsl/`.
- **`ink-lines.ts`**: outlines round silhouettes (an "inverted hull") and lines along
  creases.
- **Every cube edge gets a line**: the floor and walls read as a plain grid of cubes. The
  room's flat planes are ruled cell by cell in the shader; the terrain's cubes get a mask
  per cube (`page-world/edge-masks.ts`), so faces hidden against a neighbour take no ink.
- **The sun** is shared by every material (`materials/uniforms.ts`). On the home page it
  turns with the logo, which turns to face the pointer (`logo-motion.ts`); every other page
  rests in the same light. Flat faces facing one way change shade together, eased over a
  fifth of a second (`easeFamilies`), so a wall never flips in one frame.
- **Ink weight** stays the same on screen whatever the window size (`inkScale`): the
  drawing is redrawn smaller, not scaled down.

## Exhibits

Most exhibits are models built in Blender by `tools/models/build.py` and saved as `.glb`
in `src/lib/assets/models/`. `page-world/stations.ts` lists them (`MODELS`), and
`scene/exhibits/` loads them, swaps their materials for the scene's by name (`pink`,
`aqua`, `white`, `ink`, `text-front`, …) and inks them.

**Moving parts** are separate objects named for what they are (`wheel`, `rook`, `die`,
`chip-0`…). Each kind of motion is one function in `scene/exhibits/*-actors.ts` that looks
for its parts by name and returns what moves them (or `null`). Every motion is worked out
from the time alone, so the loops never drift. An exhibit rises out of its base when it
first scrolls into view; with reduced motion everything holds one pose.

If a model cannot load, a simple stand-in built from primitives takes its place
(`page-world/fallback-exhibits.ts`). The About page's gears and team logo are built that
way on purpose.

## The menu

Two halves talk to each other:

- **The trigger** (`components/Trigger.svelte` → `world/trigger.ts`) lives in the layout,
  so it stays on screen while pages change. It draws its own little machine
  (`world/machine.ts`, on a canvas of its own; on phones the lift's call panel,
  `world/lift-panel.ts`, both built on `world/rig.ts`), handles clicks and the keyboard, and
  lays invisible links over the tower's names (`world/menu-links.ts`). It says MENU on
  split-flap tiles (`world/flap-tiles.ts`). Out of use the gear machine slides part way off
  the left edge, MENU still in view (`world/tuck.ts`); the phone panel stays in its corner,
  stepping aside off the right edge while it would cover the page's text
  (`world/aside.ts`), and its tower rises where the page is, with no trip.
- **The tower** belongs to each page's world (`scene/page-world/menu/`, exposed as
  `world.menu`). `world/session.ts` hands each new world to the trigger.

Opening, step by step:

1. Click → `menu.approach()`: the page scrolls (glides) to the menu's place; the
   trigger's crank winds while it travels (`menu.travelling()`).
2. Most of the way there, the trigger turns on for a moment, then calls `menu.open()`.
3. The tower rises. On the home page it comes out of a bunker under the logo's
   showcase, which sinks away first; elsewhere, whatever would hide it (props, stacks,
   boards, the page's name on the wall) goes down into the floor (`menu/clearing.ts`).
   The trigger's gears turn tooth for tooth with the tower's gear (`menu.teeth()`).
4. `open()` resolves with where each name is on screen; the trigger lays a link over each.

Picking a page: the next page opens with the tower already standing, then lowers it.
Links inside a page work the same way (`SiteFrame.svelte` sends them through the
trigger). `Esc` or the trigger closes the menu; the page stays where it is.

**The tower's place** (`menu/plan.ts`) is the same spot and size on every page: over
the home page's showcase ("the bunker"). On phones and at the two-row width it stands
half a screen down instead, and on phones it covers the whole screen.

## Phones and narrow windows

`world/phone.ts` decides, when the world is built:

- **Phones (< 600 px):** a closer camera (84 units across), the home page's name in two
  rows (`portrait`), and the covering menu tower (`menuFit`).
- **Two-row width** (< 1200 px wide and not much wider than tall): the home page also
  stands its name in two rows, and every page's menu tower stands mid-screen
  (`menuMidScreen`) so the menu matches across pages.
- **Narrow windows:** the world never draws smaller than 72 % of a 1920 px screen's scale
  (`MIN_PX_PER_UNIT`). A narrower window shows less of the world, and slides it so the
  page's name on the wall stays whole (`fitOpening` in `camera.ts`).

## Performance and accessibility

- three.js and the scene are a separate chunk, loaded once the page's fonts are ready;
  the HTML never waits for them.
- The world draws only when something changes (see `stillness.ts` above).
- With `prefers-reduced-motion`, every movement jumps to its end: cubes appear at once,
  the menu tower stands up at once, exhibits hold one pose, and the sun stays still.
- The 3D headings and names are decoration: the real `<h1>`/`<h2>` stay in the HTML for
  screen readers and search, and the menu's links are real links in a dialog that
  takes focus.
