# UI/UX & Accessibility Implementation Tracker

Branch: `improvement/ui-ux-language-accessibility`
Updated: 2026-11-29

Legend: [x] done · [~] in progress · [ ] pending · ⏸ blocked/needs input

## Phase A — Language foundation
- [x] #1 Extract all strings into en/hi/te.json (1205 keys, full parity)
- [x] #2 Language picker (first-run screen + PATCH /api/auth/language endpoint)
- [ ] #3 Glossary wording pass
- [ ] #4 Friendly errors UI (uses S1/S2 codes)

## Phase B — Daily jobs
- [x] #5 Simple home for field staff (FieldHome)
- [ ] #7 Big status buttons on attendance list
- [~] #8 Hide admin tools (AdminOnlyRoute wired; remove login links)
- [ ] #6 Face attendance step-by-step flow
- [~] #9 Finish text size + tap targets (body 16px confirmed; raised 0.6/0.7/0.75rem labels)
- [ ] #11 Replace emoji with lucide icons
- [ ] #12/#13 Phone-first sign-in + shorter forms
- [x] #15 Save-state chip (SaveStateChip in topbar)

## Phase C — Maintainability
- [ ] #17 Split giant pages
- [ ] #16 Shared layout parts + de-inline styles
- [ ] #18 Playwright/axe/screenshot tests in CI
- [ ] #19 Real-user observation (final gate)

## Phase D — Usability (U1–U11)
- [ ] U1 help button/screen video
- [ ] U2 practice mode
- [ ] U3 big result screens
- [ ] U4 prevent mistakes (pre-select today/shift/shed)
- [ ] U5 easy undo (10-min window)
- [ ] U6 shared phones (face login default)
- [ ] U7 no dead ends
- [ ] U8 ask for help in one tap
- [ ] U9 read aloud
- [ ] U10 one look per status
- [ ] U11 short writing rules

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
- [ ] S11 translation-coverage test
