# STEMS website

A mock-up of a standalone STEMS site, built from the STEMS artwork. SvelteKit, static.

    cd stems-site
    pnpm install
    pnpm dev

- Words, links and the team: `src/lib/content.ts`. Lines marked CONFIRM need checking.
- Artwork pieces: `static/art`, cut from the original by `tools/cut-art.py`.
- The Apply form is a preview. It sends nothing; real submission goes in `finish()` in
  `src/routes/apply/+page.svelte`.
