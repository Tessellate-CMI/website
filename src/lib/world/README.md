# `src/lib/world/`: between the pages and the 3D world

The code that lays each page's world out round its text, and the menu trigger. How it
fits together is in [`docs/how-it-works.md`](../../../docs/how-it-works.md).

| File            | What it does                                                                     |
| --------------- | -------------------------------------------------------------------------------- |
| `setup.ts`      | `buildWorld`: builds a page's world and measures its markup on every layout pass |
| `phone.ts`      | Phone and two-row layouts: when they apply and the world options they set        |
| `session.ts`    | Hands each page's world to the trigger (which outlives the pages)                |
| `trigger.ts`    | The menu trigger: open, close, pick a page, arrive through the tower             |
| `machine.ts`    | The trigger's little machine in 3D, on its own canvas                            |
| `menu-links.ts` | The invisible links laid over the tower's names, and the menu's keyboard         |
| `tuck.ts`       | Sliding the trigger half off the edge when not in use                            |
| `home-notes.ts` | Placing the home page's two notes beside the clock and the day blocks            |

The Svelte side: `components/World.svelte` (creates the canvas, calls `buildWorld`) and
`components/Trigger.svelte` (creates the trigger in the layout).
