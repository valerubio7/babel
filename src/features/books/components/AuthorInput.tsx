"use client";

import { useId, useState } from "react";
import { suggestAuthors } from "../suggest-authors";
import { INPUT } from "./AddBookForm";

/**
 * One author field with suggestions from the user's existing authors (WAI-ARIA combobox with a listbox popup).
 * Without JavaScript it is the plain text input it always was; picking an option fills in the existing name exactly.
 */
export function AuthorInput({ label, value, onChange, names }: { label: string; value: string; onChange: (value: string) => void; names: string[] }) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const options = open ? suggestAuthors(value, names) : [];
  const expanded = options.length > 0;
  const optionId = (i: number) => `${listId}-${i}`;
  const pick = (name: string) => {
    onChange(name);
    setOpen(false);
    setActive(-1);
  };

  return (
    <div className="relative min-w-0 flex-1">
      <input
        name="author"
        type="text"
        role="combobox"
        aria-label={label}
        aria-autocomplete="list"
        aria-expanded={expanded}
        aria-controls={expanded ? listId : undefined}
        aria-activedescendant={expanded && active >= 0 ? optionId(active) : undefined}
        autoComplete="off"
        value={value}
        onChange={(ev) => {
          onChange(ev.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onBlur={() => setOpen(false)}
        onKeyDown={(ev) => {
          if (ev.key === "Escape" && expanded) {
            ev.preventDefault();
            ev.stopPropagation(); // closes the list, not the floating window
            setOpen(false);
          } else if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
            ev.preventDefault();
            if (!expanded) return setOpen(true);
            setActive((active + (ev.key === "ArrowDown" ? 1 : -1) + options.length) % options.length);
          } else if (ev.key === "Enter" && expanded && active >= 0) {
            ev.preventDefault(); // picks the option instead of submitting the form
            pick(options[active]);
          }
        }}
        className={INPUT}
      />
      {expanded && (
        <ul
          id={listId}
          role="listbox"
          aria-label={`${label} suggestions`}
          className="absolute inset-x-0 top-full z-10 mt-s1 list-none overflow-hidden rounded-control border border-line bg-surface py-s1 shadow-[0_8px_24px_rgb(0_0_0/0.08)]"
        >
          {options.map((name, i) => (
            <li
              key={name}
              id={optionId(i)}
              role="option"
              aria-selected={i === active}
              onMouseDown={(ev) => ev.preventDefault()} // keeps the focus in the input, so the blur doesn't close the list before the click lands
              onClick={() => pick(name)}
              className={`min-h-11 cursor-pointer px-s3 py-s2 font-sans text-body ${i === active ? "font-semibold text-accent-on-ink underline underline-offset-4" : "text-muted hover:text-ink"}`}
            >
              {name}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
