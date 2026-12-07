---
title: Scoops Completo trial and access control
status: completed
revision: 3
source:
  type: issue
  ref: https://github.com/JohnPetros/scoops/issues/84
scope:
  - packages/core (Billing, Identity, shared errors and REST response)
  - packages/validation (Billing event, REST and environment schemas)
  - apps/server (Billing REST, database, messaging and provision; Identity global search; MRP, PDV and Dashboard (analytics) route gating; seed)
  - apps/web (Billing UI and routes, app layout banner, REST client, landing offer and Terms of Use)
  - Doop canvas `Scoops`, page `💳 Billing`
last_updated_at: 2026-12-06
---

# Scoops Completo trial and access control

**Outcome:** delivered in [PR 88](https://github.com/JohnPetros/scoops/pull/88) for issue #84. A new shop gets one 14-day trial from the first Manager's confirmation, access is evaluated on every MRP, PDV and Dashboard request, and a blocked shop sees the blocked-module and Subscription pages. Billing PRQ-01, 02, 05, 15 and 17 are partially delivered, as the coverage table states. The release condition (Q33) and the hash secret requirement still apply before deploy. Evidence, findings and the PR CI gate are in [evaluation.md](./evaluation.md).

## 1. Context and scope

**Objective:** a newly activated ice cream shop gets a 14-day `Scoops Completo` trial without a
payment method. Its Managers see the plan, the trial end and a reminder in the last seven days.
When the trial ends without payment, the server blocks MRP, PDV and the Dashboard, and the screens tell
Managers how to subscribe and Operators to look for a Manager.

**Baseline and gap:**
- Core declares `ScoopsCompletePlan.monthlyPrice` as `59.9`. The landing card, the FAQ and
  Terms section 3 hardcode `R$ 79,90`.
- `StartTrialUseCase`, `GetBillingAccessUseCase`, `TrialEligibility` and
  `EstablishmentActivatedEvent` exist, but nothing calls them. Onboarding confirmation emits no
  event, so no subscription is ever created.
- `GetBillingAccessUseCase` returns `Full` for a trial whose end has passed.
- The server has only `billing_subscriptions` and `DrizzleSubscriptionsRepository`. It has no
  trial-eligibility table, no Billing database transaction, no Billing route and no access
  check on any route.
- On the web, `/subscription` is a Manager-only placeholder, and `RestResponse` maps only 404,
  409 and 400.

**Depth:** `complete`. The work spans four workspaces and adds a migration and an asynchronous
cross-module flow. It also adds server-side authorization and several role-specific UI states.

**Scope:**
- the R$ 99,90 offer and new landing screenshots;
- a trial that starts at the first Manager's confirmation, with one trial per shop and per
  normalized email;
- access evaluated when it is read, and server blocking of MRP, PDV and Dashboard (analytics) routes, including in
  global search;
- the Manager-only Subscription page in the `In trial`, `Blocked` and preparing states;
- the trial banner;
- the blocked-module page for Managers and Operators;
- the seed and the authority and design corrections listed in section 5.

**Exclusions:** each item below waits for the work named after it.

| Excluded item | Where it belongs |
| --- | --- |
| Billing data, acceptance, checkout, webhooks, `Pending initial payment`, `Active`, checkout return messages, restoring access after payment | #85 (PRQ-03, PRQ-04) |
| Cancelling and resuming renewal | #86 (PRQ-08) |
| Renewal and tolerance | PRQ-06 |
| Changing the payment method | PRQ-07 |
| Refunds | PRQ-09 |
| Charge history | PRQ-10 |
| NFS-e | PRQ-11 |
| Billing notifications | PRQ-12 |
| Retention and disposal | PRQ-13 |
| Billing audit records | PRQ-15 audit capability |
| Metrics | PRQ-18 |
| `Scoops Fiscal`, plan change and invoice quota | PRQ-19, PRQ-20 |
| Payment-method, billing-data and history cards on Subscription | #85, PRQ-10 |
| A standalone `/pricing` page | Not planned |
| Backfilling subscriptions for existing shops | Not planned (Q33). It is a release condition instead: staging and local are reset with `db:seed`, and production holds no activated shop without a subscription. See "Release condition (Q33)" in the Technical Contract. |

**Resolved decisions:** these come from the decision ledger of the create-spec interview, Q1–Q41. Q35 and Q36 were withdrawn after Q33.

| Decision | Ledger |
| --- | --- |
| The trial starts asynchronously. Confirmation records `identity/establishment.activated` in the outbox in the same transaction, and a Billing Inngest job starts the trial. Failures retry, then go through `onFailure` terminal telemetry and outbox replay. There is no compensation. | Q1 = B, Q28 = A |
| An email that already used a trial makes the shop start directly as `Blocked`. Its screens say "Este e-mail já usou o período de teste. Assine para liberar a loja." The Billing PRD covers this case. | Q2 = A, Q21 = A |
| Expiry is evaluated when access is read. There is no expiry job. | Q3 = A |
| The blocked HTTP status is 402, from a new core `PaymentRequiredError`. The web REST client redirects any 402 to the blocked-module page. | Q4 = A, Q24 = A |
| Only MRP and PDV are blocked, and their record results disappear from global search. Users, Shop settings and Notifications stay open. Revision 3 adds the Dashboard to the blocked modules (Q38). | Q5 = A, Q38 = A |
| `GET /subscriptions/access` is open to every profile and returns only the level and status. `GET /subscriptions/current` is Manager-only. | Q6 = A |
| A `beforeLoad` middleware on MRP and PDV routes (and, from revision 3, the Dashboard) redirects to the in-shell `/blocked-module`. | Q7 = A |
| The banner is global for Managers, between the header and `<main>`. | Q8 = A |
| The trial lasts 14×24 h. The banner shows when 7×24 h or less remain, days are rounded up, and the date is formatted in the shop's timezone. | Q9 = A |
| The email is stored as an HMAC-SHA-256 hash under a new server secret. | Q10 = A |
| `Assinar agora` in the banner opens Subscription. On Subscription it stays enabled and shows a short "checkout soon, nothing charged" message. | Q11 = A |
| The landing layout stays. The price card and FAQ change to R$ 99,90 and gain a "no other fees" line. | Q12 = A |
| The payment, billing-data and history cards are left out of Subscription. This is an approved design deviation. | Q13 = A |
| No retention date is shown anywhere. | Q14 = A, Q16 = A |
| Frames were corrected or drawn with `/design`. | Q15 = B, Q17 = A, Q30 = A |
| The landing page and the Terms use the literal R$ 99,90. The core constant becomes `99.9`. | Q18 = A |
| The Terms version becomes "0.2 — minuta", dated on delivery. | Q19 = A |
| Identity PRD corrections. | Q20 = A |
| The seed has a trial that started 10 days before seeding, plus a blocked shop with its own Manager and Operator. | Q22 = A |
| `StartTrialUseCase` keeps the full `BillingDatabase`. | Q23 = B |
| A missing subscription fails closed with a distinct `pending` status. MRP, PDV and the Dashboard stay blocked, the screens say the trial is being prepared, and test fixtures seed a trial. | Q25 = A, Q29 = A |
| Use-case tests mock core contracts with `vitest-mock-extended`. | Q31 = A |
| `DrizzleBillingDatabase` implements subscriptions, trial eligibilities and events. Its other five repositories throw a typed "not available yet" error until #85 and #86 replace them. | Q32 = A |
| A new shop's 14 days start at its confirmation instant, which the activation event carries, so a delayed, retried or replayed job never moves the dates. A trial that has already ended when Billing processes the event is blocked. | Q34 = A |
| Shops registered before this release are not backfilled. Staging and local are reset with `db:seed`, and production must hold no activated shop without a subscription at release. The seed refuses production, so the owner clears it separately. | Q33 = A |
| In the trial-ending state, `Assinar agora` also stays on Subscription, although the frames show it only in the banner. This is an approved design deviation. | Q37 = A |
| The Dashboard is blocked like MRP and PDV, on the server and on the web. This reverses the earlier Dashboard exception, so the Billing and Analytics PRDs were changed first. Both analytics routes (sales analytics and stock attention) answer 402 for a blocked or pending shop, and `/dashboard` lands on `/blocked-module?module=analytics`. | Q38 = A |
| On the Manager blocked page and on the "preparing" Subscription page, `Minha conta` replaces `Ir para o Dashboard`. The lists of what stays available drop the Dashboard, and the blocked-areas sentence adds it. | Q39 = A |
| The Doop frames still show the old button, lists and five blocked areas. This is an approved design deviation, recorded in the Design Contract. A later `/design` run can update the frames. | Q40 = A |
| Sign-in keeps `/dashboard` as the default landing, so a blocked Manager sees "Dashboard está bloqueado" first and follows `Ver assinatura`. Redirecting blocked Managers elsewhere is not part of this Spec. | Q41 = A |

| Source requirement | Coverage | Boundary |
| --- | --- | --- |
| Billing PRQ-01 Commercial Plan and Offer | partial | Only `Scoops Completo` is offered, at R$ 99,90, with its conditions. There is no `Scoops Fiscal` or price-adjustment flow. |
| Billing PRQ-02 Free Trial | partial | Start, duration, eligibility, normalization, recreation, hashing, banner and Operator restriction are covered. Subscribing during the trial is #85. |
| Billing PRQ-05 Subscription and Access Control States | partial | `In trial`, `Blocked` and a trial still being prepared, with server enforcement for MRP, PDV and the Dashboard, open sessions and the blocked-module experience. The other states are #85 and #86. |
| Billing PRQ-15 Permissions and Audit | partial | Operator restriction and shop isolation are covered. Audit records are excluded. |
| Billing PRQ-17 Navigation, Responsiveness and Accessibility | partial | Subscription navigation, blocked access, 320 px and focus for the delivered surfaces. |
| Billing Journey A — Start Free Trial | full | — |
| Billing Journey C — Subscribe after trial expiration | partial | The blocking part only. |
| Issue #84 scope bullets on landing screenshots and seed | full | — |

## 2. Behavior Contract

| ID | PRQ/source coverage | Required behavior |
| --- | --- | --- |
| FR-01 | PRQ-01; issue Offer | The offer shows only `Scoops Completo`, at R$ 99,90 per month with taxes included. It is monthly only, with unlimited users, products, orders and movements and no other fees, and `Scoops Fiscal` is never mentioned. This applies to the landing price card and FAQ, Terms of Use section 3 and Subscription. The Terms revision line reads "Versão 0.2 — minuta" with the delivery date. |
| FR-02 | PRQ-01; issue Landing screenshots | The landing order preview shows new screenshots of the current app, desktop and mobile, at the current file sizes. They use seeded illustrative data, keep the "Dados ilustrativos" caption, and show no `Scoops Fiscal` element. |
| FR-03 | PRQ-02 Start, Duration, No payment; Journey A | When the first Manager's confirmation activates a shop, Billing creates exactly one subscription for it in `In trial`, running from the confirmation instant to 14×24 h later. The dates come from the confirmation instant, not from when Billing processes the event, so a delayed or repeated delivery gives the same dates, and a trial that has already ended by then leaves the shop blocked. It requests no payment method, and all `Scoops Completo` features stay available. Repeating the confirmation or redelivering the event creates nothing new. |
| FR-04 | PRQ-02 Eligibility, Normalized email, Recreation, Dependency; PRQ-05 `Blocked` | Each shop and each first-Manager email gets at most one trial, with the email trimmed and lower-cased. The email is kept only as a keyed hash, which survives account deletion. A shop whose first Manager's email already used a trial starts directly as `Blocked`, and its screens say the email already used the trial. |
| FR-05 | PRQ-05 Capabilities table | Access is evaluated when it is read, at the request instant. A `Trial` before its end grants full access. A `Trial` at or after its end, and a `Blocked` subscription, are blocked; for these the status reported is `blocked`. A shop with no subscription yet is blocked, with status `pending`. |
| FR-06 | PRQ-05 Authorization, Scope blocked, Sessions, Preservation | Every MRP, PDV and analytics (Dashboard) route rejects a blocked or pending shop with HTTP 402, for every profile that may call it, including sessions opened before the block. MRP and PDV serve Managers and Operators, while analytics serves Managers only, so an Operator keeps getting 403 there. Subscription, My Account, Sign Out, Users, Shop settings, Notifications and global search keep working. Blocking never changes operational data. |
| FR-07 | PRQ-05 Scope blocked | While a shop is not fully accessible, global search returns no order, product, sales-channel or discount records. Page shortcuts and user results stay. |
| FR-08 | PRQ-05; PRQ-15 Operators, Isolation | `GET /subscriptions/access` answers any authenticated profile with only its own shop's access level and status. `GET /subscriptions/current` answers only Managers, with their own shop's status, plan, monthly price and trial dates, and rejects Operators. Neither endpoint reads another shop. |
| FR-09 | PRQ-02 Experience; PRQ-05 Experience; PRQ-17 | Managers see the Subscription page in four states. **In trial:** status, plan, R$ 99,90 with its conditions as text, trial start and end, a progress bar, the textual end date and an enabled `Assinar agora` that answers with a short message: checkout opens soon and nothing is charged. **Blocked after a trial:** why the shop is blocked, with the trial end date, what stays available, the offer and `Assinar agora`. **Blocked because the email already used a trial:** the same, with the email-used sentence in place of the trial-end sentence. **Preparing:** a status message that refreshes itself until the trial exists. Operators are denied the page. |
| FR-10 | PRQ-02 Feedback, Action blocked, Responsiveness, Accessibility | For Managers only, while 7×24 h or less of the trial remain, a persistent banner between the header and the page content shows the days remaining (rounded up), the textual end date in the shop's timezone and `Assinar agora`, which opens Subscription. It never covers navigation or operational actions. |
| FR-11 | PRQ-05 Action blocked; PRQ-17 Block | Opening an MRP, PDV or Dashboard page while the shop is blocked or pending, or receiving a 402 from any request, lands on `/blocked-module`, inside the app shell, for the module concerned. **Manager:** the reason and `Ver assinatura`, `Minha conta` and the list of what stays available (Subscription and My Account). **Operator:** a request to look for a Manager and `Minha conta`. **Pending:** "Estamos preparando seu período de teste" and a self-refresh that returns to the original page once access is full. |
| FR-12 | PRQ-01, PRQ-05, PRQ-17 Responsiveness and Accessibility | The offer, Subscription, the banner and the blocked-module page work from 320 px without horizontal scrolling. Focus is visible, and states, causes, prices and dates are text rather than colour or icon alone. Status messages are announced. |
| FR-13 | Issue Seed | `db:seed` gives the seeded Manager's shop a trial that started 10 days earlier, so the banner shows. It also adds a separate `Blocked` shop with its own Manager and Operator. |

| ID | FR coverage | Requirement | Given | When | Then | Expected evidence |
| --- | --- | --- | --- | --- | --- | --- |
| AC-01 | FR-01 | Landing offer is R$ 99,90 Completo only | An anonymous visitor | Opens `/` and reads the price card and FAQ | They show "R$ 99,90", monthly, taxes included, unlimited usage and no other fees, as text; no "Fiscal" and no "79,90" | `tests/identity/pages/landing.page.test.ts` |
| AC-02 | FR-01 | Terms quote the paid price | An anonymous visitor | Opens `/terms-of-use` | Section 3 quotes R$ 99,90, and the revision line reads "Versão 0.2 — minuta" with the delivery date | `tests/identity/pages/legal-document.page.test.ts` |
| AC-03 | FR-01, FR-08 | Plan constant drives the server price | Core `ScoopsCompletePlan` | `GET /subscriptions/current` as a Manager | `monthlyPrice` is `99.9`, and the web shows "R$ 99,90" | Controller test; `tests/billing/pages/subscription.page.test.ts` |
| AC-04 | FR-02 | Landing screenshots are current and illustrative | The new PNGs | They are compared with the app screens they were taken from | Same pixel sizes as before, seeded data, caption present, no Fiscal element | MV-04 |
| AC-05 | FR-03 | Confirmation starts a 14-day trial | A pending onboarding with an unused email | The first Manager confirms | Confirmation emits one `identity/establishment.activated` with `firstManagerEmail`. The job creates a `trial` subscription with `trialStartedAt` equal to the event's `activatedAt` and `trialEndsAt = trialStartedAt + 14×24 h`, records eligibility and emits `billing/trial.started` | Confirm use-case test; start-trial use-case test; `start-trial-job.test.ts` |
| AC-06 | FR-03 | Starting the trial is idempotent | A shop that already has a subscription | The activation event is delivered again | No second subscription, eligibility or event is written, and the job succeeds | Start-trial use-case test; job test |
| AC-07 | FR-03 | An already-confirmed onboarding emits nothing | A confirmed attempt | Confirmation is called again | No activation event is added | Confirm use-case test |
| AC-08 | FR-04 | Normalized email cannot retry | An eligibility hash for `ana@x.com` | A new shop's first Manager confirms as ` Ana@X.com ` | The shop starts `blocked` with no trial dates, no new eligibility is written, and the email-used message shows | Start-trial use-case test; job test; MV-02 |
| AC-09 | FR-04 | Recreated account cannot retry | A deleted account whose email used a trial | The same email confirms a new shop | The new shop starts `blocked` | Start-trial use-case test (eligibility outlives the account) |
| AC-10 | FR-04 | Only the keyed hash is stored | The trial-eligibility table | Inspected after a trial starts | It holds `email_hash` (HMAC-SHA-256 hex under `SCOOPS_BILLING_TRIAL_EMAIL_HASH_SECRET`) and no plaintext email | `start-trial-job.test.ts` database assertion against a known HMAC vector under the CI secret |
| AC-11 | FR-05 | Access is computed when read | Subscriptions `trial` before its end, `trial` at its end, `blocked`, and none | Access is evaluated | Levels and statuses are `full`/`trial`, `restricted`/`blocked`, `restricted`/`blocked` and `restricted`/`pending` | `get-billing-access-use-case.test.ts`; `get-subscription-summary-use-case.test.ts`, with explicit cases just before, exactly at and after `trialEndsAt` |
| AC-12 | FR-06 | MRP and PDV refuse a blocked shop | A Manager and an Operator of a blocked shop, with valid sessions | They call MRP and PDV routes | Each answers 402 with the standard error body, and no data changes | The blocked-shop case of each owning controller's test file: `list-products`, `list-accompaniment-types`, `create-accompaniment-type` and `remove-product` (MRP) and `list-orders`, `list-sales-channels`, `create-sales-channel`, `delete-sales-channel` and `list-combos` (PDV) controller tests |
| AC-13 | FR-06 | Open sessions lose access | A session opened while the trial was valid | The clock passes `trialEndsAt` and the same session calls an MRP route | 402 | `list-products.controller.test.ts` with a controlled clock |
| AC-14 | FR-06 | Exempt surfaces stay open | A blocked shop | The Manager calls `/subscriptions/current` and `/subscriptions/access` | None answers 402. Account, users, shop-settings and notifications routes carry no `RequiresBillingAccess` metadata, so the guard passes them by construction | Billing controller tests |
| AC-15 | FR-06 | A pending shop is blocked | A shop with no subscription | It calls an MRP or PDV route | 402 | `list-products.controller.test.ts`; `list-orders.controller.test.ts` (each route's own test file holds its blocked-shop case, AC-12) |
| AC-16 | FR-07 | Search hides operational records | A blocked shop with matching products, orders, channels and discounts | A Manager searches | Those four result groups are empty; users and page shortcuts remain | `search-global-use-case.test.ts`; search-global controller test |
| AC-17 | FR-08 | Access endpoint is minimal and scoped | Two shops in different states | Each shop's Operator and Manager calls `/subscriptions/access` | Each gets only its own `{ level, status }`, with no price or dates | Billing controller test |
| AC-18 | FR-08 | Current subscription is Manager-only and scoped | Two shops | A Manager and an Operator call `/subscriptions/current` | The Manager gets only their shop's summary; the Operator gets 403 through `ProfilesGuard` | Billing controller test |
| AC-19 | FR-09 | Trial state renders | A Manager whose trial has 10 days left | Opens `/subscription` | Status "Em teste até …", plan, R$ 99,90 with conditions, progress, textual end date; no payment, billing-data or history cards | `subscription.page.test.ts`; MV-01 |
| AC-20 | FR-09 | Subscribe action is honest | The trial or blocked state | The Manager activates `Assinar agora` | A visible, announced message says checkout opens soon and nothing is charged; no navigation or request happens | `subscription.page.test.ts` |
| AC-21 | FR-09 | Blocked states render | A shop blocked after its trial, and one blocked because the email was used | A Manager opens `/subscription` | "Bloqueada", the trial-ended sentence with its date or the email-used sentence, what stays available, the offer and `Assinar agora`; no retention date | `subscription.page.test.ts`; MV-02 |
| AC-22 | FR-09, FR-11 | Preparing state refreshes itself | `/subscriptions/access` answers `pending`, then `trial` | A Manager is on `/subscription` or `/blocked-module` | It shows "Estamos preparando seu período de teste", then switches to the trial view or returns to `returnTo` without a reload | `subscription.page.test.ts`; `blocked-module.page.test.ts` |
| AC-23 | FR-09, FR-10 | Operators see no billing | An Operator in trial | Opens any page and `/subscription` | No banner, price or Assinatura link; `/subscription` goes to `/access-denied` | `subscription.page.test.ts`; `trial-banner.layout.test.ts` |
| AC-24 | FR-10 | Banner shows only in the last 7 days | Manager trials with 8 days, 7 days, and 2 h 10 min left | Any authenticated page renders | No banner at 8 days. At 7 days: "Seu teste termina em 7 dias, em 15 de junho de 2026." At 2 h: "1 dia". The date uses the shop's timezone, and `Assinar agora` navigates to `/subscription` | `trial-banner` widget tests; `tests/billing/layouts/trial-banner.layout.test.ts` |
| AC-25 | FR-10, FR-12 | Banner never covers navigation | The banner is visible at 320 px and at desktop | The page renders | The banner is in flow between header and content, and the sidebar, menu and page actions stay reachable and unobscured | `app-layout.test.tsx` (Vitest); `trial-banner.layout.test.ts`; MV-01 |
| AC-26 | FR-11 | Route guard redirects | A blocked Manager or Operator | Navigates to `/products`, `/accompaniment-types`, `/sales/new`, `/orders`, `/sales-channels` or `/discounts` (including detail routes), or, as a Manager, `/dashboard` | Lands on `/blocked-module?module=mrp\|pdv\|analytics&returnTo=<sanitized path>` | `blocked-module.page.test.ts`; `require-module-access-middleware` and `resolve-billing-access-controller` tests |
| AC-27 | FR-11 | Any 402 redirects | A page open in trial | A request answers 402 | The browser goes to `/blocked-module` with `module` derived from the current path and that path as `returnTo`. A missing or invalid `module` that `returnTo` cannot resolve redirects to `/account` | `blocked-module.page.test.ts` |
| AC-28 | FR-11 | Role-specific blocked screens | A blocked shop | A Manager and an Operator land on `/blocked-module` | Manager: reason, `Ver assinatura`, `Minha conta`, the available list (Assinatura e Minha conta). Operator: ask a Manager and `Minha conta`, with no price or subscription link | `blocked-module.page.test.ts`; MV-03 |
| AC-29 | FR-12 | 320 px and focus | The landing offer, Subscription (all states), the banner and the blocked-module page | Rendered at 320 px and walked by keyboard | No horizontal scroll, visible focus on every action, and state, cause and dates as text | Playwright at 320 px; MV-01–MV-03 |
| AC-30 | FR-13 | Seed covers both states | A fresh `db:seed` | The seed users sign in | `manager.seed@scoops.com` sees the banner with 4 days left. The blocked shop's Manager lands on `/blocked-module` for MRP, PDV and the Dashboard, and its Operator for MRP and PDV | MV-01–MV-03 |
| AC-31 | FR-03, FR-05 | Trial dates follow the confirmation instant | An activation event whose `activatedAt` is 3 hours before the job runs, and another whose `activatedAt` is 15 days before | The job runs, and the first event is delivered again | The first shop has `trialStartedAt` equal to `activatedAt` and `trialEndsAt` 14×24 h later, and the same dates after the second delivery. The second shop has a `trial` subscription whose end has passed, so FR-05 evaluates its access as `blocked` (AC-11) | Start-trial use-case test; `start-trial-job.test.ts` |
| AC-32 | FR-06, FR-11 | The Dashboard refuses a blocked shop | A blocked shop, a pending shop, a shop whose trial has ended, and a shop in trial | A Manager calls the sales-analytics and stock-attention routes and opens `/dashboard` | The first three get 402 on both routes, and the page lands on `/blocked-module?module=analytics&returnTo=%2Fdashboard`, titled "Dashboard está bloqueado". The trial shop gets 200 and sees the Dashboard. An Operator is still redirected to `/sales/new` first | `get-sales-analytics.controller.test.ts` (both dashboard routes); `dashboard.page.test.ts`; `blocked-module.page.test.ts`; MV-03 |

**Cross-cutting restrictions:**

| Concern | Contract |
| --- | --- |
| Tenant isolation | Every Billing read uses the authenticated account's `establishmentId`. No route takes a shop identifier. |
| Fail closed | A missing subscription, and an access-read failure inside the guard, never grant MRP, PDV or Dashboard access. A read failure propagates through the existing error mapping (500) and never reaches the handler. |
| Secrets | `SCOOPS_BILLING_TRIAL_EMAIL_HASH_SECRET` is required by the server environment schema, and it is never logged or sent to the web. |
| Privacy | `firstManagerEmail` travels only in the outbox and Inngest event payload, as the existing Identity events already do with emails. Billing stores only its hash. |
| Preservation | Blocking changes no MRP or PDV data. |

### Design Contract

**Source:** the Doop canvas `Scoops`, page `💳 Billing`. The frames below were inspected with
`get_frame_screenshot`, `get_frame` and `inspect_frame`.

| Frame (page / name) | Route/surface/state | Viewport | Required visible inventory | Interaction/state coverage | Ambiguities or exclusions | Tokens/components | Validation target |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `💳 Billing / Billing / Subscription / Trial / Desktop` | `/subscription`, In trial, more than 7 days left | 1481 × 1050 | Header "Assinatura" and subtitle. `Em teste até 15 de junho` info pill. Plan card with `SEU PLANO`, Scoops Completo, conditions line, R$ 99,90 /mês, "Teste iniciado em …" / "Termina em … · N dias restantes" and info-coloured progress. `FIM DO TESTE` side panel with the date, "Nada é cobrado até você assinar." and primary `Assinar agora`. | `Assinar agora` focus and activation message (AC-20) | **Deviation (Q13):** the `Forma de pagamento`, `Dados de faturamento` and `Histórico de cobranças` cards are not built. | `Sidebar` (active `subscription`), `Header`; `--color-info*`, `--color-primary*` | AC-19, AC-20, MV-01 |
| `… / Subscription / Trial / Mobile` | Same | 390 × 769 | Mobile Top Bar "Assinatura", info pill, stacked plan card with progress, `FIM DO TESTE` block with full-width 44 px `Assinar agora` | Same | **Deviation (Q13):** the payment and billing-data cards are not built. | `Mobile Top Bar` | AC-19, AC-29 |
| `… / Subscription / Trial ending / Desktop` | Same, 7 days or less, with banner | 1481 × 1050 | Trial-ending banner between header and content with the days remaining, textual date and `Assinar agora`. Warning-coloured pill and progress. | Banner action navigates (AC-24) | **Deviation (Q13):** the three cards are not built. **Deviation (Q37):** the page keeps its own enabled `Assinar agora` in the `FIM DO TESTE` panel, which this frame omits in this state. | `--color-warning*` | AC-24, AC-25 |
| `… / Subscription / Trial ending / Mobile` | Same | 390 × 870 | In-flow banner under the top bar with a full-width `Assinar agora`, warning pill and progress | Same | **Deviation (Q13):** the cards are not built. **Deviation (Q37):** the page keeps its own enabled full-width `Assinar agora` in the `FIM DO TESTE` block, which this frame omits in this state. | `Mobile Top Bar` | AC-24, AC-25, AC-29 |
| `… / Subscription / Blocked / Desktop` | `/subscription`, Blocked after trial | 1481 × 1050 | `Bloqueada` pill. Alert with "O teste terminou em 15 de junho de 2026 sem pagamento confirmado" and the sentence "Pedidos, Nova venda, Produtos, Canais de venda e Descontos estão bloqueados. Seus dados continuam guardados." `PLANO DISPONÍVEL` card with R$ 99,90 and `Libere sua loja` / `Assinar agora`. The caption "Continuam disponíveis: Dashboard (somente leitura) e Minha conta." | `Assinar agora` message | **Email-used variant (Q21):** the alert title becomes "Este e-mail já usou o período de teste. Assine para liberar a loja." and no frame is drawn for it. **Deviation (Q38–Q40):** the sentence also names the Dashboard among the blocked areas, and the caption reads "Continuam disponíveis: Minha conta." because the Dashboard is blocked. | `--color-danger*` | AC-21, MV-02 |
| `… / Subscription / Blocked / Mobile` | Same | 390 × 651 | Same content stacked; 44 px action | Same | Email-used variant as above **Deviation (Q38–Q40):** the sentence also names the Dashboard among the blocked areas, and the caption reads "Continuam disponíveis: Minha conta." | `Mobile Top Bar` | AC-21, AC-29 |
| `… / Subscription / Pending / Desktop` | `/subscription`, preparing | 1481 × 1050 | `Preparando teste` info pill. Centered status with a loader icon, "Estamos preparando seu período de teste", the self-refresh sentence and an outline `Ir para o Dashboard` | `role="status"`, auto-refresh (AC-22) | **Deviation (Q39, Q40):** the Manager action is `Minha conta`, not `Ir para o Dashboard`. | `--color-info*` | AC-22 |
| `… / Subscription / Pending / Mobile` | Same | 390 × 844 | Same content stacked under the Mobile Top Bar; full-width 48 px `Ir para o Dashboard` | Same | **Deviation (Q39, Q40):** the Manager action is `Minha conta`, not `Ir para o Dashboard`. | `Mobile Top Bar` | AC-22, AC-29 |
| `… / Blocked module / Manager / Desktop` | `/blocked-module?module=mrp`, Manager | 1481 × 1050 | Page title of the blocked module. Lock tile, "<Módulo> está bloqueado", reason sentence with the trial date (or the email-used sentence) naming the five blocked modules (Pedidos, Nova venda, Produtos, Canais de venda, Descontos), "Seus dados continuam guardados.", primary `Ver assinatura`, secondary `Ir para o Dashboard` and the line "Continuam disponíveis: …". | Focus moves to the alert on arrival | The module title follows `module`: Produtos for MRP, Pedidos for PDV. **Deviation (Q38–Q40):** the title is Dashboard for `module=analytics`, the sentence names the Dashboard among the blocked areas, the secondary action is `Minha conta`, and the line reads "Continuam disponíveis: Assinatura e Minha conta." | `Sidebar`, `Header` | AC-26, AC-28, MV-03 |
| `… / Blocked module / Manager / Mobile` | Same | 390 × 844 | Same, stacked, full-width 48 px actions | Same | **Deviation (Q38–Q40):** the title is Dashboard for `module=analytics`, the sentence names the Dashboard among the blocked areas, the secondary action is `Minha conta`, and the line reads "Continuam disponíveis: Assinatura e Minha conta." | `Mobile Top Bar` | AC-28, AC-29 |
| `… / Blocked module / Operator / Desktop` | `/blocked-module?module=pdv`, Operator | 1481 × 1050 | Operator sidebar without Dashboard, Usuários or Assinatura. "Pedidos está bloqueado", the sentence naming the five blocked modules, ask-a-Manager sentence, `Minha conta`. | Same | **Deviation (Q38):** the sentence also names the Dashboard. | `Sidebar` (instance override hides Manager-only items) | AC-28, MV-03 |
| `… / Blocked module / Operator / Mobile` | Same | 390 × 844 | Same, stacked | Same | **Deviation (Q38):** the sentence also names the Dashboard. | `Mobile Top Bar` | AC-28, AC-29 |
| `… / Blocked module / Pending / Desktop` | `/blocked-module`, preparing, Manager | 1481 × 1050 | Info loader tile, "Estamos preparando seu período de teste", the sentence that the page refreshes itself and opens the module, and `Ir para o Dashboard` | `role="status"`, returns to `returnTo` (AC-22) | The Operator version uses the same copy without the Dashboard action. **Deviation (Q39, Q40):** the Manager action is `Minha conta`, not `Ir para o Dashboard`. | `Sidebar`, `Header` | AC-22 |
| `… / Blocked module / Pending / Mobile` | Same | 390 × 844 | Same content stacked under the Mobile Top Bar; full-width 48 px `Ir para o Dashboard` | Same | **Deviation (Q39, Q40):** the Manager action is `Minha conta`, not `Ir para o Dashboard`. | `Mobile Top Bar` | AC-22, AC-29 |
| `… / Public pricing / Fiscal unavailable / Desktop` and `/ Mobile`; `… / Subscription / Plan card / Fiscal unavailable / Desktop` | Landing offer content | 1440 / 375; 1214 | Price, conditions and FAQ wording | — | **Content only (Q12):** the layout of these frames is not built; the landing keeps its sections. | — | AC-01 |

**Provenance (`updatedAt`):** the frames as reviewed. A later frame change is a Design Contract
change.

| Frame | Doop id | `updatedAt` |
| --- | --- | --- |
| `Billing / Subscription / Trial / Desktop` | 9Xv14KI5DJ | 2026-12-04T16:16:16.556Z |
| `Billing / Subscription / Trial / Mobile` | ofATcaldhq | 2026-12-04T20:00:09.707Z |
| `Billing / Subscription / Trial ending / Desktop` | 2ZXcpVpNlb | 2026-12-04T16:16:15.999Z |
| `Billing / Subscription / Trial ending / Mobile` | hik6VuBoXx | 2026-12-04T19:49:22.375Z |
| `Billing / Subscription / Blocked / Desktop` | I4T4u0ExqI | 2026-12-04T20:03:18.789Z |
| `Billing / Subscription / Blocked / Mobile` | mEdVsZ9WI8 | 2026-12-04T20:03:27.722Z |
| `Billing / Subscription / Pending / Desktop` | 8eGHHstoBV | 2026-12-04T20:03:19.946Z |
| `Billing / Subscription / Pending / Mobile` | i2j5C_UZJZ | 2026-12-04T20:03:20.463Z |
| `Billing / Blocked module / Manager / Desktop` | mZ0P8pWwxR | 2026-12-04T19:59:18.561Z |
| `Billing / Blocked module / Manager / Mobile` | 8TpDyArkTB | 2026-12-04T19:59:36.897Z |
| `Billing / Blocked module / Operator / Desktop` | q6WNIZZUtr | 2026-12-04T19:59:44.391Z |
| `Billing / Blocked module / Operator / Mobile` | Cm2iNkFit6 | 2026-12-04T19:59:45.062Z |
| `Billing / Blocked module / Pending / Desktop` | EjnEVEe_MV | 2026-12-04T20:00:51.985Z |
| `Billing / Blocked module / Pending / Mobile` | bzN2PspUAQ | 2026-12-04T20:00:27.542Z |
| `Billing / Public pricing / Fiscal unavailable / Desktop` | 9wA5qKlVzY | 2026-11-28T18:04:05.185Z |
| `Billing / Public pricing / Fiscal unavailable / Mobile` | W54hCzfSw4 | 2026-11-28T18:04:05.813Z |
| `Billing / Subscription / Plan card / Fiscal unavailable / Desktop` | jUCP0UUvHV | 2026-11-30T16:34:14.865Z |

**Responsive behavior:**
- Desktop is 1440 px and wider. Mobile starts at 320 px and follows the 390 px frames.
- The banner, the alerts and the cards stack.
- Primary actions are full width on mobile with the 44 px touch height.
- Nothing scrolls horizontally.

## 3. Technical Contract

### packages/core

#### Domain

**Structures:**
- `billing-plan.ts`: both `monthlyPrice` literals change from `59.9` to `99.9`.
- New `BillingAccessStatus`: `SubscriptionStatus | 'pending'`, with the `pending` constant
  exported.
- `BillingAccess` becomes `{ level: BillingAccessLevel; status: BillingAccessStatus }`. The
  `reason` and `retentionEndsAt` fields go, because copy is web-owned and Q14 drops retention.
- `StartTrialRequest` becomes `{ establishmentId: string; email: string; startedAt: Date }`, where `startedAt` is the confirmation instant (Q34).
- New `SubscriptionSummary` structure:
  `{ status: BillingAccessStatus; planCode; planName; monthlyPrice; trialStartedAt?; trialEndsAt?; trialUsedByEmail: boolean }`.

**Errors:** a new `PaymentRequiredError extends AppError`, exported from `shared/domain/errors`.

**Events:** `EstablishmentActivatedEvent` payload gains `firstManagerEmail: User['email']`, and its
`activatedAt` becomes a required `Date`, because confirmation always sets it and the Billing job
needs it (Q34).
`TrialStartedEvent` is unchanged.

```ts
// Partial and illustrative. packages/core/src/billing/domain/structures/billing-access-status.ts
export const BillingAccessPendingStatus = 'pending' as const
export type BillingAccessStatus = SubscriptionStatus | typeof BillingAccessPendingStatus
```

**Strategies:** a new pure `BillingAccessStrategy` in `billing/domain/strategies` evaluates the
FR-05 table from `{ subscription | undefined, now }` and returns `BillingAccess`. It is exported as
`@scoops/core/billing/domain/strategies` and is consumed by `GetBillingAccessUseCase`,
`GetSubscriptionSummaryUseCase` and the server global-search adapter. It is tested through those
use cases, not directly.

**Fakers:** a new `SubscriptionFaker` under `billing/domain/entities/fakers`, exported as
`@scoops/core/billing/domain/entities/fakers` for use-case, controller and seed tests.

#### Use cases

**`StartTrialUseCase(database: BillingDatabase, trialEmailHashProvider)`** (the time provider goes, because the dates come from the request)

Inside `database.run` it:

1. normalizes the email with `trim().toLowerCase()` and hashes it;
2. returns the existing subscription unchanged if the shop already has one;
3. if the hash already has an eligibility record, adds a `blocked` subscription with no trial
   dates and no event;
4. otherwise adds the eligibility and a `trial` subscription from `request.startedAt` to
   `request.startedAt + 14×24 h`, and emits `TrialStartedEvent`. It never reads the clock. When that
   end has already passed, the `trial` subscription is still created, and FR-05 reports the shop as
   `blocked`.

It no longer throws `ConflictError` for either case. The unique index on
`billing_subscriptions.establishment_id` keeps concurrent deliveries safe: the losing
transaction fails and its retry sees the existing subscription.

**`GetBillingAccessUseCase(subscriptionsRepository, datetimeProvider)`**

The request is `{ establishmentId }`. It reads the subscription and evaluates FR-05 through
`BillingAccessStrategy`:

| Subscription | Level | Status |
| --- | --- | --- |
| None | `restricted` | `pending` |
| `trial` with `trialEndsAt <= now` | `restricted` | `blocked` |
| `blocked` | `restricted` | `blocked` |
| `deletion-scheduled` | `restricted` | stored status |
| `deleted` | `none` | stored status |
| `initial-payment-pending` | Keeps today's rule | stored status |
| Any other | `full` | stored status |

**`GetSubscriptionSummaryUseCase(subscriptionsRepository, datetimeProvider)`**

The request is `{ establishmentId }`. It returns `SubscriptionSummary` using the same effective
status as `GetBillingAccessUseCase`, with price and name from `ScoopsCompletePlan`.
`trialUsedByEmail` is true for a `blocked` subscription with no `trialStartedAt`. The shared
status evaluation lives in `BillingAccessStrategy`; neither use case calls the other, and no
entity holds the rule.

**`ConfirmIceCreamShopOnboardingUseCase`**

Only on the transition to confirmed, inside the existing `database.run`, it adds
`EstablishmentActivatedEvent({ establishmentId, status: Active, activatedAt: now, firstManagerEmail: user.email })`
through `eventsRepository`. The early return for an already-confirmed attempt adds nothing.

**`SearchGlobalUseCase`**

It gains a `BillingAccessProvider` dependency. When `hasOperationalAccess(establishmentId)` is
false, it skips the MRP and PDV provider calls and returns empty orders, products,
sales-channel and discount groups.

#### Interfaces

| Interface | Location | Change |
| --- | --- | --- |
| `TrialEmailHashProvider` | `billing/interfaces` | New: `hash(normalizedEmail: string): string` |
| `TrialEligibilitiesRepository` | `billing/interfaces` | Gains `addMany(eligibilities)` and `removeAll()` for the seeder |
| `BillingService` | `billing/interfaces` | New web REST contract: `getAccess(): Promise<RestResponse<BillingAccess>>` and `getCurrentSubscription(): Promise<RestResponse<SubscriptionSummary>>` |
| `BillingAccessProvider` | `identity/interfaces` | New: `hasOperationalAccess(establishmentId: string): Promise<boolean>`. It is the Identity-owned port for global search, following the `MrpGlobalSearchProvider` precedent. |
| `RestResponse.throwError` | `shared/responses/rest-response.ts` | Maps 402 to `PaymentRequiredError` |

### packages/validation

- `billing/establishment-activated-event-schema.ts`, consumed by the Billing job. It holds
  `establishmentId` (uuid), `status`, `activatedAt` (ISO datetime) and `firstManagerEmail`
  (email). The consumer folder follows the precedent of
  `communication/onboarding-confirmation-prepared-event-schema.ts`.
- `billing/billing-access-response-schema.ts` and
  `billing/subscription-summary-response-schema.ts`, used by the web mappers to validate the
  two responses.
- `web/blocked-module-search-schema.ts` validates `{ module?: 'mrp' | 'pdv' | 'analytics'; returnTo?: string }`
  with `.catch` fallbacks, so a malformed value becomes `undefined` instead of an error.
- `environment/server-env-schema.ts` requires `SCOOPS_BILLING_TRIAL_EMAIL_HASH_SECRET`, a string of at
  least 32 characters.
- `index.ts` exports all of them.

### apps/server

#### REST

**Billing controllers:** `GetBillingAccessController` and `GetCurrentSubscriptionController`,
under a `SubscriptionsController` route decorator in `billing/decorators`.

| Route | Profiles | Response | Errors |
| --- | --- | --- | --- |
| `GET /subscriptions/access` | All | `{ level, status }` | 401 |
| `GET /subscriptions/current` | `RequiredProfiles(Manager)` | `{ status, planCode, planName, monthlyPrice, trialStartedAt, trialEndsAt, trialUsedByEmail }`, with ISO dates | 401 for anonymous callers; 403 for Operators, documented with `@ApiResponse` |

Neither route takes parameters. Both use `@CurrentAccount().establishmentId` and
`RequiredProfiles` from `@/identity/decorators`, which `.dependency-cruiser.mjs` currently forbids
for Billing; the `server-billing-module-boundary` rule gains the same
`pathNot: '^src/identity/decorators(?:/|\\.ts$)'` exception MRP and PDV have. DTOs document
both. `rest-client/billing/subscriptions.rest` gets examples.

**Gate:**
- A new shared decorator, `RequiresBillingAccess()` in `shared/rest/decorators`, sets route
  metadata. It is applied inside `MrpController`, `AccompanimentTypesController`,
  `OrdersController`, `DiscountsController` and `SalesChannelsController`, any other MRP or
  PDV route decorator and `AnalyticsController`, so the sales-analytics and stock-attention routes
  answer 402 as well (Q38). These files stay comment-free.
- `BillingAccessGuard`, in `billing/rest/guards`, is registered as an `APP_GUARD` in
  `BillingModule`. `AppModule` imports `BillingModule` after `IdentityModule`, so the guard runs
  after `AuthenticationGuard`.
- For annotated routes it runs `GetBillingAccessUseCase` for the authenticated account's shop
  and throws `PaymentRequiredError` unless the level is `full`. Unannotated and `@PublicRoute`
  routes pass through.
- It types `request.account` locally, as `communication/rest/decorators/current-account.ts`
  does, instead of importing Identity's `AuthenticatedRequest`. An annotated route reached with
  no account fails closed with `PaymentRequiredError`.

**Errors:** `GlobalErrorHandler` maps `PaymentRequiredError` to 402 with the standard error
body.

#### Database

**Migration `0032_trial_eligibilities`,** generated by
`pnpm --filter server db:migration:generate --name trial_eligibilities`, adds the table
`billing_trial_eligibilities`:

| Column | Type and constraints |
| --- | --- |
| `id` | uuid, primary key |
| `email_hash` | text, not null, unique |
| `establishment_id` | uuid, not null, unique |
| `started_at` | timestamptz, not null |
| `ends_at` | timestamptz, not null |
| `created_at` | timestamptz, not null, default now |

It is not foreign-keyed to Identity, so it outlives deleted accounts and shops.
`billing_subscriptions` is unchanged; its existing unique `establishment_id` index guards
idempotency.

**Repositories and mapper:** `DrizzleTrialEligibilitiesRepository`, with `add` and
`findByEmailHash`, and its mapper.

**`DrizzleBillingDatabase` (token `BILLING_REPOSITORIES.database`):**
- `run` joins the active `DatabaseTransactionContext` transaction or opens a serializable one,
  as `DrizzleIdentityDatabase` does.
- It provides subscriptions, trial eligibilities and `DrizzleEventsRepository`.
- `chargesRepository`, `billingProfilesRepository`, `fiscalDocumentsRepository`,
  `billingAcceptancesRepository` and `billingProviderEventsRepository` come from
  `unavailable-billing-repositories.ts`. Every method there throws the existing core
  `ServiceUnavailableError` with a message naming the repository, so an accidental call answers
  503 rather than a silent 500. This file deliberately groups five temporary classes that
  #85 and #86 replace.

`BillingDatabaseModule` exports the database, the trial eligibilities and the existing
subscriptions token.

**Seed:**
- `BillingSeeder` also seeds eligibilities through `addMany` and clears them through
  `removeAll`.
- `seed.ts` gives `SEED_ESTABLISHMENT_ID` a `trial` that started at seed time minus 10×24 h,
  using real now rather than `SEED_TIMESTAMP`.
- It adds a blocked establishment with a Manager (`manager.blocked@scoops.com`) and an Operator
  (`operator.blocked@scoops.com`). Its subscription is `blocked`, with a trial that ended 6 days
  before seeding.
- Both emails get eligibility hashes from the HMAC provider.

**Fixtures:** `mrp-module-fixture.ts`, `pdv-module-fixture.ts` and `analytics-module-fixture.ts`
import `BillingModule` after `IdentityModule`, so the global guards keep authentication first, and
seed a `trial` subscription for each seeded shop in `seedAccounts`. Tests that need a blocked,
expired or pending shop overwrite or remove that row. This keeps the existing MRP, PDV and
Analytics controller tests unaffected (Q25).

#### Messaging

`StartTrialJob`, `billing/start-trial`:
- It lives in `billing/messaging/inngest/jobs`, extends `InngestJob` and is triggered by
  `EstablishmentActivatedEvent._NAME` with the validation schema.
- It runs `StartTrialUseCase` in one `step.run`, passing `new Date(event.data.activatedAt)` (the schema field is an ISO string) as `startedAt` and `firstManagerEmail` as `email`, so a retry or a replay keeps the confirmation dates.
- `onFailure` calls `recordTerminalFailure`, as in `RevalidateCombosForProductJob`.
- Concurrency is keyed by `event.data.establishmentId`.
- It is registered through a new `BillingMessagingModule` and added to the
  `InngestModule.forRoot({ functions })` list in `app.module.ts`.

Delivery is at least once. The use case is idempotent, Inngest retries transient failures, and
`ReprocessEventsJob` republishes outbox rows that were never published. There is no
compensation, per Q28.

#### Provision

| Provider | Location | Behavior |
| --- | --- | --- |
| `HmacTrialEmailHashProvider` | `billing/provision` | `createHmac('sha256', secret).update(email).digest('hex')`. Reads the secret through `EnvProvider`. Registered under `BILLING_PROVIDERS.trialEmailHash` by a new `BillingProvisionModule`. |
| `BillingGlobalSearchProvider` | `shared/provision/global-search/billing-global-search-provider.ts` | Implements the Identity `BillingAccessProvider` port as a single delegation: it reads the subscription through Billing's subscriptions repository and evaluates it with `BillingAccessStrategy` and `DatetimeProvider`, with no rule of its own. Precedent: `shared/provision/analytics/mrp-analytics-stock-facts-provider.ts`. Registered as `IDENTITY_PROVIDERS.globalSearchBilling` in `GlobalSearchProvisionModule`, which imports `BillingDatabaseModule` and `ProvisionModule`. |

`.dependency-cruiser.mjs` gains four narrow edits:
- the Billing `identity/decorators` exception described under REST;
- the adapter file is added to the `server-shared-boundary` `pathNot` list;
- `server-shared-global-search-module-boundary` allows
  `^src/billing/database/billing-database\\.module\\.ts$` and `^src/billing/constants`;
- a new per-adapter rule lets `billing-global-search-provider.ts` import only
  `^src/billing/constants`.

`SearchGlobalController` injects the new token.

**Environment:** `.env.example` and `server-app-ci.yml` gain `SCOOPS_BILLING_TRIAL_EMAIL_HASH_SECRET`,
and `documentation/infrastructure.md` adds it to the Coolify app-secret list. Because merges to
`main` deploy staging, the secret must exist in staging and production
Coolify **before the PR merges**; otherwise startup validation fails the health check. This is an
operational prerequisite, not code.

**Release condition (Q33):** nothing backfills shops registered before this release. A shop that is
active but has no subscription is `pending` and blocked on MRP, PDV and the Dashboard, so every environment must
hold no such shop when the new server goes live. The deploy pipeline has no seed step. The owner resets
staging and local by running `pnpm --filter server db:seed` by hand, which resets Auth users and
application data. The seed accepts only the `dev` and `stg` modes, so it never runs in production.
The owner clears production separately before release, or confirms that it holds no real shop, for
example by counting `active` establishments that have no `billing_subscriptions` row. A shop that an
older server confirms after that check stays `pending`. This is an operational prerequisite, not code.

### apps/web

#### UI

**`ui/billing/widgets/pages/subscription-page`:**
- It renders the FR-09 states from `billingService.getCurrentSubscription()` and formats dates
  in the shop's timezone, taken from the existing establishment-settings read.
- In the `pending` state it polls `getAccess()` every 3 s until the status changes, then
  refetches the summary.
- `Assinar agora` reveals a `role="status"` message: "O checkout abre em breve. Nada é cobrado
  agora."

**`ui/billing/widgets/pages/blocked-module-page`:**
- It renders the FR-11 views by profile and status. Managers fetch the summary for the
  trial-ended date or the email-used sentence; Operators fetch only access.
- In the `pending` state it polls access and navigates to the sanitized `returnTo` once the
  level is `full`.
- On arrival, focus moves to the alert, whose role is `alert` for blocked and `status` for
  pending.
- The title follows `module`: Produtos (`mrp`), Pedidos (`pdv`) and Dashboard (`analytics`). The
  Manager's secondary action is `Minha conta`, the available line reads "Continuam disponíveis:
  Assinatura e Minha conta.", and the blocked-areas sentence adds the Dashboard (Q38, Q39).

**`ui/billing/widgets/components/trial-banner`:**
- Managers only. It renders from the summary when `0 < trialEndsAt − now ≤ 7×24 h`.
- Days are `ceil(remaining / 24 h)`, written "1 dia" or "N dias".
- The text reads "Seu teste termina em N dias, em <data longa>." `Assinar agora` links to
  `/subscription`.

**`AppLayout`** places the banner slot between the header and `<main>`, in normal flow, never
fixed or overlaid.

**Widget tests:** each new widget has colocated `tests/` with a component test (its hook mocked)
and a hook test for the substantial logic: the 7×24 h window and day rounding in
`use-trial-banner`, the polling and state selection in `use-subscription-page`, and the polling,
role selection and `returnTo` return in `use-blocked-module-page`.

**Landing and Terms:**
- `pricing-section/offer` and `faq-section/content.ts` change "R$ 79,90" to "R$ 99,90" and add
  the "sem outras taxas" line in the frames' wording.
- `terms-of-use.ts` section 3 changes to R$ 99,90, and the version line to "0.2 — minuta" with
  the delivery date.

**Screenshots:** `public/images/landing/order-preview-desktop.png` and `-mobile.png` are
replaced, at the same dimensions, with captures of `/orders/$orderId` from the seeded data.

#### Routes

- `ROUTES.blockedModule = '/blocked-module'`.
- `routes/_authenticated/blocked-module/index.tsx` validates its search with the shared
  `blockedModuleSearchSchema`; `returnTo` is sanitized with `sanitizeReturnTo`. When `module` is
  missing or invalid, it is derived from `returnTo` with the route-prefix map below; when neither
  resolves, `beforeLoad` redirects to `/account`, which every profile can open.
- A shared route-prefix map in `constants/routes.ts` assigns `/products` and
  `/accompaniment-types` to `mrp`, `/sales`, `/orders`, `/sales-channels` and `/discounts` to
  `pdv`, and `ROUTES.app` (`/dashboard`) to `analytics` (Q38). `MODULE_ENTRY_ROUTES.analytics` is `ROUTES.app`, and
  `blockedModuleSearchSchema` accepts `analytics`. The middleware and the 402 redirect both use it.
- A new `requireModuleAccessMiddleware` resolves access through a server-side function with
  `resolveAuthSession` semantics. It redirects to `/blocked-module` when the level is not
  `full`.
- **Test seam:** like `resolve-auth-session-controller.ts`, `resolve-billing-access-controller.ts`
  honours an `x-scoops-playwright-billing-access` header only when
  `SCOOPS_PLAYWRIGHT_MOCK_SSR_AUTH=1` (already set by `playwright.config.ts`), so SSR access reads
  are mocked in Playwright. `billingFixture` is `auto` and sets that header to a `trial` access by
  default, so existing MRP and PDV suites stay green.
- That middleware is added to `beforeLoad` of `products/index`, `products/new`,
  `products/$productId/route`, `accompaniment-types/index` (MRP), `sales/new`, `orders/index`,
  `orders/$orderId`, `sales-channels/index`, `discounts/index`, `discounts/new` and
  `discounts/$discountId` (PDV). `dashboard/index` runs it as an inline `beforeLoad` composition after
  `requireDashboardOrRedirectOperatorMiddleware`, so an Operator is still redirected to
  `/sales/new` first and a Manager of a blocked shop lands on the blocked page.
- `subscription/index.tsx` keeps `requireManagerMiddleware` and renders the new page.
- `routeTree.gen.ts` is regenerated with `pnpm --filter web generate-routes`.

#### REST

- `rest/services/billing-service.ts` and mappers `rest/mappers/billing/*` are wired into
  `RestContextValue` and `use-rest-context-provider.ts`.
- `rest/axios/axios-rest-client.ts` redirects the browser to
  `/blocked-module?module=<derived>&returnTo=<current path>` on any 402 response (Q24), deriving
  `module` from the current path with the route-prefix map.

### Path map

#### packages/core

| Path | Change | Serves | Purpose |
| --- | --- | --- | --- |
| `packages/core/src/billing/domain/structures/billing-plan.ts` | Modify | FR-01, AC-03 | Price 99.9 |
| `packages/core/src/billing/domain/structures/billing-access.ts` | Modify | FR-05, FR-08, AC-11, AC-17 | Level and status only |
| `packages/core/src/billing/domain/structures/billing-access-status.ts` | Create | FR-05, AC-11, AC-15 | Adds `pending` |
| `packages/core/src/billing/domain/structures/subscription-summary.ts` | Create | FR-08, FR-09, AC-18, AC-21 | Manager summary contract |
| `packages/core/src/billing/domain/structures/start-trial-request.ts` | Modify | FR-03, FR-04, AC-05, AC-08, AC-31 | Plain email input and the confirmation instant |
| `packages/core/src/billing/domain/structures/index.ts` | Modify | FR-05, FR-08, AC-11 | Exports |
| `packages/core/src/billing/domain/entities/fakers/subscription-faker.ts` | Create | FR-05, AC-11, AC-12 | Test data |
| `packages/core/src/billing/domain/entities/fakers/index.ts` | Create | FR-05, AC-11 | Faker exports |
| `packages/core/src/billing/domain/strategies/billing-access-strategy.ts` | Create | FR-05, FR-07, AC-11, AC-16 | Shared FR-05 evaluation |
| `packages/core/src/billing/domain/strategies/index.ts` | Create | FR-05, AC-11 | Strategy exports |
| `packages/core/package.json` | Modify | FR-05, AC-11, AC-12 | Export `./billing/domain/entities/fakers` and `./billing/domain/strategies` |
| `packages/core/src/billing/interfaces/trial-email-hash-provider.ts` | Create | FR-04, AC-10 | Hash port |
| `packages/core/src/billing/interfaces/billing-service.ts` | Create | FR-08, FR-09, AC-19 | Web REST contract |
| `packages/core/src/billing/interfaces/trial-eligibilities-repository.ts` | Modify | FR-13, AC-30 | `addMany` and `removeAll` for the seeder |
| `packages/core/src/billing/interfaces/index.ts` | Modify | FR-04, FR-08, AC-10 | Exports |
| `packages/core/src/billing/use-cases/start-trial-use-case.ts` | Modify | FR-03, FR-04, AC-05, AC-06, AC-08, AC-09, AC-31 | Hashing, idempotency, ineligible becomes Blocked, dates from the request |
| `packages/core/src/billing/use-cases/get-billing-access-use-case.ts` | Modify | FR-05, AC-11, AC-13, AC-15 | Effective status by shop |
| `packages/core/src/billing/use-cases/get-subscription-summary-use-case.ts` | Create | FR-08, FR-09, AC-18, AC-21 | Manager summary |
| `packages/core/src/billing/use-cases/index.ts` | Modify | FR-08, AC-18 | Exports |
| `packages/core/src/billing/use-cases/tests/start-trial-use-case.test.ts` | Create | FR-03, FR-04, AC-05, AC-06, AC-08, AC-09, AC-31 | Unit tests |
| `packages/core/src/billing/use-cases/tests/get-billing-access-use-case.test.ts` | Create | FR-05, AC-11 | Unit tests |
| `packages/core/src/billing/use-cases/tests/get-subscription-summary-use-case.test.ts` | Create | FR-08, FR-09, AC-18, AC-21 | Unit tests |
| `packages/core/src/shared/domain/errors/payment-required-error.ts` | Create | FR-06, AC-12 | 402 error |
| `packages/core/src/shared/domain/errors/index.ts` | Modify | FR-06, AC-12 | Export |
| `packages/core/src/shared/responses/rest-response.ts` | Modify | FR-11, AC-27 | Map 402 |
| `packages/core/src/identity/domain/events/establishment-activated-event.ts` | Modify | FR-03, AC-05, AC-31 | `firstManagerEmail` and a required `activatedAt` |
| `packages/core/src/identity/use-cases/confirm-ice-cream-shop-onboarding-use-case.ts` | Modify | FR-03, AC-05, AC-07 | Emit activation |
| `packages/core/src/identity/use-cases/tests/confirm-ice-cream-shop-onboarding-use-case.test.ts` | Modify | FR-03, AC-05, AC-07 | Event assertions |
| `packages/core/src/identity/interfaces/billing-access-provider.ts` | Create | FR-07, AC-16 | Search access port |
| `packages/core/src/identity/interfaces/index.ts` | Modify | FR-07, AC-16 | Export |
| `packages/core/src/identity/use-cases/search-global-use-case.ts` | Modify | FR-07, AC-16 | Hide operational records |
| `packages/core/src/identity/use-cases/tests/search-global-use-case.test.ts` | Modify | FR-07, AC-16 | Blocked search tests |

#### packages/validation

| Path | Change | Serves | Purpose |
| --- | --- | --- | --- |
| `packages/validation/src/billing/establishment-activated-event-schema.ts` | Create | FR-03, AC-05 | Job trigger schema |
| `packages/validation/src/billing/billing-access-response-schema.ts` | Create | FR-08, AC-17 | Web response validation |
| `packages/validation/src/billing/subscription-summary-response-schema.ts` | Create | FR-08, FR-09, AC-18 | Web response validation |
| `packages/validation/src/web/blocked-module-search-schema.ts` | Create | FR-11, AC-26, AC-27, AC-32 | Blocked-module route search; `module` accepts `mrp`, `pdv` and `analytics` |
| `packages/validation/src/environment/server-env-schema.ts` | Modify | FR-04, AC-10 | Hash secret |
| `packages/validation/src/index.ts` | Modify | FR-03, FR-08, FR-11, AC-05, AC-26 | Exports |

#### apps/server

| Path | Change | Serves | Purpose |
| --- | --- | --- | --- |
| `apps/server/.env.example` | Modify | FR-04, AC-10 | Secret example |
| `apps/server/rest-client/billing/subscriptions.rest` | Create | FR-08, AC-17, AC-18 | Route examples |
| `apps/server/src/app.module.ts` | Modify | FR-03, AC-05 | Register `StartTrialJob` |
| `apps/server/src/billing/billing.module.ts` | Modify | FR-06, FR-08, AC-12, AC-17 | Controllers, guard, messaging and provision |
| `apps/server/src/billing/constants/billing-providers.ts` | Modify | FR-04, AC-10 | Hash provider token |
| `apps/server/src/billing/decorators/subscriptions-controller.ts` | Create | FR-08, AC-17 | Route decorator |
| `apps/server/src/billing/decorators/index.ts` | Create | FR-08, AC-17 | Decorator exports |
| `apps/server/src/billing/rest/controllers/get-billing-access.controller.ts` | Create | FR-08, AC-17 | Access route |
| `apps/server/src/billing/rest/controllers/get-current-subscription.controller.ts` | Create | FR-08, AC-03, AC-18 | Summary route |
| `apps/server/src/billing/rest/controllers/index.ts` | Create | FR-08, AC-17 | Exports |
| `apps/server/src/billing/rest/controllers/tests/get-billing-access.controller.test.ts` | Create | FR-08, AC-17 | Controller tests |
| `apps/server/src/billing/rest/controllers/tests/get-current-subscription.controller.test.ts` | Create | FR-08, AC-03, AC-18 | Controller tests |
| `apps/server/src/billing/rest/dtos/billing-access-response.dto.ts` | Create | FR-08, AC-17 | OpenAPI DTO |
| `apps/server/src/billing/rest/dtos/subscription-summary-response.dto.ts` | Create | FR-08, AC-18 | OpenAPI DTO |
| `apps/server/src/billing/rest/dtos/index.ts` | Create | FR-08, AC-17 | Exports |
| `apps/server/src/billing/rest/guards/billing-access.guard.ts` | Create | FR-06, AC-12, AC-13, AC-14, AC-15 | MRP, PDV and Dashboard gate, tested through MRP, PDV and Analytics controller tests |
| `apps/server/src/billing/fixtures/billing-module-fixture.ts` | Create | FR-06, FR-08, AC-12, AC-17 | Billing test app |
| `apps/server/src/billing/database/billing-database.module.ts` | Modify | FR-03, AC-05 | Database and repositories |
| `apps/server/src/billing/database/billing-seeder.ts` | Modify | FR-13, AC-30 | Eligibility seeding |
| `apps/server/src/billing/database/drizzle/drizzle-billing-database.ts` | Create | FR-03, AC-05, AC-06 | Transactional database |
| `apps/server/src/billing/database/drizzle/index.ts` | Create | FR-03, AC-05 | Drizzle exports |
| `apps/server/src/billing/database/drizzle/repositories/drizzle-trial-eligibilities-repository.ts` | Create | FR-04, AC-08, AC-10 | Eligibility persistence |
| `apps/server/src/billing/database/drizzle/repositories/unavailable-billing-repositories.ts` | Create | FR-03, AC-05 | Typed not-available repositories (Q32) |
| `apps/server/src/billing/database/drizzle/repositories/index.ts` | Modify | FR-04, AC-08 | Exports |
| `apps/server/src/billing/database/drizzle/models/trial-eligibility-model.ts` | Create | FR-04, AC-10 | Table model |
| `apps/server/src/billing/database/drizzle/models/index.ts` | Modify | FR-04, AC-10 | Exports |
| `apps/server/src/billing/database/drizzle/mappers/drizzle-trial-eligibility-mapper.ts` | Create | FR-04, AC-08 | Row mapping |
| `apps/server/src/billing/database/drizzle/mappers/index.ts` | Modify | FR-04, AC-08 | Exports |
| `apps/server/src/billing/database/drizzle/types/entities/drizzle-trial-eligibility.ts` | Create | FR-04, AC-08 | Row type |
| `apps/server/src/billing/database/drizzle/types/entities/index.ts` | Modify | FR-04, AC-08 | Exports |
| `apps/server/src/shared/database/drizzle/migrations/0032_trial_eligibilities.sql` | Generate | FR-04, AC-10 | `billing_trial_eligibilities` table |
| `apps/server/src/shared/database/drizzle/migrations/meta/0032_snapshot.json` | Generate | FR-04, AC-10 | Schema snapshot |
| `apps/server/src/shared/database/drizzle/migrations/meta/_journal.json` | Generate | FR-04, AC-10 | Journal entry for `0032` |
| `apps/server/src/billing/messaging/billing-messaging.module.ts` | Create | FR-03, AC-05 | Job module |
| `apps/server/src/billing/messaging/inngest/jobs/start-trial-job.ts` | Create | FR-03, FR-04, AC-05, AC-06, AC-08, AC-31 | Trial start job, passing the confirmation instant |
| `apps/server/src/billing/messaging/inngest/jobs/index.ts` | Create | FR-03, AC-05 | Exports |
| `apps/server/src/billing/messaging/inngest/jobs/tests/start-trial-job.test.ts` | Create | FR-03, FR-04, AC-05, AC-06, AC-08, AC-10, AC-31 | Job tests, including the known HMAC vector, no plaintext email and the confirmation dates |
| `apps/server/src/billing/provision/billing-provision.module.ts` | Create | FR-04, AC-10 | Provider wiring |
| `apps/server/src/billing/provision/hmac-trial-email-hash-provider.ts` | Create | FR-04, AC-10 | HMAC hash |
| `apps/server/src/shared/rest/decorators/requires-billing-access.ts` | Create | FR-06, AC-12 | Route metadata |
| `apps/server/src/shared/rest/decorators/index.ts` | Modify | FR-06, AC-12 | Export |
| `apps/server/src/shared/rest/filters/global-error-handler.ts` | Modify | FR-06, AC-12 | 402 mapping |
| `apps/server/src/mrp/decorators/mrp-controller.ts` | Modify | FR-06, AC-12 | Gate MRP |
| `apps/server/src/mrp/decorators/accompaniment-types-controller.ts` | Modify | FR-06, AC-12 | Gate MRP |
| `apps/server/src/pdv/decorators/orders-controller.ts` | Modify | FR-06, AC-12 | Gate PDV |
| `apps/server/src/pdv/decorators/discounts-controller.ts` | Modify | FR-06, AC-12 | Gate PDV |
| `apps/server/src/pdv/decorators/sales-channels-controller.ts` | Modify | FR-06, AC-12 | Gate PDV |
| `apps/server/src/mrp/fixtures/mrp-module-fixture.ts` | Modify | FR-06, AC-12 | Billing module after Identity, trial seed |
| `apps/server/src/mrp/rest/controllers/tests/list-products.controller.test.ts` | Modify | FR-06, AC-12, AC-13, AC-15 | 402 for blocked, expired, open-session and pending shops |
| `apps/server/src/mrp/rest/controllers/tests/mrp-controller-test-helpers.ts` | Modify | FR-06, AC-12 | Shared `expectPaymentRequired` for the 402 body |
| `apps/server/src/mrp/rest/controllers/tests/list-accompaniment-types.controller.test.ts` | Modify | FR-06, AC-12 | 402 for a blocked shop on its own route |
| `apps/server/src/mrp/rest/controllers/tests/create-accompaniment-type.controller.test.ts` | Modify | FR-06, AC-12 | 402 for a blocked shop, nothing created |
| `apps/server/src/mrp/rest/controllers/tests/remove-product.controller.test.ts` | Modify | FR-06, AC-12 | 402 for a blocked shop, product kept |
| `apps/server/src/pdv/fixtures/pdv-module-fixture.ts` | Modify | FR-06, AC-12 | Billing module after Identity, trial seed |
| `apps/server/src/pdv/rest/controllers/tests/list-orders.controller.test.ts` | Modify | FR-06, AC-12, AC-15 | 402 for blocked and pending shops |
| `apps/server/src/pdv/rest/controllers/tests/pdv-controller-test-helpers.ts` | Create | FR-06, AC-12 | Shared `expectPaymentRequired` for the 402 body |
| `apps/server/src/pdv/rest/controllers/tests/list-sales-channels.controller.test.ts` | Modify | FR-06, AC-12 | 402 for a blocked shop on its own route |
| `apps/server/src/pdv/rest/controllers/tests/create-sales-channel.controller.test.ts` | Modify | FR-06, AC-12 | 402 for a blocked shop, nothing created |
| `apps/server/src/pdv/rest/controllers/tests/delete-sales-channel.controller.test.ts` | Modify | FR-06, AC-12 | 402 for a blocked shop, channel kept |
| `apps/server/src/pdv/rest/controllers/tests/list-combos.controller.test.ts` | Modify | FR-06, AC-12 | 402 on `GET /discounts` for a blocked shop |
| `apps/server/src/analytics/fixtures/analytics-module-fixture.ts` | Modify | FR-06, AC-32 | Billing module after Identity, trial seed |
| `apps/server/src/analytics/rest/controllers/tests/get-sales-analytics.controller.test.ts` | Modify | FR-06, AC-32 | Both dashboard routes over HTTP: the two existing 200 cases for a missing and a blocked subscription become 402 and are renamed; 402 for pending and expired; 200 in trial; Operators keep 403 |
| `apps/server/src/analytics/decorators/analytics-controller.ts` | Modify | FR-06, AC-32 | Apply `RequiresBillingAccess()` |
| `apps/server/src/shared/provision/global-search/billing-global-search-provider.ts` | Create | FR-07, AC-16 | Identity port adapter |
| `apps/server/src/shared/provision/global-search/global-search-provision.module.ts` | Modify | FR-07, AC-16 | Register adapter |
| `apps/server/src/identity/constants/identity-providers.ts` | Modify | FR-07, AC-16 | Token |
| `apps/server/src/identity/rest/controllers/search-global.controller.ts` | Modify | FR-07, AC-16 | Inject the port |
| `apps/server/src/identity/rest/controllers/tests/search-global.controller.test.ts` | Modify | FR-07, AC-16 | Blocked search |
| `apps/server/src/shared/database/seed.ts` | Modify | FR-13, AC-30 | Trial and blocked shops |
| `.dependency-cruiser.mjs` | Modify | FR-06, FR-07, FR-08, AC-12, AC-16, AC-18 | Billing `identity/decorators` exception and the three global-search allowances |
| `.github/workflows/server-app-ci.yml` | Modify | FR-04, AC-10 | CI secret |

#### apps/web

| Path | Change | Serves | Purpose |
| --- | --- | --- | --- |
| `apps/web/src/constants/routes.ts` | Modify | FR-11, AC-26, AC-27, AC-32 | `blockedModule`, the route-prefix-to-module map and `/dashboard` for `analytics` |
| `apps/web/src/routes/_authenticated/dashboard/index.tsx` | Modify | FR-11, AC-32 | Module-access check after the Operator redirect |
| `apps/web/src/routes/_authenticated/blocked-module/index.tsx` | Create | FR-11, AC-26, AC-28 | Blocked page route |
| `apps/web/src/routes/_authenticated/subscription/index.tsx` | Modify | FR-09, AC-19 | Render the page |
| `apps/web/src/routes/_authenticated/products/index.tsx` | Modify | FR-11, AC-26 | Access middleware |
| `apps/web/src/routes/_authenticated/products/new.tsx` | Modify | FR-11, AC-26 | Access middleware |
| `apps/web/src/routes/_authenticated/products/$productId/route.tsx` | Modify | FR-11, AC-26 | Access middleware |
| `apps/web/src/routes/_authenticated/accompaniment-types/index.tsx` | Modify | FR-11, AC-26 | Access middleware |
| `apps/web/src/routes/_authenticated/sales/new.tsx` | Modify | FR-11, AC-26 | Access middleware |
| `apps/web/src/routes/_authenticated/orders/index.tsx` | Modify | FR-11, AC-26 | Access middleware |
| `apps/web/src/routes/_authenticated/orders/$orderId.tsx` | Modify | FR-11, AC-26 | Access middleware |
| `apps/web/src/routes/_authenticated/sales-channels/index.tsx` | Modify | FR-11, AC-26 | Access middleware |
| `apps/web/src/routes/_authenticated/discounts/index.tsx` | Modify | FR-11, AC-26 | Access middleware |
| `apps/web/src/routes/_authenticated/discounts/new.tsx` | Modify | FR-11, AC-26 | Access middleware |
| `apps/web/src/routes/_authenticated/discounts/$discountId.tsx` | Modify | FR-11, AC-26 | Access middleware |
| `apps/web/src/routeTree.gen.ts` | Generate | FR-11, AC-26 | Route metadata |
| `apps/web/src/middlewares/require-module-access-middleware.ts` | Create | FR-11, AC-26 | Redirect when not full |
| `apps/web/src/middlewares/tests/require-module-access-middleware.test.ts` | Create | FR-11, AC-26, AC-32 | Redirect when not full, pass when full, `/dashboard` maps to `analytics` |
| `apps/web/src/server/billing/resolve-billing-access.ts` | Create | FR-11, AC-26 | Server-side access read |
| `apps/web/src/rest/controllers/billing/resolve-billing-access-controller.ts` | Create | FR-11, AC-26 | Cookie-forwarding access fetch with the env-gated Playwright header seam |
| `apps/web/src/rest/controllers/billing/tests/resolve-billing-access-controller.test.ts` | Create | FR-11, AC-26 | Cookie forwarding, signed-out, failure and Playwright seam |
| `apps/web/src/rest/controllers/billing/index.ts` | Create | FR-11, AC-26 | Exports |
| `apps/web/src/rest/services/billing-service.ts` | Create | FR-08, FR-09, AC-19 | Billing REST service |
| `apps/web/src/rest/mappers/billing/billing-access-mapper.ts` | Create | FR-08, AC-17 | Map access |
| `apps/web/src/rest/mappers/billing/subscription-summary-mapper.ts` | Create | FR-09, AC-19, AC-21 | Map summary dates |
| `apps/web/src/rest/mappers/billing/index.ts` | Create | FR-09, AC-19 | Exports |
| `apps/web/src/rest/axios/axios-rest-client.ts` | Modify | FR-11, AC-27 | 402 redirect |
| `apps/web/src/ui/shared/contexts/rest-context/types/rest-context-value.ts` | Modify | FR-09, AC-19 | `billingService` |
| `apps/web/src/ui/shared/contexts/rest-context/use-rest-context-provider.ts` | Modify | FR-09, AC-19 | Wire service |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/index.tsx` | Create | FR-09, FR-12, AC-19, AC-20, AC-21, AC-22, AC-29 | Subscription view |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/use-subscription-page.ts` | Create | FR-09, AC-20, AC-22 | State and polling |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/tests/subscription-page.test.tsx` | Create | FR-09, AC-19, AC-20, AC-21, AC-22 | Component states |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/tests/use-subscription-page.test.ts` | Create | FR-09, AC-20, AC-22 | Polling and state selection |
| `apps/web/src/ui/billing/widgets/pages/blocked-module-page/index.tsx` | Create | FR-11, FR-12, AC-22, AC-28, AC-29 | Blocked view |
| `apps/web/src/ui/billing/widgets/pages/blocked-module-page/use-blocked-module-page.ts` | Create | FR-11, AC-22, AC-28, AC-32 | Role, state, return, module titles and the `Minha conta` action |
| `apps/web/src/ui/billing/widgets/pages/blocked-module-page/tests/blocked-module-page.test.tsx` | Create | FR-11, AC-22, AC-28, AC-32 | Manager, Operator and pending views |
| `apps/web/src/ui/billing/widgets/pages/blocked-module-page/tests/use-blocked-module-page.test.ts` | Create | FR-11, AC-22, AC-28, AC-32 | Role, polling and `returnTo` |
| `apps/web/src/ui/billing/widgets/components/trial-banner/index.tsx` | Create | FR-10, FR-12, AC-24, AC-25 | Banner |
| `apps/web/src/ui/billing/widgets/components/trial-banner/use-trial-banner.ts` | Create | FR-10, AC-24 | Window and days |
| `apps/web/src/ui/billing/widgets/components/trial-banner/tests/trial-banner.test.tsx` | Create | FR-10, AC-24 | Banner content and link |
| `apps/web/src/ui/billing/widgets/components/trial-banner/tests/use-trial-banner.test.ts` | Create | FR-10, AC-24 | Window and day rounding |
| `apps/web/src/ui/billing/constants/billing-copy.ts` | Create | FR-09, FR-11, AC-21, AC-28 | Shared blocked-state copy, with the Dashboard among the blocked areas |
| `apps/web/src/ui/billing/hooks/use-subscription-summary-query.ts` | Create | FR-09, FR-10, AC-19, AC-24 | Summary query |
| `apps/web/src/ui/billing/hooks/use-billing-access-query.ts` | Create | FR-09, FR-11, AC-22 | Access polling query |
| `apps/web/src/ui/billing/widgets/components/billing-error-state/index.tsx` | Create | FR-09, FR-11, AC-21 | Read failure view |
| `apps/web/src/ui/billing/widgets/components/billing-loading-state/index.tsx` | Create | FR-09, FR-11, AC-19 | Loading view |
| `apps/web/src/ui/billing/widgets/components/billing-page-header/index.tsx` | Create | FR-09, FR-11, AC-19 | Page header |
| `apps/web/src/ui/billing/widgets/components/billing-panel-actions/index.tsx` | Create | FR-11, AC-28 | Panel actions |
| `apps/web/src/ui/billing/widgets/components/billing-status-panel/index.tsx` | Create | FR-09, FR-11, AC-22, AC-28 | Centered status panel |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/blocked-view/index.tsx` | Create | FR-09, AC-21 | Blocked state and the availability caption (Q39) |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/plan-card/index.tsx` | Create | FR-01, FR-09, AC-19 | Plan card |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/preparing-view/index.tsx` | Create | FR-09, AC-22 | Preparing state and the `Minha conta` action (Q39) |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/subscribe-action/index.tsx` | Create | FR-09, AC-20 | Subscribe action |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/subscription-status-pill/index.tsx` | Create | FR-09, AC-19, AC-21 | Status pill |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/trial-progress/index.tsx` | Create | FR-09, AC-19 | Trial progress |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/trial-view/index.tsx` | Create | FR-09, AC-19 | Trial state |
| `apps/web/src/ui/identity/hooks/use-establishment-settings-query.ts` | Modify | FR-09, FR-10, AC-23, AC-24 | Optional enable flag so Operators never read it |
| `apps/web/src/ui/shared/hooks/use-navigation.ts` | Modify | FR-11, AC-22 | Replace-history option for the automatic return |
| `apps/web/src/ui/shared/hooks/use-url-pathname.ts` | Modify | FR-11, AC-26 | Search params for the navigation marker on the blocked-module page |
| `apps/web/src/ui/shared/styles/global.css` | Modify | FR-09, AC-21 | Documented `--danger-border` token |
| `apps/web/src/ui/shared/widgets/components/icon/lucide-icon/icons.ts` | Modify | FR-09, FR-11, AC-19 | New icons |
| `apps/web/src/ui/shared/widgets/components/icon/types/icon-name.ts` | Modify | FR-09, FR-11, AC-19 | New icon names |
| `apps/web/src/ui/shared/widgets/layouts/app-layout/index.tsx` | Modify | FR-10, AC-25 | Banner slot |
| `apps/web/src/ui/shared/widgets/layouts/app-layout/tests/app-layout.test.tsx` | Modify | FR-10, AC-25 | Banner slot placement (Vitest) |
| `apps/web/src/ui/identity/widgets/pages/landing-page/pricing-section/offer/index.tsx` | Modify | FR-01, AC-01 | R$ 99,90 and no fees |
| `apps/web/src/ui/identity/widgets/pages/landing-page/faq-section/content.ts` | Modify | FR-01, AC-01 | FAQ price |
| `apps/web/src/ui/identity/widgets/pages/legal-document-page/content/terms-of-use.ts` | Modify | FR-01, AC-02 | Section 3 and version |
| `apps/web/public/images/landing/order-preview-desktop.png` | Modify | FR-02, AC-04 | New screenshot |
| `apps/web/public/images/landing/order-preview-mobile.png` | Modify | FR-02, AC-04 | New screenshot |
| `apps/web/tests/fixtures/billing-module-fixture.ts` | Create | FR-09, FR-11, AC-19, AC-26 | Auto fixture: REST mocks and the SSR access header, defaulting to trial |
| `apps/web/tests/fixtures/identity-module-fixture.ts` | Modify | FR-11, AC-26 | Default billing access header on context-wide headers, so extra pages keep the mocked SSR read |
| `apps/web/tests/playwright.ts` | Modify | FR-11, AC-26 | Register `billingFixture` |
| `apps/web/tests/billing/pages/subscription.page.test.ts` | Modify | FR-09, AC-03, AC-19, AC-20, AC-21, AC-22, AC-23, AC-29 | Subscription states |
| `apps/web/tests/billing/pages/blocked-module.page.test.ts` | Create | FR-11, FR-12, AC-22, AC-26, AC-27, AC-28, AC-29, AC-32 | Blocked flows |
| `apps/web/tests/analytics/pages/dashboard.page.test.ts` | Modify | FR-11, AC-32 | A blocked shop lands on the blocked page; a trial shop sees the Dashboard |
| `apps/web/tests/billing/layouts/trial-banner.layout.test.ts` | Create | FR-10, FR-12, AC-23, AC-24, AC-25, AC-29 | Banner across shell pages |
| `apps/web/tests/identity/pages/landing.page.test.ts` | Modify | FR-01, AC-01, AC-29 | Price assertions |
| `apps/web/tests/identity/pages/legal-document.page.test.ts` | Modify | FR-01, AC-02 | Terms assertions |

#### Documentation and design

| Path | Change | Serves | Purpose |
| --- | --- | --- | --- |
| `documentation/prds/billing.md` | Modify | FR-04, FR-06, FR-11, AC-08, AC-32 | PRQ-05 `Blocked` meaning (Q21); the Dashboard is blocked like the other modules (Q38) |
| `documentation/prds/analytics.md` | Modify | FR-06, FR-11, AC-32 | Dashboard access follows Billing access (Q38) |
| `documentation/prds/identity.md` | Modify | FR-03, AC-05 | Registration creates no Billing record (Q20) |
| `documentation/infrastructure.md` | Modify | FR-04, AC-10 | Add the hash secret to the Coolify app-secret list, with its pre-merge and pre-release requirement and the no-rotation rule |
| `documentation/github-flow.md` | Modify | FR-04, AC-10 | A required server secret exists in Coolify before the PR merges into `main` |
| `documentation/features/billing/scoops-completo-trial-access/spec.md` | Create | FR-01, AC-01 | This Contract |

### Cross-layer flow and decisions

```text
Confirm onboarding (Identity tx) ── outbox: identity/establishment.activated {…, activatedAt, firstManagerEmail}
      └─ NOTIFY → InngestBroker → StartTrialJob (Billing) → StartTrialUseCase (Billing tx)
             → billing_trial_eligibilities + billing_subscriptions (+ billing/trial.started), dates from `activatedAt`
Request to an MRP, PDV or analytics route → AuthenticationGuard → ProfilesGuard → BillingAccessGuard
      → GetBillingAccessUseCase(now) → full ? handler : 402 PaymentRequiredError
Web route beforeLoad → requireModuleAccessMiddleware → /blocked-module;   axios 402 → /blocked-module
```

| Decision | Chosen approach | Alternative | Reason and accepted trade-off |
| --- | --- | --- | --- |
| Trial start across modules | Outbox event and Billing Inngest job (Q1) | In-transaction handler; Identity port with a shared-provision adapter | Uses the existing messaging foundation. It accepts a short no-subscription window, covered by `pending` (Q29). |
| Failure policy | Retries, terminal telemetry and replay; no compensation (Q28) | A compensating job for every job | The trial has no business rejection to undo, and undoing onboarding would harm the customer. |
| Expiry | Computed when read (Q3) | A scheduled expiry job | Exact and job-free. The stored status stays `trial` until #85 or #86 writes a transition. |
| Gate location | Global Billing guard plus a shared route decorator | Per-module guards importing Billing | Respects the server module boundaries: the gate adds only a `shared` import to MRP, PDV and Analytics. |
| Database contract | Full `BillingDatabase` with typed unavailable repositories (Q23, Q32) | A narrow trial contract | The user chose the full contract. The gap is explicit and #85 replaces it. |

## 4. Verification Contract

| Acceptance | Checker and permitted boundary | Expected assertion | Evidence target |
| --- | --- | --- | --- |
| AC-01 | `tests/identity/pages/landing.page.test.ts` (Playwright) | Price card and FAQ text R$ 99,90, the no-fees line, no "Fiscal" or "79,90" | evaluation.md |
| AC-02 | `tests/identity/pages/legal-document.page.test.ts` | Section 3 and the version line | evaluation.md |
| AC-03 | `get-current-subscription.controller.test.ts`; `subscription.page.test.ts` | `monthlyPrice: 99.9`; "R$ 99,90" rendered | evaluation.md |
| AC-04 | MV-04 | Same dimensions, caption present, no Fiscal element | evaluation.md |
| AC-05 | `confirm-ice-cream-shop-onboarding-use-case.test.ts`; `start-trial-use-case.test.ts`; `start-trial-job.test.ts` (real database, Inngest fixture) | One event with `firstManagerEmail`; trial row starting at the event's `activatedAt` and lasting 14×24 h; eligibility; `billing/trial.started` | evaluation.md |
| AC-06 | `start-trial-use-case.test.ts`; `start-trial-job.test.ts` | A redelivered event writes nothing new and succeeds | evaluation.md |
| AC-07 | `confirm-ice-cream-shop-onboarding-use-case.test.ts` | Already-confirmed path adds no event | evaluation.md |
| AC-08 | `start-trial-use-case.test.ts`; `start-trial-job.test.ts`; MV-02 | Mixed-case email gives a `blocked` subscription with no trial dates | evaluation.md |
| AC-09 | `start-trial-use-case.test.ts` | An existing hash from an earlier shop blocks a new shop | evaluation.md |
| AC-10 | `start-trial-job.test.ts` (real provider, CI secret) | The stored `email_hash` equals a known HMAC-SHA-256 vector for the normalized email and differs from its bare SHA-256; no plaintext email in the row | evaluation.md |
| AC-11 | `get-billing-access-use-case.test.ts`; `get-subscription-summary-use-case.test.ts` | Every row of the FR-05 table, with explicit cases 1 ms before, exactly at and 1 ms after `trialEndsAt` (the comparison lives in `BillingAccessStrategy`, which mutation testing does not cover) | evaluation.md |
| AC-12–AC-15 | The owning controllers' test files named in AC-12, with `list-products.controller.test.ts` and `list-orders.controller.test.ts` for the pending, expired and open-session cases (MRP and PDV fixtures with `BillingModule`); Billing controller tests for exempt routes | 402 for MRP and PDV in blocked, pending and expired states; open session after a clock change; exempt routes not 402 | evaluation.md |
| AC-32 | `get-sales-analytics.controller.test.ts` (both dashboard routes over HTTP through `AnalyticsModuleFixture` with `BillingModule`); Playwright `dashboard.page.test.ts` and `blocked-module.page.test.ts`; MV-03 | 402 on both analytics routes for blocked, pending and expired shops and 200 in trial; `/dashboard` lands on `/blocked-module?module=analytics`; the Operator redirect still comes first | evaluation.md |
| AC-16 | `search-global-use-case.test.ts`; `search-global.controller.test.ts` | Empty operational groups when blocked; users and pages kept | evaluation.md |
| AC-17, AC-18 | `get-billing-access.controller.test.ts`; `get-current-subscription.controller.test.ts` | Own-shop payloads only; Operator 403 and anonymous 401 on `/current`; no price on `/access` | evaluation.md |
| AC-19–AC-24, AC-26–AC-28 | Playwright with a fixed clock and `billingFixture` mocks: `tests/billing/pages/subscription.page.test.ts`, `tests/billing/pages/blocked-module.page.test.ts`, `tests/billing/layouts/trial-banner.layout.test.ts`. Vitest: the new widget and hook tests, `app-layout.test.tsx`, `require-module-access-middleware.test.ts` and `resolve-billing-access-controller.test.ts` | The states, copy, navigation, polling and redirects described | evaluation.md |
| AC-25, AC-29 | Playwright at 1440 px and 320 px; MV-01–MV-03 | No horizontal overflow, banner in flow, visible focus | evaluation.md |
| AC-30 | MV-01–MV-03 after `pnpm --filter server db:seed` | Seeded trial with 4 days left; seeded blocked shop | evaluation.md |
| AC-31 | `start-trial-use-case.test.ts`; `start-trial-job.test.ts` | Use-case test: the dates equal `request.startedAt` and `+14×24 h`, with no clock involved. Job test: a run 3 h after `activatedAt` and a redelivery keep `trialStartedAt` equal to `activatedAt`, and an event 15 days old stores a `trialEndsAt` in the past (access evaluation is AC-11) | evaluation.md |

**Mutation checks:**
- Run `pnpm --filter @scoops/core test:mutation --files src/billing/use-cases/start-trial-use-case.ts src/billing/use-cases/get-billing-access-use-case.ts src/billing/use-cases/get-subscription-summary-use-case.ts src/identity/use-cases/confirm-ice-cream-shop-onboarding-use-case.ts src/identity/use-cases/search-global-use-case.ts` (space-separated paths).
- **Pass conditions:**
  - no surviving mutant on email normalization, on the existing-subscription return or on the ineligible-to-`blocked` branch of `StartTrialUseCase`, nor on the start and end dates it derives from `startedAt`;
  - Identity files meet the 70 % CI rule and do not drop below their baseline;
  - Billing thresholds are suspended in CI, but every surviving Billing mutant is either killed or recorded as equivalent, with a reason, in `FND-*`.

**Commands:**

| Command | Purpose and prerequisites |
| --- | --- |
| `pnpm --filter @scoops/core test` | Core unit tests for the changed use cases |
| `pnpm --filter @scoops/core test:mutation --files …` | Targeted mutation run above |
| `pnpm --filter server test:controllers` | Billing, MRP, PDV, Analytics and search controller tests. Needs the test PostgreSQL from Tooling. |
| `pnpm --filter server test:jobs` | `StartTrialJob` with the Inngest fixture |
| `pnpm --filter server db:migration:generate --name trial_eligibilities` | Generates migration `0032_trial_eligibilities` |
| `pnpm --filter web generate-routes` | Regenerates `routeTree.gen.ts` |
| `pnpm --filter web test -- src/ui/billing src/middlewares/tests/require-module-access-middleware.test.ts src/rest/controllers/billing src/ui/shared/widgets/layouts/app-layout` | Changed Vitest widget, hook, middleware and controller tests |
| `pnpm --filter web test:integration -- tests/billing tests/analytics/pages/dashboard.page.test.ts tests/identity/pages/landing.page.test.ts tests/identity/pages/legal-document.page.test.ts` | Changed Playwright suites only; the full suite runs in CI |
| `pnpm check:types`, `pnpm check:lint`, `pnpm check:architecture` | Type, lint and dependency-cruiser boundaries |
| `pnpm check:test-integrity`, `pnpm check:spec-implementation` | Test integrity and Path map parity |

### MV-01 — Seeded Manager in trial

- **Acceptance:** AC-19, AC-24, AC-25, AC-29, AC-30.
- **Prerequisites:** `pnpm --filter server db:seed`; server and web running; sign in as
  `manager.seed@scoops.com` / `12345678`.
- **Viewport and frame:** 1440 × 900 against `Trial ending / Desktop`; 320 × 800 and 390 × 844
  against `Trial ending / Mobile`.

1. Open `/dashboard`. The banner shows "4 dias" and the textual date.
2. Press Tab to `Assinar agora` and press Enter. The browser lands on `/subscription`.
3. Check the trial view. Activate `Assinar agora` and read the announced message.
4. Repeat at 320 px.

**Expected proof:** no horizontal scroll, visible focus, no console errors or failed requests.
**Capture:** fresh Playwright CLI screenshots under `apps/web/.playwright-cli/screenshots/`, compared with the frames.
**Cleanup:** stop processes.

### MV-02 — Email already used

- **Acceptance:** AC-08, AC-21.
- **Prerequisites:** seed; Inngest dev server.

1. Register and confirm a new shop with ` MANAGER.SEED@scoops.com `, or another email that has an
   eligibility hash.
2. Open `/subscription` after the job runs.

**Expected proof:** `Bloqueada` and the email-used sentence. The database holds one `blocked`
subscription with no trial dates.
**Capture:** compared with `Subscription / Blocked / Desktop`, allowing the approved copy
variants (the email-used title, and the Q38–Q40 sentence and caption).
**Cleanup:** reseed.

### MV-03 — Seeded blocked shop

- **Acceptance:** AC-26, AC-28, AC-29, AC-30, AC-32.
- **Prerequisites:** seed; sign in as `manager.blocked@scoops.com`, then as
  `operator.blocked@scoops.com`.
- **Viewport and frame:** desktop and 320 px against `Blocked module / Manager` and
  `/ Operator`.

1. As the Manager, open `/products` and press Tab through `Ver assinatura` and
   `Minha conta`.
2. As the Operator, open `/orders`.
3. Call `GET /products` from the browser session.
4. As the Manager, open `/dashboard`, then call `GET /analytics/sales` from the browser session.

**Expected proof:**
- `/blocked-module?module=mrp&returnTo=%2Fproducts`, and the Operator view has no price or
  Assinatura link.
- The direct call returns 402.
- `/dashboard` lands on `/blocked-module?module=analytics&returnTo=%2Fdashboard`, titled "Dashboard está bloqueado", and the analytics call returns 402.
- `/account` and `/subscription` still load.

**Capture:** screenshots compared with the frames.
**Cleanup:** sign out.

### MV-04 — Landing screenshots

- **Acceptance:** AC-04.
- **Prerequisites:** seeded app; the new PNGs.

1. Compare each PNG's pixel dimensions with the previous file.
2. Place each image side by side with a live capture of the source screen.

**Expected proof:** equal dimensions, illustrative seeded data, no Fiscal elements, caption
still rendered on the landing page.
**Capture:** side-by-side images under `apps/web/.playwright-cli/screenshots/`.
**Cleanup:** none.

## 5. Documentation alignment and revision history

| Authority | Applies to | Alignment |
| --- | --- | --- |
| `documentation/prds/billing.md` PRQ-01, 02, 05, 15, 17; Journeys A and C | Product behavior | Confirmed. PRQ-05 `Blocked` meaning amended (Q21, approved). PRQ-02 Start is met by starting at the confirmation instant (Q34). Existing shops get no trial (Q33), which the PRD does not address. Revision 3 (Q38): the Dashboard exception is removed from PRQ-05 (state table, Authorization, Scope blocked, Sessions, Action blocked) and from Journeys C and K, with the user's approval. |
| `documentation/prds/analytics.md` PRQ-01 Capabilities | Dashboard authorization | Approved change (Q38): the Dashboard follows Billing access, and its requests answer 402 for a blocked or pending shop. |
| `documentation/prds/identity.md` PRQ-01 expiration bullet and Journey A step 4 | Registration creates no Billing record | Approved correction (Q20) |
| `documentation/architecture.md` (outbox, Inngest jobs, idempotency at line 425, module boundaries) | Messaging and boundaries | Confirmed; no change |
| `documentation/rules/core-package-rules.md`, `use-case-testing-rules.md` | Core contracts and tests (`vitest-mock-extended`, Q31) | Confirmed |
| `documentation/rules/validation-package-rules.md` | Event, response and environment schemas | Confirmed |
| `documentation/rules/rest-layer-rules.md`, `controllers-testing-rules.md` | Routes, guard, decorators, `.rest`, controller tests | Confirmed |
| `documentation/rules/database-layer-rules.md` | Model, repository, migration, seeder | Confirmed except for its sentence that staging deployment runs the seed, which disagrees with `server-app-cd.yml`. A separate follow-up task corrects it, so it stays out of this Spec. |
| `documentation/rules/messaging-layer-rules.md`, `jobs-testing-rules.md` | `StartTrialJob` | Confirmed |
| `documentation/rules/provision-layer-rules.md` | HMAC provider, global-search adapter | Confirmed |
| `documentation/rules/ui-layer-rules.md`, `web-app-routing-rules.md`, `widget-testing-rules.md` | Pages, banner, middleware, routes, Playwright | Confirmed |
| `documentation/rules/code-conventions-rules.md` | All source | Confirmed |
| `documentation/infrastructure.md` | Coolify app secrets | Updated with `SCOOPS_BILLING_TRIAL_EMAIL_HASH_SECRET` |
| `test-integrity.config.mjs`, `.dependency-cruiser.mjs` | Test ownership and import boundaries | Confirmed; the dependency-cruiser allowances are listed under Provision and REST |
| `documentation/rules/doop-rules.md`, `documentation/design.md` | Frames and tokens | Confirmed. Frames corrected and drawn through `/design` (Q15–Q17, Q30); the independent Design Reviewer closed with no P0 or P1 finding after two rounds. |

| Revision | Date | Material change and reason |
| --- | --- | --- |
| 1 | 2026-12-04 | Initial Contract from issue #84 and decisions Q1–Q32 |
| 2 | 2026-12-06 | Q33: shops registered before this release are not backfilled, and the exclusion becomes a release condition because the deploy pipeline has no seed step and the seed refuses production. Q34: the trial dates start at the confirmation instant (`StartTrialRequest.startedAt`, `AC-31`). Q37: the extra `Assinar agora` on Subscription in the trial-ending state is an approved design deviation. Q35 and Q36 were withdrawn. This answers Evaluation findings FND-25, FND-02 and FND-16. |
| 3 | 2026-12-06 | Q38–Q41: the Dashboard is blocked like MRP and PDV. The Billing and Analytics PRDs drop their Dashboard exception first. Both analytics routes answer 402 (`AC-32`), `/dashboard` lands on `/blocked-module?module=analytics`, `Minha conta` replaces `Ir para o Dashboard` as the Manager action, and the frames keep their old copy as an approved deviation. FR-06, FR-11, AC-14, AC-26, AC-28, AC-30 and MV-03 are updated. |
