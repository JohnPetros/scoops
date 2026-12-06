---
title: Scoops Completo trial and access control — plan
spec: ./spec.md
spec_revision: 3
evaluation: ./evaluation.md
status: in_progress
updated_at: 2026-12-06
---

# Plan — Scoops Completo trial and access control

<!-- Created by plan-spec from the Spec's Path map. Keep headings and the first cells of
each row exactly as below: pnpm check:spec-implementation reads Tasks by position (Task,
Outcome, Builder, Depends on, Status, Notes) and Progress rows by position (Path, Change,
Task, FR/AC, Status, Notes). Statuses: pending, in_progress, completed. Builder: Direct,
unassigned or a kebab-case <responsibility>-builder name. -->

## Tasks

| Task | Outcome | Builder | Depends on | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| T1 | Core: Billing contracts, access strategy, use cases, activation event, search access port, 402 error and their tests | Direct | none | completed | Revision 2 (Q34) change delivered. Builder reassigned to Direct: the change is small and its original builder session ended |
| T2 | Validation: Billing event, response, route search and server environment schemas | Direct | T1 | completed | Review cycle 1: FND-37 (compose `emailSchema`) |
| T3 | Server Billing module: persistence and migration, trial start job, access endpoints, gate mechanism, secret wiring and seed | Direct | T1, T2 | completed | Revision 2 (Q34) change delivered. Builder reassigned to Direct: the change is small and its original builder session ended |
| T4 | Server enforcement: gate on MRP and PDV, global search filtering, module fixtures and controller tests | Direct | T1, T3 | completed | Review cycle 1: FND-34 (402 tests move to the owning controllers' test files) |
| T5 | Web access layer: Billing REST service, route gating, 402 redirect and Playwright billing fixture | Direct | T1, T2 | completed | Revision 3 (Q38–Q41) delivered directly and checked; the original builder session ended |
| T6 | Web pages: Subscription and Blocked module with their routes, widget tests and Playwright suites | Direct | T1, T2, T5 | completed | Review cycle 1: FND-35 (level `none` on the blocked page) |
| T7 | Web trial banner and app layout slot with widget tests and layout suite | web-trial-banner-builder | T1, T5 | completed | none |
| T8 | Landing offer and Terms of Use at the new price, with their Playwright tests | web-landing-offer-builder | none | completed | none |
| T9 | Authority documents: PRD corrections, infrastructure secret list and Spec | Direct | none | completed | Review cycle 1: FND-39 (secret prerequisite and rotation rule) |
| T10 | Landing order screenshots captured from the integrated seeded app | Direct | T3, T4, T6, T7 | completed | none |

## Progress

### packages/core

| Path | Change | Task | FR/AC | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| `packages/core/src/billing/domain/structures/billing-plan.ts` | Modify | T1 | FR-01, AC-03 | completed | none |
| `packages/core/src/billing/domain/structures/billing-access.ts` | Modify | T1 | FR-05, FR-08, AC-11, AC-17 | completed | none |
| `packages/core/src/billing/domain/structures/billing-access-status.ts` | Create | T1 | FR-05, AC-11, AC-15 | completed | none |
| `packages/core/src/billing/domain/structures/subscription-summary.ts` | Create | T1 | FR-08, FR-09, AC-18, AC-21 | completed | none |
| `packages/core/src/billing/domain/structures/start-trial-request.ts` | Modify | T1 | FR-03, FR-04, AC-05, AC-08, AC-31 | completed | Revision 2 (Q34) change delivered and checked |
| `packages/core/src/billing/domain/structures/index.ts` | Modify | T1 | FR-05, FR-08, AC-11 | completed | none |
| `packages/core/src/billing/domain/entities/fakers/subscription-faker.ts` | Create | T1 | FR-05, AC-11, AC-12 | completed | none |
| `packages/core/src/billing/domain/entities/fakers/index.ts` | Create | T1 | FR-05, AC-11 | completed | none |
| `packages/core/src/billing/domain/strategies/billing-access-strategy.ts` | Create | T1 | FR-05, FR-07, AC-11, AC-16 | completed | none |
| `packages/core/src/billing/domain/strategies/index.ts` | Create | T1 | FR-05, AC-11 | completed | none |
| `packages/core/package.json` | Modify | T1 | FR-05, AC-11, AC-12 | completed | none |
| `packages/core/src/billing/interfaces/trial-email-hash-provider.ts` | Create | T1 | FR-04, AC-10 | completed | none |
| `packages/core/src/billing/interfaces/billing-service.ts` | Create | T1 | FR-08, FR-09, AC-19 | completed | none |
| `packages/core/src/billing/interfaces/trial-eligibilities-repository.ts` | Modify | T1 | FR-13, AC-30 | completed | none |
| `packages/core/src/billing/interfaces/index.ts` | Modify | T1 | FR-04, FR-08, AC-10 | completed | none |
| `packages/core/src/billing/use-cases/start-trial-use-case.ts` | Modify | T1 | FR-03, FR-04, AC-05, AC-06, AC-08, AC-09, AC-31 | completed | Revision 2 (Q34) change delivered and checked |
| `packages/core/src/billing/use-cases/get-billing-access-use-case.ts` | Modify | T1 | FR-05, AC-11, AC-13, AC-15 | completed | none |
| `packages/core/src/billing/use-cases/get-subscription-summary-use-case.ts` | Create | T1 | FR-08, FR-09, AC-03, AC-18, AC-21 | completed | none |
| `packages/core/src/billing/use-cases/index.ts` | Modify | T1 | FR-08, AC-18 | completed | none |
| `packages/core/src/billing/use-cases/tests/start-trial-use-case.test.ts` | Create | T1 | FR-03, FR-04, AC-05, AC-06, AC-08, AC-09, AC-31 | completed | Revision 2 (Q34) change delivered and checked |
| `packages/core/src/billing/use-cases/tests/get-billing-access-use-case.test.ts` | Create | T1 | FR-05, AC-11 | completed | none |
| `packages/core/src/billing/use-cases/tests/get-subscription-summary-use-case.test.ts` | Create | T1 | FR-08, FR-09, AC-18, AC-21 | completed | none |
| `packages/core/src/shared/domain/errors/payment-required-error.ts` | Create | T1 | FR-06, AC-12 | completed | none |
| `packages/core/src/shared/domain/errors/index.ts` | Modify | T1 | FR-06, AC-12 | completed | none |
| `packages/core/src/shared/responses/rest-response.ts` | Modify | T1 | FR-11, AC-27 | completed | none |
| `packages/core/src/identity/domain/events/establishment-activated-event.ts` | Modify | T1 | FR-03, AC-05, AC-31 | completed | Revision 2 (Q34) change delivered and checked |
| `packages/core/src/identity/use-cases/confirm-ice-cream-shop-onboarding-use-case.ts` | Modify | T1 | FR-03, AC-05, AC-07 | completed | none |
| `packages/core/src/identity/use-cases/tests/confirm-ice-cream-shop-onboarding-use-case.test.ts` | Modify | T1 | FR-03, AC-05, AC-07 | completed | none |
| `packages/core/src/identity/interfaces/billing-access-provider.ts` | Create | T1 | FR-07, AC-16 | completed | none |
| `packages/core/src/identity/interfaces/index.ts` | Modify | T1 | FR-07, AC-16 | completed | none |
| `packages/core/src/identity/use-cases/search-global-use-case.ts` | Modify | T1 | FR-07, AC-16 | completed | none |
| `packages/core/src/identity/use-cases/tests/search-global-use-case.test.ts` | Modify | T1 | FR-07, AC-16 | completed | none |

### packages/validation

| Path | Change | Task | FR/AC | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| `packages/validation/src/billing/establishment-activated-event-schema.ts` | Create | T2 | FR-03, AC-05 | completed | Review cycle 1: FND-37 |
| `packages/validation/src/billing/billing-access-response-schema.ts` | Create | T2 | FR-08, AC-17 | completed | none |
| `packages/validation/src/billing/subscription-summary-response-schema.ts` | Create | T2 | FR-08, FR-09, AC-18 | completed | none |
| `packages/validation/src/web/blocked-module-search-schema.ts` | Create | T2 | FR-11, AC-26, AC-27, AC-32 | completed | Revision 3 (Q38): reopened for the Dashboard block |
| `packages/validation/src/environment/server-env-schema.ts` | Modify | T2 | FR-04, AC-10 | completed | none |
| `packages/validation/src/index.ts` | Modify | T2 | FR-03, FR-08, FR-11, AC-05, AC-26 | completed | none |

### apps/server

| Path | Change | Task | FR/AC | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| `apps/server/.env.example` | Modify | T3 | FR-04, AC-10 | completed | none |
| `apps/server/rest-client/billing/subscriptions.rest` | Create | T3 | FR-08, AC-17, AC-18 | completed | none |
| `apps/server/src/app.module.ts` | Modify | T3 | FR-03, AC-05 | completed | none |
| `apps/server/src/billing/billing.module.ts` | Modify | T3 | FR-06, FR-08, AC-12, AC-17 | completed | none |
| `apps/server/src/billing/constants/billing-providers.ts` | Modify | T3 | FR-04, AC-10 | completed | none |
| `apps/server/src/billing/decorators/subscriptions-controller.ts` | Create | T3 | FR-08, AC-17 | completed | none |
| `apps/server/src/billing/decorators/index.ts` | Create | T3 | FR-08, AC-17 | completed | none |
| `apps/server/src/billing/rest/controllers/get-billing-access.controller.ts` | Create | T3 | FR-08, AC-17 | completed | none |
| `apps/server/src/billing/rest/controllers/get-current-subscription.controller.ts` | Create | T3 | FR-08, AC-03, AC-18 | completed | none |
| `apps/server/src/billing/rest/controllers/index.ts` | Create | T3 | FR-08, AC-17 | completed | none |
| `apps/server/src/billing/rest/controllers/tests/get-billing-access.controller.test.ts` | Create | T3 | FR-08, AC-17 | completed | none |
| `apps/server/src/billing/rest/controllers/tests/get-current-subscription.controller.test.ts` | Create | T3 | FR-08, AC-03, AC-18 | completed | none |
| `apps/server/src/billing/rest/dtos/billing-access-response.dto.ts` | Create | T3 | FR-08, AC-17 | completed | none |
| `apps/server/src/billing/rest/dtos/subscription-summary-response.dto.ts` | Create | T3 | FR-08, AC-18 | completed | none |
| `apps/server/src/billing/rest/dtos/index.ts` | Create | T3 | FR-08, AC-17 | completed | none |
| `apps/server/src/billing/rest/guards/billing-access.guard.ts` | Create | T3 | FR-06, AC-12, AC-13, AC-14, AC-15 | completed | none |
| `apps/server/src/billing/fixtures/billing-module-fixture.ts` | Create | T3 | FR-06, FR-08, AC-12, AC-17 | completed | none |
| `apps/server/src/billing/database/billing-database.module.ts` | Modify | T3 | FR-03, AC-05 | completed | none |
| `apps/server/src/billing/database/billing-seeder.ts` | Modify | T3 | FR-13, AC-30 | completed | none |
| `apps/server/src/billing/database/drizzle/drizzle-billing-database.ts` | Create | T3 | FR-03, AC-05, AC-06 | completed | none |
| `apps/server/src/billing/database/drizzle/index.ts` | Create | T3 | FR-03, AC-05 | completed | none |
| `apps/server/src/billing/database/drizzle/repositories/drizzle-trial-eligibilities-repository.ts` | Create | T3 | FR-04, AC-08, AC-10 | completed | none |
| `apps/server/src/billing/database/drizzle/repositories/unavailable-billing-repositories.ts` | Create | T3 | FR-03, AC-05 | completed | none |
| `apps/server/src/billing/database/drizzle/repositories/index.ts` | Modify | T3 | FR-04, AC-08 | completed | none |
| `apps/server/src/billing/database/drizzle/models/trial-eligibility-model.ts` | Create | T3 | FR-04, AC-10 | completed | none |
| `apps/server/src/billing/database/drizzle/models/index.ts` | Modify | T3 | FR-04, AC-10 | completed | none |
| `apps/server/src/billing/database/drizzle/mappers/drizzle-trial-eligibility-mapper.ts` | Create | T3 | FR-04, AC-08 | completed | none |
| `apps/server/src/billing/database/drizzle/mappers/index.ts` | Modify | T3 | FR-04, AC-08 | completed | none |
| `apps/server/src/billing/database/drizzle/types/entities/drizzle-trial-eligibility.ts` | Create | T3 | FR-04, AC-08 | completed | none |
| `apps/server/src/billing/database/drizzle/types/entities/index.ts` | Modify | T3 | FR-04, AC-08 | completed | none |
| `apps/server/src/shared/database/drizzle/migrations/0032_trial_eligibilities.sql` | Generate | T3 | FR-04, AC-10 | completed | none |
| `apps/server/src/shared/database/drizzle/migrations/meta/0032_snapshot.json` | Generate | T3 | FR-04, AC-10 | completed | none |
| `apps/server/src/shared/database/drizzle/migrations/meta/_journal.json` | Generate | T3 | FR-04, AC-10 | completed | none |
| `apps/server/src/billing/messaging/billing-messaging.module.ts` | Create | T3 | FR-03, AC-05 | completed | none |
| `apps/server/src/billing/messaging/inngest/jobs/start-trial-job.ts` | Create | T3 | FR-03, FR-04, AC-05, AC-06, AC-08, AC-31 | completed | Revision 2 (Q34) change delivered and checked |
| `apps/server/src/billing/messaging/inngest/jobs/index.ts` | Create | T3 | FR-03, AC-05 | completed | none |
| `apps/server/src/billing/messaging/inngest/jobs/tests/start-trial-job.test.ts` | Create | T3 | FR-03, FR-04, AC-05, AC-06, AC-08, AC-10, AC-31 | completed | Revision 2 (Q34) change delivered and checked |
| `apps/server/src/billing/provision/billing-provision.module.ts` | Create | T3 | FR-04, AC-10 | completed | none |
| `apps/server/src/billing/provision/hmac-trial-email-hash-provider.ts` | Create | T3 | FR-04, AC-10 | completed | none |
| `apps/server/src/shared/rest/decorators/requires-billing-access.ts` | Create | T3 | FR-06, AC-12 | completed | none |
| `apps/server/src/shared/rest/decorators/index.ts` | Modify | T3 | FR-06, AC-12 | completed | none |
| `apps/server/src/shared/rest/filters/global-error-handler.ts` | Modify | T3 | FR-06, AC-12 | completed | none |
| `apps/server/src/mrp/decorators/mrp-controller.ts` | Modify | T4 | FR-06, AC-12 | completed | none |
| `apps/server/src/mrp/decorators/accompaniment-types-controller.ts` | Modify | T4 | FR-06, AC-12 | completed | none |
| `apps/server/src/pdv/decorators/orders-controller.ts` | Modify | T4 | FR-06, AC-12 | completed | none |
| `apps/server/src/pdv/decorators/discounts-controller.ts` | Modify | T4 | FR-06, AC-12 | completed | none |
| `apps/server/src/pdv/decorators/sales-channels-controller.ts` | Modify | T4 | FR-06, AC-12 | completed | none |
| `apps/server/src/mrp/fixtures/mrp-module-fixture.ts` | Modify | T4 | FR-06, AC-12 | completed | none |
| `apps/server/src/mrp/rest/controllers/tests/list-products.controller.test.ts` | Modify | T4 | FR-06, AC-12, AC-13, AC-15 | completed | Review cycle 1: FND-34 |
| `apps/server/src/mrp/rest/controllers/tests/mrp-controller-test-helpers.ts` | Modify | T4 | FR-06, AC-12 | completed | Review cycle 1: FND-34 |
| `apps/server/src/mrp/rest/controllers/tests/list-accompaniment-types.controller.test.ts` | Modify | T4 | FR-06, AC-12 | completed | Review cycle 1: FND-34 |
| `apps/server/src/mrp/rest/controllers/tests/create-accompaniment-type.controller.test.ts` | Modify | T4 | FR-06, AC-12 | completed | Review cycle 1: FND-34 |
| `apps/server/src/mrp/rest/controllers/tests/remove-product.controller.test.ts` | Modify | T4 | FR-06, AC-12 | completed | Review cycle 1: FND-34 |
| `apps/server/src/pdv/fixtures/pdv-module-fixture.ts` | Modify | T4 | FR-06, AC-12 | completed | none |
| `apps/server/src/pdv/rest/controllers/tests/list-orders.controller.test.ts` | Modify | T4 | FR-06, AC-12, AC-15 | completed | Review cycle 1: FND-34 |
| `apps/server/src/pdv/rest/controllers/tests/pdv-controller-test-helpers.ts` | Create | T4 | FR-06, AC-12 | completed | Review cycle 1: FND-34 |
| `apps/server/src/pdv/rest/controllers/tests/list-sales-channels.controller.test.ts` | Modify | T4 | FR-06, AC-12 | completed | Review cycle 1: FND-34 |
| `apps/server/src/pdv/rest/controllers/tests/create-sales-channel.controller.test.ts` | Modify | T4 | FR-06, AC-12 | completed | Review cycle 1: FND-34 |
| `apps/server/src/pdv/rest/controllers/tests/delete-sales-channel.controller.test.ts` | Modify | T4 | FR-06, AC-12 | completed | Review cycle 1: FND-34 |
| `apps/server/src/pdv/rest/controllers/tests/list-combos.controller.test.ts` | Modify | T4 | FR-06, AC-12 | completed | Review cycle 1: FND-34 |
| `apps/server/src/analytics/fixtures/analytics-module-fixture.ts` | Modify | T4 | FR-06, AC-32 | completed | none |
| `apps/server/src/analytics/rest/controllers/tests/get-sales-analytics.controller.test.ts` | Modify | T4 | FR-06, AC-32 | completed | Revision 3 (Q38): reopened for the Dashboard block |
| `apps/server/src/analytics/decorators/analytics-controller.ts` | Modify | T4 | FR-06, AC-32 | completed | Revision 3 (Q38): Dashboard block delivered and checked |
| `apps/server/src/shared/provision/global-search/billing-global-search-provider.ts` | Create | T4 | FR-07, AC-16 | completed | none |
| `apps/server/src/shared/provision/global-search/global-search-provision.module.ts` | Modify | T4 | FR-07, AC-16 | completed | none |
| `apps/server/src/identity/constants/identity-providers.ts` | Modify | T4 | FR-07, AC-16 | completed | none |
| `apps/server/src/identity/rest/controllers/search-global.controller.ts` | Modify | T4 | FR-07, AC-16 | completed | none |
| `apps/server/src/identity/rest/controllers/tests/search-global.controller.test.ts` | Modify | T4 | FR-07, AC-16 | completed | none |
| `apps/server/src/shared/database/seed.ts` | Modify | T3 | FR-13, AC-30 | completed | none |
| `.dependency-cruiser.mjs` | Modify | T3 | FR-06, FR-07, FR-08, AC-12, AC-16, AC-18 | completed | none |
| `.github/workflows/server-app-ci.yml` | Modify | T3 | FR-04, AC-10 | completed | none |

### apps/web

| Path | Change | Task | FR/AC | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| `apps/web/src/constants/routes.ts` | Modify | T5 | FR-11, AC-26, AC-27, AC-32 | completed | Revision 3 (Q38): reopened for the Dashboard block |
| `apps/web/src/routes/_authenticated/dashboard/index.tsx` | Modify | T5 | FR-11, AC-32 | completed | Revision 3 (Q38): Dashboard block delivered and checked |
| `apps/web/src/routes/_authenticated/blocked-module/index.tsx` | Create | T6 | FR-11, AC-26, AC-27, AC-28 | completed | none |
| `apps/web/src/routes/_authenticated/subscription/index.tsx` | Modify | T6 | FR-09, AC-19, AC-23 | completed | none |
| `apps/web/src/routes/_authenticated/products/index.tsx` | Modify | T5 | FR-11, AC-26 | completed | none |
| `apps/web/src/routes/_authenticated/products/new.tsx` | Modify | T5 | FR-11, AC-26 | completed | none |
| `apps/web/src/routes/_authenticated/products/$productId/route.tsx` | Modify | T5 | FR-11, AC-26 | completed | none |
| `apps/web/src/routes/_authenticated/accompaniment-types/index.tsx` | Modify | T5 | FR-11, AC-26 | completed | none |
| `apps/web/src/routes/_authenticated/sales/new.tsx` | Modify | T5 | FR-11, AC-26 | completed | none |
| `apps/web/src/routes/_authenticated/orders/index.tsx` | Modify | T5 | FR-11, AC-26 | completed | none |
| `apps/web/src/routes/_authenticated/orders/$orderId.tsx` | Modify | T5 | FR-11, AC-26 | completed | none |
| `apps/web/src/routes/_authenticated/sales-channels/index.tsx` | Modify | T5 | FR-11, AC-26 | completed | none |
| `apps/web/src/routes/_authenticated/discounts/index.tsx` | Modify | T5 | FR-11, AC-26 | completed | none |
| `apps/web/src/routes/_authenticated/discounts/new.tsx` | Modify | T5 | FR-11, AC-26 | completed | none |
| `apps/web/src/routes/_authenticated/discounts/$discountId.tsx` | Modify | T5 | FR-11, AC-26 | completed | none |
| `apps/web/src/routeTree.gen.ts` | Generate | T6 | FR-11, AC-26 | completed | none |
| `apps/web/src/middlewares/require-module-access-middleware.ts` | Create | T5 | FR-11, AC-26 | completed | none |
| `apps/web/src/middlewares/tests/require-module-access-middleware.test.ts` | Create | T5 | FR-11, AC-26, AC-32 | completed | Revision 3 (Q38): reopened for the Dashboard block |
| `apps/web/src/server/billing/resolve-billing-access.ts` | Create | T5 | FR-11, AC-26 | completed | none |
| `apps/web/src/rest/controllers/billing/resolve-billing-access-controller.ts` | Create | T5 | FR-11, AC-26 | completed | none |
| `apps/web/src/rest/controllers/billing/tests/resolve-billing-access-controller.test.ts` | Create | T5 | FR-11, AC-26 | completed | none |
| `apps/web/src/rest/controllers/billing/index.ts` | Create | T5 | FR-11, AC-26 | completed | none |
| `apps/web/src/rest/services/billing-service.ts` | Create | T5 | FR-08, FR-09, AC-19 | completed | none |
| `apps/web/src/rest/mappers/billing/billing-access-mapper.ts` | Create | T5 | FR-08, AC-17 | completed | none |
| `apps/web/src/rest/mappers/billing/subscription-summary-mapper.ts` | Create | T5 | FR-09, AC-19, AC-21 | completed | none |
| `apps/web/src/rest/mappers/billing/index.ts` | Create | T5 | FR-09, AC-19 | completed | none |
| `apps/web/src/rest/axios/axios-rest-client.ts` | Modify | T5 | FR-11, AC-27 | completed | none |
| `apps/web/src/ui/shared/contexts/rest-context/types/rest-context-value.ts` | Modify | T5 | FR-09, AC-19 | completed | none |
| `apps/web/src/ui/shared/contexts/rest-context/use-rest-context-provider.ts` | Modify | T5 | FR-09, AC-19 | completed | none |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/index.tsx` | Create | T6 | FR-09, FR-12, AC-03, AC-19, AC-20, AC-21, AC-22, AC-29 | completed | none |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/use-subscription-page.ts` | Create | T6 | FR-09, AC-20, AC-22 | completed | none |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/tests/subscription-page.test.tsx` | Create | T6 | FR-09, AC-19, AC-20, AC-21, AC-22 | completed | Revision 3 (Q39): copy assertions follow the new actions |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/tests/use-subscription-page.test.ts` | Create | T6 | FR-09, AC-20, AC-22 | completed | none |
| `apps/web/src/ui/billing/widgets/pages/blocked-module-page/index.tsx` | Create | T6 | FR-11, FR-12, AC-22, AC-28, AC-29 | completed | none |
| `apps/web/src/ui/billing/widgets/pages/blocked-module-page/use-blocked-module-page.ts` | Create | T6 | FR-11, AC-22, AC-28, AC-32 | completed | Revision 3 (Q38): reopened for the Dashboard block; review cycle 1: FND-35 |
| `apps/web/src/ui/billing/widgets/pages/blocked-module-page/tests/blocked-module-page.test.tsx` | Create | T6 | FR-11, AC-22, AC-28, AC-32 | completed | Revision 3 (Q38): reopened for the Dashboard block |
| `apps/web/src/ui/billing/widgets/pages/blocked-module-page/tests/use-blocked-module-page.test.ts` | Create | T6 | FR-11, AC-22, AC-28, AC-32 | completed | Revision 3 (Q38): reopened for the Dashboard block; review cycle 1: FND-35 |
| `apps/web/src/ui/billing/widgets/components/trial-banner/index.tsx` | Create | T7 | FR-10, FR-12, AC-23, AC-24, AC-25, AC-29 | completed | none |
| `apps/web/src/ui/billing/widgets/components/trial-banner/use-trial-banner.ts` | Create | T7 | FR-10, AC-23, AC-24 | completed | none |
| `apps/web/src/ui/billing/widgets/components/trial-banner/tests/trial-banner.test.tsx` | Create | T7 | FR-10, AC-24 | completed | none |
| `apps/web/src/ui/billing/widgets/components/trial-banner/tests/use-trial-banner.test.ts` | Create | T7 | FR-10, AC-24 | completed | none |
| `apps/web/src/ui/billing/constants/billing-copy.ts` | Create | T6 | FR-09, FR-11, AC-21, AC-28 | completed | Revision 3 (Q38): reopened for the Dashboard block |
| `apps/web/src/ui/billing/hooks/use-subscription-summary-query.ts` | Create | T6 | FR-09, FR-10, AC-19, AC-24 | completed | Path map correction: added during implementation |
| `apps/web/src/ui/billing/hooks/use-billing-access-query.ts` | Create | T6 | FR-09, FR-11, AC-22 | completed | Path map correction: added during implementation |
| `apps/web/src/ui/billing/widgets/components/billing-error-state/index.tsx` | Create | T6 | FR-09, FR-11, AC-21 | completed | Path map correction: added during implementation |
| `apps/web/src/ui/billing/widgets/components/billing-loading-state/index.tsx` | Create | T6 | FR-09, FR-11, AC-19 | completed | Path map correction: added during implementation |
| `apps/web/src/ui/billing/widgets/components/billing-page-header/index.tsx` | Create | T6 | FR-09, FR-11, AC-19 | completed | Path map correction: added during implementation |
| `apps/web/src/ui/billing/widgets/components/billing-panel-actions/index.tsx` | Create | T6 | FR-11, AC-28 | completed | Path map correction: added during implementation |
| `apps/web/src/ui/billing/widgets/components/billing-status-panel/index.tsx` | Create | T6 | FR-09, FR-11, AC-22, AC-28 | completed | Path map correction: added during implementation |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/blocked-view/index.tsx` | Create | T6 | FR-09, AC-21 | completed | Revision 3 (Q38): reopened for the Dashboard block |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/plan-card/index.tsx` | Create | T6 | FR-01, FR-09, AC-19 | completed | Path map correction: added during implementation |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/preparing-view/index.tsx` | Create | T6 | FR-09, AC-22 | completed | Revision 3 (Q38): reopened for the Dashboard block |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/subscribe-action/index.tsx` | Create | T6 | FR-09, AC-20 | completed | Path map correction: added during implementation |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/subscription-status-pill/index.tsx` | Create | T6 | FR-09, AC-19, AC-21 | completed | Path map correction: added during implementation |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/trial-progress/index.tsx` | Create | T6 | FR-09, AC-19 | completed | Path map correction: added during implementation |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/trial-view/index.tsx` | Create | T6 | FR-09, AC-19 | completed | Path map correction: added during implementation |
| `apps/web/src/ui/identity/hooks/use-establishment-settings-query.ts` | Modify | T6 | FR-09, FR-10, AC-23, AC-24 | completed | Path map correction: added during implementation |
| `apps/web/src/ui/shared/hooks/use-navigation.ts` | Modify | T6 | FR-11, AC-22 | completed | Path map correction: added during implementation |
| `apps/web/src/ui/shared/hooks/use-url-pathname.ts` | Modify | T6 | FR-11, AC-26 | completed | Path map correction: added by the visual review fix |
| `apps/web/src/ui/shared/styles/global.css` | Modify | T6 | FR-09, AC-21 | completed | Path map correction: added during implementation |
| `apps/web/src/ui/shared/widgets/components/icon/lucide-icon/icons.ts` | Modify | T6 | FR-09, FR-11, AC-19 | completed | Path map correction: added during implementation |
| `apps/web/src/ui/shared/widgets/components/icon/types/icon-name.ts` | Modify | T6 | FR-09, FR-11, AC-19 | completed | Path map correction: added during implementation |
| `apps/web/src/ui/shared/widgets/layouts/app-layout/index.tsx` | Modify | T7 | FR-10, AC-25 | completed | none |
| `apps/web/src/ui/shared/widgets/layouts/app-layout/tests/app-layout.test.tsx` | Modify | T7 | FR-10, AC-25 | completed | none |
| `apps/web/src/ui/identity/widgets/pages/landing-page/pricing-section/offer/index.tsx` | Modify | T8 | FR-01, AC-01, AC-29 | completed | none |
| `apps/web/src/ui/identity/widgets/pages/landing-page/faq-section/content.ts` | Modify | T8 | FR-01, AC-01 | completed | none |
| `apps/web/src/ui/identity/widgets/pages/legal-document-page/content/terms-of-use.ts` | Modify | T8 | FR-01, AC-02 | completed | none |
| `apps/web/public/images/landing/order-preview-desktop.png` | Modify | T10 | FR-02, AC-04 | completed | none |
| `apps/web/public/images/landing/order-preview-mobile.png` | Modify | T10 | FR-02, AC-04 | completed | none |
| `apps/web/tests/fixtures/billing-module-fixture.ts` | Create | T5 | FR-09, FR-11, AC-19, AC-26 | completed | none |
| `apps/web/tests/fixtures/identity-module-fixture.ts` | Modify | T5 | FR-11, AC-26 | completed | Path map correction: added during implementation |
| `apps/web/tests/playwright.ts` | Modify | T5 | FR-11, AC-26 | completed | none |
| `apps/web/tests/billing/pages/subscription.page.test.ts` | Modify | T6 | FR-09, AC-03, AC-19, AC-20, AC-21, AC-22, AC-23, AC-29 | completed | Revision 3 (Q39): copy assertions follow the new actions |
| `apps/web/tests/billing/pages/blocked-module.page.test.ts` | Create | T6 | FR-11, FR-12, AC-22, AC-26, AC-27, AC-28, AC-29, AC-32 | completed | Revision 3 (Q38): reopened for the Dashboard block |
| `apps/web/tests/analytics/pages/dashboard.page.test.ts` | Modify | T6 | FR-11, AC-32 | completed | Revision 3 (Q38): Dashboard block delivered and checked |
| `apps/web/tests/billing/layouts/trial-banner.layout.test.ts` | Create | T7 | FR-10, FR-12, AC-23, AC-24, AC-25, AC-29 | completed | none |
| `apps/web/tests/identity/pages/landing.page.test.ts` | Modify | T8 | FR-01, AC-01, AC-29 | completed | none |
| `apps/web/tests/identity/pages/legal-document.page.test.ts` | Modify | T8 | FR-01, AC-02 | completed | none |

### Documentation and design

| Path | Change | Task | FR/AC | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| `documentation/prds/billing.md` | Modify | T9 | FR-04, FR-06, FR-11, AC-08, AC-32 | completed | Revision 3 (Q38): Dashboard exception removed, inspected |
| `documentation/prds/analytics.md` | Modify | T9 | FR-06, FR-11, AC-32 | completed | Revision 3 (Q38): inspected |
| `documentation/prds/identity.md` | Modify | T9 | FR-03, AC-05 | completed | none |
| `documentation/infrastructure.md` | Modify | T9 | FR-04, AC-10 | completed | Review cycle 1: FND-39 |
| `documentation/github-flow.md` | Modify | T9 | FR-04, AC-10 | completed | Review cycle 1: FND-39 |
| `documentation/features/billing/scoops-completo-trial-access/spec.md` | Create | T9 | FR-01, AC-01 | completed | none |

## Criteria without a contracted path

- None
