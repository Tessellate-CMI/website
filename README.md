# tesellate-website

The website of Tessellate, the annual fest of the Chennai Mathematical Institute. Built
with SvelteKit (Svelte 5) and three.js, and prerendered to static HTML.

Every page is a piece of one 3D world, drawn in the style of the fest's key art: a
WebGL scene behind the page whose camera follows the scroll, with the page's text
standing on boards in it and each section's exhibit on the floor beside it. The menu is
a small crank on the left edge that raises a tower of the world's cubes, with the page
names on its face.

## Getting started

You need Node 22 or later and pnpm (`corepack enable` installs the pinned version).

```bash
pnpm install
pnpm dev        # http://localhost:5173
```

## Documentation

| I want to…                                               | Read                                               |
| -------------------------------------------------------- | -------------------------------------------------- |
| Change the words, events, dates, photos or tees          | [docs/editing-content.md](docs/editing-content.md) |
| Understand how the site and its 3D world fit together    | [docs/how-it-works.md](docs/how-it-works.md)       |
| Add a page or an exhibit, tune the menu, change the look | [docs/recipes.md](docs/recipes.md)                 |

Everything is listed in [docs/README.md](docs/README.md).

**Most yearly updates are text in `src/lib/content/`**: the dates and countdown
(`site.ts`, `schedule.ts`), the words on every page (`pages.ts`) and the events
(`events.ts`). None of them needs the 3D code.

## Scripts

| Command           | What it does                                                |
| ----------------- | ----------------------------------------------------------- |
| `pnpm dev`        | Dev server with hot reload                                  |
| `pnpm build`      | Static build into `build/`                                  |
| `pnpm preview`    | Serve the build locally (port 4173)                         |
| `pnpm check`      | Type-check Svelte and TypeScript                            |
| `pnpm lint`       | Prettier and ESLint                                         |
| `pnpm format`     | Auto-format everything                                      |
| `pnpm test`       | Build, serve, and run the Playwright smoke tests            |
| `pnpm lighthouse` | Lighthouse budget against `build/` (run `pnpm build` first) |
| `pnpm mockups`    | Serve the design mockups and the v7 lab on port 5190        |

## Layout

```
src/
  routes/(site)/     the fest's pages: home, about, events, gallery, merch, visit
  routes/stems/      STEMS, brought over from Tessellate-CMI/tessellate-frontend with
                     its own look and no menu (its parts are in lib/stems, static/stems)
  lib/content/       the words and data: edit these for yearly updates
  lib/components/    Svelte components: World, Trigger, Section, Opening, Footer, ...
  lib/world/         between the pages and the 3D world, and the menu trigger
  lib/scene/         the 3D world (three.js)
  lib/assets/        fonts, photos, tee images, 3D models
tools/models/        Blender script that builds the exhibits' 3D models
tools/merch/         script that lifts each tee's print off its photo
tools/perf/          scripts that measure a frame's cost, old version against new
tools/deploy/        the server's deploy script and its systemd timer
docs/                documentation; docs/mockups holds the design mockups (not deployed)
```

## Principles

- **One world.** Every page uses the same room, camera, lettering, palette and cubes.
  Nothing on a page should look as if it came from somewhere else.
- **Nothing takes over the scroll.** The camera follows it one to one: no pinning, no
  scroll-driven animation.
- **Light first.** three.js loads on demand, in its own chunk, and the world draws only
  when something on screen changes.
- **Accessible.** With reduced motion every animation jumps to its end. The 3D words are
  decoration: the HTML headings and links underneath are what screen readers, search
  engines and keyboards use.

## Workflow and deployment

Work on a branch and open a pull request into `main`. CI (`.github/workflows/ci.yml`)
runs lint, type-check, build, the Playwright tests and a Lighthouse budget (performance
at least 90, accessibility at least 95).

The site is served from our own server, in a Docker container built from the
`Dockerfile`. Nothing on GitHub deploys it: every 15 minutes the server checks `main`,
and if it has a new commit, pulls it, rebuilds and restarts the container. **A push to
`main` is live within about 15 minutes.** How it works, how to set it up and how to roll
back: [tools/deploy/README.md](tools/deploy/README.md).

The repository is public: strip location data from photos, and keep personal email
addresses and unlicensed font files out of it.
