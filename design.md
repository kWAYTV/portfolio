# Design — Martin Vila

A locked design system for this app. Read it before changing any page. Amend
this file when the system needs to grow; do not restyle one page on its own.

## World

A professional, clear portfolio in black and white, with one dithered
picture. Light is black print on white paper; dark is the same picture
inverted. The page itself is plain and quiet. It should feel fast: one compact
column, nothing to scroll through for its own sake.

## Where the dither goes

Dither is the picture, not the furniture. It appears in exactly these places,
and nowhere else:

1. **The hero.** On the home page the top band continues into a block of solid
   ink carrying the name in paper. Its lower edge breaks into waves of ordered
   dither that dissolve into the page (`DitherWaves`). Inner pages get a short
   static dissolve under the band instead.
2. **The contribution grid.** A day is a patch of dots: empty outline, quarter
   tone, checker, three quarters, solid. Never grey fills, never GitHub green.
3. **The stack.** Each tool is its logo printed in dots (the silhouette
   masked with the grid at half scale), resolving to the solid logo on hover.
   The logos come from one cached sprite, `/skills.svg`.
4. **The footer edge.** The bottom band dissolves upward into the page, the
   mirror of the hero.
5. **Floating panels.** The language menu and the cookie notice have a
   printed shadow (a patch of dots offset down and right) and arrive printed
   downward behind a band of dots.
6. **Transitions.** See Motion.
7. **The footer game.** See below.

Do not add dotted rules, patterned thumbnails, dot-matrix type or textured
margins. That was tried and read as noise.

## The grid

- Tone is ordered dither on a 4×4 Bayer matrix: a 3px square on a 4px pitch.
- `apps/web/scripts/dither.mjs` generates `src/dither.css`: the tiles as SVG
  data URIs, used as CSS masks so any colour shows through them. Re-run it
  after changing a value; do not edit the output.
- Canvases (waves, game) hold one pixel per dot and are masked with
  `--dither-grid`, which cuts the gaps between dots.

## Structure

- Shell: `--shell: 40rem`, one column.
- A solid ink band across the top holds the masthead: name, about, projects,
  a globe that opens the language menu, the theme toggle. A matching band at
  the bottom holds the footer.
- Home: hero (name, role line, bio, social links), then Work as three cards,
  Experience, Stack as dithered logos, and Activity.
- Sections are separated by a hairline, with a small label row on top.
- Rows (repositories, experience): title, one-line muted subtitle, mono meta on
  the right. Repository rows are always two lines tall, and a paged list is
  padded to a full page so the pager never moves.
- Anything standing on ink (masthead, hero, footer) remaps the ink tokens to
  paper, so the same components work there unchanged.

## Colour

Tokens live in `tokens.css`. Chroma is 0 everywhere: black, white and greys.

- `--color-paper` oklch(98.5% 0 0) · dark oklch(12% 0 0)
- `--color-ink` oklch(16% 0 0) · dark oklch(95% 0 0)
- `--color-band` is the ink the bands and hero are printed in;
  `--color-on-band` is the paper that reads on it.
- No hue anywhere.

## Typography

Geist Sans for text, Geist Mono for dates and counts. Body is `--text-md`
(15px). Page titles are `--text-lg`, weight 600; the home name is `--text-xl`.
No uppercase labels, no display or novelty faces.

The font families are declared on `<body>`, where next/font defines the
variables they point at. Declared on `:root` they silently resolve to nothing.

## Components

- Links: muted text that turns ink on hover; the current one is underlined.
- Buttons: outlined, inverting on hover. Chips: hairline outline, darker on
  hover.
- Cards: hairline outline, 6px radius, border darkens on hover.
- Language menu: a globe button and a small panel. The panel keeps the page's
  own palette whatever its button stands on.

## Motion

- **Between pages** the content is replaced: the old page goes at once and the
  new one prints in four dither passes (`dissolve`). It has no direction,
  because moving between these pages is lateral.
- **The ink ground** is animated on its own, under the content. `ground` (the
  hero's block) exists only on home: it collapses upward when you leave and
  grows when you arrive. `edge` (the dithered lower edge) exists on every
  page and rides between its two positions, attached to the ground.
- **Language and theme** re-render the whole document, so they are
  transitions of the root, started by hand: language dissolves, theme prints
  down the screen behind a band of dots. The language menu opens the same way.
- The waves paint about twelve times a second, stop off-screen, and are one
  still frame under reduced motion. Before the first frame a CSS dissolve
  stands in, so the hero never depends on script.
- Hover motion is gated to `(hover: hover) and (pointer: fine)`. Reduced motion
  zeroes every duration.

## The footer game

A brick breaker in the footer, drawn in the same dots
(`modules/game/bricks.ts`). It is its own chunk, fetched when the footer nears
the screen. The paddle slides along the bottom of the strip and follows the
pointer or a thumb; a tap or Space launches the ball. Three lives. Keys only
count while it has focus, so Space and the arrows still scroll the page.

The control is horizontal on purpose: a thumb sliding sideways steers, and a
vertical swipe still scrolls the page (`touch-action: pan-y`). An endless
runner and a vertical-paddle Pong were tried first; both were unplayable on a
phone in a strip this small.

## Rendering

- Every page is prerendered. GitHub reads are `use cache` and belong in the
  static shell.
- The projects page ships the whole cached repo list. Search, sort and paging
  run in the browser and mirror to the URL with `history.replaceState`. Do not
  read `searchParams` or `useSearchParams` during render there.
- Do not prefetch the other locale with the router. It hung the home page for
  first-time visitors (Lighthouse reported the page as unresponsive).
- Lighthouse is 100 in all four categories on every page. Keep it there: run
  it against a production build before merging visual changes.

## Product constraint

Personal site for Martín Vila. No invented metrics, no IDE chrome, no copied
third-party portfolio layout.
