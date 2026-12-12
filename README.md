# King of Kings International City Schools — Website & Digital School Platform

The official website and integrated school portal for **King of Kings International City Schools (KOK)**, covering
both divisions:

- **King of Kings Nursery and Primary School** — Nursery 1 – Primary 6
- **King of Kings International High School** — JSS 1 – SSS 3

Built with Vite + React + TypeScript + Tailwind CSS, with optional Firebase (Auth, Firestore, Storage, Functions)
for production data and payments.

---

## Quick start

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production build
npm run check    # TypeScript type check
npm run lint     # ESLint
```

The public website works immediately with no configuration. The portal is backed by **Supabase Auth + Postgres** with
Row Level Security, and falls back to the bundled demo dataset if the network or Supabase is unavailable.

### Demo portal accounts

Open `/portal/login` and click any role to fill the form. The password for all demo accounts is `kok1234`. These are
real Supabase Auth users; their profiles, roles, divisions and linked children live in the `profiles` table.

| Role | Email | Division scope |
| --- | --- | --- |
| School Administrator | `admin@kingofkings.sch.ng` | Both divisions |
| Primary Administrator | `primaryadmin@kingofkings.sch.ng` | Nursery & Primary |
| Secondary Administrator | `secondaryadmin@kingofkings.sch.ng` | High School |
| Registrar | `registrar@kingofkings.sch.ng` | Both divisions |
| Accountant | `accountant@kingofkings.sch.ng` | Both divisions |
| Primary Accountant | `primaryaccountant@kingofkings.sch.ng` | Nursery & Primary |
| Secondary Accountant | `secondaryaccountant@kingofkings.sch.ng` | High School |
| Teacher (Science) | `teacher@kingofkings.sch.ng` | High School |
| Primary Teacher 1 | `primaryteacher1@kingofkings.sch.ng` | Nursery & Primary |
| Primary Teacher 2 | `primaryteacher2@kingofkings.sch.ng` | Nursery & Primary |
| Secondary Teacher 1 | `secondaryteacher1@kingofkings.sch.ng` | High School |
| Secondary Teacher 2 | `secondaryteacher2@kingofkings.sch.ng` | High School |
| Librarian | `librarian@kingofkings.sch.ng` | Both divisions |
| Parent | `parent@kingofkings.sch.ng` | Linked children |
| Student | `student@kingofkings.sch.ng` | Own record |

Portal data is stored server-side in Supabase. Signed-in users hydrate the store from the rows their role may see, and
every local mutation is written back through RLS-checked queries. The browser keeps a `kok:portal-data-v1` cache for
offline continuity (auth uses `kok:portal-auth-v1`); clearing those keys simply re-hydrates from Supabase on next load.
If Supabase cannot be reached, the portal temporarily uses the bundled demo dataset in offline mode.

---

## Deploy online (GitHub → Vercel → Supabase)

The project is ready to deploy without running it locally. `vercel.json` already configures the Vite build, the SPA
rewrites needed for React Router, immutable asset caching and cache rules for the service worker and manifest.

**Live deployment**

- Production: https://kokschool.vercel.app (also https://kokschool-cbners.vercel.app)
- GitHub: https://github.com/cbners-dev/kokschool
- Vercel project: `cbners/kokschool` (account `cashbacksnow@gmail.com`)
- Supabase: `https://fofephefmedoetmmfxuo.supabase.co` — public URL + anon key set as `VITE_SUPABASE_*` in Vercel
  (Production, Preview and Development).

**1. Push to GitHub**

```bash
git init
git add -A
git commit -m "Initial King of Kings portal"
git branch -M main
git remote add origin git@github.com:<your-org>/<repo>.git
git push -u origin main
```

**2. Import on Vercel**

- Add New → Project → import the GitHub repo.
- Framework preset **Vite** is auto-detected. Build `npm run build`, output `dist` — already set in `vercel.json`.
- Node 20+ is enforced by `.nvmrc` and `package.json` `engines`.
- Add the environment variables from `.env.example` under Project Settings → Environment Variables (Production and
  Preview). Only `VITE_*` values are exposed to the browser.

**3. Backend (Supabase)**

The live project is already provisioned:

- Project URL: `https://fofephefmedoetmmfxuo.supabase.co` (ref `fofephefmedoetmmfxuo`).
- `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are set in Vercel for Production, Preview and Development. The anon
  key is public by design; all access is enforced by Row Level Security.
- `supabase/schema.sql` creates `profiles` + `documents`, the helper functions, `updated_at` triggers and the complete
  RLS policy set. It has been applied to the live project.
- `supabase/create-demo-users.mjs` creates/repairs the seven demo Auth users (password `kok1234`) and their profiles.
- The demo dataset has been seeded into `documents` (519 rows across all collections). A fresh project seeds itself
  automatically the first time any user signs in, via the `seed_documents` RPC.
- `scripts/verify-supabase.mjs` re-runs 44 live RLS checks (anonymous submit-only, parent/child isolation, student
  self-access, division-scoped staff, accountant/librarian separation, staff read separation, division admins scoped to
  their own division, privilege-escalation attempts).
- `scripts/seed-fee-categories.mjs` (`npm run db:seed:fees`) publishes the ten default fee categories idempotently;
  `scripts/verify-fee-categories.mjs` and `scripts/verify-site-content.mjs` cover the fee and CMS policies.

To provision another environment:

```powershell
$env:SUPABASE_ACCESS_TOKEN="sbp_..."      # never commit this
$env:SUPABASE_PROJECT_REF="<project-ref>"
npm run db:apply

$env:SUPABASE_URL="https://<project-ref>.supabase.co"
$env:SUPABASE_SERVICE_ROLE_KEY="..."      # server-side script only
npm run db:users

$env:SUPABASE_ANON_KEY="..."
npm run db:verify
```

Never expose the service-role key to the browser and never prefix it with `VITE_`.

**Automatic deploys**

- Connect GitHub to the Vercel account once (Vercel → Account Settings → Login Connections → Connect GitHub), then run
  `vercel git connect --scope cbners` inside this folder.
- After that, every push to `main` redeploys automatically and pull requests receive Vercel preview URLs.
- Until the GitHub connection is made, redeploy manually with `vercel deploy --prod --scope cbners`.

`public/robots.txt` and `public/sitemap.xml` are included for search engines — update the domain in both before
launch, and add the custom domain under Vercel → Project → Settings → Domains.

---

## What is included

### Public website

- Home page with division cards, learning journey, school life, news, events and testimonials
- About page (story, vision, mission, values, leadership messages)
- Dedicated pages for Nursery & Primary and the International High School (curriculum, approach, co-curricular,
  assessment and facilities)
- Admissions: process, requirements, fees overview, FAQ and a working online application form
- School Life gallery with category filters
- News and events/calendar pages
- Facilities, policies, alumni and contact pages
- Contact form that feeds enquiries into the portal
- SEO metadata, Open Graph tags, JSON-LD organisation schema and a sitemap
- Mobile-first navigation with a full-screen menu sheet, safe-area support and large touch targets
- Brand palette extracted from the school crest: gold `#FED104`, red `#EE0101`, black/ink `#0B0B0F`

### Digital school platform (`/portal`)

- Role-based sign-in and protected routes for admins, registrar, teacher, accountant, librarian, parent and student
- **Mobile app-style navigation** — a role-aware bottom tab bar with a full drawer menu, safe-area padding and a
  notification badge, so phone and tablet users reach key screens in one tap
- **Division-scoped access** — staff see only their division, whole-school admins see both
- Dashboard with KPIs, fee-collection chart, enrollment split, recent applications and announcements
- **Admissions pipeline** — search/filter, status workflow, new application capture, printable admission letters
- **Student directory** — search, division filter, rich student profiles (class arm, date of birth, address, previous
  school, emergency contact, medical notes), guardian details, fee/attendance/academic summary, add-student workflow
- **Fees & payments** — billed/collected/outstanding, collection rate, collection-by-class breakdown, arrears
  watchlist, staff-recorded payments, a Paystack online checkout for families (server-verified before the balance
  updates), printable receipts and statements of account, and CSV export
- **Fee categories** — admin/accountant management of the published fee schedule: division-scoped pricing, fee types,
  active/inactive toggles, add/edit/delete, class-specific categories and one-click restore of the ten defaults
- **Learning (LMS)** — class notes, videos, assignments, quizzes and practice tests with due dates, links, filtering
  and teacher publishing tools
- **Timetable** — weekly class timetable by period and day, subject teachers, rooms and teacher publishing tools
- **Results** — term report cards with CA/exam breakdown, grades, averages and printable reports
- **Attendance** — live attendance rates, filter by class, teachers can mark present/late/absent
- **Daily assignments** — teacher publishing with a full question builder (multiple choice, true/false, short answer,
  essay, fill-in-the-blank and matching), file uploads, deadline tracking, automatic objective marking and feedback
- **Weekly Friday quiz challenge** — scheduled windows, one attempt per student, auto-close and auto-submit, shuffled
  questions/options, auto-grading, weekly and cumulative term rankings and anti-cheating notes
- **Points, badges & rewards** — configurable points, 10 achievement badges, points leaderboard and redeemable rewards
  with staff fulfilment
- **Personal student dashboard** — timetable, pending assignments, quiz schedule, scores, attendance, points, badges,
  class rank and announcements in one view
- **Reading club & digital library** — weekend/holiday reading, comprehension challenges and participation tracking
- **AI-powered personal tutor** — Gemini-backed, age-appropriate explanations, hints, practice questions, safety
  filters and a server-enforced daily question limit, with guidance rather than completed homework; falls back to the
  built-in offline lesson guides when the model is unavailable
- **Inter-class academic challenge** — termly competition announcements, rules, dates, preparation materials, class
  scores, rankings and winners
- **Kingdom Builders** — devotionals, Bible knowledge quizzes, character challenges and teacher nominations
- **Academic performance tracker** — subject charts, termly averages, class position, engagement summary and
  downloadable/printable report cards for parents
- **Digital library** — catalogue across divisions, type filters, reservations and librarian management
- **Announcements** — targeted by audience, division, class and category, with post/delete for authorised staff
- **Website enquiries inbox** — read, reply and track contact-form messages
- **Team & roles** — portal users, division scope and a permissions matrix
- **Website content CMS** — admin-only editor for news, events, gallery, testimonials, leadership and site settings;
  published content is read straight from Supabase by the public site
- **Profile** — update personal details, view role/division, sign out

### Student engagement programme

The engagement features are interconnected rather than standalone. Assignments, quiz scores, reading challenges,
competition results, Kingdom Builders recognitions and awards all feed the same points ledger, badge cabinet, class
rankings and the academic performance tracker.

| Feature | Portal route | How it works |
| --- | --- | --- |
| Daily class assignments | `/portal/assignments` | Teachers publish to a class and subject with a full question builder, optional file upload, deadline and points. Students answer online, drafts autosave to the device, and teachers mark and return feedback. Parents see pending, submitted and graded work. |
| Weekly Friday quiz | `/portal/quiz` | Scheduled open/close window, one attempt per student, countdown with auto-submit, shuffled questions/options, automatic objective grading, weekly and cumulative term leaderboards, school-approved prizes and anti-cheating notes. |
| Gamification | `/portal/achievements` | Configurable points for assignments, perfect quizzes, reading, challenges, streaks and completed weekly work; 10 badges; class leaderboard; redeemable rewards with staff fulfilment. |
| Personal dashboard | `/portal` | Timetable for today, pending assignments, next quiz, latest scores, attendance, points, badges, class rank, announcements, fees, tutor and library shortcuts. |
| Reading club & digital library | `/portal/reading` | Weekend/holiday picks, approved stories and books, comprehension challenges with scored answers and participation tracking for staff. |
| AI personal tutor | `/portal/tutor` | Gemini-backed explanations, worked steps, hints and practice questions with child-safety filters, a server-enforced daily limit and guidance instead of completed homework. Falls back to the built-in offline guides if the model is unavailable. |
| Inter-class challenge | `/portal/competitions` | Termly competition announcements, rules, dates, preparation materials, cumulative class scores, rankings and winners. |
| Kingdom Builders | `/portal/kingdom-builders` | Devotionals, Bible knowledge quizzes by level, character challenges, reflections and teacher character nominations. |
| Performance tracker | `/portal/progress` | Subject charts, term averages, class position, engagement summary and printable/downloadable report cards. |
| Targeted announcements | `/portal/announcements` | Audience, division, class and category targeting with parent/student filtering and a portal notification bell. |
| Activity scheduling | `/portal/achievements` → *Points & schedules* | Administrators tune points and the daily assignment, weekly quiz, reading club, tutor, competition and Kingdom Builders schedules so digital work complements the school day. |
| Offline & tablets | all portal routes | Responsive layouts tested from 390px, installable PWA manifest, production app-shell service worker and device-saved assignment drafts for limited connectivity. |

### KOK enhancements over the EduMachine base

- Two-division public website (not present in EduMachine)
- Division-scoped administration and role access
- Admission letter generation and public application capture
- Fee arrears reporting, printable receipts and statements, class collection breakdown, CSV export and parent
  self-service payment flow
- Division-scoped fee-category management with a live published schedule and seeded defaults
- Learning management (notes, videos, assignments, quizzes, practice tests) and weekly timetables
- Rich student records (class arm, previous school, emergency contacts, medical notes, academic summary)
- Digital library catalogue with reservations
- Student engagement programme: daily assignments, weekly quizzes, points/badges/rewards, reading club, AI tutor,
  inter-class competitions, Kingdom Builders devotionals and character challenges
- Parent visibility into assignments, quizzes, reading, points, badges, class rank and downloadable report cards
- Website contact form feeding the portal inbox
- Public CMS-style content model (news, events, gallery categories, policies, facilities)

---

## Project structure

```
src/
  components/
    admissions/      Public application form
    brand/           Logo
    layout/          Public site header, footer, layout
    portal/          Portal layout, guards, shared UI
    ui/              Icons, page hero, section heading, reveal
  config/            Firebase initialisation (legacy optional path)
  data/              Public website content model
  lib/               Supabase client, auth/data sync bridge, engagement/date/points helpers
  pages/             Public pages
    portal/          Portal pages by feature
  store/             Auth store (Supabase session + offline demo fallback), hydrated data store, theme store
  App.tsx            Route map (public + protected portal)
  main.tsx           Entry point (starts auth restore + data sync)
```

## Backend (Supabase) reference

The portal stores every collection as a JSON document row in `public.documents`
(`collection`, `record_id`, `division`, `owner_ids`, `data`) plus an identity row per user in `public.profiles`.
This keeps the UI contract stable while giving the server a single, auditable access model.

- **Auth**: `useAuthStore` signs in through `supabase.auth.signInWithPassword`, restores sessions on reload and loads the
  matching `profiles` row. Sign-out clears the local cache back to the bundled seed.
- **Hydration + write-through**: `src/lib/dataSync.ts` seeds an empty project once, pulls all rows the user may see and
  upserts/deletes local mutations after a short debounce. Failed writes are retried, including on reconnect.
- **Public forms**: anonymous visitors may only insert into `applications` and `enquiries`; they cannot read anything.
- **RLS policies** (all in `supabase/schema.sql`):
  - Public users can create admission applications and contact enquiries, but cannot read any records.
  - Staff are scoped to their division (`HIGH_SCHOOL`, `NURSERY_PRIMARY`, or `ALL` for whole-school admins).
  - Registrars manage applications/students/enquiries/payments; accountants manage fees/payments; librarians manage the
    catalogue; teachers manage learning content, results, attendance and engagement within their division.
  - Portal users can read their own record; parents/students can read linked children and division-appropriate content.
  - Students write only their own submissions, quiz/reading attempts, reflections and redemptions; parents may change
    only library availability or reward stock, never prices or ownership metadata.
  - `profiles` are readable by the owner (staff may read all) and users can only update their own name/title/phone
    (plus their own `avatar_url`).
- **Verification**: `npm run db:verify` runs the live RLS suite using only the public anon key, then removes its test
  rows. `npm run db:verify:content` checks the public CMS (anonymous read, admin publish, other roles denied);
  `npm run db:verify:fees` checks the fee-category path (registrar view-only, accountant writes);
  `npm run db:verify:demo` signs in every account shown on the login page (15/15). Current result:
  **47/47 RLS checks, 7/7 content checks, 10/10 fee checks and 15/15 demo logins passed**; `npm run verify:tutor`
  confirms anonymous callers are rejected and the signed-in tutor path is live. Insert triggers also reject
  rows whose owner list does not match the student in the payload and stop users inserting their own profile or
  changing their role.
- **Role separation audit**: `npm run audit:roles -- [baseUrl]` signs in as ten demo accounts and checks every portal
  route against `src/lib/access.ts` (the same matrix the sidebar and route guards use). It fails if a sidebar link
  leaks a forbidden section, a permitted section is missing from the menu, the dashboard advertises a section the role
  cannot open, or a route guard disagrees with the matrix — 42 checks against a local dev server or deployment.
- **Browser smoke test**: `node scripts/smoke-portal.mjs [baseUrl]` drives headless Chrome through sign-in, the fee
  category screen, add/edit/delete persistence and mobile layouts (33 checks against the live deployment).

## AI tutor

`/portal/tutor` calls the `tutor` Edge Function (`supabase/functions/tutor/index.ts`). The function:

- requires a signed-in portal user — the gateway verifies the JWT and the function calls `auth.getUser()` again;
- keeps the Gemini key server-side (`GEMINI_API_KEY`), so it is never in the browser bundle;
- enforces a daily quota in Postgres through `consume_tutor_question()`; `public.tutor_usage` is unreadable by the
  `anon` and `authenticated` roles, so the limit cannot be reset from the client;
- sends a level-aware child-safety system prompt (no homework answers, no personal data, unsafe topics redirected to
  a trusted adult) and caps input/output size;
- returns `503 not_configured` until the secret exists, and the page then keeps working on its built-in offline lesson
  guides (10 topics) with a visible *Offline guides* badge.

Enable the live model (secrets stay on the server):

```powershell
$env:SUPABASE_ACCESS_TOKEN="sbp_..."      # never commit this
npx supabase secrets set GEMINI_API_KEY="..." GEMINI_MODEL="gemini-3.5-flash-lite" --project-ref <project-ref>
npm run verify:tutor                       # should now report a Gemini reply
```

Redeploy after editing the function with `npx supabase functions deploy tutor --project-ref <project-ref> --yes`.

## Payments

Families pay from `/portal/fees` with Paystack. The browser uses the active Paystack public key; after checkout the
app calls the `verify-payment` Edge Function, which verifies the transaction with Paystack using the server-side
secret key, confirms the signed-in user may pay for that linked student, records the payment idempotently by
reference, and recalculates the student balance from recorded payments. Staff (admin/accountant roles) record
confirmed offline/cash/POS/transfer payments directly.

### Super Admin payment settings (recommended)

Super Admins manage keys in `/portal/payment-settings` (stored in Supabase): choose **Test** or **Live** mode, set the
public keys, and save the secret keys. Secret keys are written through the `payment-config` Edge Function (service
role) and are never exposed to the browser; `verify-payment` reads the active mode's secret server-side.

```powershell
npx supabase functions deploy verify-payment --project-ref <project-ref> --yes
npx supabase functions deploy payment-config --project-ref <project-ref> --yes
```

Fallback (optional): you can still set `VITE_PAYSTACK_PUBLIC_KEY` in the frontend and `PAYSTACK_SECRET_KEY` as a
Supabase secret; managed portal settings take precedence when configured. Until keys are configured, the portal shows a
clear ?not configured / contact school office? message instead of recording an unverified payment.

## Day / night mode

- Every public page, the login screen and every portal page can run in a light (day) or dark (night) theme.
- The switch sits in the public header (desktop actions and the mobile bar), the portal top bar and the login screen.
  It uses the sun/moon icon and updates instantly without a reload.
- The choice is saved in `localStorage` (`kok-theme`) and applied by a small inline script in `index.html` before the
  first paint, so there is no white flash on reload. Visitors with no saved choice follow their OS
  `prefers-color-scheme` and keep following it until they pick a side.
- `src/index.css` remaps the neutral surfaces, text ramps, borders, hover states, status tints and chart grid to the
  brand ink palette. Gold and red brand moments, the crest chip and printed receipts/report cards keep their
  designed colours.
- The browser `theme-color` and `color-scheme` are updated with the theme (dark address bar / native controls).

## Offline & Android/tablet support

- Layouts are responsive and verified down to 390px for parent, student, teacher and admin routes.
- `public/manifest.webmanifest` makes the portal installable on Android and tablets (standalone display, brand icons,
  theme colours).
- `public/sw.js` is a production app-shell service worker: navigation is network-first with an offline fallback, and
  static assets use stale-while-revalidate so previously downloaded learning material remains available.
- Assignment answers and the attached file name autosave to the device as a draft, so work can be prepared offline
  and finished later. Drafts are cleared automatically on successful submission.
- The portal shows an offline banner while `navigator.onLine` is false. Server-backed data is cached locally and
  queued writes are retried when the connection returns; if Supabase is unreachable the portal falls back to the bundled
  demo dataset so lessons can continue.
- The service worker is only registered in production builds, so Vite HMR is unaffected during development.

## Brand assets

The school crest is stored in `public/brand/` at multiple sizes with `favicon.png` and `apple-touch-icon.png` at the
site root. Replace these files with updated artwork when available.

## Content placeholders

School contact details, leadership names and event dates live in `src/data/school.ts`. They are clearly marked as
placeholders where relevant and should be confirmed by the school before launch. News, event dates and gallery
categories are already structured for CMS-style editing.
