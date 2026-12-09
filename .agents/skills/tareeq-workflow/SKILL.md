# Tareeq Workflow — Dedicated Engineering, UX, and Communication Standards

**Architect, audit, and generate token-efficient English coding-agent prompts for the Tareeq accessibility mapping platform (Next.js, Supabase PostGIS, Leaflet, Transit Graph, Gemini/Groq AI). Use when reviewing Tareeq audits or MD reports, diagnosing UI/perf/security regressions, planning Alexandria transit or accessibility features, or crafting Antigravity/OpenCode prompts.**

---

## When to Activate

- Reviewing Tareeq audit reports (`EXPERT_AUDIT_REPORT.md`, `PRODUCT_AND_PERF_AUDIT.md`, `TRANSIT_NETWORK_OPTIMIZATION_AUDIT.md`, `FINAL_FULL_SITE_REVIEW.md`, `PROGRESS.md`, `GRAPH_REPORT.md`) to find unresolved gaps.
- Writing prompts for a local coding agent (Antigravity, OpenCode, Claude Code) to implement fixes or features on Tareeq.
- Auditing performance, bundle size, Supabase RLS/migrations, accessibility (WCAG 2.2), or `/transit-map` routing and layout.
- Resuming interrupted coding-agent sessions cleanly without duplicating work.
- Investigating regressions or discrepancies between `PROGRESS.md` claims and actual runtime behavior.

---

## Core Workflow Rules

### 1. Communication and Prompt Language

**User Communication:**
- Explain findings, trade-offs, and verification summaries to the user in **clear, direct Egyptian Arabic** (العربية المصرية).
- Use natural, conversational Arabic — avoid formal fusha for internal status updates and debugging summaries.

**Prompt Generation:**
- Write **every prompt intended for a coding agent in English only** (never Arabic).
- Include an `Active Skills:` header with **only 1 to 3 relevant skills** per prompt to save tokens (never dump all skills):
  - Available project skills: `vercel-react-best-practices`, `web-design-guidelines`, `supabase-postgres-best-practices`, `frontend-design`, `playwright-best-practices`, `playwright-cli`, `systematic-debugging`, `test-driven-development`, `graphify`, `token-efficiency`, `ui-ux-pro-max`, `deep-research`, `gemini-frontend-design`.

**Code, Commits, and Internal Specs:**
- Keep all code, commit messages, function/variable names, comments, SQL, and internal technical specs in **English**.

---

### 2. Verify, Do Not Trust Self-Reports

**Golden Rule:**
- **Never assume `PROGRESS.md` reflects current reality.** Treat it as a historical log, not proof of current state.

**Cross-Check Against:**
- Actual source files (file:line, function signatures, component props).
- `git status`, `git diff`, and `git log -n 5`.
- `npm run build` chunk sizes (verify `main-*.js`, `page-*.js` kB deltas).
- Live Supabase schema (`psql` or Supabase Studio).
- Supabase RLS policies (run `SELECT * FROM pg_policies WHERE tablename = '...';`).
- Playwright runtime checks:
  - Desktop: `1280x800` viewport.
  - Mobile: `375x812` viewport (or `390x844` for iPhone 14 Pro).

**Grading Audit Items:**
- Grade every audit item strictly as:
  - **RESOLVED**: Concrete evidence (file:line, bundle kB, SQL result, or DOM measurement).
  - **PARTIAL**: Code changed but not verified end-to-end.
  - **UNRESOLVED**: No evidence found or behavior contradicts claim.

**Resuming Interrupted Sessions:**
- When resuming an interrupted agent session, instruct the agent to run:
  ```bash
  git status
  git diff
  git log -n 5
  ```
  **before** editing any files.

---

### 3. Architecture and Performance Guardrails

#### 3.1. Map Lifecycle (`LeafletFallbackMap.tsx`, `MapExplorer.tsx`)

**Never put `center` in `L.map` init `useEffect` deps:**
- Incorrect: `useEffect(() => { L.map('map', { center: [lat, lng] }); }, [lat, lng]);`
- Correct: `useEffect(() => { const map = L.map('map'); map.setView([lat, lng], zoom); }, []);` with separate `useEffect` for `setView` guarded by distance threshold.

**Guard `map.setView` with distance threshold (> 10m):**
```ts
if (map.current && distance(currentCenter, newCenter) > 10) {
  map.current.setView(newCenter, zoom);
}
```

**Separate `fetchCenter` from local `useMemo` filters:**
- Never trigger `fetchCenter()` on every filter toggle (mosque, barrier, etc.).
- Keep local filters purely client-side (`useMemo`) until user explicitly searches or pans.

**Avoid API Waterfalls:**
- Do not chain `fetchPlaces()` → `fetchCenter()` → `map.setView()` on filter clicks.
- Pre-fetch static/cached data or use debounced search.

#### 3.2. Bundle Discipline

**Framer Motion:**
- Always use `m` (never full `motion`) inside `<LazyMotion features={domAnimation} strict>`.
- Example:
  ```tsx
  import { LazyMotion, domAnimation, m } from 'framer-motion';
  <LazyMotion features={domAnimation} strict>
    <m.div animate={{ opacity: 1 }}>...</m.div>
  </LazyMotion>
  ```

**Dynamic Imports for Heavy Client-Only Libraries:**
- Heavy libraries must be dynamically imported on demand:
  - `qrcode` (QR code generation)
  - `jsqr` (QR code scanning)
  - Modals/drawers with large dependencies
- Example:
  ```ts
  const QRCode = (await import('qrcode')).default;
  ```

**Avoid Heavy Screenshot Libraries:**
- **Never use `html2canvas`** when lightweight React modals plus `@media print` work.
- Example: `ShowToDriverModal` with `window.print()` + print-only CSS.

#### 3.3. Desktop vs. Mobile Pointer UX

**Scope Hover Auto-Dismiss Strictly to Desktop:**
- Use CSS media query: `(hover: hover) and (pointer: fine)`.
- Implement ~250ms hover-intent timer cancelled on card `onMouseEnter`.
- Leave mobile touch behavior unchanged (no auto-dismiss on hover).

**Example:**
```tsx
const [isHovering, setIsHovering] = useState(false);
const hoverTimerRef = useRef<NodeJS.Timeout | null>(null);

const handleMouseLeave = () => {
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    hoverTimerRef.current = setTimeout(() => setIsHovering(false), 250);
  }
};

const handleMouseEnter = () => {
  if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
  setIsHovering(true);
};
```

---

### 4. Security, Database, and Zero-Placebo Standards

#### 4.1. Supabase RLS & Migrations

**Never leave self-approval `UPDATE` policies on moderated tables:**
- Example (`accessibility_reports`):
  - **Incorrect**: `UPDATE USING (auth.uid() = user_id)` (allows users to self-approve).
  - **Correct**: `UPDATE USING (is_admin(auth.uid()))` (admin-only approval).

**Use `WITH CHECK (auth.uid() = user_id)` on authenticated `INSERT` policies:**
- **Incorrect**: `INSERT USING (true)` (allows arbitrary `user_id`).
- **Correct**: `WITH CHECK (auth.uid() = user_id)` (enforces authenticated user identity).

**Ensure GIST Spatial Indexes:**
- Every `location` column (type `GEOGRAPHY(POINT, 4326)`) must have:
  ```sql
  CREATE INDEX IF NOT EXISTS idx_places_location ON places USING GIST (location);
  ```

#### 4.2. ID Integrity

**Resolve External IDs to Supabase UUIDs Before Inserting Reports:**
- Never insert raw `osm_*` or `google_*` IDs directly into `place_id`.
- Always resolve via `external_osm_id` or `external_google_id` to `places.id` UUID first.

**Never Mutate `places.accessibility_tier` Prior to Admin Moderation:**
- `accessibility_tier` should only be updated by admin-approved reports, not user submissions.

#### 4.3. Zero-Placebo Features

**Persist User-Facing Actions to Supabase:**
- Never fake success in `localStorage` or hardcoded strings.
- Examples that must persist to DB:
  - **Suggestions**: Insert into `accessibility_reports` with `status = 'pending'`.
  - **Reviews**: Insert into `place_reviews`.
  - **Favorites**: Insert into `user_favorites`.
  - **Family Links**: Insert into `user_family_groups`.

#### 4.4. Secrets Management

**Keep Secrets Server-Side:**
- **Server-only secrets** (never expose to client bundles):
  - `SUPABASE_JWT_SECRET`
  - `TAREEQ_JWT_SECRET`
  - `GEMINI_API_KEY`
  - `GROQ_API_KEY`
  - `SUPABASE_SERVICE_ROLE_KEY`
  - `GOOGLE_PLACES_SERVER_KEY`
- Use `typeof window !== 'undefined'` guards in API routes if needed.

**Sync to Vercel Production and Preview:**
- Always ensure secrets are synced to both Vercel Production and Preview environments.

---

### 5. Alexandria Transit Graph (`/transit-map`) Standards

#### 5.1. Data Completeness vs. Visual Clarity

**Store All Real-World Routes, Render Selectively:**
- **Store in Supabase**: All real-world bus, minibus, tram, and microbus routes.
- **Render at idle**: Tier 1 hubs and backbone edges only (clean canvas).
- **Reveal on interaction**: Tier 2/3 stops and secondary edges on:
  - Zoom in (`>= 13`)
  - Hover/click on stops/routes
  - Active route planning
  - Search results

**Zero Orphaned Stops:**
- Every `transit_stops` row must have at least one edge in `transit_routes` or `route_stops`.
- Validate with SQL:
  ```sql
  SELECT s.id, s.name_ar
  FROM transit_stops s
  WHERE NOT EXISTS (
    SELECT 1 FROM route_stops rs WHERE rs.stop_id = s.id
  );
  ```

#### 5.2. Geographic Fidelity

**Clamp Layout Repulsion Within North-to-South Bands:**
- **Coastal** (`lat >= 31.21`): السرايا, الأنفوشي, ستانلي, المندرة
- **Middle** (`31.19 <= lat < 31.21`): وسط البلد, محطة الرمل, باب شرقي
- **Inland** (`lat < 31.19`): الورديان, سيدي بشر

**West-to-East Ordering:**
- Enforce logical ordering so coastal stops (e.g., السرايا, الأنفوشي) never drift inland and routes never overshoot and backtrack.

#### 5.3. Disconnected Gap-Bridging & AI

**Pre-Compute Virtual Walk and Taxi/Feeder Bridge Edges:**
- Render as **dashed SVG paths** (not solid routes).
- Memoize in `journey-planner.ts` to avoid recomputation on every search.

**Weight Pathfinding by Real Distance and Accessibility Needs:**
- Example:
  ```ts
  const cost = edge.distance_km * (edge.accessibility_score < 3 ? 1.5 : 1.0);
  ```

**Cache POST `/api/v1/ai/optimize-route` Responses:**
- Use Supabase cache table with TTL (e.g., 24 hours).
- Validate responses against real candidate routes (never hallucinate stops).

#### 5.4. UI & A11y

**Hide `TransitGraphStatus` When Planner/Drawer is Open:**
```tsx
{!isPlannerOpen && !isStopDrawerOpen && <TransitGraphStatus />}
```

**Never Nest Interactive Elements:**
- **Incorrect**: `<button><a>...</a></button>`
- **Correct**: `<button onClick={...}>` OR `<a href={...}>` (never both).

**Provide 1-Click Reset Control:**
- Icon: `<RotateCcw />` from `lucide-react`.
- Action: Reset zoom, pan, selected stops, and active route.
- `aria-label="إعادة تعيين الخريطة"`.

---

### 6. Prompt Verification Footer

**Always end implementation prompts with this verification checklist:**

```
Verification:
1. Run `npx tsc --noEmit` (zero errors).
2. Run `npm test` (all passing).
3. Run `npm run build` (verify chunk sizes, no warnings).
4. Apply any new SQL migrations to live Supabase (`kmnbdcdkbxmtveugajbz`):
   - Via Supabase MCP, OR
   - `npx supabase db push`, OR
   - `psql "$SUPABASE_DB_URL" -f supabase/migrations/<timestamp>_<name>.sql`
5. Verify via SQL/Playwright:
   - Desktop: 1280x800
   - Mobile: 375x812
6. Update `PROGRESS.md` with completed tasks and next steps.
7. Commit with conventional commit message (e.g., `feat: ...` or `fix: ...`).
8. Push to `origin main`.
```

---

## Gotchas and Common Pitfalls

### 1. Migration Numbering
- Always verify the latest migration number in `supabase/migrations/` and `PROGRESS.md` before proposing a new migration filename.
- Format: `YYYYMMDDHHMMSS_<name>.sql` (e.g., `20250120150000_add_transit_routes.sql`).

### 2. Coordinate Bounds
- Enforce **Egyptian inland coordinate bounds** (not Alexandria-only) on `transit_stops` if Cairo stops share the table.
- Alexandria bounds: `lat: [31.1, 31.3], lng: [29.8, 30.1]`.
- Cairo bounds: `lat: [29.9, 30.2], lng: [31.1, 31.5]`.

### 3. Documentation Hygiene
- Keep documentation lean by archiving completed phase/audit `.md` files into `docs/archive/`.
- Exclude archived files from Graphify indexing so agents do not waste tokens on stale context.
- Update `.kiro/graphify.json` ignore patterns:
  ```json
  {
    "ignore": [
      "docs/archive/**",
      "node_modules/**",
      ".next/**"
    ]
  }
  ```

### 4. File Size Cap
- Never grow any React component or API route beyond **~350 lines**.
- Proactively extract sub-components, custom hooks, or `src/lib/` services before adding features.

### 5. Dead Code Cleanup
- Whenever a component or library is replaced, **delete the old file** and **uninstall unused npm packages** in the same commit.
- Example:
  ```bash
  rm src/components/OldComponent.tsx
  npm uninstall old-library
  git add -A
  git commit -m "refactor: replace OldComponent with NewComponent, remove old-library"
  ```

### 6. Path Sync on Refactor
- Whenever any file is created, renamed, split, moved, or deleted:
  - Run `grep -r "oldPath" README.md PROGRESS.md docs/ .antigravity/ tests/ scripts/` to find all stale references.
  - Update every stale path in the same commit.
  - If `graphify` is installed, run it to refresh `graphify-out/graph.json`, `graphify-out/GRAPH_REPORT.md`, and `graphify-out/graph.html`.
  - Commit message example: `refactor: split PlaceDetailDrawer + sync paths/docs/graph`.

---

## Session Close Checklist

**Before finishing any implementation session:**

1. ✅ Run `npx tsc --noEmit` (zero errors).
2. ✅ Run `npm test` (all passing).
3. ✅ Run `npm run build` (verify chunk sizes, no warnings).
4. ✅ Apply any new SQL migrations to live Supabase (`kmnbdcdkbxmtveugajbz`).
5. ✅ Update `PROGRESS.md` with:
   - Completed tasks (with file:line references).
   - Next immediate steps.
   - Manual actions required (if any).
   - Latest verified build/test status.
6. ✅ Commit with conventional commit message.
7. ✅ Push to `origin main`.

---

## Available Project Skills (For Reference)

**Use sparingly — load only 1 to 3 relevant skills per prompt:**
- `vercel-react-best-practices` — React/Next.js performance optimization.
- `web-design-guidelines` — WCAG 2.2 accessibility compliance.
- `supabase-postgres-best-practices` — Supabase SQL, RLS, PostGIS.
- `frontend-design` — Visual design and layout.
- `playwright-best-practices` — E2E and axe-core testing.
- `playwright-cli` — Live browser inspection.
- `systematic-debugging` — Debugging and root-cause analysis.
- `test-driven-development` — TDD workflow.
- `graphify` — Knowledge graph queries.
- `token-efficiency` — Minimize token consumption.
- `ui-ux-pro-max` — UI/UX design intelligence.
- `deep-research` — Multi-agent research.
- `gemini-frontend-design` — AI-driven frontend design.

---

## Final Note

This skill enforces Tareeq's exact engineering, UX, and communication standards across every conversation and implementation session. Always verify against actual source files, live Supabase schema, and runtime checks — never trust self-reports or `PROGRESS.md` claims without evidence.
