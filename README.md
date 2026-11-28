# Skill Matcher Pro (JobRadar)

Upload your resume once and get a ranked list of job openings from **LinkedIn** and **Naukri** that match your skills and experience level. New matches show up on your dashboard and in a notification bell, each linking to the original job posting.

Built with [Lovable](https://lovable.dev). Lovable project: https://lovable.dev/projects/150a202d-e65a-4555-b337-3f3fffd12dbd

## Features

- Email / Google sign-in (Supabase Auth)
- PDF resume upload with in-browser text extraction (`pdfjs-dist`)
- AI resume scan: extracts headline, skills, years of experience, seniority and locations (Lovable AI Gateway, `google/gemini-3.5-flash`), with a keyword-scan fallback if the AI call fails or no key is set
- Match scoring against a job catalogue: 75% skill overlap + 25% experience-band fit, top 40 matches kept per user
- Notifications when new matches appear
- Save jobs, jump to the original LinkedIn / Naukri posting

## Tech stack

- TanStack Start (React 19, TanStack Router, server functions)
- TypeScript, Vite 8, Nitro
- Tailwind CSS 4, shadcn/ui (Radix), lucide-react, sonner
- Supabase (Postgres, Auth, Row Level Security) via Lovable Cloud
- TanStack Query, React Hook Form, Zod, Recharts

## Project structure

```
src/
  components/        AppShell, SourceLogo, shadcn/ui components
  hooks/             useSession, use-mobile
  integrations/
    supabase/        client, server client, auth middleware, generated types
    lovable/         Lovable cloud auth wrapper
  lib/
    resume.functions.ts   server fns: analyzeResume, refreshMatches
    resume.server.ts      AI scan + match scoring (server only)
    pdf-text.ts           PDF text extraction
  routes/
    index.tsx             landing page
    auth.tsx              sign in / sign up
    _authenticated/       route guard, dashboard, upload
supabase/
  config.toml
  migrations/        schema, RLS policies, seeded job catalogue
```

## Database schema

All tables have Row Level Security enabled.

| Table | Purpose | Access |
|---|---|---|
| `profiles` | One row per user (id, email, full_name), created by trigger `handle_new_user` on signup | Own row only |
| `resumes` | Parsed resumes: file_name, raw_text, headline, skills[], years_experience, seniority, locations[] | Own rows only |
| `jobs` | Public job catalogue (title, company, location, source = linkedin / naukri, min/max years, skills[], salary, external_url). Seeded with ~35 sample jobs in the first migration | Public read |
| `job_matches` | Per-user scored matches (score, matched_skills[], saved), unique on (user_id, job_id) | Own rows only |
| `notifications` | Per-user notifications (title, body, read) | Own rows only |

Note: the `jobs` table is seeded sample data with search-result links, not a live scrape of LinkedIn or Naukri.

## Environment variables

The Lovable-generated `.env` holds the public Supabase URL and publishable (anon) key. Server-side secrets are not in the repo:

| Variable | Where | Purpose |
|---|---|---|
| `VITE_SUPABASE_URL` / publishable key | `.env` | Supabase client |
| `LOVABLE_API_KEY` | Lovable Cloud secret (server only) | AI resume scan. If missing, the app falls back to keyword scanning |

Never commit service-role keys.

## Local development

```sh
git clone <this-repository-url>
cd <repository-name>
npm install      # or: bun install
npm run dev
```

Scripts: `dev`, `build`, `build:dev`, `preview`, `lint`, `format`.

To run against your own Supabase project, create one, apply the SQL in `supabase/migrations/` in order, and update the Supabase env vars. Supabase project ref in `supabase/config.toml`: `euskevevkqaqvyfcenra` (Lovable Cloud).

## Syncing with Lovable

This repo is meant to stay connected to the Lovable project. Avoid force pushes or rewriting pushed history, since commits on the connected branch sync back into the Lovable editor.
