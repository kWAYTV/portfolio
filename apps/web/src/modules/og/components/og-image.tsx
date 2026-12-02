interface OgImageProps {
  description?: string;
  subtitle?: string;
  title: string;
}

/* Satori cannot read CSS custom properties; these mirror the light theme in
 * tokens.css: black print on white paper. */
const PAPER = "#fafafa";
const INK = "#0d0d0d";
const ON_INK = "#fafafa";
const ON_INK_2 = "rgba(250, 250, 250, 0.82)";
const ON_INK_MUTED = "rgba(250, 250, 250, 0.62)";

const WIDTH = 1200;
const HEIGHT = 630;
/** The block of ink carrying the text ends here; the dither takes over. */
const BLOCK = 390;
const MARGIN = 80;

/** The print grid, scaled up for a 1200px card. */
const PITCH = 10;
const DOT = 8;
/** 4×4 Bayer matrix: the order in which cells switch on as tone rises. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(
  (rank) => (rank + 0.5) / 16
);

/**
 * One still frame of the site's hero edge (`DitherWaves`): solid above a wavy
 * crest, then swells rolling away below it, in ordered dither. Returned as an
 * SVG data URI, since Satori draws images but not a thousand positioned dots.
 */
function ditherEdge(width: number, height: number) {
  const columns = Math.ceil(width / PITCH);
  const rows = Math.ceil(height / PITCH);
  let d = "";

  for (let column = 0; column < columns; column += 1) {
    const crest =
      0.22 +
      0.1 * Math.sin(column * 0.068 + 0.6) +
      0.07 * Math.sin(column * 0.164 - 1.2) +
      0.05 * Math.sin(column * 0.032 + 2);
    for (let row = 0; row < rows; row += 1) {
      const depth = row / rows - crest;
      const fade = Math.max(0, 1 - depth * 1.4);
      const swell = 0.5 + 0.5 * Math.cos(depth * 28);
      const tone = depth <= 0 ? 1 : fade * fade * (0.35 + 0.65 * swell);
      if (tone > (BAYER[(row % 4) * 4 + (column % 4)] as number)) {
        d += `M${column * PITCH} ${row * PITCH}h${DOT}v${DOT}h-${DOT}z`;
      }
    }
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><path fill="${INK}" d="${d}"/></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const EDGE = ditherEdge(WIDTH, HEIGHT - BLOCK);

/** The share card: the home hero, as a still. */
export function OgImage({ title, description, subtitle }: OgImageProps) {
  return (
    <div
      style={{
        background: PAPER,
        display: "flex",
        flexDirection: "column",
        height: "100%",
        width: "100%",
      }}
    >
      <div
        style={{
          background: INK,
          display: "flex",
          flexDirection: "column",
          height: BLOCK,
          justifyContent: "space-between",
          padding: `${MARGIN - 16}px ${MARGIN}px 20px`,
          width: "100%",
        }}
      >
        <div style={{ color: ON_INK_MUTED, fontSize: 26 }}>{subtitle}</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div
            style={{
              color: ON_INK,
              fontSize: title.length > 16 ? 92 : 112,
              fontWeight: 600,
              letterSpacing: "-0.045em",
              lineHeight: 1,
            }}
          >
            {title}
          </div>
          {description ? (
            <div
              style={{
                color: ON_INK_2,
                fontSize: 32,
                lineHeight: 1.35,
                maxWidth: 900,
              }}
            >
              {description}
            </div>
          ) : null}
        </div>
      </div>
      {/* biome-ignore lint/performance/noImgElement: rendered by Satori, not the browser */}
      <img alt="" height={HEIGHT - BLOCK} src={EDGE} width={WIDTH} />
    </div>
  );
}
