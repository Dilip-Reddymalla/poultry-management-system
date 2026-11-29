# Implementation Plan — Remaining UI/UX Work

Branch: `improvement/ui-ux-language-accessibility`
Updated: 2026-11-30 (merged into `main`)

> **Current status** — client language & accessibility sweep landed and merged into
> `main`. Done: Wave 0 B1–B5; Wave 1 #1/#3(en)/#4 + A1 literal-text rule enforced
> (0 errors); Wave 2 #5/#7/#8/#15 + E16 primitives; Wave 3 #9 (font floor
> 0.8125rem) + #11 (icons across tab bar, KPI cards, roster, PWA/auth/profile);
> Wave 4 #12 (Face-first + phone/OTP); #17 Approvals page split; single/bulk modal
> simplification (compact shift/status, plain GPS wording, avatar list, button gap).
> Green: typecheck, lint (0 err, 175 pre-existing warnings), locale parity 1951
> keys ×3 (includes single-brace placeholder CI guard), build. Remaining: #6 deep
> face flow (large cards, no similarity scores), #11 leftover decorative emoji,
> #13 forms polish, #18 visual tests, #19 (blocked), U2–U11.

Scope: the un-implemented items from the improvement plan, plus the three bugs found
in review, in priority order. Server items marked as excluded are **not** in scope.

## Excluded (per user instruction — do NOT implement)
- Server "optional features to confirm" (missed-attendance reminders, wage export,
  leave requests, daily shift summary, shift roster, farm daily log)
- S3 (preferredLanguage server field) — language stays local to the device
- S4 (PIN login)
- S5 (SMS gateway)
- S6 ("my shed today" endpoint)
- S10 (backup/restore verification)

---

## Wave 0 — Reviewer bugs (small, fix first)

| # | Fix | Why | Effort |
|---|---|---|---|
| B1 | Add the 8 missing translation keys and en/hi/te.json | Raw key text shows on screen (employee joining date, Companies, Promote Worker, `common.all`, sidebar "Notifications") | S |
| B2 | Make auto-absent reminders translatable | Reminder title/body are hardcoded English on the server; Telugu/Hindi users get English push. Send a message key + values, let the client translate | S |
| B3 | Fix `AdminOnlyRoute` ordering | Logged-out admin on `/analytics` sees the English "Not available to your role" screen instead of login. Check auth status first; redirect unauthenticated users to `/login` | S |
| B4 | Remove `docs/i18n_patches/` scratch JSON (~3,600 lines) | Not part of the app; clutters the repo | S |
| B5 | Correct the tracker's false claims | `PATCH /api/auth/language` endpoint does not exist; the 0.6/0.7/0.75rem label raise was not fully verified. Update `UI_UX_TRACKER.md` to match reality | S |

## Wave 1 — Language & plain words (Group A remainder)

| # | Item | Work | Effort |
|---|---|---|---|
| #1 | Finish translations | ~20 files + ~15 toast messages still English-only → move into en/hi/te.json. Add ESLint rule against literal JSX text | L |
| #3 | Glossary wording | Apply the plain-word glossary (IP Fallback → "Location not found, using network", Face AI Biometric → "Checked by face photo", etc.) across labels/hints/headings | M |
| #4 | Friendly errors | Show translated sentence + next-step instead of raw server text, using S1/S2 error codes that already exist | M |
| #10 | Contrast (verify) | `--ink-faint` already darkened to `#5a6a62`; audit remaining clay-on-tint and other sub-4.5:1 pairs | S |

## Wave 2 — Daily jobs (Group B)

| # | Item | Work | Effort |
|---|---|---|---|
| #7 | Big status buttons on attendance list | Present / Absent / Half-day as large colored buttons with icon + word; sticky Save bar; filters behind one "Filter" button | M |
| #6 | Face attendance step-by-step | Shed (remembered) → shift (auto) → photo → confirm names → done; large photo/name cards; no similarity scores; clear success screen | L |
| #8 | Hide admin tools | Analytics + Face AI sandbox already admin-gated (B3 fixes the guard); also remove their links from login page for field roles | S |
| #5 | Simple home (verify) | `FieldHome` exists; audit the "Today at a glance" strip for field roles | S |

## Wave 3 — Readability (Group C)

| # | Item | Work | Effort |
|---|---|---|---|
| #9 | Text size + tap targets | Body ≥16px, labels ≥14px, 48px tap targets with 8px gaps; eliminate remaining sub-0.875rem font rules (~63 with) and ~50 sub-48px inline tap sizes | M |
| #11 | One icon set | Replace emoji in tab bar / KPI cards with lucide-react; keep StatusTag icon+color pattern | M |

## Wave 4 — Forms & sign-in (Group D)

| # | Item | Work | Effort |
|---|---|---|---|
| #12 | Phone-first sign-in | Default to phone + OTP for field staff; email+password for managers; one method at a time | M |
| #13 | Shorter, kinder forms | Fewer fields, defaults, per-field hints, `inputMode="tel"`, camera-first photo, inline localized errors | M |
| #14/#15 | Confirmations & save state (verify) | `window.confirm` gone, `SaveStateChip` present — audit for coverage | S |

## Wave 5 — Maintainability (Group E) + Usability (U)

| # | Item | Work | Effort |
|---|---|---|---|
| #16 | Tokens + shared layout parts | Add Stack/Row/Card/BigButton; reduce inline styles; responsive CSS over `isMobile` forks | L |
| #17 | Split giant pages | Break 700–1,700-line attendance pages into small components | L |
| #18 | Visual tests | Playwright at 360px in 3 languages + axe + screenshot tests in CI | M |
| #19 | Real-user observation | 1 hour each with 3–5 supervisors; measure time-to-mark + mistakes; fix top 3 | S |
| U1–U11 | Usability suite | Help button, practice mode, big results, mistake prevention, undo, shared phones, no dead ends, one-tap help, read-aloud, one-look status, short writing rules | L (incremental) |
| S11 | Translation-coverage test | CI test that every error code / used key has Telugu + Hindi text | S |

---

## Suggested sequencing
1. **Wave 0** — ship B1–B5 (small, high value, unblocks everything).
2. **Wave 1–2** — language everywhere + the daily jobs supervisors touch every day.
3. **Wave 3–4** — readability + forms.
4. **Wave 5** — maintainability and usability, interleaved; run #19 early to inform priorities.

Each wave ends with a typecheck (`npm run typecheck`), client lint, and a client build.
