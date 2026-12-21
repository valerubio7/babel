"use client";

import { useState, type ChangeEventHandler } from "react";
import { PREVIEW } from "./EditionCard";

/**
 * Cover drop zone. The real file input covers the whole zone, so click, keyboard and drop all work natively (also without JavaScript);
 * JavaScript only adds the drag highlight. Children of the zone ignore the pointer so the input receives every event.
 */
export function DropZone({
  preview,
  fileName,
  hint,
  required,
  describedBy,
  invalid,
  onChange,
}: {
  preview: string | null;
  fileName: string | null;
  hint: string;
  required: boolean;
  describedBy: string;
  invalid: boolean;
  onChange: ChangeEventHandler<HTMLInputElement>;
}) {
  const [over, setOver] = useState(false);
  return (
    <div
      data-dropzone
      onDragEnter={() => setOver(true)}
      onDragLeave={() => setOver(false)}
      onDrop={() => setOver(false)}
      className={`relative flex items-center gap-s5 rounded-control border border-dashed px-s6 py-s5 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-accent-on-ink max-[760px]:flex-col max-[760px]:px-s5 max-[760px]:text-center ${
        over ? "border-solid border-accent-on-ink bg-band" : invalid ? "border-ink bg-surface" : "border-muted bg-surface"
      }`}
    >
      <input
        id="cover"
        name="cover"
        type="file"
        accept="image/*"
        required={required}
        aria-label="Cover image"
        aria-invalid={invalid ? true : undefined}
        aria-describedby={describedBy}
        onChange={onChange}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
      />
      <span aria-hidden="true" className="pointer-events-none block w-[72px] flex-none">
        {preview ? (
          <span className={PREVIEW}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preview} width={72} height={108} alt="" className="block h-full w-full object-cover" />
          </span>
        ) : (
          <svg width="32" height="32" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="mx-auto block">
            <path d="M16 21V6M10 12l6-6 6 6M5 21v4h22v-4" />
          </svg>
        )}
      </span>
      <span className="pointer-events-none block min-w-0 flex-1">
        <span className="block font-serif text-hero">{fileName ?? "Drop your cover image here"}</span>
        <span id="cover-hint" className="mt-0.5 block font-sans text-meta text-muted">
          {hint}
        </span>
      </span>
      <span aria-hidden="true" className="btn-ghost pointer-events-none">
        {fileName ? "Change image" : "Choose image"}
      </span>
    </div>
  );
}
