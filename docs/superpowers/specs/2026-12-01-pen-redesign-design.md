# Pen redesign

## Intent

Martin does not like the current poster look. He wants the site to read as if
it was drawn with a pen: more compact, minimal, with dark mode, fast, and cheap
to host. Reference: the Ridgelines background from designs.here.

## Goals

- Plotter-pen look: even hairlines, outlines and hatching, nothing filled.
- One narrow column (40rem), small type, tight spacing.
- Light and dark themes, both black-and-white with one ballpoint-blue drawing.
- Every page prerendered. The projects list is instant.

## Non-goals

- No wobbly sketch filter and no handwriting font.
- No new dependencies.
- No change to routes, locales, analytics, consent or OG images.

## Approaches

1. **Plotter pen (picked).** Hairlines, hatching and the Ridgelines canvas as
   the single decoration. Stays minimal and legible at small sizes.
2. Hand-sketch: displacement filters and a script font. Fights "minimal" and
   hurts legibility.
3. Keep the poster layout and only swap colours. Does not make it compact.

## Design

- **Shell:** 40rem column. Header: name, about, projects, locale, theme.
  Footer: year, source, privacy.
- **Home:** Ridgelines banner (canvas, accent ink, paused off-screen, one still
  frame under reduced motion), name, role line, bio, social links. Then Work,
  Experience, Stack (a line of text) and Activity, each a hairline-ruled
  section with its label in a left column.
- **Activity grid:** outlined cells. Levels 1 to 4 are one stroke, hatch,
  cross-hatch and inked in.
- **Controls:** text links whose underline draws in on hover. The current page
  stays underlined. Buttons are outlined and hatch on hover.
- **Removed:** stamped name, logo marquee and sprite, grain, Barlow Condensed,
  sounds, the local clock, the rubber-thumb segment, skeletons.
- **Kept:** theme toggle with circular wipe, page fade transitions, cookie
  banner.
- **Projects:** the cached repo list is rendered into the static page. Search,
  sort and paging run in the browser and mirror to the URL with
  `history.replaceState`. No request-time rendering.

## Left to the builder

Exact token values, spacing, and copy trims.
