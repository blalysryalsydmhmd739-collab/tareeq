# طريق (Tareeq) — Project Architecture & Accessibility Rules

## 0. Session Workflow (Mandatory)
- **Read `PROGRESS.md` first** at the start of any coding session to understand the current phase, completed work, pending tasks, and known issues.
- **Update `PROGRESS.md` before finishing** every coding session with completed tasks, next immediate steps, manual actions required, and the latest verified build/test status.
- **Consult Project Skills (Load Only Relevant Skills)**: Consult the installed project skills in `.agents/skills/` only when triggered by the current task to minimize token usage:
  - `tareeq-workflow` — **ALWAYS ACTIVATE FIRST** — Enforces Tareeq's exact engineering, UX, and communication standards; Trigger: every conversation and implementation session, reviewing audits, diagnosing regressions, planning transit/accessibility features, crafting coding-agent prompts, or resuming interrupted sessions
  - `ui-ux-pro-max` — Primary UI/UX design intelligence skill; Trigger: designing, reviewing, or refactoring any component, modal, navbar, or responsive layout
  - `graphify` — Always query `graphify-out/graph.json` before scanning files; update incrementally after major structural changes
  - `token-efficiency` — Always apply (`PROGRESS.md` first, targeted line-range reads, surgical diffs, scoped tests)
  - `vercel-react-best-practices` — Trigger: modifying React components, Next.js pages, data fetching, or bundle performance
  - `web-design-guidelines` — Trigger: reviewing UI, UX, or WCAG accessibility compliance
  - `supabase-postgres-best-practices` — Trigger: authoring or altering Supabase SQL migrations, RLS policies, or PostGIS queries
  - `frontend-design` — Trigger: building new UI layouts or visual design components
  - `playwright-best-practices` — Trigger: writing, fixing, or debugging Playwright E2E and axe-core tests
  - `playwright-cli` — Trigger: automating live browser inspection or CLI-driven page verification
  - `systematic-debugging` — Trigger: investigating any bug, test failure, or unexpected runtime behavior
  - `test-driven-development` — Trigger: implementing new features or bugfixes test-first
- **Mandatory Graphify & Token-Efficiency Rule**: Every future session MUST use `graphify` (querying `graphify-out/graph.json` before reading files, and updating it incrementally after major structural changes) and `token-efficiency` to minimize token consumption.
- **Modularity & File Size**: Keep components and modules focused and under ~300 lines; extract sub-components or pure helpers rather than growing monolithic files.

## 1. Brand & Localization
- **UI Brand Name**: **طريق**
- **Package / Slug Name**: `tareeq`
- **RTL & Language**: Enforce `lang="ar"` and `dir="rtl"` across all layouts, pages, and components. All user-facing copy, labels, and `aria-label` attributes must be in Arabic.
- **Zero Raw Unicode Emojis**: Never use raw Unicode emojis (`✨`, `🔒`, `🌟`, `♿`, `🅿️`, `🚀`, `✅`, `⚠️`, etc.) in any UI component; always use consistent `lucide-react` vector icons with `aria-hidden="true"`.

## 2. Accessibility (WCAG 2.2 AA/AAA)
- **Touch Targets**: Minimum `48×48px` (`min-h-12 min-w-12`) for all interactive elements in Standard and High-Contrast modes; minimum `64×64px` (`min-h-16 min-w-16`) in Kids Mode (`وضع الأطفال`).
- **Contrast**: Minimum `7:1` contrast ratio in High-Contrast Mode (`تباين عالٍ`), and at least `4.5:1` (`3:1` large text) in Standard/Kids modes.
- **ARIA & Semantics**: Every interactive element (buttons, links, inputs, toggles, custom controls) must have a descriptive Arabic `aria-label` (or visible Arabic label). Use semantic landmarks (`<header>`, `<nav>`, `<main>`, `<footer>`) and a "Skip to main content" link (`تخطي إلى المحتوى الرئيسي`).
- **Keyboard Navigability**: 100% keyboard-only navigable with clear, high-contrast `:focus-visible` outlines. Never trap focus outside modal dialogs.
- **Overlay Exit Mechanisms**: Every popover, dropdown panel, drawer, and modal MUST have a visible header with title and `min-h-[44px] min-w-[44px]` close button (`<X />`, `aria-label="إغلاق النافذة"`), a full-width bottom **"تم / إغلاق"** button (`min-h-[48px]`), a clickable outside-dismiss backdrop (`fixed inset-0 z-[1990]`), and an `Escape` key handler returning focus to the trigger.

## 3. Motion & Animation
- **Reduced Motion**: Wrap the entire application in Framer Motion's `<MotionConfig reducedMotion="user">`.
- **Map Markers**: Never use continuous looping animations (e.g., infinite pulse, bounce, or spin) on map markers or spatial UI elements.

## 4. Security & Secrets
- **Server-Only Secrets**: Never expose `GOOGLE_PLACES_SERVER_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, or `MONGODB_URI` to client bundles, `NEXT_PUBLIC_*` variables, or browser-executed code.
- **Client-Safe Keys Only**: Only `NEXT_PUBLIC_GOOGLE_MAPS_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, and `NEXT_PUBLIC_SUPABASE_ANON_KEY` may be exposed to the browser.
- **Database Access**: Always enforce Row Level Security (RLS) in Supabase; use `SUPABASE_SERVICE_ROLE_KEY` strictly in server-side routes/actions when elevated privileges are explicitly required.

## 5. Supabase Migrations & Remote Sync (Mandatory)
- **Always Apply Migrations to Live Supabase**: Whenever you create or modify any `.sql` file in `supabase/migrations/` (or `supabase/seed.sql`), you MUST apply it to the remote Supabase project (`kmnbdcdkbxmtveugajbz`) before finishing the session—never leave database changes only on disk.
- **Execution Priority**:
  1. If a Supabase MCP tool is available, execute the migration SQL directly via MCP.
  2. Otherwise, run `npx supabase db push` (or `psql "$SUPABASE_DB_URL" -f <file.sql>` if `SUPABASE_DB_URL` is configured in `.env.local`).
  3. Always use idempotent SQL (`CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`, `CREATE OR REPLACE FUNCTION`, `DROP POLICY IF EXISTS ... CREATE POLICY`) so migrations re-run safely without failing.
- **Verification & Fallback**: Verify the applied tables/columns/RPCs exist on Supabase after running. If remote credentials/CLI are not yet linked or fail, explicitly list the exact unapplied `.sql` file(s) under **Manual Actions Required** in `PROGRESS.md` and alert the user immediately.

## 6. Git Commit, Push & Auto-Deploy (Mandatory)
- **After Every Completed Task**: Once `npx tsc --noEmit`, relevant tests, and `npm run build` pass with zero errors:
  1. Run `git status` and verify NO secret files (`.env`, `.env.local`, credentials, private keys) are staged.
  2. Update `PROGRESS.md` (and refresh `graphify-out/graph.json` if structure changed).
  3. Stage all tracked/new project changes (`git add -A`), commit with a clear conventional commit message (e.g. `feat: ...` or `fix: ...`), and immediately push to `origin main` (`git push origin main`) so GitHub and Vercel stay automatically up to date.
- **Safety Guardrails**: Never force-push (`--force`) and never push if `npm run build` fails.

## 7. Architecture & Code Quality Guardrails (Mandatory)
1. **File Size Cap (≤ 300–350 lines)**: Never grow any React component or API route beyond ~350 lines; proactively extract sub-components, custom hooks, or `src/lib/` services before adding features.
2. **Auth & Rate-Limit Gate**: Every mutating API route (`POST`, `PUT`, `PATCH`, `DELETE`) MUST enforce `requireRole()` / `extractBearerToken()` from `src/lib/auth-guard.ts` (unless explicitly public and documented), and every AI/TTS endpoint MUST enforce rate limiting.
3. **Serverless-Safe Persistence**: Never use module-level `Map`/`Set` globals as the primary cache or rate-limit store in Vercel routes; use Supabase Postgres tables with TTL or HTTP `Cache-Control` CDN headers.
4. **Zero Duplicate Utilities**: Shared geo, math, formatting, or Arabic normalization helpers must live in `src/lib/` with unit tests — never copy-pasted across files.
5. **Data-Access Separation**: UI components must never call `getSupabaseBrowserClient()` directly for queries or mutations; all data access must go through `src/lib/services/*` or hooks.
6. **Context & Render Discipline**: Keep React Contexts split (state vs. actions, static prefs vs. volatile audio/live state) and memoize heavy Leaflet map layers to prevent full-tree re-renders.
7. **Lazy Static Fallbacks**: Always load large static JSON fallback datasets via dynamic `await import(...)` only on DB fallback paths.
8. **Dead Code & Dependency Hygiene**: Whenever a component or library is replaced, delete the old file and uninstall unused npm packages in the same commit.
9. **Mandatory Path, Docs & Graph Sync on Refactor** (NEW): Whenever any file is created, renamed, split, moved, or deleted:
   - Run `grep -r "oldPath" README.md PROGRESS.md docs/ .antigravity/ tests/ scripts/` to find all stale references
   - Update every stale path in the same commit
   - If `graphify` is installed, run it to refresh `graphify-out/graph.json`, `graphify-out/GRAPH_REPORT.md`, and `graphify-out/graph.html`
   - Commit message example: `refactor: split PlaceDetailDrawer + sync paths/docs/graph`
   - Verification: Run `scripts/verify-paths.sh` (if available) before pushing to ensure no broken paths remain