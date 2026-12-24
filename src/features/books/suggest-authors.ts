// Same accent- and case-insensitive normalization as the library search (filters.ts), plus whitespace collapsing.
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim().replace(/\s+/g, " ");

function distance(a: string, b: string) {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = row;
  }
  return prev[b.length];
}

/** Cost of one typed word against the words of a name: prefix 0, inside a word 1, a typo 2 + distance; null when nothing fits. */
function wordCost(token: string, words: string[]) {
  let best: number | null = null;
  for (const w of words) {
    let cost: number | null = null;
    if (w.startsWith(token)) cost = 0;
    else if (w.includes(token)) cost = 1;
    else if (token.length >= 4) {
      // Compared with the whole word and with its start (the word may still be half typed); 1 typo, 2 from 8 letters.
      const d = Math.min(distance(token, w), distance(token, w.slice(0, token.length)));
      if (d <= (token.length >= 8 ? 2 : 1)) cost = 2 + d;
    }
    if (cost !== null && (best === null || cost < best)) best = cost;
  }
  return best;
}

/**
 * The user's own author names that match or resemble `query`, best first, at most `limit`.
 * Every typed word must fit some word of the name (prefix, inside, or within a small typo), ignoring case and accents.
 * An exact existing name yields nothing: there is nothing left to suggest. Ties keep the order of `names`.
 */
export function suggestAuthors(query: string, names: string[], limit = 5): string[] {
  const q = norm(query);
  if (!q) return [];
  const normed = names.map(norm);
  if (normed.includes(q)) return [];
  const tokens = q.split(" ");
  const scored: { name: string; score: number; index: number }[] = [];
  names.forEach((name, index) => {
    const words = normed[index].split(" ");
    let score = normed[index].startsWith(q) ? 0 : 1; // the whole text opening the name beats words found further in
    for (const t of tokens) {
      const c = wordCost(t, words);
      if (c === null) return;
      score += c;
    }
    scored.push({ name, score, index });
  });
  return scored
    .sort((a, b) => a.score - b.score || a.name.length - b.name.length || a.index - b.index)
    .slice(0, limit)
    .map((s) => s.name);
}
