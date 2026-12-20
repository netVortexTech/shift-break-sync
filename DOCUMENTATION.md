# Lunch Break Scheduler — Project Documentation

A web app for scheduling staff lunch breaks across three shifts. Employees pick their name and a 30-minute slot; supervisors approve, manage capacity and staff, and every approved break is synced to a formatted Google Sheet.

This document explains how the project is put together: folder structure, components, business logic, database and APIs, how the frontend talks to the backend, and the design system (colours and fonts).

---

## Contents

1. [Tech stack](#1-tech-stack)
2. [Architecture at a glance](#2-architecture-at-a-glance)
3. [Folder structure](#3-folder-structure)
4. [Routes and pages](#4-routes-and-pages)
5. [Components](#5-components)
6. [State and business logic](#6-state-and-business-logic)
7. [Backend: database, security and functions](#7-backend-database-security-and-functions)
8. [APIs and how the frontend talks to the backend](#8-apis-and-how-the-frontend-talks-to-the-backend)
9. [Main flows](#9-main-flows)
10. [Google Sheets sync](#10-google-sheets-sync)
11. [Design system: colours, fonts, motion](#11-design-system-colours-fonts-motion)
12. [UX conventions](#12-ux-conventions)
13. [Configuration, environment and deployment](#13-configuration-environment-and-deployment)
14. [Development](#14-development)
15. [Known gaps and notes](#15-known-gaps-and-notes)

---

## 1. Tech stack

| Layer | Technology |
|---|---|
| Framework | React 18 + TypeScript 5.8, built with Vite 5 (SWC plugin) |
| Routing | React Router 6 (`BrowserRouter`) |
| Styling | Tailwind CSS 3.4 + `tailwindcss-animate`, CSS variables for theming |
| UI kit | shadcn/ui (Radix UI primitives) in `src/components/ui` |
| Icons | `lucide-react` 0.462 |
| Animation | `framer-motion` 12 + a custom canvas particle effect |
| Notifications | `sonner` toasts |
| Backend | Supabase: Postgres, Auth, Realtime, Edge Functions (Deno) |
| Spreadsheet | Google Sheets API v4 (service account), called from the Edge Function |
| Excel import/export | `xlsx` |
| Tests | Vitest (+ Testing Library), Playwright fixture |
| Tooling | ESLint 9, Drizzle Kit (schema placeholder), Lovable (`lovable-tagger`) |

---

## 2. Architecture at a glance

```mermaid
flowchart LR
  subgraph Browser["Browser — React SPA"]
    EP["Employee page /"]
    LP["Login /login"]
    AP["Supervisor dashboard /admin"]
    CTX["AppContext + AuthContext"]
    EP --> CTX
    LP --> CTX
    AP --> CTX
  end

  subgraph Supabase
    AUTH["Auth — email + password"]
    DB[("Postgres — employees, lunch_requests, app_settings, user_roles")]
    RT["Realtime — postgres_changes + presence"]
    FN["Edge Function — sync-to-sheets"]
  end

  GS[("Google Sheet — RAW_DATA + one tab per date")]

  CTX -- "supabase-js: select / insert / update / delete" --> DB
  CTX -- "rpc: has_role, get_all_users, delete_user" --> DB
  CTX -- "signIn / signUp / signOut" --> AUTH
  DB -- "change events" --> RT
  RT -- "live updates" --> CTX
  CTX -- "functions.invoke + user JWT" --> FN
  FN -- "has_role check" --> DB
  FN -- "service account OAuth" --> GS
```

- There is **no custom server**. The React app talks directly to Supabase with the public (publishable) key; **Row Level Security** and **database triggers** enforce the rules.
- **Employees do not log in.** They read the employee list and create lunch requests anonymously. Validation (name exists, slot not full, one request per shift) happens in Postgres triggers.
- **Supervisors log in** with Supabase Auth. Admin rights come from the `user_roles` table, checked with the `has_role()` function.
- **Realtime** keeps every open screen in sync: a new request appears on the supervisor dashboard instantly, and an approval updates the employee's screen.
- **Google Sheets** is written only by the `sync-to-sheets` Edge Function, which holds the Google service-account key as a secret.

---

## 3. Folder structure

```text
shift-break-sync/
├── index.html                    # HTML shell: title, favicon (betpawa-logo.svg), theme-color
├── public/
│   ├── betpawa-logo.svg          # Brand logo (SVG wrapping a transparent PNG) — used everywhere
│   ├── _redirects                # SPA fallback for Netlify
│   ├── placeholder.svg
│   └── robots.txt
├── src/
│   ├── main.tsx                  # React entry — mounts <App />
│   ├── App.tsx                   # Providers + routes
│   ├── index.css                 # Theme tokens (CSS variables), fonts, base styles
│   ├── App.css                   # Vite template leftover (not imported)
│   ├── pages/
│   │   ├── EmployeePage.tsx      # "/"       booking page for staff
│   │   ├── LoginPage.tsx         # "/login"  supervisor sign-in / sign-up
│   │   ├── AdminPage.tsx         # "/admin"  supervisor dashboard (sidebar + bottom tabs)
│   │   ├── Index.tsx             # Template page (not routed)
│   │   └── NotFound.tsx          # "*"       404
│   ├── components/
│   │   ├── SlotGrid.tsx          # Selectable 30-min slots with remaining capacity
│   │   ├── ScheduleView.tsx      # Approved breaks grouped by slot (optional remove)
│   │   ├── PendingRequests.tsx   # Approve / reject queue
│   │   ├── ShiftSelector.tsx     # Night / Morning / Afternoon switch (sets active shift)
│   │   ├── EmployeeManager.tsx   # Add / rename / remove / import / export employees
│   │   ├── AdminManager.tsx      # Approve, revoke and delete supervisor accounts
│   │   ├── ProtectedRoute.tsx    # Guards /admin (login, admin role, first-login password)
│   │   ├── FirstLoginPasswordDialog.tsx  # Forces a new password on first sign-in
│   │   ├── TrainingGuide.tsx     # Bilingual (English / Swahili) guided tour
│   │   ├── WelcomeParticles.tsx  # Brand particle burst + greeting on entry
│   │   ├── ConfirmDialog.tsx     # Branded confirmation for destructive actions
│   │   ├── NavLink.tsx           # Router link helper
│   │   └── ui/                   # shadcn/ui primitives (button, card, sheet, alert-dialog, …)
│   ├── context/
│   │   ├── AppContext.tsx        # All scheduling data + mutations + realtime
│   │   └── AuthContext.tsx       # Session, admin role, presence, sign-in/out
│   ├── lib/
│   │   ├── shifts.ts             # Shift definitions, slot generation, shift dates
│   │   ├── excel.ts              # downloadXlsx / readNamesFromFile (xlsx)
│   │   ├── password-change.ts    # First-login password rules (+ tests)
│   │   └── utils.ts              # cn() class-name helper
│   ├── integrations/supabase/
│   │   ├── client.ts             # Supabase client (env-configured)
│   │   ├── previewAuthStorage.ts # Auth storage helper used by the client
│   │   └── types.ts              # Generated database types
│   ├── hooks/                    # use-mobile, use-toast (shadcn)
│   ├── types/lunch.ts            # ShiftName, Shift, TimeSlot, LunchRequest, Employee
│   └── test/                     # Vitest setup + example test
├── supabase/
│   ├── config.toml               # Project + function config
│   ├── functions/sync-to-sheets/index.ts   # Edge Function (Deno) → Google Sheets
│   └── migrations/               # 16 SQL migrations: tables, RLS, triggers, functions
├── drizzle/                      # Drizzle Kit scaffold (schema intentionally blank)
├── netlify.toml / vercel.json    # Hosting config (SPA rewrites)
├── tailwind.config.ts            # Tailwind theme → CSS variables, fonts
├── vite.config.ts, tsconfig*.json, eslint.config.js, postcss.config.js, vitest/playwright configs
├── AGENTS.md / README.md / roadmap.md
└── DOCUMENTATION.md              # This file
```

---

## 4. Routes and pages

Defined in `src/App.tsx`. Provider order: `QueryClientProvider → TooltipProvider → Sonner (toasts) → AuthProvider → AppProvider → BrowserRouter`.

| Route | Page | Who | Purpose |
|---|---|---|---|
| `/` | `EmployeePage` | Everyone (no login) | Pick your name, choose a slot, submit, see today's schedule |
| `/login` | `LoginPage` | Supervisors | Sign in or create an account (needs admin approval) |
| `/admin` | `AdminPage` inside `ProtectedRoute` | Supervisors with the admin role | Manage requests, schedule, settings and team |
| `*` | `NotFound` | — | 404 with a link back to booking |

**Dashboard sections** live in the URL hash so the browser/phone **Back** button moves between them and each section can be linked: `/admin#requests` (default), `/admin#schedule`, `/admin#settings`, `/admin#team`.

### `ProtectedRoute` decision order

1. Auth still loading → logo + spinner.
2. No user → redirect to `/login`.
3. User is not an admin → "Access Denied" screen.
4. User must change password (`user_metadata.must_change_password`) → `FirstLoginPasswordDialog`.
5. Otherwise → render the dashboard.

### Page layouts

- **EmployeePage** — charcoal header with logo and date; status row (active shift, live "Booking open" indicator, "Today's schedule" jump on phones); booking card with a 1-2-3 step indicator (name → slot → submit); the employee's current request status; `SlotGrid`; `ScheduleView` in a side card (sticky on desktop); footer. On phones a submit bar slides up from the bottom once a slot is chosen.
- **LoginPage** — two columns on desktop (branded charcoal panel with feature list + form), single column on phones. Inline validation, show/hide password.
- **AdminPage** — desktop: charcoal **sidebar** (Requests, Schedule, Settings, Team + Start Tour, Employee Page, Sign Out). Phones/tablets: **bottom tab bar** + ☰ drawer (shadcn `Sheet`). Main area: breadcrumb header with Copy Link, page title, controls bar (shift selector, slot visibility switch, Approve All, Re-sync, Reset), four stat cards, then the active section.

---

## 5. Components

| Component | Responsibility | Data it uses |
|---|---|---|
| `SlotGrid` | Renders all slots for the active shift; colour shows availability (available / 1 left / full / selected); calls `onSelect(range)` | `generateSlots`, `getSlotCount`, `getMaxPerSlot` |
| `ScheduleView` | Approved requests grouped by slot; with `allowDelete`, supervisors can remove a person (confirmation required) | `requests`, `deleteRequest` |
| `PendingRequests` | Pending queue with per-row Approve / Reject and loading state | `approveRequest`, `rejectRequest` |
| `ShiftSelector` | Changes the **global** active shift for everyone | `setActiveShift` |
| `EmployeeManager` | Add (validated), rename, remove (confirmed), Excel/CSV import with progress, Excel export, search | `employees`, `addEmployee`, `updateEmployee`, `deleteEmployee`, `xlsx` |
| `AdminManager` | Lists all accounts with online status; approve / revoke (confirmed) / delete (confirmed); Excel export; retry on load error | Supabase `rpc('get_all_users')`, `user_roles`, `rpc('delete_user')`, presence |
| `ProtectedRoute` | Access control for `/admin` | `useAuth` |
| `FirstLoginPasswordDialog` | Requires a new password the first time an account signs in | `changeInitialPassword` |
| `TrainingGuide` | `TourDialog` + `useTrainingGuide()`: step-by-step tour in English and Swahili | — |
| `WelcomeParticles` | Canvas confetti in brand colours + greeting, once per browser session per area (`site` / `admin`), skipped for reduced-motion users | `sessionStorage` |
| `ConfirmDialog` | Branded `AlertDialog`; shows a spinner and stays open if the action fails | — |
| `ui/button` | shadcn button + `loading` prop (spinner, disabled) and press feedback (`active:scale`) | — |

---

## 6. State and business logic

### 6.1 `AppContext` (`src/context/AppContext.tsx`)

Single source of truth for scheduling data. Exposed through `useApp()`:

| Field / method | What it does |
|---|---|
| `activeShift`, `setActiveShift(s)` | Current shift for the whole site (stored in `app_settings.active_shift`) |
| `requests` | Lunch requests for **today and tomorrow** (night-shift records live on tomorrow's date) |
| `addRequest(name, slot)` | Inserts a `pending` request for the active shift and its shift date |
| `approveRequest(id)` / `rejectRequest(id)` | Updates status; approval then re-syncs that shift to Google Sheets |
| `bulkApprove()` | Approves every pending request of the active shift, then re-syncs |
| `deleteRequest(id)` | Deletes; if it was approved, re-syncs the sheet |
| `resetSchedule()` | Deletes all requests for today and tomorrow |
| `getSlotCount(range)` | Pending + approved count for a slot (active shift/date) |
| `employees`, `addEmployee`, `updateEmployee`, `deleteEmployee` | Employee list CRUD |
| `spreadsheetId`, `setSpreadsheetId` | Google Sheet link/ID (only admins can read it) |
| `slotsVisible`, `setSlotsVisible` | Whether employees can see and book slots |
| `maxPerSlot`, `setMaxPerSlot`, `getMaxPerSlot` | Capacity per slot per shift (1–10, default 3) |
| `regenerateSheet()` | Re-sends all approved requests for today and tomorrow to rebuild the sheet |
| `resyncShift(shift)` | Replaces the sheet's rows for one shift/date with the database's approved list |
| `loading` / `ready` | `ready` is true once employees, settings and requests have all loaded (drives skeletons) |

**Error contract:** every mutation throws when Supabase returns an error, so the UI can show a precise message. `SheetSyncError` means the database change worked but Google Sheets did not update — the UI shows a warning and suggests **Re-sync**. Sheet calls retry once after 1.2 s.

### 6.2 `AuthContext` (`src/context/AuthContext.tsx`)

| Field / method | What it does |
|---|---|
| `user`, `session`, `loading` | From `supabase.auth.getSession()` + `onAuthStateChange` |
| `isAdmin` | `rpc('has_role', { _user_id, _role: 'admin' })` after every session change |
| `onlineIds` | Presence on channel `online-supervisors`; each signed-in user tracks itself |
| `signIn`, `signUp`, `signOut` | Supabase email + password auth |
| `changeInitialPassword(pw, confirm)` | Validates (`lib/password-change.ts`), updates the password and clears `must_change_password` |

### 6.3 Shifts and slots (`src/lib/shifts.ts`)

| Shift | Hours | Lunch window (first/last hour excluded) | Slots |
|---|---|---|---|
| Night | 00:00–08:00 | 01:00–07:00 | 12 × 30 min |
| Morning | 08:00–16:00 | 09:00–15:00 | 12 × 30 min |
| Afternoon | 16:00–24:00 | 17:00–23:00 | 12 × 30 min |

- `generateSlots(shift)` builds `{ id, start, end, shift }` objects; `formatSlotRange` gives `"09:00 – 09:30"` (stored as `lunch_time`).
- `getShiftDate(shift)` — the **operating date**: morning/afternoon use today; night uses today before 08:00 and **tomorrow** after 08:00, so evening bookings land on the right night.
- `localYmd(date)` formats in **local time** (not UTC) to avoid date shifts.

### 6.4 Business rules (where they are enforced)

| Rule | Frontend | Database |
|---|---|---|
| Name must be on the employee list | Name must be picked from the list | `validate_employee_name` trigger |
| One active request per employee per shift/date | Shows the existing request, disables the grid | `prevent_duplicate_employee_request` trigger + unique constraint |
| Slot capacity (per shift setting) | Shows "x spots left" / "Full" | `check_slot_capacity` trigger |
| Rebooking after a rejection | — | `cleanup_rejected_before_insert` removes the old rejected row |
| Only supervisors approve, delete, change settings | Dashboard behind `ProtectedRoute` | RLS policies using `has_role()` |

---

## 7. Backend: database, security and functions

### 7.1 Tables

```mermaid
erDiagram
  employees {
    uuid id PK
    text name UK
    timestamptz created_at
  }
  lunch_requests {
    uuid id PK
    text employee_name
    text shift "morning | afternoon | night"
    text lunch_time "09:00 – 09:30"
    text status "pending | approved | rejected"
    date date
    timestamptz created_at
  }
  app_settings {
    uuid id PK
    text key UK
    text value
    timestamptz updated_at
  }
  user_roles {
    uuid id PK
    uuid user_id FK "auth.users"
    app_role role "admin"
    uuid granted_by FK "auth.users"
    timestamptz created_at
  }
  employees ||--o{ lunch_requests : "validated by name"
```

- `lunch_requests` has a unique constraint `unique_employee_slot (employee_name, shift, date, lunch_time)`.
- `user_roles` is unique on `(user_id, role)`; rows cascade when the auth user is deleted.

**`app_settings` keys**

| Key | Example | Read by |
|---|---|---|
| `active_shift` | `morning` | Everyone |
| `slots_visible` | `true` | Everyone |
| `max_per_slot_night` / `_morning` / `_afternoon` | `3` | Everyone + Edge Function |
| `spreadsheet_id` | Sheet link or ID | **Admins only** |

### 7.2 Row Level Security

| Table | Read | Insert | Update | Delete |
|---|---|---|---|---|
| `employees` | Anyone | Admins | Admins | Admins |
| `lunch_requests` | Anyone | Anyone (validated by triggers) | Admins | Admins |
| `app_settings` | Anyone except `spreadsheet_id`; admins read all | Admins | Admins | — |
| `user_roles` | Admins | Admins | — | Admins |

### 7.3 Database functions and triggers

| Name | Type | Purpose |
|---|---|---|
| `has_role(_user_id, _role)` | Function | True if the user holds the role; used by RLS, the app and the Edge Function |
| `get_all_users()` | Function (RPC) | Lists accounts (id, email, created_at) for the Team section |
| `delete_user(_user_id)` | Function (RPC) | Deletes an account; raises "Only admins can delete users" otherwise |
| `check_slot_capacity` | Trigger, before insert on `lunch_requests` | Raises "This time slot is full (maximum N people allowed)" |
| `validate_employee_name` | Trigger, before insert | Raises "Invalid employee name" if the name is not in `employees` |
| `prevent_duplicate_employee_request` | Trigger, before insert/update | Raises "Employee … already has a request for this shift" |
| `cleanup_rejected_before_insert` | Trigger, before insert | Removes a previous rejected row so the person can book again |
| `confirm_user_on_admin_grant` | Trigger, after insert on `user_roles` | Confirms the account when a supervisor is approved |

The frontend maps these messages to friendly toasts (for example "This slot is already full. Please choose another one.").

### 7.4 Realtime

Tables in the `supabase_realtime` publication: `lunch_requests`, `app_settings`, `employees`.

| Channel | Listens to | Effect |
|---|---|---|
| `requests-changes` | INSERT / UPDATE / DELETE on `lunch_requests` | New requests, approvals and removals appear live |
| `settings-changes` | `app_settings` | Active shift, slot visibility and capacity update live |
| `employees-changes` | `employees` | Name list reloads |
| `admin-roles-changes` | `user_roles` | Supervisor list reload (see notes in section 15) |
| `online-supervisors` | Presence | Online/offline dots in the Team section |

### 7.5 Migrations timeline

| Date | Change |
|---|---|
| 2026-03-15 | Core tables, open RLS, realtime for requests and settings |
| 2026-03-17 | Employee update/delete policies |
| 2026-03-19 | `app_role` enum, `user_roles`, `has_role()`, `get_all_users()` |
| 2026-04-01 | Slot capacity trigger; realtime for employees |
| 2026-04-08 | `delete_user()` |
| 2026-04-11 | `unique_employee_slot` constraint |
| 2026-05-02 | Lock down writes to admins (settings, employees, request updates/deletes) |
| 2026-05-14 | Capacity reads the per-shift setting |
| 2026-05-28 | Hide `spreadsheet_id` from the public; employee-name validation; realtime off for `user_roles` |
| 2026-05-31 | Duplicate-request prevention; trigger re-ordering |
| 2026-07-22 | Clean up rejected rows before a new insert |
| 2026-08-20 | Confirm user when admin role is granted |

---

## 8. APIs and how the frontend talks to the backend

### 8.1 Connection

`src/integrations/supabase/client.ts` creates one Supabase client from two Vite environment variables:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY` (public key — safe in the browser because RLS protects the data)

Signed-in supervisors automatically send their JWT, so RLS can check `has_role(auth.uid(), 'admin')`.

### 8.2 Data calls (supabase-js)

| Purpose | Call |
|---|---|
| Load employees | `from('employees').select('name').order('name')` |
| Load settings | `from('app_settings').select('value').eq('key', …)` |
| Load requests | `from('lunch_requests').select('*').in('date', [today, tomorrow])` |
| Book | `from('lunch_requests').insert({ employee_name, shift, lunch_time, status: 'pending', date })` |
| Approve / reject | `from('lunch_requests').update({ status }).eq('id', id)` |
| Approve all | `update({ status: 'approved' }).in('id', ids)` |
| Remove / reset | `delete().eq('id', id)` / `delete().in('date', [today, tomorrow])` |
| Settings | `from('app_settings').upsert({ key, value, updated_at }, { onConflict: 'key' })` |
| Employees | `insert({ name })`, `update({ name }).eq('name', old)`, `delete().eq('name', name)` |
| Roles | `from('user_roles').insert({ user_id, role: 'admin', granted_by })` / `.delete()` |
| RPC | `rpc('has_role')`, `rpc('get_all_users')`, `rpc('delete_user')` |
| Auth | `auth.signInWithPassword`, `auth.signUp`, `auth.signOut`, `auth.updateUser` |

### 8.3 Edge Function API — `sync-to-sheets`

`POST /functions/v1/sync-to-sheets` via `supabase.functions.invoke('sync-to-sheets', { body })`.

- **Auth:** `Authorization: Bearer <user JWT>`. The function verifies the token and requires `has_role(…, 'admin')`. Returns **401** without a valid token and **403** for non-admins. (`verify_jwt = false` in `config.toml` because the function does its own check.)
- **Request body**

```json
{
  "spreadsheetId": "1AbC…",
  "rows": [["2026-12-21", "morning", "Amina J.", "12:00 – 12:30", "approved", "2026-12-21T09:14:00Z"]],
  "replace": { "shift": "morning", "date": "2026-12-21" }
}
```

  - Row columns: `Date, Shift, Employee, Time, Status, Timestamp`.
  - With `replace`: the function **removes every RAW_DATA row for that shift and date, then writes the given rows** (the authoritative list from the database). `rows` may be empty.
  - Without `replace`: rows are **appended** (used by Regenerate Sheet).
- **Response:** `200 { "success": true, "updatedRows": n }` or `500 { "success": false, "error": "…" }`.
- **Secrets:** `GOOGLE_SERVICE_ACCOUNT_KEY` (service-account JSON), `SUPABASE_URL`, `SUPABASE_ANON_KEY`.

### 8.4 Request lifecycle (frontend ↔ backend)

```mermaid
sequenceDiagram
  autonumber
  participant E as Employee page
  participant DB as Supabase Postgres
  participant RT as Realtime
  participant S as Supervisor dashboard
  participant F as sync-to-sheets
  participant G as Google Sheets

  E->>DB: insert lunch_requests (pending)
  Note over DB: triggers check name, duplicates, capacity
  DB-->>E: ok, or error message for a toast
  DB->>RT: INSERT event
  RT-->>S: new row appears in Requests
  S->>DB: update status = approved (admin RLS)
  DB->>RT: UPDATE event
  RT-->>E: card switches to "Your lunch is confirmed"
  S->>DB: select approved rows for shift + date
  S->>F: invoke with rows + replace and user JWT
  F->>DB: has_role(user, admin)
  F->>G: rewrite RAW_DATA rows, rebuild date tabs
  F-->>S: success, or error → "Use Re-sync"
```

---

## 9. Main flows

### 9.1 Employee booking

1. Open `/` → welcome particles (once per session) → skeletons until data is ready.
2. Type and **pick** a name from the list (Enter selects a single match).
3. If the person already has a request for this shift, a status card shows it (pending or approved) and the grid is disabled.
4. If the supervisor has opened slots, pick a slot → submit (inline on desktop, bottom bar on phones).
5. Toast confirms; the status card shows "Request sent!" and updates live when approved.

### 9.2 Supervisor sign-in

```mermaid
flowchart TD
  A["/login"] --> B{"Valid email and password?"}
  B -- no --> A
  B -- yes --> C["signInWithPassword"]
  C --> D["/admin → ProtectedRoute"]
  D --> E{"has_role admin?"}
  E -- no --> F["Access Denied — ask an admin"]
  E -- yes --> G{"must_change_password?"}
  G -- yes --> H["FirstLoginPasswordDialog"]
  G -- no --> I["Dashboard + welcome particles"]
  H --> I
```

New accounts created with **Sign up** cannot use the dashboard until an existing supervisor approves them in **Team → Manage Supervisors**.

### 9.3 Daily supervisor routine

1. Choose the shift (this changes the active shift for everyone).
2. Turn **Slots** on so employees can book.
3. Approve requests one by one or **Approve All**.
4. Check **Schedule**; remove someone if needed (confirmation).
5. Use **Re-sync** if a sheet update failed; **Reset** clears today's and tonight's requests (confirmation).

---

## 10. Google Sheets sync

- One spreadsheet, configured in **Settings → Google Sheets Sync** (link or ID). It must be shared with the service account's email.
- **`RAW_DATA` tab** — every approved request as a row: Date, Shift, Employee, Time, Status, Timestamp.
- **Date tabs** (for example `December 21`) — rebuilt for **today and tomorrow** after every sync: sections for Night, Morning and Afternoon, each with a title row, a header row `Time Slot | Agent 1 … Agent N` (N = the shift's capacity), one row per slot, and 3 spacer rows.
- Sheet colours per shift: Morning (amber), Afternoon (teal-blue), Night (purple); bold centred headers, light borders, 180 px time column, 250 px agent columns.
- Date tabs older than 48 hours are deleted automatically.
- **Copy Link** in the dashboard header copies the team's sheet link.

---

## 11. Design system: colours, fonts, motion

### 11.1 Brand

Colours come from the betPawa logo: **charcoal `#26292E`** and **lime `#99E401`**, with white. Lime on white is hard to read (about 1.6:1 contrast), so text and icons on light backgrounds use a darker **ink lime `#497A00`** (about 5.2:1).

Rules of thumb:

- Lime is for **fills** (buttons, active states, highlights); text on lime is charcoal.
- Charcoal is for **headers, sidebars and bottom bars**; text on charcoal is white, accents lime.
- Use `text-primary-ink` (not `text-primary`) for lime-coloured text or icons on white.
- Amber and red are kept for meaning (almost full / full / errors).

### 11.2 Colour tokens

Defined as HSL CSS variables in `src/index.css` (`:root`) and mapped to Tailwind colours in `tailwind.config.ts`, so classes like `bg-primary` or `text-slot-pending` follow the theme.

| Token | HSL | Hex | Used for |
|---|---|---|---|
| `--background` | 220 10% 96% | `#F4F4F6` | Page background |
| `--foreground` | 218 10% 16% | `#25282D` | Body text (≈ logo charcoal) |
| `--card` / `--popover` | 0 0% 100% | `#FFFFFF` | Cards, menus |
| `--primary` | 80 99% 45% | `#99E401` | Buttons, active items, highlights |
| `--primary-foreground` | 218 10% 16% | `#25282D` | Text on lime |
| `--primary-ink` | 84 100% 24% | `#497A00` | Lime-coloured text/icons on light backgrounds |
| `--secondary` | 218 8% 92% | `#E9EAEC` | Secondary surfaces |
| `--muted` | 218 8% 94% | `#EEEFF1` | Muted surfaces, skeletons |
| `--muted-foreground` | 218 7% 40% | `#5F646D` | Secondary text |
| `--accent` | 80 85% 93% | `#F2FCDE` | Hover backgrounds (lime tint) |
| `--destructive` | 0 72% 51% | `#DC2828` | Delete / reset / errors |
| `--border` / `--input` | 218 9% 87% | `#DBDDE1` | Borders, inputs |
| `--ring` | 84 100% 24% | `#497A00` | Keyboard focus ring |
| `--header-bg` | 218 10% 16% | `#25282D` | Header, sidebar, bottom bars |
| `--header-foreground` | 0 0% 100% | `#FFFFFF` | Text on charcoal |
| `--slot-available` / `-bg` | 84 100% 24% / 80 90% 93% | `#497A00` / `#F3FDDD` | Open slot, approved |
| `--slot-warning` / `-bg` | 38 92% 50% / 38 92% 95% | `#F59F0A` / `#FEF5E7` | 1 spot left, pending approval badge |
| `--slot-full` / `-bg` | 0 72% 51% / 0 72% 96% | `#DC2828` / `#FCEDED` | Full slot |
| `--slot-pending` / `-bg` | 218 10% 30% / 218 10% 93% | `#454A54` / `#EBEDEF` | Pending requests |
| `--sidebar-*` | — | — | shadcn sidebar tokens (lime primary, charcoal text) |
| `--radius` | 0.75rem | — | Base corner radius |

Extra details: text selection is lime at 35% opacity; the browser `theme-color` is charcoal `#26292E`.

### 11.3 Typography

| Role | Font | How it is applied |
|---|---|---|
| Body / UI | **Inter** | `font-family` on `:root` in `index.css`; Tailwind `font-body` |
| Headings and numbers | **Space Grotesk** | All `h1–h6` in `index.css`; Tailwind `font-heading` |

Both fonts load from Google Fonts through the `@import` at the top of `src/index.css`. Sizes follow Tailwind's scale (for example page titles `text-2xl`, card titles `text-lg`, labels `text-xs uppercase tracking-wider`).

### 11.4 Icons, logo and motion

- **Icons:** lucide-react, outline style, usually `w-4 h-4` in buttons and `w-5 h-5` in titles.
- **Logo:** `public/betpawa-logo.svg` (192 px, transparent background) — tab icon, headers, sidebar, login, 404, loading screen, welcome greeting.
- **Motion:** framer-motion for entrances (fade + slide), the sliding active highlight in the sidebar and bottom bar (`layoutId`), section transitions, and the mobile submit bar. Buttons scale to 97% when pressed. The welcome particle burst lasts about 2.6 s and is skipped when the device asks for reduced motion.

### 11.5 Responsive breakpoints

Tailwind defaults: `sm` 640 px, `md` 768 px, `lg` 1024 px, `xl` 1280 px.

| Screen | Supervisor dashboard | Employee page |
|---|---|---|
| Phone (< 640 px) | Bottom tab bar + ☰ drawer, 3-column shift picker, full-width action buttons | Full-width name search, 2-column slots, bottom submit bar, "Today's schedule" jump |
| Tablet (640–1023 px) | Bottom tab bar, inline controls | 3-column slots, inline submit |
| Desktop (≥ 1024 px) | Fixed charcoal sidebar | Two columns with sticky schedule |

---

## 12. UX conventions

| Rule | How it is implemented |
|---|---|
| Immediate feedback | `active:scale-[0.97]` on buttons; `loading` prop shows a spinner |
| Loading states | `Skeleton` placeholders until `ready`; spinners for long actions |
| Progress | Booking steps 1-2-3; Excel import progress bar |
| Success | Specific `toast.success` messages; status card after booking |
| Errors | Mutations throw; friendly `toast.error` with what to do; `SheetSyncError` → warning + Re-sync |
| Validation | Inline red messages under fields (login, employee names, sheet link) |
| Consistency | Theme tokens only; `ConfirmDialog` instead of browser dialogs |
| Responsive | Section 11.5 |
| Navigation | Sidebar / bottom tabs, breadcrumb, page titles in the browser tab, Back button between sections |
| No duplicates | Buttons disabled while running; confirmations for reset, remove, delete and revoke |

---

## 13. Configuration, environment and deployment

| Item | Where | Notes |
|---|---|---|
| Frontend env | `.env` | `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` |
| Function secrets | Supabase dashboard → Edge Functions → Secrets | `GOOGLE_SERVICE_ACCOUNT_KEY`, `SUPABASE_URL`, `SUPABASE_ANON_KEY` |
| Function config | `supabase/config.toml` | `[functions.sync-to-sheets] verify_jwt = false` (checked in code) |
| SPA routing | `netlify.toml`, `public/_redirects`, `vercel.json` | All paths rewrite to `index.html` |
| Lovable | `lovable-tagger`, `AGENTS.md` | Lovable syncs with the `main` branch; publish from Lovable to go live |

---

## 14. Development

```bash
npm install          # or: bun install
npm run dev          # Vite dev server
npm run build        # production build to dist/
npm run preview      # serve the build locally
npm run lint         # ESLint
npm run test         # Vitest (password rules etc.)
```

Database changes go in a new SQL file under `supabase/migrations/` (timestamped). Deploy the Edge Function with the Supabase CLI: `supabase functions deploy sync-to-sheets`.

To change the brand colours, edit the variables in `src/index.css` — every component picks them up.

---

## 15. Known gaps and notes

- **`.env` is committed.** The publishable key is meant to be public, but keeping `.env` out of git (and using hosting environment variables) is better practice.
- **Supervisor list is not live.** `AdminManager` subscribes to `user_roles` changes, but `user_roles` was removed from the realtime publication (2026-05-28). The list refreshes on load and after each action in the same browser.
- **Copy Link is hard-coded.** The header's Copy Link uses a fixed sheet URL rather than the one saved in Settings.
- **Netlify deploy previews have been failing** on pull requests; the reason is only visible in the Netlify project's deploy log.
- `MAX_PER_SLOT` in `types/lunch.ts` is a legacy default; live capacity comes from `app_settings`.
- `drizzle/schema.ts` is intentionally blank; the real schema is in `supabase/migrations/`.
- `src/pages/Index.tsx` and `src/App.css` are template leftovers and are not used.
