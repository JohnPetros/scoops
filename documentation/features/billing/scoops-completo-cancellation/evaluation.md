---
feature: "billing/scoops-completo-cancellation"
spec: ./spec.md
spec_revision: 4
plan: ./plan.md
status: completed
updated_at: 2026-12-11
---

# Evaluation

Evaluation of Spec revision `4` against the current implementation.

Current result: completed. All 34 acceptance criteria passed. Review cycle 1 on PR 90: FND-29 to FND-31 fixed and verified (EV-31); FND-28 accepted as a known limitation by the user. All 40 GitHub checks passed on the implementation candidate `ed0de3ca`.

## Acceptance matrix

| Criterion | Evidence | Status |
| --- | --- | --- |
| AC-01 | EV-08, EV-18, EV-13 | passed |
| AC-02 | EV-08, EV-12 | passed |
| AC-03 | EV-09, EV-18, EV-13 | passed |
| AC-04 | EV-09, EV-18, MV-04 | passed |
| AC-05 | EV-08, EV-12, MV-01 | passed |
| AC-06 | EV-12 | passed |
| AC-07 | EV-08, EV-12 | passed |
| AC-08 | EV-12, EV-17 | passed |
| AC-09 | EV-08, EV-16 | passed |
| AC-10 | EV-09, EV-18 | passed |
| AC-11 | EV-18, MV-04 | passed |
| AC-12 | EV-26, MV-02 | passed |
| AC-13 | EV-16, EV-12, MV-01 | passed |
| AC-14 | EV-16, EV-12 | passed |
| AC-15 | EV-16, EV-12 | passed |
| AC-16 | EV-12, EV-17 | passed |
| AC-17 | EV-18 | passed |
| AC-18 | EV-08, EV-12 | passed |
| AC-19 | EV-08, EV-12 | passed |
| AC-20 | EV-08 | passed |
| AC-21 | EV-18, MV-03 | passed |
| AC-22 | EV-08, EV-12, EV-18 | passed |
| AC-23 | EV-12 | passed |
| AC-24 | EV-03 | passed |
| AC-25 | EV-18, MV-04 | passed |
| AC-26 | MV-01, MV-02 | passed |
| AC-27 | MV-03 | passed |
| AC-28 | EV-20, EV-21 | passed |
| AC-29 | EV-20, EV-21 | passed |
| AC-30 | EV-22 | passed |
| AC-31 | EV-28, MV-02 | passed |
| AC-32 | EV-25 | passed |
| AC-33 | EV-26 | passed |
| AC-34 | EV-26 | passed |

## Automated and runtime evidence

| ID | Layer | Command or scenario | Result | Status |
| --- | --- | --- | --- | --- |
| EV-01 | Plan | `pnpm check:spec-implementation -- documentation/features/billing/scoops-completo-cancellation/spec.md --plan-only` | PASSED: 113 contracted paths (Create 31, Modify 79, Generate 3), 113 rows and 12 tasks pending | passed |
| EV-02 | Browser preflight | `pnpm --filter web check:playwright` | First run failed because `chromium_headless_shell-1234` was not installed. After `pnpm --filter web exec playwright install chromium`, 1 test passed (13.5 s) | passed |
| EV-03 | Web legal (T11) | `pnpm exec playwright test tests/identity/pages/legal-document.page.test.ts` in `apps/web`; biome on both files | 11 passed, including the full FR-14 sentence and the unchanged `0.3 — minuta` line; biome clean | passed |
| EV-04 | Core contracts (T1) | T1 Builder: biome on 22 files; `check:architecture`; `check:complexity`; `check:types`; a temporary probe of the São Paulo boundaries, then removed | Lint and architecture clean; complexity PASS with one non-blocking Halstead warning on `SubscriptionSummaryStrategy.execute`; types fail only in files owned by later tasks. `canCancel` is true at 2026-07-15T02:59:59.999Z and false at 03:00Z; the access end is 2026-07-16T03:00Z. The diff was inspected against the Spec | passed |
| EV-05 | Validation (T3) | `check:lint`, `check:types`, `check:architecture`, `check:complexity` for `@scoops/validation`; a temporary Node probe of both schemas, then removed | All pass. No body and `{}` parse to `{}`, `other-system` is kept, `unknown` is rejected; `canCancel` is required and an empty requester name is rejected. The package has no test runner, so consumers prove it again | passed |
| EV-06 | Server persistence (T4) | `db:migration:generate --name billing_cancellation`, then a second generate; biome; server `check:architecture` and `check:complexity`; a temporary Testcontainers test, then removed; existing billing access, checkout and profile controller tests | `0034_billing_cancellation` generated with no drift; the temporary test proved the repository, the expected-status guard under concurrency, the NULL write and the seeder clear; 79/79 existing tests passed. Server types still fail in the Asaas adapter (T5) and the summary controller (T6). The migration SQL and diff were inspected against the Spec | passed |
| EV-07 | Web foundation (T7) | biome on 7 files; web `check:types` and `check:complexity`; `pnpm check:architecture`; `vitest run src/ui/billing src/ui/shared/widgets/components/icon` | 258/258 passed; checks clean except three T9-owned tests still missing `canCancel`. FR-05's "no Pix Automático" is applied to both the desktop and the mobile resume note, because AC-12 and MV-02 expect Pix wording at 390 px. Diff inspected | passed |
| EV-08 | Core use cases (T2) | `pnpm --filter @scoops/core test`; `check:types`, `check:architecture`, `check:complexity`; biome; `pnpm check:test-integrity`; `test:mutation --files` on the six Spec files | 1367/1367 passed (275 in Billing); checks pass; mutation 302 killed, 1 survived, 0 uncovered (99.67%), see FND-03. Report: `packages/core/reports/mutation/mutation.json`. The cancel and resume sources were inspected against the Spec | passed |
| EV-09 | Cancel dialog (T8) | biome; `vitest run src/ui/billing/widgets/components`; web `check:types`; `check:complexity`; `check:architecture`; `check:test-integrity`; Playwright CLI on a temporary harness with the request hook faked | 143/143 passed; checks pass apart from the three T9-owned tests. No overflow at 1440, 390 and 320; focus cycles; `Esc`, `X` and `Manter assinatura` return focus to the trigger. Screenshots `apps/web/.playwright-cli/screenshots/cancel-dialog-*.png`. The harness proves no server-backed flow | passed |
| EV-10 | Asaas adapter (T5) | Temporary Testcontainers tests of adapter, stub and fixture (9/9 after the FND-07 correction), then removed; biome; server `check:complexity` and `check:architecture`; checkout, profile and webhook controller tests; Billing job tests before the correction | 106/106 controller and 38/38 job tests passed. Applied-then-silent steps are now undone and 4xx refusals are not. No real Asaas call was made (FND-08). Adapter source inspected | passed |
| EV-11 | Subscription views (T9) | biome; web `check:types`, `check:complexity`; `check:architecture`, `check:test-integrity`; `vitest run src/ui/billing`; a temporary mocked-transport Playwright spec at 1440x700, 390x844 and 320x640, then removed | 310/310 passed, types clean. Cancel, resume 503 and resume success, focus and announcements verified with no horizontal overflow. Screenshots `apps/web/.playwright-cli/screenshots/t9-cancellation/`. Mocked transport only | passed |
| EV-12 | REST routes (T6) | `vitest run --project controllers src/billing` plus the sales analytics and global search controller tests; `--project jobs src/billing`; server `check:types`, `check:architecture`, `check:complexity`, `check:lint`; `check:test-integrity` | 196/196 controller and 38/38 job tests passed against the final adapter; checks pass (7 lint warnings, none in this delivery). Overlapping cancels give one row and one event; a status change before the resume write answers 409 and removes the charges again | passed |
| EV-13 | Browser tests (T10) | `playwright test` on the subscription, blocked module, trial banner and dashboard files; biome; web `check:types`; `check:test-integrity` | 166/166 passed with no retries; 26 new tests. One existing assertion changed on purpose: AC-01 now requires the cancel action on the Active view. Mocked transport only | passed |
| EV-14 | Integrated delivery | `biome check` on the changed files; `check:types`, `check:architecture` and `check:complexity` for core, validation, server and web; `check:test-integrity`; `git diff --check`; `pnpm --filter web test` (run because the shared icon registry changed) | All checks pass. Web unit tests: 1409 passed and 34 failed in two untouched files (notification shell and new sale), because Node 26's built-in `localStorage` hides the jsdom one; with `NODE_OPTIONS=--no-experimental-webstorage` those two files pass 34/34. CI runs Node 22 (FND-13) | passed |
| EV-15 | Visual captures | Playwright CLI captures with mocked transport: `apps/web/.playwright-cli/screenshots/cancel-dialog-*.png` (T8) and `t9-cancellation/*.png` (T9, plus `desktop-ended-subscription.png` and `desktop-ended-orders.png` from a temporary spec, then removed) | Current for the integrated candidate: no source under `apps/web/src` changed after them. Input to the Visual Reviewer; not evidence of a server-backed flow | passed |
| EV-16 | Core resume correction (FND-04) | `vitest run src/billing`; `check:types`; `check:complexity`; biome; `test:mutation --files` on the resume use case | 277/277 passed; resume use case 49 killed, 0 survived. Supersedes the resume figures of EV-08 | passed |
| EV-17 | Asaas adapter correction (review) | A temporary Testcontainers test (7/7, then removed); cancel and resume controller tests; biome; server `check:types`, `check:complexity`, `check:architecture` | 36/36 passed. With no stored charge ids the resume reads the current `endDate` first so an unanswered clear can be undone; the read depends on unconfirmed Asaas behavior (FND-08) | passed |
| EV-18 | Web review corrections | biome; web `check:types`, `check:complexity`; `check:architecture`; `check:test-integrity`; `vitest run src/ui/billing`; Playwright on the subscription and blocked module files, then the affected cases again | 313/313 unit tests passed. Browser run 148/149; the one failure was a new assertion about an access re-read the page cannot observe, removed, and the 10 related cases then passed. The billing access re-read has no browser proof | passed |
| EV-19 | Reviewer confirmation and added test | The same Implementation Reviewer re-read the corrected code; then `vitest run --project controllers` on the resume route test; biome; `check:test-integrity` | Corrections of FND-04, FND-11, FND-12, FND-16 and FND-17 confirmed; no new money, authorization or tenancy problem. 16/16 passed with a permanent case for the missing-charge `endDate` undo | passed |
| EV-20 | Core change lock (revision 2) | `vitest run src/billing`; `check:types`; `check:complexity`; biome; `test:mutation --files` on the cancel and resume use cases | 285/285 passed; 117 mutants killed, 0 survived. Supersedes the cancel and resume figures of EV-08 and EV-16 | passed |
| EV-21 | Server change lock (revision 2) | Migration `0035_billing_change_lock` generated; `vitest run --project controllers` on Billing, sales analytics and global search; `--project jobs src/billing`; after the review, the cancel and resume route tests again; `check:types` | 202/202 controller and 38/38 job tests passed; then 43/43 on the two route files. The late-release test fails when the own-lock condition is removed. Test environment values were throwaway and passed on the command line; the Asaas stub answered every call. The two tests that expected both overlapping requests to answer 200 were replaced, because FR-15 changes that behavior | passed |
| EV-22 | Web in-progress feedback (revision 2) | `vitest run src/ui/billing`; Playwright `tests/billing`, then the two new cases again; web `check:types`; biome; Playwright CLI screenshots `apps/web/.playwright-cli/screenshots/change-lock/` at 1440 and 390 px | 315/315 unit and 162/162 browser tests passed; the new cases passed again with the added focus assertion. Dialog and panel show the message with no overflow. Mocked transport only; captures use a fallback font | passed |
| EV-23 | Integrated revision 2 | `check:architecture`; `check:test-integrity`; complexity for core, server and web; `git diff --check`; `check:spec-implementation --require-plan`; independent Spec Review and Implementation Review | All checks pass. Neither review found a blocker | passed |
| EV-24 | Local environment for the manual checks | Server and web run on `4444` and `127.0.0.1:4000` with the default Compose ports passed on the command line; migrations applied and seed run on an empty database; `cloudflared` quick tunnel; Sandbox webhook read back as enabled, with a token and all 13 events; Automatic Pix checkout of the seeded blocked shop through the browser, charge confirmed with the Sandbox confirm endpoint | Shop `active`; `PAYMENT_RECEIVED` delivered through the tunnel; authorization `CREATED`, not `ACTIVE`. Activation needs a payment from a second Sandbox account, which the user does not have, and this API key may not send payments | passed |
| EV-25 | Revision 3 core and server | `vitest run` on core Billing; `test:mutation --files` on the cancel and apply-provider-event use cases; `vitest run --project controllers` on the cancel, resume and summary routes; `--project jobs billing`; `check:types` and `check:architecture` for core and server; biome | 292/292 core, 59/59 controller and 38/38 job tests passed; 164 mutants killed, 1 survived, the equivalent one of FND-03 | passed |
| EV-26 | Revision 3 web | `vitest run src/ui/billing`; `check:types`; `check:complexity`; biome; Playwright `tests/billing/pages/subscription.page.test.ts`; Playwright CLI screenshots `apps/web/.playwright-cli/screenshots/revision-3/` | 338/338 unit and 126 browser tests passed; texts and layout match the Pix frames, no overflow or console error. Mocked transport only | passed |
| EV-27 | Integrated revision 3 | `check:complexity`; `check:test-integrity`; `git diff --check`; `check:spec-implementation`; independent Spec Review, design review of the five Pix frames and Implementation Review | All checks pass: 127 contracted paths and 18 tasks completed. No review found a code blocker | passed |
| EV-28 | Revision 4 | `vitest run` on core Billing; `test:mutation --files` on the cancel use case; `vitest run --project controllers` on the cancel, resume and summary routes; core and server `check:types` and `check:architecture`; `check:complexity`; `check:test-integrity`; biome; `check:spec-implementation`; one independent reviewer in both the Spec Reviewer and Implementation Reviewer roles, after implementation | 292/292 core and 58/58 route tests passed; 68 mutants killed, 0 survived; checks pass. No blocker; its wording finding was applied. Supersedes the cancel figures of EV-25 | passed |
| EV-29 | Closure preflight | `check:spec-implementation --require-plan`; biome on the 127 changed code files; web `check:architecture`; `git diff --check`; server and web `build`; Playwright `tests/identity/pages/forgot-password.page.test.ts` for the button font fix; a scan of the diff for secret values; REST client file for the subscription routes | All pass: 127 contracted paths and 18 tasks completed; 4 biome warnings, none new; both builds; 4/4 browser tests; no local secret value or key pattern in the diff; `subscriptions.rest` covers cancel and resume. `origin/main` has not moved from the baseline. Earlier type, test and mutation evidence is still current | passed |
| EV-30 | Visual review before publication | Independent Visual Reviewer on all 12 Design Contract frames, then a recheck of its findings; after the FND-27 correction: biome, web `check:types`, `vitest run src/ui/billing`, Playwright `tests/billing/pages/subscription.page.test.ts`; Playwright CLI captures `apps/web/.playwright-cli/screenshots/review-fix/` (real cancel and resume; resume loading and 503 by interception; Pix desktop states by rewriting only the payment method of real responses) | No blocking defect; all 12 `updatedAt` values match. Four findings closed. 338/338 unit and 126 browser tests passed; no console error, no overflow at 320 px; the shop ended `active` | passed |
| EV-31 | Review cycle 1 tests (FND-29 to FND-31) | `vitest run --project controllers cancel-subscription resume-subscription`; four temporary breaks of the Asaas adapter, each reverted (date filter dropped; unconfirmed change ignored; already-changed refusal ignored; refusal always accepted); server `check:types`; biome; `check:test-integrity`; `check:complexity`; `git diff --check` | 50/50 passed. Each break failed the new tests that target it: FND-29 1, FND-30 2, FND-31 accepted-refusal 2 and still-pending refusal 2. No source changed. All static checks pass | passed |

## Manual evidence

| ID | Scenario | Criteria | Expected | Observed | Status |
| --- | --- | --- | --- | --- | --- |
| MV-01 | Card cancel and resume in the Asaas Sandbox | AC-05, AC-13, AC-26 | As in the Spec | 2026-12-11, 1440 x 900, seeded trial shop paid by Sandbox card by the user. Before: `active`, no `endDate`, one `CONFIRMED` charge, no pending one. Cancel with reason `too-expensive` answered 200; Asaas `endDate` 2027-01-10; no new charge. Resume answered 200; `endDate` empty; same single charge. History row has the reason, an empty removed list and the resume time; the scheduled and resumed events were published. Focus and announcements as FR-04 and FR-07; no console error; only the expected 401 before sign-in and one request aborted by navigation. Screenshots `apps/web/.playwright-cli/screenshots/mv01/`. Charge removal was not exercised (FND-26). Second run, same day, for charge removal: a new Sandbox card subscription was created by API with one `PENDING` charge due 2027-01-11 (`nextDueDate` already 2027-02-11), and the seeded shop was pointed at it by SQL. Cancel answered 200, Asaas marked the charge deleted and set `endDate` 2027-01-10, and the history row stored its id. Resume answered 200, the same charge id came back with the same due date, `endDate` was empty and no charge was created. This subscription did not go through checkout and had no stored card. Shop restored and the test subscription deleted afterwards. Screenshots `apps/web/.playwright-cli/screenshots/mv01-charge/` | passed |
| MV-02 | Automatic Pix cancel and resume in the Asaas Sandbox | AC-12, AC-26 | As in the Spec | Run 1, before revision 3: Asaas cancelled the authorization (FND-23). Run 2, 2026-12-11, revision 3, 390 x 844, new shop created through sign-up, Pix charge confirmed in the Sandbox, authorization `CREATED` and not `ACTIVE`. The dialog showed the Pix warning and the cancel answered 200, but the answer and the Scheduled view still said `pending` and "Pix Automático" (FND-24). Asaas `endDate` set to 2027-01-10; no pending charge existed. The authorization webhook arrived about 3 s later and stored `cancelled`; after a reload and after the resume the FR-16 texts showed. Resume: `endDate` cleared, no new charge, authorization stays `CANCELLED`. No overflow or console error. Screenshots `apps/web/.playwright-cli/screenshots/mv02-rev3/`. Run 3, 2026-12-11, revision 4, another new shop, same size and starting state: the dialog warned; the cancel answered 200 with the authorization `cancelled`, and the Scheduled view showed the FR-16 title and note before any reload or webhook, with focus on the access end. Asaas answered `CANCELLED` about 8 s later and `endDate` 2027-01-10. Resume answered 200, showed the four FR-16 texts and cleared `endDate`; both authorization webhooks arrived. No new charge, overflow or console error. No pending charge existed (FND-26). Screenshots `apps/web/.playwright-cli/screenshots/mv02-rev4/` | passed |
| MV-03 | Block at the access end | AC-21, AC-27 | As in the Spec | 2026-12-11, 1440 x 900. `cancellation_scheduled_at` set one minute back by SQL. Manager: both FR-09 texts and the checkout summary opening and closing. Operator: unchanged text. `/orders` and `/products` answered 402, `/subscriptions/current` 200. The date shown, 11 January 2027, comes from the cancellation record, which the SQL did not move. Value restored and subscription resumed. Screenshots `apps/web/.playwright-cli/screenshots/mv03/` | passed |
| MV-04 | Visual, responsive and keyboard pass | AC-04, AC-11, AC-25 | As in the Spec | 2026-12-11, 1440, 390 and 320 px, with the button font fix applied. Active, dialog (empty, reason, loading, failure) and Scheduled views: no horizontal overflow (the one flagged element is a 1 px hidden select input). Loading and failure used an intercepted request; cancel and resume were real. Keyboard only: visible focus, focus stays in the dialog both directions, `Esc` returns it to the trigger, FR-04 and FR-07 focus and announcements, no console error. Focus order was read with 400 ms between keys; without a pause the script outran the dialog focus guard. Screenshots match the frames apart from the Design Contract deviations. Screenshots `apps/web/.playwright-cli/screenshots/mv04/` | passed |

## Findings

| ID | Classification | Source | Affected evidence | Status | Resolution |
| --- | --- | --- | --- | --- | --- |
| FND-01 | environment | Preflight | MV-01 to MV-04 | resolved | Docker 29.10.1 and `postgres`, `mailpit` and `inngest` are running. The user confirmed the setup on 2026-12-10, but `.env`, `apps/server/.env` and `apps/web/.env` are not in this checkout, and there are no local Sandbox card and Automatic Pix shops. Code and automated tests do not need them; MV-01 to MV-04 do. Closed on 2026-12-11: the environment was prepared (EV-24) and MV-01 to MV-04 ran |
| FND-02 | environment, outside the Spec | `docker compose up -d` | local services | resolved | `quay.io` refused anonymous pulls of both MinIO images. `minio` and `minio-init` moved to the `storage` Compose profile and `documentation/tooling.md` says so. `docker compose config --services` lists `postgres`, `inngest` and `mailpit` by default. Not part of this delivery; commit it separately |
| FND-03 | test, accepted | T2 mutation run | EV-08 | resolved | The one surviving mutant (`apply-billing-provider-event-use-case.ts:159`, cause `'event'` to `""`) is equivalent: the settlement strategy compares the cause only with `checkout-closed` and `deadline`. The source file is unchanged by this delivery |
| FND-04 | risk, minor | T2 Builder | AC-15 | resolved | If the status changes to something other than `active` between the resume's first read and its write, the 409 carries the repository message "A assinatura não foi encontrada." instead of the FR-06 message. For the Implementation Reviewer to rule on. Fixed: the resume write re-reads the status and answers the FR-06 message (EV-16) |
| FND-05 | design deviation, accepted | T8 Builder | AC-03, MV-04 | resolved | The `RENOVAÇÃO` label and the select placeholder use the secondary text colour, because the frame's tertiary colour fails contrast and `design.md` forbids it for placeholders. `Manter assinatura` keeps the shared outline button fill |
| FND-06 | pre-existing, outside the Spec | T8 Builder | none | resolved | An unlayered `button { font: inherit }` rule in `global.css` overrides utility font sizes and weights on buttons, so buttons render 14px/500 where frames show 13px/700. Fixed by the separate, uncommitted change of FND-22 |
| FND-07 | defect | T5 Builder | AC-08, AC-16 | resolved | The first adapter undid only confirmed steps, so a step Asaas applied but answered too late stayed applied (a restored charge could be collected after cancelling). Corrected as the Spec's "Confirmation" decision requires (EV-10) |
| FND-08 | external behavior unconfirmed | T5 Builder | MV-01, MV-02 | accepted | The Asaas reference does not say that `endDate: null` clears the end date; if it is ignored a resumed subscription stops renewing, and if refused every resume answers 503. Also unconfirmed: an `endDate` before `nextDueDate`, answers for already removed or live charges, and the Automatic Pix authorization staying `ACTIVE`. Q2A requires the Sandbox to confirm this. MV-01 and MV-02 confirmed that Asaas accepts an `endDate` before `nextDueDate` and that `null` clears it. Answers for removed or live charges remain unconfirmed. Disposition: No change. The adapter handles any refusal or silence by undoing and answering 503, proven against the stub (EV-10, EV-17) |
| FND-09 | risk, minor | T5 Builder | AC-05 | resolved | Two concurrent cancels could store a history row with partial charge ids. FR-15 now lets only one change run per shop (EV-21) |
| FND-10 | design deviation | T9 Builder | AC-11, MV-04 | resolved | The consequence card uses the FR-05 text, which blocks the Dashboard; the frame still says the Dashboard is read-only. The Spec's text wins |
| FND-11 | gap, minor | T9 Builder | AC-17 | resolved | No focus target is defined for a 409 on resume: the view changes to Blocked and focus falls to the page body. For the reviewers to rule on. Fixed: focus moves to `Assinar agora` (EV-18) |
| FND-12 | spec wording | T6 Builder | AC-02, AC-07 | resolved | AC-02 lists `cancellation-scheduled` among the shops answering 409, while FR-03 and AC-07 give 200 for a repeat before the access end. Implemented and tested as 200 before the access end and 409 after it. Spec wording corrected in revision 1 |
| FND-13 | environment, outside the Spec | EV-14 | none | resolved | Local Node is 26 (untracked `.nvmrc`, not from this delivery) while CI runs Node 22 |
| FND-14 | defect | Implementation Reviewer | FR-03, FR-06 | resolved | Overlapping requests could reverse each other's Asaas changes. Fixed by the per-shop lock of revision 2, approved by the user (EV-20, EV-21). A run slower than 2 minutes can still overlap, an accepted limit recorded in the Spec |
| FND-15 | limitation | Implementation Reviewer | FR-04, FR-07 | resolved | The browser gives up after 15 s while the server may still work. Now a Known limitation in the Spec; a retry meanwhile is answered by FR-15 |
| FND-16 | defect | Implementation Reviewer | FR-09 | resolved | The ended wording appeared for a shop re-subscribing with a payment under analysis; now only for `blocked` (EV-18) |
| FND-17 | defect, minor | Implementation Reviewer | FR-06 | resolved | An unanswered `endDate` clear with no stored charges could not be undone (EV-17) |
| FND-18 | follow-up | Implementation Reviewer | AC-26, AC-32 | resolved | Automatic Pix authorization events during `cancellation-scheduled` were dropped. Now applied (FR-16, EV-25), and seen in MV-02 run 2 |
| FND-19 | external behavior unconfirmed, pre-existing source | Implementation Reviewer | MV-01 | accepted | If Asaas had already generated the next charge when the period end was read from `nextDueDate`, the stored date is a month late and cancel leaves an earlier charge pending. MV-01 must check that no pending charge due before the last day of access remains. Disposition: No change in this delivery. The date is read by unchanged checkout code and renewal belongs to PRQ-06. MV-01 showed that cancel removes the pending charge when the stored date matches it. Follow-up recommended, because a late reading would leave a charge to be collected. Observed on 2026-12-11: once the next charge exists, `nextDueDate` is one month beyond it, so the premise holds; how late activation must be is still unconfirmed |
| FND-20 | visual, minor | Visual Reviewer | AC-03, AC-11, MV-04 | resolved | Dialog and info alert radii corrected to 12px (EV-18). The three 500-weight paragraphs are accepted, matching the existing views. The `t9-cancellation` captures use a fallback font, so typography and wrapping are still to be proven in MV-04 |
| FND-21 | test gap, accepted | Implementation Reviewer (revision 2) | AC-09 | accepted | No server test reaches the `expectedStatus` clause of `replace`: the use case re-reads first, and Rules forbid tests aimed at a repository. Core tests prove the argument is passed |
| FND-22 | outside the Spec | Orchestrator | AC-03, AC-11, MV-04 | resolved | A separate, uncommitted fix to global button fonts changed how buttons render after the revision 1 captures. MV-04 must judge typography with that fix. MV-04 judged the screens with it |
| FND-23 | provider assumption disproved | MV-02 | AC-26, Q2A, FR-06 | resolved | The only Asaas change in that cancel was the subscription update with `endDate`, and Asaas then cancelled the pending Automatic Pix authorization. A read made right after the cancel answer already returned `CANCELLED`. Resume did not restore it. The `CREATED` and `CANCELLED` webhooks arrived about 3 minutes late, while the shop was `cancellation-scheduled`, where Scoops ignores authorization events; after resume Scoops still shows the authorization as pending and asks the Manager to authorize it. Unknown: whether an `ACTIVE` authorization behaves the same, and whether Asaas offers a new one with the next charge. The user settled it with Q22A: accept the loss and say so on screen (revision 3, EV-25, EV-26) | |
| FND-24 | defect, external timing | MV-02 run 2 | AC-26, FR-16 | resolved | The authorization read made right after Asaas confirmed the cancel did not return `CANCELLED`: the stored status stayed `pending`, so the screen showed it until a reload. It returned the old status or failed; nothing logs which. Run 1 had returned `CANCELLED` at once. The user chose to mark it `cancelled` without reading (Q23A, EV-28, MV-02 run 3) |
| FND-25 | product question | Web Builder (revision 3) | FR-05, FR-16 | accepted | A refused (`failed`) authorization still says "no Pix Automático" and "Renovação automática" and asks to authorize at the next payment. This follows the Spec but may promise a debit that will not happen. FR-16 also does not name the payment-confirmed return message, which now shows the cancelled wording. Disposition: No change in this delivery. The wording for a refused authorization predates it and the Spec keeps it. To be raised as its own product decision |
| FND-26 | proof gap | MV-02 | AC-26, FR-03, FR-06 | resolved | No Pix run had a pending Asaas charge on or after the last day of access, so removing and restoring charges has only stub proof. MV-01 must include such a charge, or the gap must be accepted. MV-01 had none either. Asaas documents that it creates each subscription charge 40 days before the due date, or 14 or 7 if the account is so set. The next one, due 2027-01-11, did not exist yet 31 days ahead. Check the Sandbox again later and repeat cancel and resume once it exists. Closed by the second MV-01 run. A Pix subscription with a pending charge was not exercised; the route and adapter are the same |
| FND-27 | visual, minor | Visual Reviewer | AC-01, AC-04, AC-11, AC-17, AC-25 | resolved | `Cancelar assinatura` sat 6px below its frame position on Active desktop; corrected with a top margin that keeps the 24px target. The same review asked for resume loading and failure, Pix desktop and settled focus captures, all taken (EV-30). The stale comment about the removed global font rule was replaced |
| FND-28 | defect, edge case, contract question | PR review ([thread](https://github.com/JohnPetros/scoops/pull/90#discussion_r4890776989)) | AC-08, FR-03, FR-06 | accepted | If Asaas fails the end-date update and then the restore too, the charge stays deleted while the shop shows `active`, and its id is not stored, so a retry skips it and resume never restores it. Spec §3 records a failed undo only in telemetry. The proposed fix (store the ids before the first `DELETE`) changes the Contract. Disposition: the user chose on 2026-12-11 to record it as a known limitation instead of amending the Spec; added to the Spec's Known limitations. A follow-up task proposes storing the ids before the first removal |
| FND-29 | test gap | PR review ([thread](https://github.com/JohnPetros/scoops/pull/90#discussion_r4890777616)) | AC-05, AC-06 | resolved | No cancel test keeps a pending charge due before the last day of access; dropping the date filter would delete it unnoticed. Added `keeps a pending charge due before the last day of access` in `cancel-subscription.controller.test.ts` (EV-31) |
| FND-30 | test gap | PR review ([thread](https://github.com/JohnPetros/scoops/pull/90#discussion_r4890778141)) | AC-08, AC-13 | resolved | No controller test makes a charge removal or restore hang after Asaas applied it, so the undo of an unconfirmed charge change is untested for cancel and for resume. Added the cancel and resume cases with `hangOnceAfterApplying` on the charge routes (EV-31) |
| FND-31 | test gap | PR review ([thread](https://github.com/JohnPetros/scoops/pull/90#discussion_r4890778655)) | AC-08, AC-14 | resolved | No controller test makes a charge delete or restore answer 400 for a charge already in the target state (expect success) or not (expect 503 and no change). Added four cases, accepted and still-changed, for cancel and for resume (EV-31) |

## Delivery disposition

| Requirement | Disposition | Evidence and boundary |
| --- | --- | --- |
| PRQ-08 Cancellation and resumption | partially delivered | FR-01 to FR-08, FR-15, FR-16 with their criteria passed. Deferred: the 90-day retention (PRQ-13). A shop can cancel only while its stored period end is ahead (Q3B), until renewal (PRQ-06) advances it |
| PRQ-05 Access states | partially delivered | `Scheduled cancellation` and `Blocked` after a cancelled cycle (AC-18, AC-21, AC-27). Other causes of `Blocked` are unchanged |
| PRQ-04, PRQ-07 | no new delivery claimed | Only the Automatic Pix exception and authorization status of FR-16 |

Journey G is covered in full; its step 2 retention statement is policy text.

## Lessons learned

| Finding | Authority path | Disposition | Reason |
| --- | --- | --- | --- |
| FND-23, FND-24: Asaas cancels the Pix authorization with `endDate`, and its reads can lag | Spec Q22A, Q23A; `documentation/prds/billing.md` PRQ-04, PRQ-08 | Updated | The PRD now states the rule. The Spec's demand for Sandbox proof is what caught it |
| FND-02: `quay.io` refused anonymous MinIO pulls | `docker-compose.yaml`; `documentation/tooling.md` | Updated | MinIO moved to the `storage` profile |
| FND-06: an unlayered global rule overrode utility fonts | `global.css`; `forgot-password.page.test.ts` | No change | The test guards it |
| Screen changes were proposed before the canvas showed them | `AGENTS.md` | Updated | The user asked for frames first |
| FND-14: overlapping provider changes | Spec FR-15 | No change | Specific to this feature |
| FND-28: a failed restore after a failed cancel loses the removed charge id | Spec §1 Known limitations; Spec §3 | Updated | The limitation is stated; the stored-intent design is a follow-up, not a rule |
| FND-29 to FND-31: the charge paths of the adapter lacked controller tests | `controllers-testing-rules.md` | No change | The Rule already asks for them; the cases are added |

## PR CI quality gate

| ID | Workflow | Head SHA | Result | Run |
| --- | --- | --- | --- | --- |
| CI-01 | Core CI | `ed0de3ca6611015d65205e339f56fecdab328b6d` | passed: Complexity, Core, Core architecture, Core code, Core tests and coverage, Core types, Mutation PR 1/4 to 4/4, Mutation target branch 1/4 to 4/4 and Mutation score: 15 of 15 passed. Coverage floors passed (statements 88.5%, branches 84.66%, functions 91.04%, lines 89.39%); changed lines 99.24%, changed branches 100%. Billing's mutation score 95.68% on the candidate against 84.23% on the target branch (its threshold is temporarily suspended) | [run](https://github.com/JohnPetros/scoops/actions/runs/48836153214) |
| CI-02 | Server CI | `ed0de3ca6611015d65205e339f56fecdab328b6d` | passed: Complexity, Server, Server architecture, Server build, Server code, Server controller tests, Server job tests and Server types, plus Server coverage: 9 of 9 passed. Coverage floors passed (statements 81.57%, branches 67.41%, functions 82.29%, lines 84.16%); changed lines 95.93%, changed branches 84.31% | [run](https://github.com/JohnPetros/scoops/actions/runs/48836153101) |
| CI-03 | Validation CI | `ed0de3ca6611015d65205e339f56fecdab328b6d` | passed: Complexity, Validation, Validation architecture, Validation code and Validation types: 5 of 5 passed | [run](https://github.com/JohnPetros/scoops/actions/runs/48836153126) |
| CI-04 | Web CI | `ed0de3ca6611015d65205e339f56fecdab328b6d` | passed: Complexity, Web, Web architecture, Web build, Web code, Web route tests 1/4 to 4/4, Web types and Web widget tests: 11 of 11 passed. Coverage floors passed (statements 62.41%, branches 61.1%, functions 61.77%, lines 63.95%); changed lines 84.11%, changed branches 95.72% | [run](https://github.com/JohnPetros/scoops/actions/runs/48836153240) |
| CI-05 | Core, Server, Validation and Web CI (superseded) | `255b6a8b3cb00fa1f5954ff57736383321fc414f` | passed on the first published head, before review cycle 1 | [Core](https://github.com/JohnPetros/scoops/actions/runs/48826327796), [Server](https://github.com/JohnPetros/scoops/actions/runs/48826327810), [Validation](https://github.com/JohnPetros/scoops/actions/runs/48826327860), [Web](https://github.com/JohnPetros/scoops/actions/runs/48826327837) |

The 40 checks of CI-01 to CI-04 are all the checks GitHub reported on this head. The closure commit that records this table is checked on its own head and reported in the conclusion summary, not appended here. No separate Email CI, deploy or release workflow applies: the delivery changes no email package, deploy configuration or release.

## Continuation handoff

- **Branch/candidate:** `feat/scoops-completo-cancellation` at `8ca18968` plus the uncommitted implementation
- **Progress:** delivered, reviewed and closed; CI passed on `ed0de3ca`
- **Interrupted/uncommitted paths:** none intended after publication. The same PR carries the MinIO profile (FND-02), the button font fix (FND-22) and the `AGENTS.md` frames rule. Excluded: `env.local`, which holds local secrets and is not ignored by Git, and `.nvmrc`, a local Node 26 choice while CI runs Node 22. A rewrite of `skills-lock.json` by a local skills restore was reverted
- **Unfinished criteria:** none
- **Blockers and stale evidence:** none. The Sandbox webhook still points at a stopped tunnel address
- **Latest checkers:** EV-31 and CI-01 to CI-04 passed
- **Next useful action:** reply to and resolve the four review threads, then the PR is ready for human review; follow-ups are the stored-charge-id design (FND-28) and the next-charge date check (FND-19)

## History

| Date/Time | Event |
| --- | --- |
| 2026-12-10 | Kickoff: Spec set to `in_progress`, Evaluation created, preflight found FND-01 |
| 2026-12-10 | User confirmed the setup; implementation started with T1 and T11 |
| 2026-12-10 | Implementation integrated; Implementation and Visual Reviews run; review corrections applied |
| 2026-12-11 | User approved the per-shop lock; Spec amended to revision 2, reviewed, implemented and checked |
| 2026-12-11 | Local environment prepared with the user; MV-02 stopped on FND-23, then resumed at the user's request to gather facts for Q2 |
| 2026-12-11 | User approved Q22A and the Pix frames; revision 3 implemented, checked and reviewed; MV-02 run 2 failed on FND-24 |
| 2026-12-11 | User chose Q23A; revision 4 implemented, reviewed and checked; MV-02 run 3 passed |
| 2026-12-11 | User paid the card shop; MV-01, MV-03 and MV-04 passed; local server, web and tunnel stopped |
| 2026-12-11 | Conclusion started: charge removal proven in the Sandbox, closure checks passed, Evaluation `ready` |
| 2026-12-11 | Visual review of all 12 frames before publication; FND-27 corrected and rechecked |
| 2026-12-11 | Published as https://github.com/JohnPetros/scoops/pull/90 at `255b6a8b`; CI running |

| 2026-12-11 | Review cycle 1 on PR 90 by an automated reviewer: four threads classified (one contract question, three in-contract test gaps); evaluation reopened, Spec revision kept |
| 2026-12-11 | Review cycle 1: user accepted FND-28 as a known limitation; Evaluation `ready` |
| 2026-12-11 | CI passed on `ed0de3ca` (40 of 40); Evaluation, Plan and Spec set to `completed` |
