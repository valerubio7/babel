import type { Status } from "../filters";

// Empty circle = pending, half-filled = reading, filled = finished.
export function StatusIcon({ status, size = 14 }: { status: Status; size?: number }) {
  return (
    <svg className="block flex-none" width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <circle cx="8" cy="8" r="6.25" fill={status === "finished" ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.5" />
      {status === "reading" && <path d="M8 1.75a6.25 6.25 0 0 1 0 12.5z" fill="currentColor" />}
    </svg>
  );
}
