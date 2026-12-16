"use server";

import { revalidatePath } from "next/cache";
import { deleteBook, updateBook, updateStatus, type BookActionState } from "../actions";

// The book actions themselves revalidate nothing. Behind the window the library page is still mounted (and in the router cache) with the old list:
// revalidating /library after each action (also when it ends in redirect()) makes the grid pick up the new status, title, cover or the missing book.
type Action = (prev: BookActionState, formData: FormData) => Promise<BookActionState>;
const refreshLibrary = (action: Action): Action => async (prev, formData) => {
  try {
    return await action(prev, formData);
  } finally {
    revalidatePath("/library");
  }
};

export async function changeStatus(prev: BookActionState, formData: FormData) {
  return refreshLibrary(updateStatus)(prev, formData);
}
export async function saveBook(prev: BookActionState, formData: FormData) {
  return refreshLibrary(updateBook)(prev, formData);
}
export async function removeBook(prev: BookActionState, formData: FormData) {
  return refreshLibrary(deleteBook)(prev, formData);
}
