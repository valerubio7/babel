import LibraryPage from "../page";

export const instant = false; // per-request session

/** No full page for a book: the layout renders the library (this page renders nothing of its own), and `../@modal/[bookId]` opens the window over it (a click from the library gets `../@modal/(.)[bookId]`). */
export default LibraryPage;
