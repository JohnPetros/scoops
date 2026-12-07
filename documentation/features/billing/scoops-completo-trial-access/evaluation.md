---
feature: "billing/scoops-completo-trial-access"
spec: ./spec.md
spec_revision: 3
plan: ./plan.md
status: completed
updated_at: 2026-12-06
---

# Evaluation

Evaluation of Spec revision `3` against the current implementation. Revision 3 blocks the Dashboard like the other operational modules (Q38 to Q41); its delta is recorded in EV-41 to EV-46, MV-03 and FND-33.

Earlier text: revision `2`. Revision 2 changed three things: trial dates follow the confirmation instant (Q34), shops registered before the release are not backfilled and the release condition says so (Q33), and the extra `Assinar agora` on Subscription is an approved deviation (Q37). Evidence from revision 1 stays valid except where the rows below name it.

Current result: revision 3 is implemented and verified at the code, Spec and plan levels, and its candidate passed the PR CI at `78d74b94` (40 of 40 checks). Review cycle 1 on PR 88 (FND-34 to FND-39) is corrected in the working tree and checked locally (EV-48 to EV-52); it awaits publication and the final-head CI. The decisions left open in revision 1 are closed: FND-02 and FND-16 by decisions Q34 and Q37, and FND-25 by the release condition of Q33, which the owner must meet before merge.

## Acceptance matrix

| Criterion | Evidence | Status |
| --- | --- | --- |
| AC-01 | EV-19 | passed |
| AC-02 | EV-19 | passed |
| AC-03 | EV-25, EV-27 | passed |
| AC-04 | MV-04, EV-31 | passed |
| AC-05 | EV-37, EV-38; MV-05 | passed |
| AC-06 | EV-37, EV-38 | passed |
| AC-07 | EV-04 | passed |
| AC-08 | EV-37, EV-38; MV-02 | passed |
| AC-09 | EV-37 | passed |
| AC-10 | EV-38 | passed |
| AC-11 | EV-04, EV-22 | passed |
| AC-12 | EV-25 | passed |
| AC-13 | EV-25 | passed |
| AC-14 | EV-25; EV-41 | passed |
| AC-15 | EV-25 | passed |
| AC-16 | EV-22, EV-25 | passed |
| AC-17 | EV-25 | passed |
| AC-18 | EV-25 | passed |
| AC-19 | EV-26, EV-27; MV-01 | passed |
| AC-20 | EV-27 | passed |
| AC-21 | EV-27; MV-02; EV-33 | passed |
| AC-22 | EV-26, EV-27 | passed |
| AC-23 | EV-27 | passed |
| AC-24 | EV-26, EV-27 | passed |
| AC-25 | EV-26, EV-27; MV-01 | passed |
| AC-26 | EV-26, EV-27; MV-03; EV-42, EV-43 | passed |
| AC-27 | EV-27 | passed |
| AC-28 | EV-26, EV-27; MV-03; EV-34; EV-42, EV-43 | passed |
| AC-29 | EV-19, EV-27; MV-01 to MV-03; EV-36 | passed |
| AC-30 | EV-09; MV-01, MV-03; EV-43 | passed |
| AC-31 | EV-37, EV-38 | passed |
| AC-32 | EV-41, EV-42, EV-43; MV-03 | passed |

## Delivery disposition

Recorded after the local closure preflight of 2026-12-06 and before the delivery commit. Source: GitHub Issue #84. Every PRQ below is `partial` by design, as the Spec coverage table states; the remaining capabilities are tracked in #85, #86 and the PRD requirements the Spec excludes. Evidence for every mapped criterion is in the acceptance matrix above, all `passed` for revision 3.

| Requirement | Disposition | Delivered | Not delivered here |
| --- | --- | --- | --- |
| Billing PRQ-01 Commercial Plan and Offer | partial | `Scoops Completo` offer at R$ 99,90 on the landing, FAQ, Terms of Use and Subscription (FR-01, AC-01 to AC-04) | `Scoops Fiscal`, price adjustment |
| Billing PRQ-02 Free Trial | partial | Start, 14-day duration from the confirmation instant, eligibility, normalization, hashing, banner, Operator restriction (FR-03, FR-04, FR-09, FR-10) | Subscribing during the trial (#85) |
| Billing PRQ-05 Subscription and Access Control States | partial | `In trial`, `Blocked` and pending; server enforcement for MRP, PDV and the Dashboard, open sessions, blocked-module experience, search filtering (FR-05 to FR-08, FR-11) | Other states (#85, #86) |
| Billing PRQ-15 Permissions and Audit | partial | Operator restriction and shop isolation (FR-08) | Audit records |
| Billing PRQ-17 Navigation, Responsiveness and Accessibility | partial | Subscription navigation, blocked access, 320 px and focus (FR-12) | Surfaces owned by later issues |

Closure preflight: the integrated candidate was compared with the Spec; `check:spec-implementation --require-plan` passed (183 of 183 paths, 10 of 10 tasks); no migration, generated artifact or REST-client discrepancy remains; every staged, unstaged and untracked path belongs to the delivery. Excluded paths: none. Inherited changes (PRD corrections, `documentation/infrastructure.md`, `documentation/prompts/implement-spec-prompt.md`, landing screenshots) are included in the delivery, as the Spec delivery policy requires. Core mutation evidence for revision 2 is EV-37; revision 3 changed no Core file.

## Automated and runtime evidence

| ID | Layer | Command or scenario | Result | Status |
| --- | --- | --- | --- | --- |
| EV-01 | Web preflight | `pnpm --filter web check:playwright` | 1 health test passed with Playwright CLI 1.62.1 | passed |
| EV-02 | Plan | `pnpm check:spec-implementation -- <spec> --plan-only` | 157 rows and 10 tasks valid | passed |
| EV-03 | Web mocked browser (Builder run) | `playwright test tests/identity/pages/landing.page.test.ts tests/identity/pages/legal-document.page.test.ts` | 26 passed, 1 failed (`keeps reduced-motion showcases static`, untouched test, `useAuthContext` crash on a cold dev server); that test alone then passed. Full pair to be rerun on the integrated candidate | stale |
| EV-04 | Core unit (Builder run) | focused vitest on the 5 changed use-case test files | 49 tests passed, including 1 ms before, at and after `trialEndsAt`; one full Core run also passed (104 files, 1122 tests) | passed |
| EV-05 | Core and Validation static (Builder run) | Biome on changed files; `check:types`, `check:architecture`, `check:complexity` | all passed | passed |
| EV-06 | Core mutation (Builder run) | Spec section 4 command on the 5 use cases | start-trial 100% (21/21), get-billing-access 100% (2/2), get-subscription-summary 100% (13/13), confirm-onboarding 100% (42/42, baseline 53.85%), search-global 81.36% (96/118, baseline 79.49%). No surviving Billing mutant; the 22 search survivors are in unchanged code. Report: `packages/core/reports/mutation/` | passed |
| EV-07 | Server Billing (Builder run) | `vitest run src/billing` with a placeholder hash secret | 3 files, 12 tests passed (access and current controllers, start-trial job with Testcontainers and Inngest) | passed |
| EV-08 | Server static (Builder run) | Biome on changed files; `check:architecture`, `check:complexity`, `check:test-integrity` | passed; `check:types` has one expected error in `search-global.controller.ts` until T4 | passed |
| EV-09 | Seed (Builder run) | migrate and seed twice in a throwaway database, then dropped | exit 0; trial ends in 4 days, blocked shop ended 6 days ago, two 64-hex hashes, no duplicates | passed |
| EV-10 | REST parity | `rest-client/billing/subscriptions.rest` | 2 routes, 2 labeled requests | passed |
| EV-11 | Web access unit (Builder run) | `vitest run src/middlewares src/rest/controllers`; `vitest related` on changed sources | 47/47 and 806 tests passed | passed |
| EV-12 | Web mocked browser (Builder run) | orders, order, products, route-transition suites; then products and subscription after a late change | 52/52, then 10/10 passed. `check:types` red until T6 adds `/blocked-module` | passed |
| EV-13 | Server controllers (Builder run) | `pnpm --filter server test:controllers` with the CI hash secret | 97 files, 501/501 passed; one unused import removed afterwards and that file rerun 11/11 | passed |
| EV-14 | Server jobs (Builder run) | `pnpm --filter server test:jobs` | 9 files, 30/30 passed, with a temporary Mailpit on the ports the email fixtures hardcode (local Mailpit uses other ports) | passed |
| EV-15 | 402 documentation correction | Biome, `check:types`, `check:architecture`; vitest on list-products, list-orders and Billing REST | clean; 17/17 passed | passed |
| EV-16 | Trial banner (Builder run) | vitest on banner and app layout; `trial-banner.layout.test.ts` on port 4011 | 40/40 and 9/9 passed. One existing sales-channels case failed on that port only, from a notification mock tied to port 4001; it passed on 4001 (EV-19) | passed |
| EV-17 | Web pages (Builder run) | focused vitest on the new billing widgets; `tests/billing` and related suites on port 4001; `check:types`, `check:architecture`, `check:complexity`, `check:test-integrity` | 53 unit tests and 36 browser tests passed; static checks passed. The Builder's changed-line coverage run on its own subset failed (58.39% lines), so the whole-delivery gate is verified separately | passed |
| EV-18 | Billing browser tests, integrated | `playwright test tests/billing` on port 4001, after the FND-09 correction | 45 passed. Superseded by EV-27 | stale |
| EV-19 | Web mocked browser, integrated | landing, legal document, sales channels, orders, order, products, shop settings and account suites on port 4001; supersedes EV-03 | 93 passed, 1 failed (`fits the minimum viewport with reduced motion`, FND-10). That test then passed 7 of 8 repeats | passed |
| EV-20 | Web unit coverage, integrated | `pnpm --filter web test:coverage`; `check-changed-coverage.mjs web --working-tree` | 262 files, 1189 tests passed; changed lines 86.01%, changed branches 86.72%. Superseded by EV-26 | stale |
| EV-21 | Static checks, integrated | Biome on changed files and `check:lint` in four workspaces; `check:types` and `check:architecture` in Core, Validation, Server and Web; `check-complexity.mjs`; `check-test-integrity.mjs` | all passed after FND-11. Lint warnings only remain. `.dependency-cruiser.mjs` was already unformatted at the base and belongs to no workspace lint | passed |
| EV-22 | Core unit and coverage, integrated | `vitest related` on changed Core sources; `check-changed-coverage.mjs core` | 73 files, 1016 tests passed; changed lines 95.71%, branches 93.33% | passed |
| EV-23 | Server focused tests, integrated | the 7 test files named after changed Server files | 41 tests passed. This subset alone does not reach the changed-line floor (73.68% lines); the full run is recorded separately | passed |
| EV-24 | Delivery paths | `pnpm check:spec-implementation -- <spec> --require-plan` | 178 of 178 contracted paths and 10 of 10 tasks completed. Superseded by EV-29 | stale |
| EV-25 | Server full suite and changed-line gate | `vitest run --coverage` in `apps/server` with the CI hash secret; `check-changed-coverage.mjs server --working-tree`. Run because CI measures this gate over the whole suite | 534 tests in 106 files. 528 passed in the full run; 6 email job tests failed there only because no Mailpit listened on their hardcoded ports 54324 and 54325, and their 3 files passed 10/10 with a temporary one. Changed lines 81.20%, branches 75.68%. Totals: lines 82.58%, branches 65.13%, above the configured floors. The lcov paths were prefixed with `apps/server/` because the command-line reporter override dropped `projectRoot` | passed |
| EV-26 | Web unit coverage after the review fixes | `pnpm --filter web test:coverage`; `check-changed-coverage.mjs web --working-tree` | 262 files, 1193 tests passed; changed lines 86.26%, branches 86.35%. A later class-only change to the retry button was checked with `vitest run src/ui/billing` (63 passed) and Biome | passed |
| EV-27 | Billing browser tests after the review fixes | `playwright test tests/billing` on port 4001 | 47 passed | passed |
| EV-28 | Static checks after the review fixes | Biome on changed files; Web `check:types`, `check:architecture`, `check:complexity`; `check:test-integrity` | passed. Complexity first failed on `useSubscriptionPage` (Halstead 853 over 800) and passed after the refresh logic was extracted. 3 lint warnings in the unchanged-style PDV fixture helper remain | passed |
| EV-29 | Delivery paths | `pnpm check:spec-implementation -- <spec> --require-plan` | 179 of 179 contracted paths and 10 of 10 tasks completed | passed |
| EV-30 | Implementation Reviewer | One read-only review of the integrated candidate, resumed over its own findings | F1 to F6 raised. F3 to F6 and one residual of F6 resolved and re-checked; F1 is FND-25; F2 was this record. No open code finding | passed |
| EV-37 | Core, revision 2 | `vitest run` on `start-trial-use-case.test.ts` and `confirm-ice-cream-shop-onboarding-use-case.test.ts`; `pnpm --filter @scoops/core test:mutation --files src/billing/use-cases/start-trial-use-case.ts`; Biome on `src/billing` and `src/identity/domain/events`; `check:types`, `check:architecture`, `check:complexity`. Supersedes the start-trial part of EV-04 and EV-06 | 22 tests passed, including the new case that derives both dates from a past `startedAt`. Mutation: 21 killed of 21, no survivor, timeout or uncovered mutant, so none on the start and end dates. `start-trial-use-case.ts` is 100% covered. Lint, types, architecture and complexity passed | passed |
| EV-38 | Server, revision 2 | `vitest run --project jobs` on `start-trial-job.test.ts` with the CI hash secret, against real Postgres and Inngest containers (Docker Desktop was restarted for it); Biome on `src/billing/messaging`; `check:types`, `check:architecture`, `check:complexity`. Supersedes the start-trial part of EV-14, EV-23 and EV-25 | 9 of 9 passed, including a run 3 h after `activatedAt` with a redelivery (same dates, one eligibility row) and an activation 15 days old (stored `trial` whose end is in the past). Lint, types, architecture and complexity passed. The whole-branch changed-line gates of EV-22 and EV-25 were not rerun: the delta removed five covered lines and added one in the job file, and PR CI measures the gate again | passed |
| EV-39 | Delivery paths, revision 2 | `pnpm check:spec-implementation -- <spec> --require-plan` | 179 of 179 contracted paths and 10 of 10 tasks completed. Supersedes EV-29 | passed |
| EV-40 | Reviews, revision 2 | Spec Reviewer on the amended Spec; Implementation Reviewer resumed over the revision 2 delta only. A Visual Reviewer pass was not needed, because no rendered surface changed | Spec Reviewer: 0 blockers and 5 non-blocking notes, all corrected (FND-32). Implementation Reviewer: no finding on the delta; the dates, job conversion, event type, consumers, wiring and tests were checked against FR-03, FR-05 and AC-31. It noted that the expired-trial access result rests on AC-11 and that an expired trial still emits `billing/trial.started`, which no consumer reads yet | passed |
| EV-41 | Server, revision 3 | `vitest run --project controllers src/analytics/rest/controllers/tests/get-sales-analytics.controller.test.ts` against the test PostgreSQL | 15 passed (13 first, plus two Operator cases added after the review, FND-33). A Manager gets 200 on `/analytics/sales` and `/analytics/stock-attention` during the trial, and 402 on both with no subscription, after the trial ended and when blocked; an Operator gets 403, never 402, with a running trial, a blocked shop and no subscription | passed |
| EV-42 | Web unit, revision 3 | `vitest run src/ui/billing src/middlewares/tests/require-module-access-middleware.test.ts src/constants` | 83 tests in 7 files passed (two path cases added after the review), including the `/dashboard` to `analytics` mapping, the Dashboard title, `Minha conta` actions and the new footnote. One expectation (`app` to `account` for a preparing Manager) was corrected | passed |
| EV-43 | Web mocked browser, revision 3 | `playwright test tests/billing tests/analytics/pages/dashboard.page.test.ts` on port 4001, then the corrected cases again | 53 of 55 passed first. Two test defects fixed: the blocked Dashboard test lacked the establishment settings mock, and `?returnTo=%2Fdashboard` no longer belongs in the "without a module" list (a new case derives the Dashboard module from it). Rerun 14 of 14 passed. After the review the whole `dashboard.page.test.ts` file passed 8 of 8, with a new case where a blocked Operator on `/dashboard` is sent to `/sales/new` and blocked as PDV, never as the Dashboard | passed |
| EV-44 | Static checks, revision 3 | Biome `check --write` on the changed directories; `check:types` in Validation, Web and Server; `check:architecture` in the same three; `check:complexity` in Web and Server; `check:test-integrity` | all passed. Biome reformatted 5 test files | passed |
| EV-45 | Delivery paths, revision 3 | `pnpm check:spec-implementation -- <spec> --require-plan` | 183 of 183 contracted paths and 10 of 10 tasks completed. Supersedes EV-39 | passed |
| EV-46 | Reviews, revision 3 | Spec Reviewer on the amended Spec (two blockers about the `module` list and Operator 403 versus 402, fixed, re-check clean); Implementation Reviewer over the revision 3 delta | No behavioral defect. Two medium test gaps and three low notes, all handled in FND-33. A Visual Reviewer pass was not needed: the visual delta is a title, button and footnote swap, compared in EV-47 | passed |
| EV-48 | Server controllers, review cycle 1 | `vitest run --project controllers` on the 9 changed files (list-products, list-accompaniment-types, create-accompaniment-type, remove-product, list-orders, list-sales-channels, create-sales-channel, delete-sales-channel, list-combos), CI test environment values | 9 files, 36 tests passed. Each owning controller now asserts its own 402 and, for writes, that data is unchanged; the two list files keep only their list routes. A first run failed because a helper below the removed function was cut by mistake; it was restored and `list-orders` passed (5 tests) | passed |
| EV-49 | Web unit, review cycle 1 | `vitest run src/ui/billing/widgets/pages/blocked-module-page`; the new `none` case run against the previous hook | 23 passed. The `none` case (Manager and Operator) fails against the previous hook, with the Manager stuck on `loading`, and passes with the fix | passed |
| EV-50 | Validation and job, review cycle 1 | `check:types` and `check:architecture` in Validation; `vitest run --project jobs start-trial-job.test.ts` with CI values | `firstManagerEmail` composes `emailSchema`; types and architecture clean, 9 job tests passed | passed |
| EV-51 | Static checks, review cycle 1 | Biome `check` on the changed directories; `check:types` in Server and Web; `check:architecture` in Server; `check:complexity` in Server and Web; `check:test-integrity`; `check:spec-implementation -- <spec> --require-plan` | all passed; the checker reports 193 of 193 contracted paths and 10 of 10 tasks completed. Supersedes EV-45 | passed |
| EV-52 | Documentation, review cycle 1 | Read `infrastructure.md` and `github-flow.md` after the edit | The secret has its pre-merge and pre-release requirement and a no-rotation rule in `infrastructure.md`; `github-flow.md` states that a required server secret must exist in Coolify before the PR merges. EV-32 is `passed` and the Current result paragraph covers revision 3 | passed |
| EV-53 | Review, review cycle 1 | Implementation Reviewer over the correction delta (nine controller test files, the two helpers, the blocked-module hook and test, the event schema, the two documents, Path map and Plan) | No findings. Route-by-route comparison shows no 402 or data-unchanged assertion lost; the schema change keeps the hash unchanged; the documents agree. The reviewer did not replay tests; the `none` failure against the old hook is mine (EV-49) | passed |

## Manual evidence

| ID | Scenario | Criteria | Expected | Observed | Status |
| --- | --- | --- | --- | --- | --- |
| MV-01 | Seeded Manager in trial: throwaway database, real server, web and Inngest; 1440, 390 and 320 px | AC-19, AC-20, AC-24, AC-25, AC-29, AC-30 | Banner with 4 days and the date; keyboard path to `/subscription`; trial view; announced message; no horizontal scroll | Banner "Seu teste termina em 4 dias, em 8 de dezembro de 2026"; Tab and Enter reached `/subscription`; "O checkout abre em breve. Nada é cobrado agora." announced, URL unchanged; scroll width equals viewport; visible outline on both actions; no console or request errors | passed |
| MV-02 | Reused email: eligibility hash inserted for `ana.eval@scoops.com`, then registered as ` ANA.Eval@Scoops.com ` and confirmed from Mailpit | AC-08, AC-21 | `Bloqueada` with the email-used sentence; one `blocked` subscription without trial dates; no new eligibility | As expected; eligibility count stayed 3 after confirmation; 320 px without horizontal scroll; no errors | passed |
| MV-03 | Seeded blocked shop: Manager on `/products`, Operator on `/orders`; 1440 and 320 px | AC-26, AC-28, AC-29, AC-30, AC-32 | Blocked page with role-specific actions; direct call 402; `/dashboard` blocked for the Manager; `/account` and `/subscription` load | `/blocked-module?module=mrp&returnTo=%2Fproducts` and `?module=pdv&returnTo=%2Forders`; focus on the alert; actions reached by Tab with outline; Operator has no price or Assinatura; `GET /products` and `/orders` answered 402; `/account` loaded for both and the Dashboard for the Manager (an Operator has no Dashboard); no errors on the blocked page. The Manager Dashboard logs the existing warning of FND-12 **Revision 3 rerun (real stack, seeded `manager.blocked@scoops.com`, port 4000):** `/dashboard` landed on the blocked page titled "Dashboard está bloqueado" with `Ver assinatura` and `Minha conta` and the footnote "Continuam disponíveis: Assinatura e Minha conta."; `GET /analytics/sales` and `/analytics/stock-attention` answered 402, as did `/products`; `/subscriptions/access` answered 200; `/products` redirected to `module=mrp`; `/account` and `/subscription` loaded. The earlier "Dashboard loads" observation no longer holds by design (Q38). | passed  |
| MV-04 | Landing screenshots from `/orders/$orderId` of seeded order 00001 | AC-04 | Same pixel sizes, seeded data, caption, no Fiscal element | 1248×1135 and 604×1184, equal to the previous files; rendered on `/` at 1440 and 390 px with the "Dados ilustrativos" caption; no "Fiscal" text. The desktop capture lost its extra rounding row losslessly (1136 to 1135). The mobile image was later recaptured at the same size, starting at the order total, so that both items are complete (FND-31) | passed |
| MV-05 | Extra check beyond the Spec: a new shop registered and confirmed through the real flow | AC-05, AC-19 | Trial of exactly 14 days, modules open | `trial_ends_at - trial_started_at` = 14 days; "Em teste até 18 de dezembro", 14 days left, no banner; `/products` opened; no errors | passed |

## Visual evidence

| ID | Type | Surface and state | Viewport | Reference | Implementation | Differences | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| EV-31 | visual | Landing offer, FAQ and order preview | 1440, 390, 320 | Billing pricing frames; the app order screen | `landing-offer-*`, `landing-faq-*`, `mv04-landing-desktop-*`, `v2-landing-caption-*` under `apps/web/.playwright-cli/screenshots/` | Offer wording differs per FR-01 (FND-23). Compared by the Visual Reviewer; no open defect | passed |
| EV-32 | visual | Subscription, trial and trial ending; banner | 1440, 390, 320 | Billing / Subscription / Trial and Trial ending; banner frames | `v2-trial-subscription-*`, `v2-trial-ending-subscription-*`, `mv01-*` under `apps/web/.playwright-cli/screenshots/` | Second `Assinar agora` on trial ending (FND-16); movements line (FND-23). Compared by the Visual Reviewer; no open defect | passed |
| EV-33 | visual | Subscription blocked, reused email, preparing, error, loading | 1440, 390, 320 | Billing / Subscription / Blocked, Email used, Pending | `v2-blocked-subscription-*`, `v2-blocked-subscription-notice-*`, `t6-subscription-*`, `v2-mocked-subscription-error-*`, `v2-mocked-loading-subscription-*` under `apps/web/.playwright-cli/screenshots/` | Reused-email and preparing captures use mocked billing reads. Compared by the Visual Reviewer; no open defect | passed |
| EV-34 | visual | Blocked module, Manager and Operator | 1440, 390, 320 | Billing / Blocked module frames | `v2-blocked-module-*`, `mv03-*`, `v2-mocked-blocked-module-email-used-*` under `apps/web/.playwright-cli/screenshots/` | Arrival focus box (FND-21); shared shell differences (FND-23). Compared by the Visual Reviewer; no open defect | passed |
| EV-35 | visual | Blocked module, preparing and loading | 1440, 390 | Billing / Blocked module / Pending | `v2-mocked-pending-operator-*`, `v2-mocked-loading-blocked-module-*` under `apps/web/.playwright-cli/screenshots/` | The Operator variant has no action, per the Spec. Compared by the Visual Reviewer; no open defect | passed |
| EV-36 | visual | Keyboard focus and mobile drawer | 1440, 390, 320 | design.md focus ring | `v2-focus-*`, `v2-mocked-focus-retry-*`, `v2-blocked-module-drawer-*`, `v2-blocked-module-operator-drawer-390`, `t8-price-cta-focus-*` under `apps/web/.playwright-cli/screenshots/` | none. Compared by the Visual Reviewer; no open defect | passed |
| EV-47 | visual | Blocked module for the Dashboard, Manager | 1280 | Billing / Blocked module frames (Manager) | `apps/web/.playwright-cli/mv03-dashboard-blocked.png` | Title "Dashboard está bloqueado" and the actions `Ver assinatura` plus `Minha conta` replace the frame's `Ir para o Dashboard`; the footnote drops the Dashboard. Approved deviation (Q39, Q40): the frames keep the old copy until a later `/design` run. Otherwise same layout, lock icon, focus box and sidebar mark on Dashboard. Not checked at 390 and 320 px: the layout is the same component already captured in EV-34 | passed |

## Rule and documentation compliance

| Authority | Reference | Result | Notes |
| --- | --- | --- | --- |
| `documentation/infrastructure.md` | App secret list | updated | `SCOOPS_BILLING_TRIAL_EMAIL_HASH_SECRET` added |
| `documentation/rules/database-layer-rules.md` | Seed section | discrepancy | It says staging deployment runs the seed, but `server-app-cd.yml` has no seed step and the seed accepts only `dev` and `stg`. Tracked as a separate follow-up task |
| Spec FR-01 copy | No-fees line | chosen wording | The pricing frames hold fee rows, not the phrase. Delivered: "Sem outras taxas: implantação, usuários adicionais e cancelamento custam R$ 0." Terms section 3 also says "sem outras taxas" (FR-01) |

## Findings

| ID | Classification | Source | Affected evidence | Status | Resolution |
| --- | --- | --- | --- | --- | --- |
| FND-01 | spec observation | core-billing-builder | AC-11 | accepted_non_blocking | A `trial` row with no `trialEndsAt` evaluates to `full`. This follows the Spec table literally; `StartTrialUseCase` never writes such a row |
| FND-02 | contract conflict | server-billing-builder | AC-05 | resolved | FR-03 says the trial runs "from the confirmation instant". The Technical Contract (`StartTrialRequest` without an instant; trial from `now`) and the delivered use case start it when the job runs, so a retry or replay starts it later. Resolved by decision Q34 and revision 2: the use case takes `startedAt` from the activation event, so a retry or replay keeps the confirmation dates (AC-31, EV-37, EV-38) |
| FND-03 | path map correction | web-billing-access-builder | AC-26 | resolved | `apps/web/tests/fixtures/identity-module-fixture.ts` added to the Path map and Plan; no Contract change |
| FND-04 | interpretation | web-billing-access-builder | AC-26 | accepted_non_blocking | On Manager-only gated pages a blocked Operator gets `/access-denied`, because the profile guard runs first, as on the server. `returnTo` carries the pathname only |
| FND-05 | pre-existing | web-billing-access-builder | none | accepted_non_blocking | `SCOOPS_PLAYWRIGHT_ANALYTICS_FIXTURE=1` cannot start the dev server (`vite.config.ts` expects an import that no longer exists); not changed by this delivery |
| FND-06 | rule compliance | server-access-gate-builder | AC-12 | resolved | Gated routes did not document 402 in Swagger; `ApiResponse` composed into `RequiresBillingAccess` |
| FND-07 | interpretation | server-access-gate-builder | AC-12 | accepted_non_blocking | An Operator on a Manager-only MRP route gets 403 before the billing check, as the Spec's request flow orders the guards; access is refused either way |
| FND-08 | design addition | web-trial-banner-builder | AC-24 | accepted_non_blocking | The banner also shows the frames' supporting sentence ("Assine para continuar ... sem interrupção."), which the Spec text does not quote. `<main>` lost its minimum height to avoid extra scroll under the banner |
| FND-09 | implementation defect | orchestrator inspection | AC-19 | resolved | The plan card copied the frame line, which omits movements. FR-01 lists them, so the line now reads "Todos os recursos · usuários, produtos, pedidos e movimentações ilimitados" and a browser test asserts it (EV-18) |
| FND-10 | pre-existing flaky test | orchestrator inspection | EV-19 | accepted_non_blocking | At 320 px the page is sometimes 330 px wide right after load. A probe shows the team section's `landing-team-card-motion` card ending at 329 px before the reduced-motion layout settles. The team section is unchanged by this delivery, and the settled page is exactly 320 px wide |
| FND-11 | implementation defect | orchestrator inspection | EV-21 | resolved | The generated `0032_snapshot.json` and `_journal.json` were not formatted, so Server `check:lint` failed. Formatted with Biome |
| FND-12 | pre-existing | orchestrator inspection | MV-03 | accepted_non_blocking | The empty Dashboard's "Nova venda" button logs a Base UI `nativeButton` warning (`dashboard-sales-status`), and the dev server's console piping then echoes it without end. Both files are unchanged by this delivery. The web app was restarted before MV-03 was run again |
| FND-13 | pre-existing | orchestrator inspection | MV-04 | accepted_non_blocking | Seeded orders on channels with a percentage show a surcharge line of R$ 0,00. The landing captures use a counter order (0%) |
| FND-14 | environment | orchestrator inspection | MV-02, MV-05 | accepted_non_blocking | While the Server test suite ran, two events with unknown establishment IDs reached the evaluation server through the shared local Inngest and created two eligibility rows in the throwaway database. MV-02 and MV-05 counts were taken from their own rows |
| FND-15 | test gap | orchestrator verification | EV-23, EV-25 | resolved | The first full Server run passed its 531 tests but missed the changed-line floor (73.68% lines, 40.54% branches). Three job tests for trial-write failures were added. The next full run passed the gate (EV-25) |
| FND-16 | design conflict | Visual Reviewer VF-01 | AC-20, EV-32 | accepted_non_blocking | The trial-ending frames show one `Assinar agora`, in the banner. The app also keeps the button in the "FIM DO TESTE" block, as FR-09 and AC-20 require. Approved as a design deviation by decision Q37 and recorded in the Design Contract |
| FND-17 | visual defect | Visual Reviewer VF-02 | EV-34 | resolved | The sidebar and drawer now mark Produtos or Pedidos on `/blocked-module`. `use-url-pathname.ts` added to the Path map |
| FND-18 | visual defect | Visual Reviewer VF-03 | EV-32 | resolved | The "FIM DO TESTE" sentence uses the frames' weight and colour at each width |
| FND-19 | visual defect | Visual Reviewer VF-04 | EV-33 | resolved | Below `sm` the blocked alert shows a bare 16px lock |
| FND-20 | visual defect | Visual Reviewer VF-05 | EV-32, EV-33 | resolved | The status pill no longer has a grey border |
| FND-21 | accessibility trade-off | Visual Reviewer VF-06 | EV-34 | accepted_non_blocking | The panel shows a focus box on arrival, which the frames do not draw. The Design Contract requires focus to move there, so the visible ring stays |
| FND-22 | visual defect | Visual Reviewer VF-07 | EV-33 | resolved | "Tentar novamente" is bold, 13px from `sm` |
| FND-23 | record only | Visual Reviewer VF-08 | EV-31 to EV-34 | accepted_non_blocking | The plan card names movements per FR-01, unlike the frames, and mobile frames omit that line. Shared shell differences predate this delivery: no Mobile Top Bar although the Design Contract names it, the user chip near the 320px edge, the Sorveteria item and icons, and an empty Operator footer divider. Skeleton blocks have low contrast (shared component) |
| FND-24 | pre-existing | Visual Reviewer | MV-04 | accepted_non_blocking | The order summary reads "Acrescimo" without its accent, and the desktop landing screenshot shows it |
| FND-25 | release risk | Implementation Reviewer F1 | AC-05, AC-06 | accepted_non_blocking | The Spec excludes a backfill because staging is reseeded, but `server-app-cd.yml` runs no seed and production is never seeded. A shop registered before this release has no subscription, so it would stay `pending` and blocked. `database-layer-rules.md` also says staging seeds on deploy. Decision Q33: no backfill. Revision 2 records a release condition instead: staging and local are reset by hand with `db:seed`, and production must hold no activated shop without a subscription before release. The owner must meet it. The `database-layer-rules.md` sentence is tracked as a separate task |
| FND-26 | test gap | Implementation Reviewer F3 | AC-29 | resolved | The preparing state is now tested at 320 and 390 px with keyboard focus on both pages |
| FND-27 | implementation defect | Implementation Reviewer F4 | AC-28 | resolved | A `pending` summary cached before the block no longer produces a Manager reason |
| FND-28 | security hardening | Implementation Reviewer F5 | AC-10 | resolved | `.env.example` leaves the hash secret empty, so a copied file fails startup validation |
| FND-29 | implementation defect | Implementation Reviewer F6 | AC-19 | resolved | The Subscription page reads the summary again at the trial end, then 10 s and 60 s later. A browser clock more than 60 s ahead is accepted |
| FND-30 | spec observation | Implementation Reviewer | none | accepted_non_blocking | Q28 mentions outbox replay, but replay only republishes events never published. If the job exhausts its retries, the shop stays `pending` until someone replays the event by hand |
| FND-31 | visual defect | Visual Reviewer | AC-04, EV-31 | resolved | The new mobile landing preview cut the second order item in half. Recaptured at the same 604x1184 from seeded order #00001, with both items complete |
| FND-32 | spec review | Spec Reviewer, revision 2 | AC-31, FR-03 | resolved | Five non-blocking notes corrected in the Spec: the exclusion points to "Release condition (Q33)"; AC-31 hands access evaluation to AC-11; its checkers are split between the use-case test (dates from `startedAt`) and the job test (delay, redelivery, old activation); the job converts the ISO `activatedAt` with `new Date(...)` and the core event makes `activatedAt` required; the rule sentence on staging seeds is noted as tracked outside the Spec |
| FND-33 | implementation review | Implementation Reviewer, revision 3 | AC-32, FR-06, FR-11, EV-41, EV-43 | resolved | No behavioral defect. Two medium test gaps closed: server tests now prove an Operator gets 403, never 402, on both analytics routes when the shop is blocked or has no subscription; a Playwright case proves a blocked Operator on `/dashboard` reaches `/sales/new` first and is blocked as PDV. Low notes: path edge cases are now tested (`/dashboard/` is analytics, `/dashboard-archive` is not); `/Dashboard` in another case resolves no module and sends a Manager to `/account`, which behaves like `/Products` and exposes no data, accepted as pre-existing; the weak negative assertion on the blocked Dashboard page and the missing interceptor case on `/dashboard` are accepted, because the 402 interceptor is shared and covered on `/products` |
| FND-34 | review comment, rule compliance | PR 88 review, [discussion_r4819342628](https://github.com/JohnPetros/scoops/pull/88#discussion_r4819342628) | AC-12, AC-13, AC-15, EV-27 | resolved | The blocked-shop 402 case in `list-products.controller.test.ts` also calls `GET` and `POST /accompaniment-types` and `DELETE /products/:id`, and the matching PDV case in `list-orders.controller.test.ts` calls the sales-channel and discount routes. `controllers-testing-rules.md` gives each controller its own test file that tests its own route, so the owning controllers have no 402 assertion. Verified: the owning test files exist and carry none. Correction: move each 402 and data-unchanged assertion to the owning controller's test file and keep only the list route in the two list files. Resolved: each 402 and data-unchanged assertion now lives in its owning controller test (EV-48); `pdv-controller-test-helpers.ts` and the MRP helper share `expectPaymentRequired`; the Path map and Plan list the new rows |
| FND-35 | review comment, defect | PR 88 review, [discussion_r4819342868](https://github.com/JohnPetros/scoops/pull/88#discussion_r4819342868) | AC-22, AC-28, EV-33 | resolved | `requireModuleAccessMiddleware` sends any non-`Full` level to `/blocked-module`, and `BillingAccessStrategy` returns `none` for a `deleted` subscription. `useBlockedModulePage` reads the Manager's details only for `restricted`, so a Manager would wait on `loading` forever at level `none`. Verified in `use-blocked-module-page.ts`. No `deleted` subscription is created by this delivery, so it is latent. Correction: treat any non-`Full`, non-pending level as blocked and add a `none` case to the hook test. Resolved: `isBlocked` covers any non-`Full`, non-pending level, so a Manager at `none` reads the summary and gets the blocked panel. The reason text for a `deleted` subscription is the trial-ended wording; a copy for deleted subscriptions belongs to the cancellation delivery (#86) (EV-49) |
| FND-36 | review comment, explanation only | PR 88 review, [discussion_r4819342986](https://github.com/JohnPetros/scoops/pull/88#discussion_r4819342986) | AC-05, FR-03 | accepted_non_blocking | The activation event carries the first Manager's plain email. The Spec's Privacy row decides this: the email travels only in the outbox and Inngest payload, as the nine other Identity events that carry emails already do, and Billing stores only its keyed hash. The user chose to keep this decision (2026-12-06), so there is no code or Spec change. The thread gets an explanation reply |
| FND-37 | review comment, rule compliance | PR 88 review, [discussion_r4819343223](https://github.com/JohnPetros/scoops/pull/88#discussion_r4819343223) | AC-05, FR-03 | resolved | `establishment-activated-event-schema.ts` repeats `z.email().max(254)` instead of composing `emailSchema`, against `validation-package-rules.md`. Verified. Correction: compose `emailSchema` for `firstManagerEmail` and keep the schema tests green. Resolved: the event schema composes `emailSchema`, whose trim and lower-casing the job and `StartTrialUseCase` already expect (EV-50) |
| FND-38 | review comment, evidence inconsistency | PR 88 review, [discussion_r4819343497](https://github.com/JohnPetros/scoops/pull/88#discussion_r4819343497) | EV-32 | resolved | EV-32 says "no open defect" and FND-16 is accepted, yet the row is `blocked`, and the "Current result" paragraph still says revision 2. Verified in this file. Correction: set EV-32 to `passed` after confirming nothing blocks it, and rewrite the paragraph for revision 3. Resolved: EV-32 is `passed` (FND-16 is accepted by Q37 and nothing else blocks it) and the Current result paragraph describes revision 3 (EV-52) |
| FND-39 | review comment, documentation gap | PR 88 review, [discussion_r4819343686](https://github.com/JohnPetros/scoops/pull/88#discussion_r4819343686) | AC-10 | resolved | `infrastructure.md` lists `SCOOPS_BILLING_TRIAL_EMAIL_HASH_SECRET` but gives no pre-merge or pre-release check, and its generic line says any secret rotates with a Coolify restart. Rotating this key makes every used email eligible for a new trial again, and a push to `main` deploys staging. Verified. Correction: state the pre-merge and pre-release check and the no-rotation rule in `infrastructure.md` (and `github-flow.md` if it holds the release checklist). Resolved: `infrastructure.md` and `github-flow.md` carry the requirement and the no-rotation rule (EV-52) |

## Lessons learned

- The unlayered base styles in `global.css` override Tailwind utilities and caused FND-20 and FND-22. This is outside the delivery and was suggested as a separate task, with no Rule change.
- Review cycle 1 (FND-34): a blocked-shop case written once for a whole module landed in one list test file. `controllers-testing-rules.md` already says each controller's file tests its own route, so no Rule change; add the 402 case to each controller's own file when a gate is applied.
- Review cycle 1 (FND-39): a new required server secret needs a pre-merge note, because a push to `main` deploys staging. Updated `github-flow.md` and `infrastructure.md` in this delivery; no other authority needs a change.
- Review cycle 1 (FND-36, no change): the plain first-Manager email in the activation event follows the Spec's Privacy decision and the nine other Identity events with emails. The user kept it, so no authority change.

## PR CI quality gate

| ID | Workflow | Head SHA | Result | Run |
| --- | --- | --- | --- | --- |
| CI-01 | Core CI (code, architecture, types, tests and coverage, complexity, mutation target branch 1–4, mutation PR 1–4, mutation score) | `d7ec705ea6b16a3121bdc283bd7489bddd63da34` | SUCCESS (40 of 40 checks on the head). Core changed lines 80% and branches 70% floors, and the hybrid mutation gate, passed | https://github.com/JohnPetros/scoops/actions/runs/47717142589 |
| CI-02 | Server CI (code, architecture, types, controller tests, job tests, build, complexity, coverage) | `d7ec705ea6b16a3121bdc283bd7489bddd63da34` | SUCCESS (40 of 40 checks on the head). Server coverage and changed-line floors passed | https://github.com/JohnPetros/scoops/actions/runs/47717142594 |
| CI-03 | Validation CI (code, architecture, types, complexity) | `d7ec705ea6b16a3121bdc283bd7489bddd63da34` | SUCCESS (40 of 40 checks on the head). passed | https://github.com/JohnPetros/scoops/actions/runs/47717142633 |
| CI-04 | Web CI (code, architecture, types, widget tests, route tests 1–4, build, complexity) | `d7ec705ea6b16a3121bdc283bd7489bddd63da34` | SUCCESS (40 of 40 checks on the head). Web coverage and changed-line floors passed | https://github.com/JohnPetros/scoops/actions/runs/47717142559 |

## Continuation handoff

- **Branch/candidate:** `feat/scoops-completo-trial-access-control`, review-cycle-1 corrections uncommitted on top of `78d74b94` (PR 88, CI 40 of 40 at that head)
- **Progress:** revision 3 delivered and CI-green at `78d74b94`; review cycle 1 (FND-34 to FND-39) corrected locally; all 10 tasks completed
- **Interrupted/uncommitted paths:** the review-cycle-1 corrections only (nine server controller tests and two test helpers, the blocked-module hook and its test, the event schema, `infrastructure.md`, `github-flow.md`, Spec Path map, Plan and this file)
- **Unfinished criteria:** none
- **Blockers and stale evidence:** no blocking finding. Before merge the owner must add `SCOOPS_BILLING_TRIAL_EMAIL_HASH_SECRET` to Coolify staging and production and to `apps/server/.env.local`, and meet the release condition of Q33. EV-03, EV-18, EV-20, EV-24 and EV-29 are superseded
- **Latest checkers:** EV-48 to EV-52
- **Next useful action:** none for the delivery. The closure commit is the final head; its checks are reported from GitHub. Later review comments go through `resolve-pr-feedback`

## History

| Date/Time | Event |
| --- | --- |
| 2026-12-04 | Implementation started. Spec set to `in_progress`. |
| 2026-12-04 | Candidate integrated; MV-01 to MV-05 passed against real services. |
| 2026-12-04 | Implementation and Visual reviews run; in-Contract findings fixed and re-reviewed. Three decisions left open. |
| 2026-12-06 | Revision 2: decisions Q33, Q34 and Q37 recorded; Spec reviewed and reopened; plan reconciled; trial dates now follow the confirmation instant; EV-37 to EV-39 recorded. |
| 2026-12-06 | Revision 3 (Q38 to Q41): the Dashboard is blocked like MRP and PDV. PRDs, Spec, Plan and code updated; EV-41 to EV-47, MV-03 rerun and FND-33 recorded; Implementation Reviewer findings closed. |
| 2026-12-06 | Review cycle 1 on PR 88 (head `78d74b94`, CI 40 of 40 passing): six reviewer comments classified. FND-34, FND-35, FND-37, FND-38 and FND-39 are implementation or evidence corrections; FND-36 is explanation only (the user kept the Spec decision). Evaluation and Plan reopened; `implement-spec` resumed, then `conclude-spec`. |
| 2026-12-06 | Review cycle 1 corrected and reviewed (EV-48 to EV-53, no reviewer findings); Evaluation `ready` for `conclude-spec`. |
| 2026-12-06 | Implementation candidate `d7ec705e` passed all 40 PR checks (CI-01 to CI-04). Evaluation, Plan and Spec set to `completed`. |
