# UI/UX & Accessibility Implementation Tracker

Branch: `improvement/ui-ux-language-accessibility`
Updated: 2026-11-30 (merged into `main`)

Legend: [x] done · [~] in progress · [ ] pending · ⏸ blocked/needs input

## Phase A — Language foundation
- [x] #1 Extract all strings into en/hi/te.json (1951 keys, full parity — verified by scripts/check-locales.mjs)
- [x] #2 Language picker (first-run screen; language stored on the device, NOT on the server — no server endpoint)
- [x] #3 Glossary wording pass (English complete; hi/te deferred pending farm confirmation)
- [x] #4 Friendly errors UI (uses S1/S2 codes)
- [x] A1 Literal-text sweep: all user-visible JSX literals → locale keys; no-restricted-syntax rule promoted to error (lint clean)

## Phase B — Daily jobs
- [x] #5 Simple home for field staff (FieldHome)
- [x] #7 Big status buttons on attendance list (roster status bar + collapsible filters)
- [x] #8 Hide admin tools (AdminOnlyRoute wired, auth-order fixed; sidebar role/permission gating verified; no stray field-facing admin links)
- [~] #6 Face attendance step-by-step (FaceStepper progress rail added; large photo/name cards + no-similarity-scores still TODO)
- [x] #9 Finish text size + tap targets (body 16px; --step--1 = 0.875rem; all 63 sub-0.8rem font rules raised to 0.8125rem)
- [~] #11 Replace emoji with lucide icons (tab bar, KPI grid, roster tabs, dashboard KPI cards, PWA/auth/profile/notifications/etc. done; minor decorative glyphs remain)
- [x] #12 Phone-first + Face-first sign-in (Face is now the first/primary auth tab; OTP next, password last; OTP uses PhoneField + inputMode="numeric")
- [x] #15 Save-state chip (SaveStateChip in topbar)
- [x] E16 Shared layout primitives (Stack/Row/Card/BigButton in components/ui.tsx)

## Phase C — Maintainability
- [~] #17 Split giant pages (Approvals: extracted ~373-line inspection modal into AttendanceApprovalsInspectionModal; page 1737→1408)
- [x] #16 Shared layout parts + de-inline styles (foundation; roster refactor applied)
- [ ] #18 Playwright/axe/screenshot tests in CI
- [ ] #19 Real-user observation (final gate) ⏸ human-dependent

## Phase D — Usability (U1–U11)
- [ ] U1 help button/screen video ⏸ needs real video clip
- [ ] U2 practice mode
- [ ] U3 big result screens
- [ ] U4 prevent mistakes (pre-select today/shift/shed)
- [ ] U5 easy undo (10-min window)
- [ ] U6 shared phones (face login default)
- [ ] U7 no dead ends
- [ ] U8 ask for help in one tap
- [ ] U9 read aloud ⏸ device voice testing
- [ ] U10 one look per status
- [ ] U11 short writing rules

## Wave 0 — reviewer fixes (2026-11-29)
- [x] B1 Add missing translation keys (employees.joiningDate, common.all, common.fullName, companies.addCompany/noCompaniesYet/noCompaniesDesc, nav.sections, nav.notifications) to en/hi/te.json; sidebar "Notifications" now translated
- [x] B2 Auto-absent reminders translatable (server sends metadata.i18nKey + params; client renders via t())
- [x] B3 AdminOnlyRoute checks auth first (anonymous → login, not the "not available" screen)
- [x] B4 Removed docs/i18n_patches/ scratch JSON
- [x] B5 Corrected tracker false claims (PATCH /api/auth/language doesn't exist; 0.6/0.7/0.75rem font raise not actually done)

## Server (after UI)
- [-] S1/S2 stable error codes + field/rule codes (DONE, tests green)
- [ ] S3 preferredLanguage on User — REMOVED per user instruction (language saved locally only)
- [ ] S4 PIN login
- [ ] S5 SMS gateway ⏸ needs provider
- [ ] S6 "my shed today" endpoint
- [ ] S7 soft delete/restore
- [ ] S8 face consent ⏸ needs policy
- [ ] S9 OpenAPI from Zod
- [ ] S10 restore verification
- [x] S11 translation-coverage test (client: scripts/check-locales.mjs — fails on missing/mismatched keys)
