# Google sign-in

Sign in and sign up with Google through Better Auth's built-in Google provider, next to the existing email + password forms.
Branch `feat/google-sign-in`. Security-sensitive (auth): own commit, independent verification.

## Specs

- **S1 — Google sign-in.** "como se podria implementar un inicio de sesion por google?" / "bueno vamos y guiame paso a paso". `/sign-in` and `/sign-up` show a "Continue with Google" button. It starts Google's OAuth flow through Better Auth (`/api/auth/sign-in/social`, callback `/api/auth/callback/google`). A Google account with no Babel account gets a new account; a Google account already linked signs in. Both land on `/library` with the normal session cookie.
- **S2 — No implicit linking (decision, L2).** If a Babel account with the same email already exists without Google linked (email + password), the Google sign-in neither links the accounts nor signs in; the user returns to `/sign-in` with a clear message, and the existing user, its accounts and sessions stay unchanged.
- **S3 — Config.** `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are required and validated in `readAuthConfig` (same rules as the other auth variables: missing → clear startup error).
- **S4 — Docs.** README, `docs/architecture.md` and `docs/deploy.md` describe the variables and the Google Cloud setup (redirect URI `<BETTER_AUTH_URL>/api/auth/callback/google`).

## Tasks

- [x] T1 — S1-S4 — Google provider, button, no implicit linking, config, tests, docs — inline — commit: 0466727
- [x] T2 — S1 — manual end-to-end check with real Google credentials (user creates the OAuth client) — user — evidence: L8 (dev log: callback → /library; account_not_linked for a password email)

## Log

- **L1** (user, original request, verbatim): "como se podria implementar un inicio de sesion por google?" then "bueno vamos y guiame paso a paso"
- **L2** (decision): of the three options proposed (no linking / link only from a signed-in session / verify emails), the recommended "no linking" was accepted with "bueno vamos". Reason: email + password sign-up does not verify emails, so implicit linking would allow a pre-account takeover.
- **L3** (constraint): `.env.example` is a sensitive path blocked to the agent; the user adds the two variables there.
- **L4** (evidence): Better Auth 1.7.30 links implicitly by default when both emails are verified; removing `disableImplicitLinking` makes the "never linked" test fail (redirects to `/library`). First full run 283 pass / 3 fail: tests that replayed every hidden field of `/sign-in` (now two forms) and an assertion on raw HTML (Next's RSC payload holds the URL); tests fixed, app code unchanged.
- **L5** (verify, gentle-ai-verify): S1-S4 met, no blockers. Probes: missing state cookie, forged state and replayed state all refused with `state_mismatch`. Advisory: the public `/api/auth/sign-in/social` accepts any `callbackURL` when the request has no cookie (Better Auth `origin-check`), effectively a self-redirect because the state cookie binds the flow to the requester; the app's action hard-codes both URLs. Its two suggested regression tests (mixed-case/unverified email; CSRF state) were added.
- **L6** (verify 2, test delta): emailForm and submitForm form selection met; the mixed-case test did not guard `disableImplicitLinking` (local user unverified, refused by `requireLocalEmailVerified`). Fixed by verifying the local user; without the flag both linking tests now fail. Full suite before the fix: 288 pass, lint 0.
- **L7** (native review): commit 0466727, lenses risk + reliability, approved and acknowledged (lineage review-1bf07a1264d94372), no findings returned.
- **L8** (user, verbatim): "si me anduvo pero creo q hay cosas q siguen fallan analiza los logs del comando bun run dev o probalo vos". Real Google sign-in worked (log: callback → /library; a second Google account with an email already used by a password account got account_not_linked, as S2 requires). Dev log showed `Route "/sign-in": Next.js encountered URL data during prerendering` on every load: the page reads `searchParams` without the project's `export const instant = false`. Fixed with that line; fresh dev log 0 errors; build, lint, routes/hardening/google tests 48 pass. `/library` "uncached data" warning is pre-existing (route untouched). Local dev failed first because the user's `.env` still points DATABASE_URL at port 5433 (DB moved to 5434 in 573e0db); `.env` is blocked to the agent.
- **L9** (delivery): PR #18 opened; native review of the full slice (bd6d05a..4de10c6) approved, one advisory (R1-001, callbackURL on the public social endpoint), not addressed.
