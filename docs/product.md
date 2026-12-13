# Babel — Product

> A library that feels like a curated collection, not a spreadsheet.

## The idea

Babel is a web app to register the books you own. Most book trackers are lists: rows, columns, star ratings, progress bars. Babel goes the other way. **The covers are the interface.** They live in a masonry grid where every card keeps the real proportion of its cover, so a pocket paperback, a tall hardcover and a square art book sit side by side the way they would on a real shelf. The page reads like an editorial spread.

Babel started as a personal tool, but it is deployed publicly so anyone who wants it can sign up and keep their own library.

## Principles

1. **Covers first.** Every screen gives the cover more space than any control. Metadata stays quiet until you ask for it.
2. **Real proportions.** A cover is never cropped or forced into a fixed ratio. If we do not know the ratio, we have not finished adding the book.
3. **Curated, not tracked.** No streaks, goals, percentages or social feeds. The library is a collection you look at, not a dashboard you report to.
4. **Fast to add.** Search by title or ISBN, pick the right edition, done. Upload your own photo only when search fails.
5. **Your data is yours.** Private by default.

## Who it is for

- **Primary:** one reader with a physical and digital collection who wants to *see* it, and who knows which edition sits on their shelf.
- **Secondary:** other readers who find Babel and sign up. Every account is a separate, private library.

## What a book is

| Field | Values | Notes |
| --- | --- | --- |
| Title | text | Required. |
| Authors | one or more, ordered | "Good Omens" has two authors, and the order matters. |
| Cover | image | Required. Width and height are stored so the grid knows the ratio before the image loads. |
| Reading status | `pending` · `reading` · `finished` | Default `pending`. |
| Format | `physical` · `digital` | Required. |
| Registered at | date | When the book was added to Babel. Set automatically. |

## Core flows (MVP)

1. **Sign up / sign in.** Email + password.
2. **See the library.** Masonry grid of covers, newest first. Filter by status and format. The grid reflows with motion when filters change.
3. **Add a book.**
   1. Type a title or ISBN.
   2. Babel shows matching editions with their covers (Open Library first, Google Books as fallback).
   3. Pick one, adjust title or authors if needed, choose status and format, save.
   4. If no edition matches, or the cover is wrong, upload your own image.
4. **Open a book.** See the cover large, with title, authors, status, format and registered date. Change the status in one click. Edit or delete.

## Out of scope (for now)

Ratings and reviews, reading progress (pages, percent), reading goals, social features (follows, feeds, likes), public profiles, lending, bulk import from Goodreads or StoryGraph, tags and shelves, mobile apps.

Each one can come later as its own decision. None of them belongs in the first version.

## Candidates after the MVP

- **Export** your library as JSON or CSV.
- **Sign in with Google.**
- **Public sharing.** A read-only public link to your library fits the "collection" idea.

## Open product questions

- **Duplicates.** Two copies of the same book (a physical and a digital edition) are two separate books. That is the simplest rule, and it matches "the books you own".
