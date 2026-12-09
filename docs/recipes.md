# Recipes

Step-by-step guides for the changes that need code, and the traps to know about. For
text and data changes, see [editing-content.md](editing-content.md). For how the code
fits together, see [how-it-works.md](how-it-works.md).

- [Add a page](#add-a-page)
- [Give a section an exhibit](#give-a-section-an-exhibit)
- [Add a new exhibit model](#add-a-new-exhibit-model)
- [Make part of an exhibit move](#make-part-of-an-exhibit-move)
- [Change the home page's lettering](#change-the-home-pages-lettering)
- [Change the colours](#change-the-colours)
- [Tune the menu](#tune-the-menu)
- [Change the terrain](#change-the-terrain)
- [Change the shading or the ink](#change-the-shading-or-the-ink)
- [Bring a change over from the v7 lab](#bring-a-change-over-from-the-v7-lab)
- [Check a change](#check-a-change)
- [Gotchas](#gotchas)

## Add a page

1. **Words:** add an entry to `pages` in `src/lib/content/pages.ts`, shaped like the
   others: `number` (`'07'`), `lede`, `sections`.
2. **Route:** create `src/routes/(site)/<name>/+page.svelte`. Copy `visit/+page.svelte`:
   it is the simplest. It has three parts: `<Opening>` (the page's top),
   a `<Section>` per section, and `<World title="NAME" {stations} />` last.
   - `title` is lettered on the right wall. Use capitals A–Z and digits only (see
     [Gotchas](#gotchas)). A long name is set narrower to fit the wall.
3. **Menu:** add `{ href: '/<name>', label: 'Name' }` to `navLinks` in
   `src/lib/content/site.ts`, where it should appear in the list.
4. **Tests:** add the page to the `pages` list at the top of `src/routes/page.svelte.e2e.ts`
   and update the menu test's link count.

The `(site)` folder gives the page the site's frame (stylesheet, footer, trigger). A page
that should not be part of the world (as STEMS is) goes outside it, in `src/routes/`, and
gets `outside: true` in `navLinks`.

## Give a section an exhibit

Each page maps section ids to exhibit kinds near the top of its `+page.svelte`:

```ts
const STATIONS: Record<string, StationKind> = { 'getting-here': 'campus' };
const stations = page.sections.flatMap((s) => STATIONS[s.id] ?? []);
```

Add the section's `id` and one of the kinds in `StationKind`
(`src/lib/scene/page-world/types.ts`). `<Section>` needs `station={!!STATIONS[section.id]}`,
which leaves room beside the text for the exhibit. The exhibits stand in the order of
the sections that have one.

## Add a new exhibit model

Exhibit models are built in Blender by a script, so they can be rebuilt and kept in the
site's style.

1. **Build it.** In `tools/models/build.py`, write a `scene_<name>()` function (copy a
   short one such as `scene_stems`), and add it to `SCENES` at the bottom. The rules are
   at the top of the file. In short: the model sits on a 40 × 40 footprint, centred, base
   at z = 0; it uses the palette's material names (`pink`, `aqua`, `white`, `blush`,
   `ink`, `text-front`, `text-outer`, `pipe`); parts that move are separate objects with
   names.
2. **Export it** (Blender 5.3; this command is for the Flatpak install):
   ```bash
   flatpak run --env=SCENES=<name> --command=blender org.blender.Blender \
       --background --factory-startup \
       --python tools/models/build.py -- src/lib/assets/models [preview-folder]
   ```
   Leave out `--env=SCENES=…` to rebuild every model. Give a preview folder to also
   save a render of each model there.
3. **Register it.**
   - Add `'<name>'` to `StationKind` in `src/lib/scene/page-world/types.ts`.
   - Add it to `MODELS` in `src/lib/scene/page-world/stations.ts`.
   - Add a stand-in to `buildFallbackExhibit` in `page-world/fallback-exhibits.ts`, shown
     if the model cannot load. TypeScript reports a missing case.
4. **Place it:** [give a section an exhibit](#give-a-section-an-exhibit).

## Make part of an exhibit move

1. In `build.py`, make the moving part its own object with a clear name (`'kite'`), or
   numbered parts (`'flag-0'`, `'flag-1'`).
2. Write an _actor maker_ in `src/lib/scene/exhibits/home-actors.ts` or
   `event-actors.ts`. It finds its parts by name and returns a function of time, or
   `null` if the model does not have them:
   ```ts
   /** The kite rises and dips on the wind. */
   export const kite: ActorMaker = ({ byName }) => {
   	const kite = byName('kite');
   	if (!kite) return null;
   	const z0 = kite.position.z;
   	return (t) => {
   		kite.position.z = z0 + Math.sin(t * 1.2) * 2;
   	};
   };
   ```
3. Add it to `ACTOR_MAKERS` in `src/lib/scene/exhibits/index.ts`.

Rules: work out every pose from `t` alone (no state carried between frames), so the
loops never drift and a frame can be drawn at any moment. Use `span`, `smooth` and `home`
from `exhibits/timing.ts` for easing. With reduced motion, every exhibit holds the pose
of `t = 4.2`, so make sure that moment looks right.

## Change the home page's lettering

- **TESSE and LLATE:** `src/routes/(site)/+page.svelte`, the last line:
  `<World title="LLATE" number="TESSE" … />`. `number` stands on the left wall, `title`
  on the right.
- **The 2027** on the wall: `src/lib/scene/page-world/home-stand.ts`, the
  `textGeometry('2027', …)` call. Its place is set by `YEAR_*` in
  `page-world/constants.ts`. The wall cubes keep clear of it by cell (`buildWalls` in
  `terrain.ts`). A different width may need those cells changed.
- **The date line** beside the clock is text: `pages.home.clock.label` in `pages.ts`.

The letters come from `src/lib/scene/data/glyphs.json`: capitals, digits and the colon.

## Change the colours

The palette is defined twice, once for the HTML and once for the 3D world. **Keep them
equal:**

| Colour                   | HTML (`src/routes/layout.css`) | 3D (`src/lib/scene/iso.ts`)   |
| ------------------------ | ------------------------------ | ----------------------------- |
| Aqua (the room)          | `--aqua`                       | `palette.aqua`                |
| Pink (shade, "this one") | `--pink`                       | `palette.pink`, `pinkRamp[0]` |
| Blush                    | `--blush`                      | `pinkRamp[3]`                 |
| Ink                      | `--ink`                        | `palette.ink`                 |

`palette.shade` (aqua in shade) and the rest of `pinkRamp` (the pink cubes' four steps
of light) exist only in 3D.

## Tune the menu

All in `src/lib/scene/page-world/menu/`:

- **Timing** (how long the tower takes to rise, when things sink, the page's glide):
  `TRIP`, `RAISE`, `LOWER`, `BUNKER_OPEN`, `BUNKER_CLOSE` in `constants.ts`. Each range is
  `[start, end]` in seconds from the move's start.
- **The name tiles' size and spacing:** `TILES` in `constants.ts`. **Their colours:**
  `NAME_TONES`; the tone in use is set by `nameTone` in `src/lib/world/setup.ts`.
- **Where the tower stands and how big it is:** `plan.ts`. Three layouts, one per
  function: `inTheBunker` (wide screens), `onADais` (mid-screen), `coveringTheScreen`
  (phones).
- **What the trigger does** (the crank, the phone panel, the keyboard): `src/lib/world/trigger.ts`
  and its neighbours.

The trigger's gears turn tooth for tooth with the tower's gear (`menu.teeth()`). If you
change the tower's gear (`GEAR`), check that the two still look meshed.

## Change the terrain

The floor's stacks come from `floorHeight` in `src/lib/scene/page-world/terrain.ts`: a
smooth noise relief, then a list of rules that lower it (near the walls' lettering, in
front of exhibits, under the text). The wall cubes come from `wallDepth` and
`buildWalls` there.

**Anything that stands on the floor must claim its cells** with `terrain.fix(i0, i1, j0,
j1, height)` (the home page's stand and causeways), or with `terrain.rules.clear` (kept
bare, refilled on every layout pass). Otherwise a stack of cubes grows up through it.

## Change the shading or the ink

The shaders are in `src/lib/scene/materials/glsl/`. Most changes are to
`toon-fragment.ts`. Things to know:

- Prettier does not format GLSL. Keep the existing style by hand.
- A value the shader reads must be a **uniform**. Otherwise `stillness.ts` cannot see it
  change, and the screen keeps the old picture. Shared values (the sun, the clock) live
  in `materials/uniforms.ts`.
- A uniform that changes every frame makes every object using that material redraw every
  frame. Change it only while it matters (as `growTime` does, see
  [how-it-works.md](how-it-works.md#the-cubes-cubefield-scenecubests)).
- A new material for a `CubeField` (a pool of cubes) must grow its cubes as the toon
  shader does: include `cubeGrowGlsl` and scale by `cubeGrow()` under `CUBE_GROW`.
- The look was matched to the key art render by measuring. Compare against
  screenshots before and after (see below) rather than by eye alone.

## Bring a change over from the v7 lab

The site grew out of the lab in `docs/mockups/v7/` (`pnpm mockups`, then
http://localhost:5190/docs/mockups/v7/index.html). The lab loads the site's own scene
code from `src/lib/scene/`, so scene changes reach it automatically. Its page setup
(`v7/world.js`, `lab.js`) is a separate copy of `src/lib/world/`. Port changes there by
hand, into the matching module.

## Check a change

```bash
pnpm check     # types
pnpm lint      # Prettier and ESLint (`pnpm format` fixes formatting)
pnpm build     # the production build
pnpm test      # Playwright: builds, serves on :4173, runs the smoke tests
```

`pnpm test` needs Playwright's browser once: `pnpm exec playwright install chromium`.
To use a Chromium you already have instead, set `CHROMIUM_PATH` to its executable.
Stop any old `pnpm preview` first: the tests reuse a server already on port 4173, and a
stale one makes them fail in confusing ways.

**Looking at it.** Check every page you touched at about 1920, 1000 and 390 px wide,
with the menu opened and closed.

**Comparing before and after.** For a refactor, or a change that should not alter the
look, take screenshots of the same pages before and after with the browser set to
reduced motion (everything then holds still) and compare them pixel by pixel. Anything
tied to the clock (the gears, the countdown) differs between runs anyway.

Headless Chromium has no GPU, so WebGL runs on the CPU (SwiftShader): slowly, with
frames sometimes late. Wait a few seconds after loading or scrolling before you
screenshot. (Its timings mean nothing; to measure speed, see below.)

**Did it get slower?** For any change to the terrain, the cubes, the shaders or the frame
loop, compare old and new with `tools/perf/` (see
[how-it-works.md](how-it-works.md#measuring-a-change)).

## Gotchas

- **Imports need the `.ts` extension**: `import { site } from '#lib/content/site.ts'`.
  Without it `svelte-check` reports "Cannot find module".
- **Internal links go through `resolve()`** from `$app/paths`, or they break when the site
  is served from a sub-path (GitHub Pages). ESLint enforces this.
- **3D lettering has capitals, digits and `:` only.** Other characters are dropped
  silently, without a gap. There is no script here to regenerate `glyphs.json`.
- **A stale picture** after a change usually means something changed outside what
  `stillness.ts` watches. Put it in a uniform, or call `still.invalidate()`.
- **The world's options are fixed when it is built.** The phone and two-row layouts are
  chosen once; crossing their widths rebuilds the world (`World.svelte`).
- **Every new animation must respect reduced motion.** In the scene, check
  `options.reducedMotion`; in components, `prefersReducedMotion.current` from
  `svelte/motion`.
- **STEMS is separate.** `src/routes/stems/` and `src/lib/stems/` use Svelte 4 syntax
  (runes are off for them, see `vite.config.ts`) and their own styles. Nothing from the
  fest site's frame reaches them.
- **The repository is public.** Strip GPS data from photos. Keep personal email
  addresses out. Check font licences before adding font files (Neue Konstant Grotesk's
  free licence forbids redistribution).
