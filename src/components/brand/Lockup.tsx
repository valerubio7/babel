import { SealShapes } from "./Seal";
import { WordmarkShapes, type LogoTone } from "./Wordmark";

/** Seal + wordmark on a 336×72 grid. `width` in px (height follows 336:72). Minimum 160 px wide.
 *  `currentColor` drives it: set the text color to the ink on paper, or to the paper color on ink/oxblood (and pass `tone`). */
export function Lockup({ width = 336, tone = "paper", className }: { width?: number; tone?: LogoTone; className?: string }) {
  return (
    <svg width={width} height={(width * 72) / 336} viewBox="0 0 336 72" role="img" aria-label="Babel" className={`block flex-none ${className ?? ""}`}>
      <g transform="translate(0 4)">
        <SealShapes />
      </g>
      <g transform="translate(84 0)">
        <WordmarkShapes tone={tone} />
      </g>
    </svg>
  );
}
