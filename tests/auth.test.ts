import { beforeAll, describe, expect, test } from "bun:test";
import { authFetch, cookiesOf, getSessionUser, hasSessionCookie, resetDb, signUp } from "./helpers";

beforeAll(async () => {
  await resetDb();
});

describe("Better Auth email + password", () => {
  test("sign-up returns success, sets a session cookie and the user is signed in", async () => {
    const res = await signUp("ada@example.com");
    expect(res.status).toBe(200);
    expect(hasSessionCookie(res)).toBe(true);
    const body = (await res.json()) as { user: { email: string; name: string } };
    expect(body.user.email).toBe("ada@example.com");
    const me = await getSessionUser(cookiesOf(res));
    expect(me?.user.email).toBe("ada@example.com");
    expect(me?.user.name).toBe("Ada Lovelace");
  });

  test("sign-up with an already registered email fails and creates no second account", async () => {
    await signUp("dup@example.com");
    const res = await signUp("dup@example.com", "another-password");
    expect(res.status).toBe(422);
    expect(((await res.json()) as { code: string }).code).toBe("USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL");
    expect(hasSessionCookie(res)).toBe(false);
    // Only the first password works: no second account/credential was created.
    const bad = await authFetch("/sign-in/email", { body: { email: "dup@example.com", password: "another-password" } });
    expect(bad.status).toBe(401);
    const { db } = await import("../src/db");
    const { user } = await import("../src/db/schema");
    const { eq } = await import("drizzle-orm");
    expect(await db.select().from(user).where(eq(user.email, "dup@example.com"))).toHaveLength(1);
  });

  test("sign-up with a 7-character password fails and creates no user", async () => {
    const res = await signUp("short@example.com", "1234567");
    expect(res.status).toBe(400);
    expect(((await res.json()) as { code: string }).code).toBe("PASSWORD_TOO_SHORT");
    expect(hasSessionCookie(res)).toBe(false);
    const login = await authFetch("/sign-in/email", { body: { email: "short@example.com", password: "1234567" } });
    expect(login.status).toBe(401);
  });

  test("sign-in with correct credentials sets a session cookie and get-session returns the user", async () => {
    await signUp("in@example.com", "correct-horse", "Grace Hopper");
    const res = await authFetch("/sign-in/email", { body: { email: "in@example.com", password: "correct-horse" } });
    expect(res.status).toBe(200);
    expect(hasSessionCookie(res)).toBe(true);
    const me = await getSessionUser(cookiesOf(res));
    expect(me?.user.email).toBe("in@example.com");
    expect(me?.user.name).toBe("Grace Hopper");
  });

  test("sign-in with a wrong password fails and sets no session cookie", async () => {
    await signUp("wrong@example.com");
    const res = await authFetch("/sign-in/email", { body: { email: "wrong@example.com", password: "not-the-password" } });
    expect(res.status).toBe(401);
    expect(((await res.json()) as { code: string }).code).toBe("INVALID_EMAIL_OR_PASSWORD");
    expect(hasSessionCookie(res)).toBe(false);
  });

  test("sign-out invalidates the session", async () => {
    const cookie = cookiesOf(await signUp("out@example.com"));
    expect((await getSessionUser(cookie))?.user.email).toBe("out@example.com");
    const res = await authFetch("/sign-out", { body: {}, cookie });
    expect(res.status).toBe(200);
    // The old cookie no longer resolves to a session, even if the browser kept it.
    expect(await getSessionUser(cookie)).toBeNull();
  });
});

describe("rejected requests leave no trace", () => {
  test("unknown email gets the same 401 as a wrong password", async () => {
    const res = await authFetch("/sign-in/email", { body: { email: "nobody@example.com", password: "whatever-pass" } });
    expect(res.status).toBe(401);
    expect(((await res.json()) as { code: string }).code).toBe("INVALID_EMAIL_OR_PASSWORD");
    expect(hasSessionCookie(res)).toBe(false);
  });

  test("rejected sign-in and rejected 7-char sign-up create no session or user row", async () => {
    const { db } = await import("../src/db");
    const { session, user } = await import("../src/db/schema");
    const { count } = await import("drizzle-orm");
    const total = async (t: typeof session | typeof user) => (await db.select({ n: count() }).from(t))[0].n;
    await resetDb();
    await authFetch("/sign-in/email", { body: { email: "nobody@example.com", password: "whatever-pass" } });
    await signUp("tiny@example.com", "1234567");
    expect(await total(session)).toBe(0);
    expect(await total(user)).toBe(0);
  });

  test("the session cookie is HttpOnly and SameSite=Lax", async () => {
    await signUp("flags@example.com");
    const res = await authFetch("/sign-in/email", { body: { email: "flags@example.com", password: "correct-horse" } });
    const cookie = res.headers.getSetCookie().find((c) => c.includes("session_token="))!;
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=Lax");
  });
});

describe("data isolation", () => {
  // No public interface for books/authors yet: verified through SQL on babel_test.
  test("deleting a user cascades to their books and authors only", async () => {
    const { db } = await import("../src/db");
    const { author, book, user } = await import("../src/db/schema");
    const { eq } = await import("drizzle-orm");
    const a = (await (await signUp("owner@example.com")).json()) as { user: { id: string } };
    const b = (await (await signUp("other@example.com")).json()) as { user: { id: string } };
    for (const id of [a.user.id, b.user.id]) {
      await db.insert(author).values({ userId: id, name: "Borges" });
      await db.insert(book).values({
        userId: id, title: "Ficciones", format: "physical", coverKey: "k", coverWidth: 1, coverHeight: 1,
      });
    }
    await db.delete(user).where(eq(user.id, a.user.id));
    expect(await db.select().from(book).where(eq(book.userId, a.user.id))).toHaveLength(0);
    expect(await db.select().from(author).where(eq(author.userId, a.user.id))).toHaveLength(0);
    expect(await db.select().from(book).where(eq(book.userId, b.user.id))).toHaveLength(1);
    expect(await db.select().from(author).where(eq(author.userId, b.user.id))).toHaveLength(1);
  });

  test("a book cannot reference a user that does not exist", async () => {
    const { db } = await import("../src/db");
    const { book } = await import("../src/db/schema");
    await expect(async () => {
      await db.insert(book).values({
        userId: "ghost", title: "x", format: "digital", coverKey: "k", coverWidth: 1, coverHeight: 1,
      });
    }).toThrow();
  });
});
