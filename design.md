# Design — Martin Vila

A locked design system for this app. Read it before changing any page. Amend
this file when the system needs to grow; do not restyle one page on its own.

## World

Dither. Everything decorative is printed in square dots on one grid, the way
an early screen or a cheap press shows tone. The site should feel fast: one
compact column, nothing to scroll through for its own sake, and every change
of view prints in a few steps.

## The grid

- One printed dot is `--dot` (2px) in CSS-drawn details, and a 3px square on a
  4px pitch in the tiles.
- Tone is ordered dither on a 4×4 Bayer matrix. Never a blur, a gradient or
  an opacity fade where a dither can do the job.
- `apps/web/scripts/dither.mjs` generates `src/dither.css`: the tiles as SVG
  data URIs, used as CSS masks so any colour shows through them. Re-run it
  after changing a value; do not edit the output.
  - `--dither-grid`, `--dither-quarter`, `--dither-half`: flat tones.
  - `--dither-fade-y`, `--dither-fade-x`: solid dissolving to nothing.
  - `--dither-wipe-y`, `--dither-wipe-x`: the same, longer, for transitions.

## Where the dither goes

- **The band.** A solid blue strip across the top of every page holds the
  masthead. Under it the blue dissolves into dots: a static mask on inner
  pages (`.page-head::before`), moving waves on the home page (`DitherWaves`).
- **Rules.** A divider is a row of dots, never a line.
- **Links.** Muted text. On hover a dotted underline prints from the left, in
  steps. The current page or option keeps it.
- **Buttons.** Outlined. On hover they fill with a quarter tone of the ink.
- **Repository rows.** On hover a patch of blue prints at the left of the row
  and dissolves across it.
- **Contribution cells.** A day is a patch of dots: empty outline, quarter
  tone, checker, three quarters, solid. Never grey fills, never GitHub green.
- **Status.** The open-to-work mark is a square, not a round dot.

## Structure

- Shell: `--shell: 40rem`, one column. Masthead on the band: name, about,
  projects, locale, theme. Footer: year, source, privacy.
- Home: waves, name, role line, bio, social links. Then Work, Experience,
  Stack and Activity.
- A section has its label in a left column (`--label`), which moves above the
  content under 36rem. Stack and Activity are full width.
- Rows (repositories, experience): title, one-line muted subtitle, mono meta on
  the right. Repository rows are always two lines tall, and a paged list is
  padded to a full page so the pager never moves.

## Colour

Tokens live in `tokens.css`. Neutrals have chroma 0 in both themes.

- `--color-paper` oklch(98.5% 0 0) · dark oklch(13% 0 0)
- `--color-ink` oklch(18% 0 0) · dark oklch(94% 0 0)
- One blue. `--color-band` is the solid it is printed in (band and waves) and
  carries `--color-on-band` text in both themes. `--color-accent` is the same
  blue tuned to read on each theme's paper, for dithered details.
- Text, links and focus rings stay ink. Blue is for the print.

## Typography

Geist Sans for text, Geist Mono for dates and counts. Body is `--text-md`
(14px). Page titles are `--text-lg`, weight 500. No uppercase labels.

## Motion

- Every change of view is the same move: the new picture prints over the old
  one through a band of dissolving dots, with `steps()` timing. Pages print
  left to right in `--dur-wipe`; the theme prints top to bottom. Both are CSS
  masks on the view-transition pseudo-elements, with no script.
- Anything that moves does so in steps, not eased: the underline, the row
  patch, the theme dial.
- The waves are one small canvas with a pixel per dot, painted about twelve
  times a second, stopped off-screen and still under reduced motion.
- Hover motion is gated to `(hover: hover) and (pointer: fine)`. Reduced motion
  zeroes every duration.
- No scroll-driven scenes, no mount animations, no sound.

## Rendering

- Every page is prerendered. GitHub reads are `use cache` and belong in the
  static shell.
- The projects page ships the whole cached repo list. Search, sort and paging
  run in the browser and mirror to the URL with `history.replaceState`. Do not
  read `searchParams` or `useSearchParams` during render there: either one
  pushes the list out of the static shell.
- Repo listing is one GitHub page (a second only if the first is full), cached
  for days.

## Product constraint

Personal site for Martín Vila. No invented metrics, no IDE chrome, no copied
third-party portfolio layout.
