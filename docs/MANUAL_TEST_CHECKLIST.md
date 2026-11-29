# Manual Test Checklist — UI/UX & Accessibility Verification

Branch: `improvement/ui-ux-language-accessibility`
Prepared: 2026-11-29

These are the manual tests for the changes that **require eyes on a running app**
(they can't be fully verified by typecheck/lint/build). Run them after
`npm run dev` with the backend up. Mark each ✅/❌ and note any issue.

---

## 0. Setup & smoke
- [ ] `client` dev server starts; no red errors in the browser console.
- [ ] The dev proxy works: in the browser console after login, the service worker
      registers and the VAPID fetch returns JSON (no `Unexpected token '<'`).
- [ ] Hard refresh (Ctrl+Shift+R) once after a new deploy so the service worker
      is current.

---

## 1. Language coverage (the big one)
For **each** of the three languages (English, हिन्दी, తెలుగు):
- [ ] Switch language via the language picker (first-run screen + topbar switcher).
- [ ] Log in. Then spot-check these screens for **any raw English leaking through**
      (untranslated strings are the #1 regression risk):
  - [ ] Login page + OTP step + Face login
  - [ ] Dashboard (Home) — KPI cards, quick-action button, TodayOverview strip
  - [ ] Attendance list (roster) — status buttons, filter tabs, rows, empty state
  - [ ] Attendance dashboard — KPI chips, shifts
  - [ ] Face attendance page — stepper, buttons, guidance banners
  - [ ] Notifications page + bell icon
  - [ ] Employees / Workers / Farms / Sheds pages
  - [ ] Company report + Approvals pages
  - [ ] Profile (photo, sessions, documents)
  - [ ] Excel import dialog
  - [ ] Analytics, About, Install, Face AI demo pages
- [ ] Confirm `check:locales` already guarantees key parity; this pass is to catch
      **values that read badly or are untranslated in context**.

---

## 2. JSX literal-text guard regression
- [ ] Run `npm run lint` — expect **0 errors** (the `no-restricted-syntax` rule is
      now an error). If a new page ships a literal string, lint fails.
- [ ] Visually scan a few pages for any placeholder/aria-label/tooltip hardcoded
      in English.

---

## 3. Attendance status buttons (#7)
- [ ] On the roster, the **All / Present / Absent / Half-day** buttons show count
      badges and a colored icon; clicking filters the list.
- [ ] The **Filter** toggle opens/collapses the secondary filter tabs (Leave, Face,
      Pending, IP fallback, Offset), each with an icon and no emoji.
- [ ] Pressed-state (`aria-pressed`) is visible; buttons are big enough to tap.

---

## 4. Font-size floor (#9)
- [ ] No text on any page renders smaller than ~13px (0.8125rem). Pay attention to:
      table cells, KPI chips, labels, notification timestamps.
- [ ] Body text is comfortable; headings are clearly larger.

---

## 5. Face attendance stepper (#6 partial)
- [ ] On the Face Attendance page a **progress rail** shows Setup → Capture →
      Confirm → Done.
- [ ] It advances: before opening camera = Setup; after capture with faces = Confirm;
      after submit = Done.
- [ ] It does not block the existing flow (it's additive).

---

## 6. Icons replace emoji (#11)
- [ ] Mobile bottom tab bar shows line icons (Home, Camera, Clipboard, Profile) —
      no emoji squares.
- [ ] Dashboard KPI cards show line icons (users, buildings, tractor, egg, trend
      arrows) instead of emoji.
- [ ] Roster filter tabs, attendance KPI chips, and status indicators use icons.
- [ ] Check the Login page method tabs — phone/OTP is now the FIRST tab (#12).

---

## 7. Phone-first sign-in (#12/#13)
- [ ] On `/logout` → login page: the first auth tab is **Phone/OTP**.
- [ ] OTP: enter phone → "Send code" → 6-digit code input (numeric keypad) →
      sign in.
- [ ] Password tab still works for managers (email + password).
- [ ] Face login tab still works.

---

## 8. Console errors
- [ ] No React key warnings, no `setState` warnings in console, no failed fetches
      (except expected offline/network cases).
- [ ] Test offline: reload the app offline — it loads the shell and shows the
      offline notice, queue indicator and no crash.

---

## 9. Regression: core flows
After all UI changes, confirm the core jobs still work end-to-end:
- [ ] **Manual attendance**: mark Present/Absent/Half-day from the roster; see the
      save-state chip.
- [ ] **Face attendance**: capture a face, verify GPS, submit; see success feedback.
- [ ] **Approvals**: approve/reject a pending record.
- [ ] **Excel import**: import employees/workers; failed-rows summary and download.
- [ ] **Notifications**: mark read; auto-absent reminder push arrives localized.
- [ ] **Profile**: update photo, view sessions/documents.

---

## Notes for the risky refactors (#6 deep, #17 splits)
These were not visually verified in-session; when you do the deep #6 rework and the
page splits (Approvals, Analytics), use this same checklist to confirm behavior is
preserved after each refactor. Add any new helper components to the checkbox list
above so they get covered.
