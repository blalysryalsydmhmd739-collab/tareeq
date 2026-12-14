# Tareeq Documentation Hub

> **Last Updated**: 2026-01-22  
> **Status**: Active Development  
> **Current Phase**: B+ Grade with Open Issues

---

## 📋 Quick Navigation

### Core Documentation
- **[README.md](../README.md)** — Project overview, tech stack, features, getting started
- **[PROGRESS.md](../PROGRESS.md)** — Current session log, recent changes, verification status
- **[.antigravity/rules.md](../.antigravity/rules.md)** — WCAG guardrails & development rules

### Skills & Workflow
- **[.agents/skills/tareeq-workflow/SKILL.md](../.agents/skills/tareeq-workflow/SKILL.md)** — Tareeq-specific workflow rules

---

## 🔍 Active Audits & Reports

| Document | Scope | Status | Priority |
|----------|-------|--------|----------|
| **[audits/FINAL_FULL_SITE_REVIEW.md](audits/FINAL_FULL_SITE_REVIEW.md)** | Complete site audit (Phase A/B) | ⚠️ Open Issues | Reference |
| **[audits/PRODUCT_AND_PERF_AUDIT.md](audits/PRODUCT_AND_PERF_AUDIT.md)** | Product & performance deep-dive | ⚠️ Partial | High |
| **[audits/QA_REPORT.md](audits/QA_REPORT.md)** | QA testing results | ✅ Complete | Reference |
| **[audits/FAMILY_QR_ACCESSIBILITY.md](audits/FAMILY_QR_ACCESSIBILITY.md)** | Family QR linking accessibility | ✅ Complete | Reference |

### Open Issues Summary

**🔴 Critical**:
- None (all P0 items resolved in Phase A)

**🟡 High Priority**:
- Profile page bundle bloat (371kB) — needs dynamic QR imports
- Placebo features (suggest place, QR linking) — partial implementation
- OSM UUID mismatch blocking reports

**🟢 Medium Priority**:
- Transit map mobile tier threshold optimization
- `?stop=` deep-link parameter fix
- Edge TTS auto-narration in visual mode

---

## 🏗️ Architecture & Technical Docs

| Document | Description |
|----------|-------------|
| **[architecture/GRAPH_REPORT.md](architecture/GRAPH_REPORT.md)** | Graphify knowledge graph analysis (1,073 nodes, 97 communities) |
| **[architecture/TRANSIT_NETWORK_OPTIMIZATION_AUDIT.md](architecture/TRANSIT_NETWORK_OPTIMIZATION_AUDIT.md)** | Transit map optimization deep-dive |
| **[AUTH_SETUP.md](AUTH_SETUP.md)** | Google OAuth configuration guide |
| **[DEPLOY_CHECKLIST.md](DEPLOY_CHECKLIST.md)** | Pre-deployment verification checklist |
| **[DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md)** | Complete deployment instructions |
| **[DEPLOY_MIGRATION_027.md](DEPLOY_MIGRATION_027.md)** | Migration 027 deployment guide |
| **[admin-jwt-fix-verification.md](admin-jwt-fix-verification.md)** | Admin JWT authentication fix details |

---

## 📦 Archive (Completed Work)

Historical summaries and resolved reports live in **[archive/](archive/)**:

| Document | Completion Date | Summary |
|----------|----------------|---------|
| **[PHASE_A_COMPLETE.md](archive/PHASE_A_COMPLETE.md)** | 2026-01-14 | P0 + P1 audit fixes, viewport culling |
| **[PHASE_B_COMPLETION_SUMMARY.md](archive/PHASE_B_COMPLETION_SUMMARY.md)** | 2026-01-21 | Transit polish, TTS auto-narrate, final verification |
| **[FINAL_SUMMARY.md](archive/FINAL_SUMMARY.md)** | 2026-01-09 | Transit route ordering fix applied |
| **[TASK_COMPLETE.md](archive/TASK_COMPLETE.md)** | 2026-01-22 | Offshore coordinates audit |
| **[TASK_COMPLETE_SUMMARY.md](archive/TASK_COMPLETE_SUMMARY.md)** | 2026-01-22 | Offshore audit detailed findings |
| **[OPTIMIZATION_SUMMARY.md](archive/OPTIMIZATION_SUMMARY.md)** | 2026-01-13 | Transit Part 1 optimizations |
| **[OFFSHORE_AUDIT_COMPLETE.md](archive/OFFSHORE_AUDIT_COMPLETE.md)** | 2026-01-22 | Coastal coordinates verification |
| **[P2_NICE_TO_HAVE.md](archive/P2_NICE_TO_HAVE.md)** | — | Future feature wishlist |
| **[Phase 2 Archive](archive/)** | 2026-01-11 | PHASE_2_COMPLETE_SUMMARY, PHASE_2_PLAN, DATABASE_MIGRATION_FIX, etc. |

---

## 🎯 Development Workflow

### Current Status (from PROGRESS.md)

**Phase B Complete + Admin Fix (2026-01-21)**:
- ✅ All P0 transit, UX, and verification tasks resolved
- ✅ Admin page client-side exception fixed
- ✅ 164/164 tests passing
- ✅ Build successful
- ✅ Zero circular dependencies (Graphify verified)

### Verification Checklist

Before deploying any changes:

```bash
# Type-check
npx tsc --noEmit

# Run tests
npm test

# Build verification
npm run build

# E2E tests
npm run test:e2e
```

---

## 🔗 Key External Resources

- **Production Site**: [https://tareeq-rouge.vercel.app](https://tareeq-rouge.vercel.app)
- **Repository**: [GitHub](https://github.com/blalysryalsydmhmd739-collab/tareeq)
- **Supabase Project**: `kmnbdcdkbxmtveugajbz`
- **MongoDB**: Atlas cluster (`tareeq` database)

---

## 📊 Quality Metrics

### Current Grade: **B+ (82/100)**

| Category | Score | Status |
|----------|-------|--------|
| Build & TypeScript | 100/100 | ✅ Perfect |
| Bundle Size | 90/100 | ✅ Good (profile page needs work) |
| Performance (Main Map) | 70/100 | ⚠️ Partial (1 critical issue) |
| Performance (Transit Map) | 95/100 | ✅ Excellent |
| UI/UX Quality | 85/100 | ✅ Good |
| Security | 60/100 | ⚠️ Partial (RLS gaps) |
| Accessibility | 90/100 | ✅ Excellent |
| Data Integrity | 75/100 | ⚠️ Partial (migration pending) |

### Test Coverage

- **Unit Tests**: 164 passing (Vitest)
- **E2E Tests**: Playwright + axe-core WCAG 2.2 AA/AAA
- **Build**: Next.js 15.5.29 + Turbopack
- **TypeScript**: 0 errors

---

## 🚀 Next Steps

### Immediate (Week 1)
1. Apply dynamic imports to FamilyQrLinker (reduce profile page from 371kB → ~230kB)
2. Fix or document placebo features (suggest place, QR linking)
3. Deploy migration 027 (transit optimization + RLS hardening)

### Short-term (Month 1)
1. Add `last_verified_at` timestamps to place cards
2. Implement Edge TTS auto-narration in visual mode
3. Add Show-to-Driver high-contrast card

### Long-term (Future Sprints)
1. PWA offline support (Service Worker + manifest)
2. Mobile touch gestures (double-tap, long-press)
3. Multi-city support (Cairo Metro expansion)

---

## 📝 Contributing

When adding new documentation:

1. **Active audits/reports** → `docs/audits/`
2. **Architecture/technical specs** → `docs/architecture/`
3. **Completed work** → `docs/archive/`
4. **Deployment guides** → `docs/` (root level)
5. **Update this INDEX.md** with new document links

### Markdown Style Guide

- Use GitHub-flavored Markdown
- Include front-matter metadata (Status, Last Updated, Scope)
- Add quick navigation / Table of Contents for long docs
- Use scannable tables for status tracking (✅/⚠️/❌)
- Add GitHub callouts for critical info (`> [!NOTE]`, `> [!IMPORTANT]`)
- Use collapsible sections (`<details>`) for historical logs
- Keep active work at the top, archive old content

---

**Maintained by**: Tareeq Development Team  
**Last Major Reorganization**: 2026-01-22
