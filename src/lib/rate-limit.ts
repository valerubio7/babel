import { sql } from "drizzle-orm";
import { db } from "@/db";

export const SEARCH_LIMIT = { prefix: "search", max: 30, windowMs: 60_000 };
export const SAVE_LIMIT = { prefix: "book-save", max: 10, windowMs: 60_000 };

/**
 * Per-user fixed window in the `rate_limit` table Better Auth already uses (it survives restarts and is shared by instances).
 * Keys are `<prefix>|<userId>`: Better Auth's are `<ip>|<path>`, so they never collide. One atomic upsert counts the call (random id: only `key` can conflict, so `ON CONFLICT (key)` arbitrates every race);
 * `last_request` here is the start of the window. Returns true when this call is over the limit (blocked calls still count).
 */
export async function overLimit({ prefix, max, windowMs }: typeof SEARCH_LIMIT, userId: string) {
  const key = `${prefix}|${userId}`;
  const now = Date.now();
  const expired = sql`${now - windowMs}::bigint >= rate_limit.last_request`;
  const rows = await db.execute<{ count: number }>(sql`
    INSERT INTO rate_limit (id, key, count, last_request) VALUES (gen_random_uuid()::text, ${key}, 1, ${now}::bigint)
    ON CONFLICT (key) DO UPDATE SET
      count = CASE WHEN ${expired} THEN 1 ELSE rate_limit.count + 1 END,
      last_request = CASE WHEN ${expired} THEN ${now}::bigint ELSE rate_limit.last_request END
    RETURNING count`);
  return rows[0].count > max;
}

/** Set by the proxy (which strips any client-sent copy) when the search it just counted is over the limit. */
export const SEARCH_LIMITED_HEADER = "x-babel-search-limited";
