# Mockups

The design lab the site was built from. It is not deployed. Run `pnpm mockups` and open
http://localhost:5190/docs/mockups/v7/index.html. `motion.md` holds the thinking behind
the menu's motion.

## Lab: direction 7 (`v7/`), the trigger that causes the page change

The brief: like kissbranding.co.uk, where clicking the cupid makes it shoot and its arrow becomes the cover the menu sits on. The menu button is a thing in the world, and what it does visibly causes the change. It sits on the left edge, halfway down the screen, and keeps out of the way: it is small, and while not in use half of it is slid off the edge, so only the gear's right half and the crank's handle show. It slides out when the pointer nears the left edge, when it has keyboard focus, and while the menu runs. Coming out never opens the menu (hover still does nothing to the menu); on touch, tapping what shows opens it.

- `?trigger=crank` (the default, "Crank"): a small machine on a base of white grid cubes, like the exhibits' bases. A gear on an A-frame stand, with a crank on its axle, drives a smaller gear half sunk in the base, as the lift's gear is half sunk in the floor. Both gears are solid and stand upright in one plane, facing the way the tower's left face and its gear do, shaded and inked like the scene. Clicked, the crank turns and winds the page down to the menu's place; there the gears turn tooth for tooth with the lift's gear, so the crank raises the tower, and turning back as the tower sinks, it comes to rest where it started. No logo, no character.
- `?trigger=lever` ("Lever"): the same machine with a lever keyed to the big gear instead of the crank. The click throws it (240 ms), the gear turns with it and then on with the lift.
- `?trigger=cube`: the cube is the button: it hops to the middle of the screen, opens into its net (a cross of six faces, one per page) and copies of the cross tile the screen.
- `?hover=1`: the trigger winds up while the pointer is on it. Off by default, because the standing rule is that hover does nothing.

**The hamster is parked for now.** Its triggers (it pulling the lever, running in the wheel, and the two together) are still in `lab.js` and `figures.js` but not offered: add `'hamster-lever'`, `'wheel'` or `'both'` back to `KINDS` in `lab.js` to see them.

What the triggers share:

- **One grid.** The cover lands on the world's own floor cells: `v7/iso.js` uses page-world's camera exactly, so nothing draws a second grid.
- **Pink means shade or "this one".** The page you point at lights up; the page you are on is blush.
- **Page changes go through the trigger.** Picking a page carries straight on under the cover. The next page opens covered and takes the cover off in reverse. Links in the page do the same, without the menu.
- **Idle life.** After six quiet seconds, a small action every six seconds: the crank or lever is nudged; the cube hops or wobbles.
- **Keyboard and reduced motion.** The trigger is a button. Esc or the trigger closes the menu, arrows and Tab move through the pages, and focus stays in the menu. With reduced motion every sequence jumps to its end.

**The words** on every lab page come from `src/lib/content/pages.ts` (each page's opening, sections, and the footer) and `src/lib/content/events.ts` (the events), through `v7/content.js`. Edit those files, not the pages; the comments at the top of `pages.ts` say how. The text is from the 2027 pitch deck (`pitch deck tess27.pdf`), leaving out the sponsorship asks. The Events page lists all the events by category. Each category has its 3D heading and an exhibit built from its own events (`tools/models/build.py`, animated in `exhibits.ts`):

- **Signature:** the big four.
- **Contests:** the Fermithon's bean jar (a bean hops out to be counted), the Quiz buzzer (slammed now and then), Antithesis's slide with its turning pie chart, and the Art Jam's flapping origami crane.
- **Gaming:** GeoGuessr's turning globe with its pin, a meeple hopping along tiles, poker chips being dealt, and a controller whose buttons are pressed.
- **Sports:** a volleyball played over its net, the shot into the goal, the tug-of-war rope pulled to and fro, and a shuttlecock hit up off its racket.
- **Stage:** the concert's speakers, the talk's lectern, the film reel, and the DJ's spinning record.

**Text in the world:** the page's text is printed on boards standing in the world, like an exhibit's label. world.js passes one box per block of text, round its parts but not the spot its 3D heading stands in, plus one for the footer (`boards` in the layout). For each, page-world stands a white board on two posts, its face turned to the viewer so it lies exactly behind the text on screen. The boards are inked and cast shadows like the exhibits, and their top edge shows the board's thickness. The cells round each post are kept clear of the floor's stacks. While the menu tower stands the text steps back, and the boards go down into the floor with the props (round the showcase, with the bunker's wave). They are built once with the layout: nothing per frame.

Tried and dropped:

- **A per-frame mask that faded the floor's lines under the text:** a canvas redraw and texture upload every scroll frame, and it looked smudgy.
- **White grid plinths under the text.**
- **One big outlined floor tile under each text block.**
- **Sturdier type with an aqua halo.**

The owner chose the boards from a side-by-side of the last three.

Pages: `v7/index.html` (Home), `v7/about.html`, and `v7/page.html?p=events`, `gallery`, `merch` or `visit` (stand-ins, so every page in the menu lands somewhere). The bar at the bottom right switches the trigger and the hover windup; the choice is remembered while you click around. For captures, `window.lab.seek(ms)` holds the timeline at a moment.

**Serving:** `pnpm mockups` starts one Vite server on port 5190 for both the pages and the scene code they import (`vite.mockups.config.ts`), then open http://localhost:5190/docs/mockups/v7/index.html. With the old two servers (the site's dev server on 5183 and a static server on 5190) the scene often failed to load: three.js was only bundled after the first cross-origin request, and that request failed. Pages still fall back to 5183 when served by anything other than Vite, and the lab now says so on screen when the world does not load.

**The menu (Crank and Lever):** the trigger raises the menu out of the grid itself. The concept and the thinking behind it are in [motion.md](motion.md). The menu is a small tower of the grid's own cubes that rises out of the floor beside the trigger, level with it, with the page names on its right face as a split-flap board: each page's number on an aqua tile, then a white tile for each letter of its name, split across its middle, every tile and letter the same size in every row, with a band of the face between rows. (Names set flat on one long plate looked like stickers; raised letters, letters held off the plate and engraved ones were tried and not kept. The tone switch still recolours the board; `?names=` still offers the older styles.) On the home page it stands over the logo's showcase; on the other pages its spot is found half a screen down (`?menuAt=` changes that), on open floor clear of the room's walls, and the page is scrolled so the whole tower is in frame, centred top to bottom (it used to run off the top of wider screens). The crank winds the page there. Floor stacks in front of it go down while it stands, as they do round the showcase, so nothing covers the names. Each name's link is cut to its plate's slanted outline: the plain boxes overlapped the row above, so pointing at one name lit the next. A gear half sunk in the floor lifts it by a rack up its left face, and the trigger's gears turn with it tooth for tooth. One thing at a time: the stacks where the tower will stand, and anything standing in front of it, go down flush with the floor; the gear comes up into mesh; the tower rises as one heavy piece and settles onto its catch; then the names drop in row by row. Closing runs it backwards. Pointing at a row lights its band of cubes. The page's own text fades out while the tower stands.

**Exhibits are modelled in Blender** (`tools/models/build.py`, run headless, writes `src/lib/assets/models/*.glb`) and loaded by `src/lib/scene/exhibits.ts`, which swaps in the scene's own toon materials, ink edges and outlines, and gives each moving part something to do. The integral and pi are the STIX Two Math glyphs (OFL) in the title lettering's hatched materials. The big four: under a curve, the Riemann sum's bars rise one after another (Integration Bee); a wheel rolls one turn and lays down a strip pi diameters long, and the pi jumps when it gets there (STEMS); the cube is scrambled by five turns and solved by undoing them (Cube Open); the rook tours its board along ranks and files (chess). What's on: speaker cones kicking on the beat, a turning film reel, a die tumbling round a square, a shot into a goal that shakes the net. Five strands: the integral, a hopping die, a bouncing ball, a speaker, a bulb. Each model rises out of its plinth when it scrolls into view. Every motion is computed from the time alone, and with reduced motion each holds one pose. The campus is still built from the grid's cubes; the gears and the logo stay as they were.

**Merch** (`page.html?p=merch`): the eight tees from `tessellate-merch-mockups.zip`, drawn in the world's style instead of as photos. `tools/merch/prints.py` lifts each print off its photo (a fold only darkens or lightens the shirt's own colour, a print changes it), measures the shirt's colour and where the print sits on the torso, and writes `src/lib/assets/merch/prints/*.webp`. Each tee is a modelled shirt in its own colour (two flat tones, like the palette materials) with its print on the front, on a hanger whose swivel hook rides a pipe rail. The rail is held from behind by two posts on angled brackets, so the hook can run its whole length. The rack stands across its plinth's diagonal, so the shirt faces the viewer square and the print is not sheared. When a tee scrolls into view it is pulled along the rail from the far end, trails as it goes, swings on when it stops and settles, then stirs a little. The cut-out photos stay as the prints' source.

**The clock** (`clockwork.ts`, on page-world's home): rebuilt on 2 December 2026 to the owner's Tessy.blend, measured in Blender rather than guessed, with one more pair of digits (the days) on the left.

- Housing 68.064 × 13.562, hanging from 3.219 to 16.781 over the plinth (no feet, as in the file).
- Digits in FUNGIS Bold (`bold` in `glyphs.json`, digits only) at the file's size: its scale 14.818 times Blender's 1000/1215 for this font, so they sit inside the housing's height. Pairs 17 apart, digits 8 apart, set from the pen position as Blender does (not centred). Each digit's hatched face plate is the digit shrunk to 0.963 about its middle and 0.148 proud of it, inked only round its front.
- A changing digit sinks over its last 0.4 s and the new one pushes out over its first 0.4 s, overshooting to 1.1, along the file's own curves (sampled into `RISE`/`SINK`).
- Colons, pipes (out under the digits, down, forward 16.2, up to 5/9/13, left into the tank), knob and shaft at the file's positions.
- Gears are the owner's "Spur Gear" node group (helical, involute), exported by `tools/models/build.py` (`SCENES=clock`) as `clock.glb`: 64 flat under the left end; a 12 pinion under the front edge driving a 32 in front; the 32 end gear half out of the housing driving a 12 on the shaft, which carries a 48 half sunk in the plinth behind. Pinions turn 0.2 rev/s, as in the file. (In the file the 48 turns against its own shaft; here it turns with it.)
- Site additions kept: the plinth, the tank (moved forward to where the pipes turn), panel, vats, the feed pipes into the back, a four-high wall of cubes taking the shaft's far end, and the day blocks, now centred in front of the shaft's near end (the shaft stops 20 in front of the housing rather than the file's 24 so it runs up to them).

**The grid** (page-world, so every mockup page):

- Every exhibit's base, the clock's included, is now a level of white grid cubes with their cell lines, edges on grid lines, growing in with the floor. They were smooth slabs, and the exhibits' ones sat half a cell off the grid.
- The clock's large back gear is mounted on the grid: its shaft runs into a wall of cubes six high that shows round the gear's rim. No gear casts a shadow any more (their teeth threw saw-tooth slivers across the cubes).
- The floor is terraces rather than confetti: a smoother relief, and the odd extra cube only ever on top of a stack, never alone on bare floor.
- The footer sits on the floor like the other text, with no white panel.
- Narrow screens keep the trigger's column, so text never slides under it.
