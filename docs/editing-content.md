# Editing the content

Most yearly updates are text and data changes. They need no knowledge of the 3D code,
and every one of them is made in `src/lib/content/` or `src/lib/assets/`.

After any change, run `pnpm dev` and look at the page. Run `pnpm check` before you
commit (see [Checking your change](#checking-your-change)).

## Where things are

| What you want to change                                  | File                                   |
| -------------------------------------------------------- | -------------------------------------- |
| The fest's name, the countdown date, the Register button | `src/lib/content/site.ts`              |
| The pages in the menu, and their order                   | `src/lib/content/site.ts` (`navLinks`) |
| The words on any page, and the footer                    | `src/lib/content/pages.ts`             |
| The list of events (names, descriptions, categories)     | `src/lib/content/events.ts`            |
| The fest's dates and the timetable                       | `src/lib/content/schedule.ts`          |
| Gallery photos                                           | `src/lib/assets/gallery/` + `pages.ts` |
| Instagram reels on the gallery page                      | `pages.ts` (`gallery.reels.posts`)     |
| Merch tees                                               | `src/lib/assets/merch/` + see below    |
| Colours and fonts of the HTML text                       | `src/routes/layout.css` (`:root`)      |

Each content file starts with a comment that explains its layout. Read it before you edit.

## Every year

1. **Dates.** In `schedule.ts`, set `fest.from` and `fest.to` (`'YYYY-MM-DD'`). In
   `site.ts`, set `countdownTo` to the moment the fest opens, with its time zone
   (`'2027-01-23T00:00:00+05:30'`). The home page's clock and its row of day blocks count
   down to it.
2. **Name.** `site.name` in `site.ts` (`'Tessellate 2027'`). It is the browser tab's title
   and the home page's heading for screen readers. The big 3D lettering on the home page
   (TESSE / LLATE and the 2027) is set in code; see
   [Recipes: change the home page's lettering](recipes.md#change-the-home-pages-lettering).
3. **Events.** Edit `events.ts` (below), then the timetable in `schedule.ts`.
4. **Words.** Go through `pages.ts` page by page. The date line beside the home page's
   clock is `pages.home.clock.label`.
5. **Registration.** Put the form's address in `site.register` to show a Register button
   on every page. Leave it as `''` to hide it.

## Pages and sections (`pages.ts`)

Each page has a `number` (the small label, `02 · About`), a `lede` (the line under its
name) and a list of `sections`. A section looks like this:

```ts
{
	id: 'getting-here',             // don't change: it decides which exhibit stands beside it
	head: 'GETTING HERE',           // built in 3D on the floor: CAPITALS, short
	title: 'Getting here',          // the same heading as plain text (screen readers, search)
	body: ['First paragraph.', 'Second paragraph.'],
	link: { label: 'Map', href: 'https://…', button: true },   // optional
	links: [{ label: 'Instagram', href: 'https://…' }]          // optional
}
```

- **The 3D heading (`head`) can use only capitals A–Z, digits, the colon and spaces.**
  Those are the only letters the 3D font file holds. Anything else (lower case, `&`, `'`)
  is silently dropped from the 3D word, without leaving a gap. Keep it to a word or two;
  it is large.
- **To add a section,** copy one and give it a new `id`. It appears without an exhibit
  beside it. Giving it one is a code change: see
  [Recipes: give a section an exhibit](recipes.md#give-a-section-an-exhibit).
- **To remove a section,** delete it. If it had an exhibit, the exhibit goes with it.
- **Links to the site's own pages** use their addresses: `'/'`, `'/about'`, `'/events'`,
  `'/gallery'`, `'/merch'`, `'/visit'`, `'/stems'`.
- **Unconfirmed details** (prices, people's names, the email address) are left out until
  they are confirmed. The footer's email is `footer.email`, and the About page's team is
  `about.team`.

## Events (`events.ts`)

One object per event:

```ts
{
	slug: 'integration-bee',        // a short id; the timetable refers to it
	title: 'CMI Integration Bee',
	category: 'Signature',          // Signature | Contests | Gaming | Sports | Stage
	description: 'Our signature contest, …',   // optional; links are [words](address)
	items: ['FIFA', 'Tekken'],      // optional: small labels under the description
	isNew: true,                    // optional: marks it as new this year
	page: '/integration-bee'        // optional: its own page
}
```

The Events page lists them by category, in this file's order. Each category's heading
and intro are in `pages.ts` (`events.categories`). The home page's list is in
`mainEvents.ts`: names only, its links come from here.

## Timetable (`schedule.ts`)

One line per slot. Times are IST, 24-hour `'HH:MM'`:

```ts
{ date: '2027-01-24', from: '09:30', to: '12:30', event: 'integration-bee', part: 'Finals' }
```

`event` is the slug from `events.ts`. Use `part` to tell sessions of one event apart
(Semi-finals and Finals), or `title` to give a slot its own name. The
order of lines does not matter.

## Events with their own page (`eventPages.ts`)

The Integration Bee, the quiz, the Cube Open, the chess tournament, the Fermithon and
the classical concert each have a simple page (`/integration-bee`, `/quiz`, `/cube-open`,
`/chess`, `/fermithon`, `/concerts`): a 3D name and one white board. Their words are in
`src/lib/content/eventPages.ts`. The date and time, the first rows of the board's table,
come from `schedule.ts`.

**To open registration,** paste the form's address into the event's `registerUrl`. A
Register button takes the place of "Registrations will open soon.", and one appears beside
the event on the home and Events pages, leading to its page.

**To add fees, prizes and the like,** give the event `facts`, one row each:

```ts
facts: [
	{ label: 'Entry fee', value: '₹350' },
	{ label: 'Prize fund', value: '₹20,000' }
],
```

The board grows to fit whatever is on it; there is nothing to resize.

**To add a page for another event:**

1. **Words.** In `eventPages.ts`, copy the `chess` block, paste it under itself, and
   change its name (`chess:`) and everything in it. `slug` must be the event's slug in
   `events.ts` and `schedule.ts`: the dates are found by it. `leftWall`, `rightWall` and
   `phoneWall` are the 3D name: capitals A–Z and digits only.
2. **Address.** Copy the folder `src/routes/(site)/chess`. The new folder's name is the
   page's address. In its `+page.svelte`, change `eventPages.chess` to your block's name.
3. **Links.** Add `page: '/your-page'` to the event in `events.ts`. Its name on the
   home and Events pages and its entry in the timetable then lead there. Do this after
   step 2: the build fails on a link to a page that does not exist.
4. **Test.** Add the address and the title to the list at the top of
   `src/routes/page.svelte.e2e.ts`.

## The menu (`site.ts`, `navLinks`)

The menu tower lists these pages top to bottom, numbered 01, 02, … in this order. The
tower sizes itself to the longest name, so names can change freely. Keep them short:
each letter is a tile.

`outside: true` marks a page outside the 3D world (STEMS). It is loaded as a fresh page
rather than reached through the tower.

`callout: 'Register'` makes a page's row (its number too) turn over to that word, on
pink tiles, while any row of the menu is pointed at. Until then it turns to and fro by
itself. Use letters only (the 3D lettering has no `!`), about eight at most. Take it out
when registration closes. Visitors who ask for reduced motion see the word standing
under the name instead.

Adding a page to the menu also needs a page to exist: see
[Recipes: add a page](recipes.md#add-a-page).

## Gallery photos

1. Put the photo in `src/lib/assets/gallery/`, named with a number and a short
   description: `22-hackathon-finals.jpg`. Photos are shown in file-name order.
2. Add its caption in `pages.ts`, under `gallery.photos.captions`, keyed by the file name
   without its extension:
   ```ts
   '22-hackathon-finals': 'Hackathon finals',
   ```

**A photo with no caption is not shown.** The build resizes the photos and converts them
to AVIF and WebP, so any reasonable JPEG or PNG will do. Remove location (GPS) data from
phone photos before adding them; the repository is public.

## Instagram reels

`pages.ts`, `gallery.reels.posts`: a list of post or reel addresses. Instagram's script
loads only when the reels scroll into view. Until then (or if it is blocked), a plain link
to each post is shown.

## Merch tees

A tee needs a cut-out photo, its print lifted off that photo, and its measurements.

1. Put a cut-out photo of the shirt (transparent background, `.webp`) in
   `src/lib/assets/merch/`, named like the others: `09-new-design-tee.webp`.
2. Run the print tool. It writes the print alone to `src/lib/assets/merch/prints/` and
   prints each shirt's colour and print box:
   ```bash
   python3 -I tools/merch/prints.py src/lib/assets/merch src/lib/assets/merch/prints
   ```
3. Add a line to `TEES` in `src/routes/(site)/merch/+page.svelte` with the print's name,
   the colour and the box the tool printed.
4. Add the tee's name and caption to `pages.ts` (`merch.tees`), in the same position.

## Colours and fonts

The HTML's colours are CSS variables at the top of `src/routes/layout.css` (`--aqua`,
`--pink`, `--blush`, `--ink`). The 3D world's colours are in `src/lib/scene/iso.ts`
(`palette`, `pinkRamp`). **The two must match**: the text boards and the scene meet
edge to edge. Change both together.

The fonts are in `src/lib/assets/fonts/`. FUNGIS sets the headings, Neue Konstant
Grotesk the text. Neue Konstant Grotesk's free licence forbids redistributing the file,
so check the licence before this public repository ships it.

## Checking your change

```bash
pnpm check     # types: catches a misspelt key or a missing comma
pnpm lint      # formatting; `pnpm format` fixes it
pnpm build     # the real build, as the deploy runs it
```

Look at every page you touched at a wide window, at about 1000 px, and at phone width
(the browser's device toolbar). The layout reflows the 3D world round the text, so a
longer paragraph can move an exhibit.
