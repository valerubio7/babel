import { BACKGROUND_ID } from "@/features/books/components/BookModal";

/** The library screens, plus the `@modal` slot: the floating book window opens over the mounted library when a card is clicked (see `@modal/(.)[bookId]`). */
export default function LibraryLayout({ children, modal }: LayoutProps<"/library">) {
  return (
    <>
      <div id={BACKGROUND_ID}>{children}</div>
      {modal}
    </>
  );
}
