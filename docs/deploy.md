# Deploying TripSplit

Hosting: Vercel (Next.js). Database/auth/realtime: Supabase (project `tripsplit`, ap-south-1).

## Vercel environment variables

Set these for Production (and Preview if used). Names are listed in `.env.example`.

| Variable | Required | Where it comes from | Notes |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | yes | Supabase → Project Settings → API | Public. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | yes | Supabase → Project Settings → API (anon / publishable key) | Public; protected by RLS. |
| `SUPABASE_SERVICE_ROLE_KEY` | only for seed scripts | Supabase → Project Settings → API | **Server only. Never prefix with `NEXT_PUBLIC_`.** Not needed by the running app. |
| `CRON_SECRET` | yes | Any long random string (`openssl rand -hex 32`) | Vercel Cron sends it as `Authorization: Bearer $CRON_SECRET`; the keepalive route returns 401 without it. |
| `GEMINI_API_KEY` | optional | Google AI Studio | Only for AI stop suggestions; the feature falls back gracefully when unset. |

## Supabase settings

- Authentication → Providers → **Allow anonymous sign-ins: ON** (the app signs users in anonymously).
- Migrations in `supabase/migrations/` are applied in numeric order (0001 … 0005).
- Realtime: tables are added to the `supabase_realtime` publication by `0002_rls.sql`.

## Keepalive cron

`vercel.json` schedules `GET /api/cron/keepalive` daily at 03:00 UTC. It runs one cheap select so the free
Supabase project does not pause. Test it:

```bash
curl -i -H "Authorization: Bearer $CRON_SECRET" https://<your-app>.vercel.app/api/cron/keepalive   # 200 {"ok":true}
curl -i https://<your-app>.vercel.app/api/cron/keepalive                                           # 401
```

## Demo trip

`select clone_demo_trip('Name')` (RPC `clone_demo_trip`) creates an isolated copy of the Rajasthan demo trip for the
signed-in (anonymous) caller.
