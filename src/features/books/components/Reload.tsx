"use client";

import { useEffect } from "react";

/**
 * Loads the current URL as a document. The book window's interception also catches soft navigations to /library/new (a dynamic segment takes any
 * text), which then keep the page they came from; this turns that navigation into a hard one, where no interception applies.
 */
export function Reload() {
  useEffect(() => window.location.reload(), []);
  return null;
}
