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

The public website works immediately with no configuration. The portal runs in **demo mode** with realistic seed
data stored in the browser, so it can be evaluated before Firebase is connected.

### Demo portal accounts

Open `/portal/login` and click any role to fill the form. The password for all demo accounts is `kok1234`.

| Role | Email | Division scope |
| --- | --- | --- |
| School Administrator | `admin@kingofkings.sch.ng` | Both divisions |
| Registrar | `registrar@kingofkings.sch.ng` | Both divisions |
| Accountant | `accountant@kingofkings.sch.ng` | Both divisions |
| Teacher | `teacher@kingofkings.sch.ng` | High School |
| Librarian | `librarian@kingofkings.sch.ng` | Both divisions |
| Parent | `parent@kingofkings.sch.ng` | Linked children |
| Student | `student@kingofkings.sch.ng` | Own record |

Demo data is persisted in the browser under `kok:portal-data-v1` (auth uses `kok:portal-auth-v1`). Remove those keys
to restore the original seed data.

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

- Create a Supabase project and copy the Project URL and **anon** key into `VITE_SUPABASE_URL` and
  `VITE_SUPABASE_ANON_KEY`.
- Enable Row Level Security on every table and mirror the access model in `firebase/firestore.rules` (own record,
  linked children, division-scoped staff).
- Until the Supabase client is wired in, the portal keeps running on persisted demo data, so the deployed site is
  fully usable for review.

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
  watchlist, payment recording, printable receipts and statements of account, CSV export, parent “pay now” flow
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
- **AI-powered personal tutor** — age-appropriate explanations, hints, practice questions, safety filters and a daily
  question limit, with guidance rather than completed homework
- **Inter-class academic challenge** — termly competition announcements, rules, dates, preparation materials, class
  scores, rankings and winners
- **Kingdom Builders** — devotionals, Bible knowledge quizzes, character challenges and teacher nominations
- **Academic performance tracker** — subject charts, termly averages, class position, engagement summary and
  downloadable/printable report cards for parents
- **Digital library** — catalogue across divisions, type filters, reservations and librarian management
- **Announcements** — targeted by audience, division, class and category, with post/delete for authorised staff
- **Website enquiries inbox** — read, reply and track contact-form messages
- **Team & roles** — portal users, division scope and a permissions matrix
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
| AI personal tutor | `/portal/tutor` | Age-appropriate explanations, worked steps, hints and practice questions with child-safety filters and guidance instead of completed homework. |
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
  config/            Firebase initialisation (optional)
  data/              Public website content model
  lib/               Class-name helper, engagement/date/points helpers, shared question model
  pages/             Public pages
    portal/          Portal pages by feature
  store/             Auth store (demo + role model), data store (demo data)
  App.tsx            Route map (public + protected portal)
  main.tsx           Entry point
```

## Connecting Firebase (production)

1. Create a Firebase project and enable **Authentication (Email/Password)**, **Firestore**, **Storage** and
   **Functions** as needed.
2. Copy `.env.example` to `.env.local` and fill in the `VITE_FIREBASE_*` values.
3. Deploy the rules in `firebase/firestore.rules` and `firebase/storage.rules`.
4. Replace the demo auth in `src/store/useAuthStore.ts` with Firebase Auth calls, and replace the seed data in
   `src/store/useDataStore.ts` with Firestore queries. The role and division model is already defined and is the
   contract the UI uses.
5. Configure Paystack/Flutterwave with your public key (`VITE_PAYSTACK_PUBLIC_KEY`) and move charge verification to a
   Cloud Function so secrets never reach the browser.

> The current `ApplicationForm` writes to Firestore when Firebase is configured, and always keeps a local portal copy
> so admissions staff can see it immediately in demo mode.

### Security model

Firestore rules use custom claims (`role` and `division`) and enforce:

- Public users can create admission applications and contact enquiries, but cannot read any records.
- Staff can read students/applications only within their division claim.
- Only admins/registrars can update application status.
- Only accountants/admins can write payments.
- Only librarians/admins can write library resources.
- Portal users can read their own record; parents can read linked children.
- Engagement collections (assignments, quizzes, reading, points, badges, rewards, competitions, devotionals,
  character challenges and settings) are readable by signed-in users, writable by teachers/librarians/admins within
  their division, and students can only write their own submissions, attempts, reflections and redemptions.
- One quiz attempt per student and point-balance checks are intended to be enforced in Cloud Functions/transactions
  when Firebase is connected.

## Offline & Android/tablet support

- Layouts are responsive and verified down to 390px for parent, student, teacher and admin routes.
- `public/manifest.webmanifest` makes the portal installable on Android and tablets (standalone display, brand icons,
  theme colours).
- `public/sw.js` is a production app-shell service worker: navigation is network-first with an offline fallback, and
  static assets use stale-while-revalidate so previously downloaded learning material remains available.
- Assignment answers and the attached file name autosave to the device as a draft, so work can be prepared offline
  and finished later. Drafts are cleared automatically on successful submission.
- The portal shows an offline banner while `navigator.onLine` is false. Demo data already persists in local storage;
  when Firebase is connected, queued writes/submissions should be replayed on reconnect.
- The service worker is only registered in production builds, so Vite HMR is unaffected during development.

## Brand assets

The school crest is stored in `public/brand/` at multiple sizes with `favicon.png` and `apple-touch-icon.png` at the
site root. Replace these files with updated artwork when available.

## Content placeholders

School contact details, leadership names and event dates live in `src/data/school.ts`. They are clearly marked as
placeholders where relevant and should be confirmed by the school before launch. News, event dates and gallery
categories are already structured for CMS-style editing.
