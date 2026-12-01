# Design — Martin Vila

A locked design system for this app. Read it before changing any page. Amend
this file when the system needs to grow; do not restyle one page on its own.

## World

Pen on paper, as a plotter would draw it: even hairlines, outlines and
hatching. Nothing is filled, except a fully inked contribution cell. Compact
and minimal: one narrow column, small type.

## The idea: down the stack

One wireframe scene sits fixed under every page, and scrolling travels
through it: a descent through a computer, from the screen to the signal. The
page is ordinary HTML scrolling over it. The scene is atmosphere, never
content.

| Station  | Scene                                  | Home section                |
| -------- | -------------------------------------- | --------------------------- |
| `screen` | A monitor, seen from the front         | Hero, framed by the monitor |
| `code`   | Through the glass: two walls of source | Work                        |
| `board`  | The circuit board: traces and parts    | Experience                  |
| `chip`   | Square layers down the bore, twisting  | Stack                       |
| `signal` | Scope traces to a horizon              | Activity                    |

- A section marks itself with `data-station`. While it crosses the middle of
  the screen, the engine maps its progress to a camera depth
  (`modules/scene/engine.ts`). Stations tile, so the camera never stalls.
- Inner pages are one station each: projects `code`, about `board`, privacy
  `chip`. Arriving on a page is a cut: the camera jumps and the canvas fades in.
- Every block in a station carries its own pool of paper (`.station > *`), so
  reading never depends on the scene.
- The scene fits the viewport. The monitor is stretched to sit around the
  element marked `data-scene-frame` (the hero text); corridors are squeezed in
  x so their walls meet the screen edge at the same distance on a phone as on
  a desktop; the chip shrinks evenly so its layers stay square.
- The canvas is as tall as the large viewport (`100lvh`) and stations are
  measured against it, so a phone toolbar sliding away never moves the scene.
  Under a finger the camera is near-locked to scroll; with a mouse it glides.
- The world is built once from seeded line segments (`modules/scene/world.ts`)
  and projected by hand onto a 2D canvas. No 3D library.

## Structure

- Shell: `--shell: 40rem`, one column. Header: name, about, projects, locale,
  theme. Footer: year, source, privacy.
- Home: the ridgelines waves, name, role line, bio, social links. Then Work,
  Experience, Stack and Activity.
- Sections are ruled off with a hairline. The label sits in a left column
  (`--label`) and moves above the content under 36rem. Activity is full width.
- Rows (repositories, experience): title, one-line muted subtitle, mono meta on
  the right, hairline between rows. Repository rows are always two lines tall,
  and a paged list is padded to a full page so the pager never moves.

## Colour

Tokens live in `tokens.css`. Neutrals have chroma 0 in both themes.

- `--color-paper` oklch(99% 0 0) · dark oklch(15% 0 0)
- `--color-ink` oklch(20% 0 0) · dark oklch(93% 0 0)
- `--color-rule` for hairlines between rows and sections. The header rule is
  full ink.
- `--color-accent` is ballpoint blue. It is used twice: the ridgelines waves in the hero and the
  contribution year drawn on the horizon at the end of the scene.
  Do not use it for links, focus rings or states.

## Typography

Geist Sans for text, Geist Mono for dates and counts. Body is `--text-md`
(14px). Page titles are `--text-lg`, weight 500. No uppercase labels.

## Drawing rules

- Lines are `--stroke` (1px). Corners are `--radius` (2px) or square.
- Icons are 1.5px outlines with no fills.
- Links are muted text. On hover the pen draws a 1px underline from the left
  and the text turns ink. The current page or option stays underlined.
- Buttons are outlined. On hover they fill with a diagonal hatch.
- Contribution cells are outlined squares. Level 0 is a faint outline, 1 an ink
  outline, 2 one diagonal stroke, 3 a hatch, 4 inked in. Never grey fills and
  never GitHub green.

## Motion

- The ridgelines canvas plays on the monitor in the hero. It strokes in its CSS `color`,
  stops while off-screen and draws one still frame under reduced motion.
- Route changes are React `<ViewTransition>`s: the old page fades out in
  `--dur-micro`, the new one fades in. The masthead is anchored by
  `view-transition-name`.
- The theme flips behind a 420ms circular wipe from the toggle via
  `document.startViewTransition`.
- Hover motion is gated to `(hover: hover) and (pointer: fine)`. Reduced motion
  zeroes every duration.
- The scene draws only while the camera is still gliding toward where the
  scroll position puts it, plus a small pointer parallax. At rest it costs
  nothing. Under reduced motion it is one still frame.
- No mount animations and no sound.

## Rendering

- Every page is prerendered. GitHub reads are `use cache` and belong in the
  static shell.
- The projects page ships the whole cached repo list. Search, sort and paging
  run in the browser and mirror to the URL with `history.replaceState`. Do not
  read `searchParams` or `useSearchParams` during render there: either one
  pushes the list out of the static shell.
- Repo listing is one GitHub page (a second only if the first is full), cached
  for days.

- The scene engine is its own chunk, loaded a moment after hydration. The
  layout passes it the contribution year as one total per week.

## Product constraint

Personal site for Martín Vila. No invented metrics, no IDE chrome, no copied
third-party portfolio layout. The ridgelines drawing is adapted from the free
Ridgelines design on designs.here.
