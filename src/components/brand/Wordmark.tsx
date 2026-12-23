/** The wordmark: spaced capitals B A B E L, the A without a crossbar and with a diamond in its counter, closed by a colophon rule.
 *  Letters are paths, not text, so it renders the same on every OS. Drawn on a 252×72 grid. */

export type LogoTone = "dark" | "light" | "oxblood";

// The diamond is the only accent in the logotype. Tones are named for the ground: "dark" is the dark page (default; rose diamond),
// "light" is a light ground (oxblood diamond), "oxblood" is the oxblood plate (diamond in the text color).
const ACCENT: Record<LogoTone, string> = {
  light: "var(--color-accent)",
  dark: "var(--color-accent-on-ink)",
  oxblood: "currentColor",
};

// Letters sit on the baseline y=50, cap height 32. Each glyph is drawn around x=0 and translated to its centre.
const B =
  "M-12.5 -32H2C9 -32 12.5 -28.5 12.5 -24.3C12.5 -20.7 10.2 -18.2 6.3 -17.2V-17C11.2 -16.4 14 -13.3 14 -8.7C14 -3.2 10 0 3 0H-12.5V-1.5H-9.5V-30.5H-12.5ZM-5.3 -30.4V-18.2H0C4.6 -18.2 6.7 -20.6 6.7 -24.3C6.7 -28 4.6 -30.4 0 -30.4ZM-5.3 -16.4V-1.6H1.5C6.4 -1.6 8.4 -4.6 8.4 -9C8.4 -13.4 6.4 -16.4 1.5 -16.4Z";
const E =
  "M-11 -32H10.5V-23.5H9.2C8.9 -28 7 -30.4 3 -30.4H-3.8V-17.2H3C5.5 -17.2 6.2 -18.6 6.5 -21H7.6V-11.2H6.5C6.2 -13.6 5.5 -15.6 3 -15.6H-3.8V-1.6H2.5C7.5 -1.6 9 -4.5 9.8 -8.5H11V0H-11V-1.5H-8V-30.5H-11Z";
const L = "M-10.5 -32H0V-30.5H-3.3V-1.6H4.5C9 -1.6 10.5 -4.5 11 -8.5H12.2V0H-10.5V-1.5H-7.5V-30.5H-10.5Z";
// A: thick left leg, hairline right leg, serifs as rules (as the artboard does).
const A = "M71.5 18H77.2L63 50H56.2zM77.2 18H78.8L93.6 50H91.6z";

/** The wordmark's shapes, `currentColor`, for use inside another `<svg>` (viewBox 0 0 252 72). */
export function WordmarkShapes({ tone = "dark" }: { tone?: LogoTone }) {
  const accent = ACCENT[tone];
  return (
    <g aria-hidden="true" fill="currentColor">
      <path d={B} transform="translate(22 50)" />
      <path d={A} />
      <path d="M52 50H66M87 50H98" stroke="currentColor" strokeWidth="1.8" fill="none" />
      <path d="M74.5 33.5l3.2 4.5-3.2 4.5-3.2-4.5z" fill={accent} />
      <path d={B} transform="translate(126 50)" />
      <path d={E} transform="translate(178 50)" />
      <path d={L} transform="translate(230 50)" />
      <path d="M6 63H114M138 63H246" stroke="currentColor" strokeWidth="1" fill="none" />
      <path d="M126 57.5l4.6 2.7v5.6l-4.6 2.7-4.6-2.7v-5.6z" fill={accent} />
    </g>
  );
}

/** `width` in px (height follows the 252:72 ratio). Minimum 160 px wide; narrower, use the Seal alone. */
export function Wordmark({ width = 252, tone = "dark", className }: { width?: number; tone?: LogoTone; className?: string }) {
  return (
    <svg width={width} height={(width * 72) / 252} viewBox="0 0 252 72" role="img" aria-label="Babel" className={`block flex-none ${className ?? ""}`}>
      <WordmarkShapes tone={tone} />
    </svg>
  );
}
