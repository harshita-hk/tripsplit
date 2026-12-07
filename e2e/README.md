# End-to-end smoke tests (Playwright)

Run against the **hosted Supabase project** from `.env.local` (copy `.env.example`; needs anonymous sign-ins enabled).

```bash
npm run e2e                      # builds into .next-e2e, serves on :3300, runs mobile (Pixel 7) + desktop
npx playwright test e2e/route.spec.ts --project=mobile   # a single spec / project
npx playwright show-report       # HTML report after a run
```

- Every spec starts with "Try the demo trip", so each test works on its own isolated trip copy.
- `realtime.spec.ts` uses two browser contexts (two anonymous users).
- Tests create demo trips on the hosted database; they are only visible to the anonymous user that made them.
- A server already listening on :3300 is reused; otherwise Playwright builds and starts one.

## Rate limit gotcha

Supabase limits **anonymous sign-ins to 30 per hour per IP** by default. `global-setup.ts` therefore signs in once and
every test reuses that session (`e2e/.auth/user.json`, gitignored); only `realtime.spec.ts` creates a second user.
If you see `429 over_request_rate_limit`, wait for the window to pass or raise the limit in the Supabase dashboard
(Authentication → Rate Limits).

`realtime.spec.ts` needs **two** anonymous sign-ins per project (one more than the shared session), so it is the first
spec to fail with a 429 when the project's anonymous rate limit is used up. Status on 8 Dec 2026: the other specs pass
on mobile and desktop; realtime is blocked only by that external limit and passes once sign-ups work.
