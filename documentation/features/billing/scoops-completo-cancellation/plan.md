---
title: Scoops Completo cancellation and resumption — plan
spec: ./spec.md
spec_revision: 4
evaluation: ./evaluation.md
status: in_progress
updated_at: 2026-12-11
---

# Plan — Scoops Completo cancellation and resumption

<!-- Created by plan-spec from the Spec's Path map. Keep headings and the first cells of
each row exactly as below: pnpm check:spec-implementation reads Tasks by position (Task,
Outcome, Builder, Depends on, Status, Notes) and Progress rows by position (Path, Change,
Task, FR/AC, Status, Notes). Statuses: pending, in_progress, completed. Builder: Direct,
unassigned or a kebab-case <responsibility>-builder name. -->

## Tasks

| Task | Outcome | Builder | Depends on | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| T1 | Core: cancellation history entity, reason codes, resume event, access, settlement, eligibility and summary strategies, port changes and the telemetry port | core-billing-contracts-builder | none | completed | none |
| T2 | Core: cancel, resume, summary and checkout-start use cases with their unit tests | core-billing-use-cases-builder | T1 | completed | none |
| T3 | Validation: cancel input and summary response schemas | Direct | T1 | completed | none |
| T4 | Server persistence: history table, repository, mapper, migration, seeder, database wiring and the expected-status guard | server-billing-persistence-builder | T1 | completed | none |
| T5 | Server provision: Asaas cancel and resume, local Asaas stub, module fixture and provider-call telemetry | server-asaas-provider-builder | T1, T4 | completed | none |
| T6 | Server REST: cancel and resume routes, summary DTOs, request examples and controller tests | server-billing-rest-builder | T2, T3, T4, T5 | completed | none |
| T7 | Web billing foundation: REST calls, summary mapper, copy, actions and icons | web-billing-foundation-builder | T1, T3 | completed | none |
| T8 | Web cancel dialog with the danger tone of the shared dialog parts and its widget and hook tests | web-cancel-dialog-builder | T7 | completed | none |
| T9 | Web views: cancel action, Scheduled cancellation view, summary cards and blocked wording, with widget and hook tests | web-subscription-views-builder | T7, T8 | completed | none |
| T10 | Web browser coverage: Playwright billing fixture and the Subscription and blocked module suites | web-cancellation-playwright-builder | T8, T9 | completed | none |
| T11 | Web legal document: Terms of Use sentence and its Playwright test | Direct | none | completed | none |
| T12 | Authority document: this Spec | Direct | none | completed | none |
| T13 | Core: change-lock port and the lock steps of cancel and resume, with their unit tests | Direct | none | completed | revision 2 |
| T14 | Server: lock table, adapter, wiring, routes and controller tests | Direct | T13 | completed | revision 2; review cycle 1: FND-29 to FND-31 |
| T15 | Web: in-progress feedback in the dialog and the Scheduled view, with tests | Direct | T14 | completed | revision 2 |
| T16 | Core: cancel stores the Automatic Pix authorization and authorization events also apply while scheduled, with unit tests | Direct | none | completed | revision 3 |
| T17 | Server: cancel controller tests for the stored authorization | Direct | T16 | completed | revision 3; review cycle 1: FND-29 to FND-31 |
| T18 | Web: Pix warning in the dialog and cancelled-authorization texts, with tests | pix-authorization-web-builder | none | completed | revision 3 |

## Progress

### packages/core

| Path | Change | Task | FR/AC | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| `packages/core/src/billing/domain/entities/subscription.ts` | Modify | T1 | FR-06, FR-08, AC-13, AC-20 | completed | none |
| `packages/core/src/billing/domain/entities/subscription-cancellation.ts` | Create | T1 | FR-10, AC-05 | completed | none |
| `packages/core/src/billing/domain/entities/index.ts` | Modify | T1 | FR-10 | completed | none |
| `packages/core/src/billing/domain/entities/fakers/subscription-cancellation-faker.ts` | Create | T1 | FR-10, AC-05, AC-13 | completed | none |
| `packages/core/src/billing/domain/entities/fakers/index.ts` | Modify | T1 | FR-10 | completed | none |
| `packages/core/src/billing/domain/events/subscription-resumed-event.ts` | Create | T1 | FR-06, AC-13 | completed | none |
| `packages/core/src/billing/domain/events/index.ts` | Modify | T1 | FR-06 | completed | none |
| `packages/core/src/billing/domain/strategies/billing-access-strategy.ts` | Modify | T1 | FR-08, AC-18, AC-27 | completed | none |
| `packages/core/src/billing/domain/strategies/billing-checkout-settlement-strategy.ts` | Modify | T1 | FR-08, AC-20 | completed | none |
| `packages/core/src/billing/domain/strategies/subscription-cancellation-strategy.ts` | Create | T1 | FR-01, FR-03, AC-01, AC-02, AC-05 | completed | none |
| `packages/core/src/billing/domain/strategies/subscription-summary-strategy.ts` | Create | T1 | FR-11, AC-05, AC-13, AC-22 | completed | none |
| `packages/core/src/billing/domain/strategies/index.ts` | Modify | T1 | FR-01, FR-11 | completed | none |
| `packages/core/src/billing/domain/structures/subscription-cancellation-reason.ts` | Create | T1 | FR-02, FR-03, AC-03, AC-06 | completed | none |
| `packages/core/src/billing/domain/structures/subscription-summary.ts` | Modify | T1 | FR-01, FR-11, AC-01, AC-22 | completed | none |
| `packages/core/src/billing/domain/structures/index.ts` | Modify | T1 | FR-03 | completed | none |
| `packages/core/src/billing/interfaces/billing-provider.ts` | Modify | T1 | FR-03, FR-06, AC-05, AC-13 | completed | none |
| `packages/core/src/billing/interfaces/subscription-cancellations-repository.ts` | Create | T1 | FR-10, AC-05, AC-13 | completed | none |
| `packages/core/src/billing/interfaces/subscriptions-repository.ts` | Modify | T1 | FR-03, FR-06, AC-09 | completed | none |
| `packages/core/src/billing/interfaces/billing-database.ts` | Modify | T1 | FR-10 | completed | none |
| `packages/core/src/billing/interfaces/billing-service.ts` | Modify | T1 | FR-04, FR-07 | completed | none |
| `packages/core/src/billing/interfaces/subscription-change-lock.ts` | Create | T13 | FR-15, AC-28, AC-29 | completed | none |
| `packages/core/src/billing/interfaces/index.ts` | Modify | T13 | FR-10, FR-15 | completed | revised for revision 2 |
| `packages/core/src/billing/use-cases/cancel-subscription-use-case.ts` | Modify | T16 | FR-01, FR-03, AC-02, AC-05, AC-07, AC-09, FR-15, FR-16, AC-31 | completed | revised for revision 4 |
| `packages/core/src/billing/use-cases/resume-subscription-use-case.ts` | Modify | T13 | FR-06, AC-09, AC-13, AC-14, AC-15, FR-15 | completed | revised for revision 2 |
| `packages/core/src/billing/use-cases/get-subscription-summary-use-case.ts` | Modify | T2 | FR-11, AC-22 | completed | none |
| `packages/core/src/billing/use-cases/start-billing-checkout-use-case.ts` | Modify | T2 | FR-08, AC-19 | completed | none |
| `packages/core/src/billing/use-cases/tests/cancel-subscription-use-case.test.ts` | Create | T16 | AC-02, AC-05, AC-07, AC-09, FR-15, FR-16, AC-31 | completed | revised for revision 4 |
| `packages/core/src/billing/use-cases/tests/resume-subscription-use-case.test.ts` | Create | T13 | AC-09, AC-13, AC-14, AC-15, FR-15 | completed | revised for revision 2 |
| `packages/core/src/billing/use-cases/tests/get-subscription-summary-use-case.test.ts` | Modify | T2 | AC-01, AC-18, AC-22 | completed | none |
| `packages/core/src/billing/use-cases/tests/get-billing-access-use-case.test.ts` | Modify | T2 | AC-18 | completed | none |
| `packages/core/src/billing/use-cases/tests/start-billing-checkout-use-case.test.ts` | Modify | T2 | AC-19 | completed | none |
| `packages/core/src/billing/use-cases/apply-billing-provider-event-use-case.ts` | Modify | T16 | FR-16, AC-32 | completed | revised for revision 3 |
| `packages/core/src/billing/use-cases/tests/apply-billing-provider-event-use-case.test.ts` | Modify | T16 | AC-19, AC-20, FR-16, AC-32 | completed | revised for revision 3 |
| `packages/core/src/billing/use-cases/tests/expire-billing-checkout-use-case.test.ts` | Modify | T2 | FR-08, AC-20 | completed | none |
| `packages/core/src/shared/interfaces/telemetry-provider.ts` | Modify | T1 | FR-13, AC-08, AC-16 | completed | none |

### packages/validation

| Path | Change | Task | FR/AC | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| `packages/validation/src/billing/cancel-subscription-schema.ts` | Create | T3 | FR-03, AC-06 | completed | none |
| `packages/validation/src/billing/subscription-summary-response-schema.ts` | Modify | T3 | FR-01, FR-11, AC-22 | completed | none |
| `packages/validation/src/index.ts` | Modify | T3 | FR-03 | completed | none |

### apps/server

| Path | Change | Task | FR/AC | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| `apps/server/rest-client/billing/subscriptions.rest` | Modify | T6 | FR-03, FR-06 | completed | none |
| `apps/server/src/billing/billing.module.ts` | Modify | T6 | FR-03, FR-06 | completed | none |
| `apps/server/src/billing/constants/billing-repositories.ts` | Modify | T14 | FR-11, FR-15 | completed | revised for revision 2 |
| `apps/server/src/billing/database/billing-database.module.ts` | Modify | T14 | FR-11, FR-15 | completed | revised for revision 2 |
| `apps/server/src/billing/database/billing-seeder.ts` | Modify | T14 | FR-10, FR-15 | completed | revised for revision 2 |
| `apps/server/src/billing/database/drizzle/drizzle-billing-database.ts` | Modify | T4 | FR-10 | completed | none |
| `apps/server/src/billing/database/drizzle/models/subscription-cancellation-model.ts` | Create | T4 | FR-10, AC-05 | completed | none |
| `apps/server/src/billing/database/drizzle/models/subscription-cancellation-reason-model.ts` | Create | T4 | FR-10, AC-06 | completed | none |
| `apps/server/src/billing/database/drizzle/models/index.ts` | Modify | T14 | FR-10, FR-15 | completed | revised for revision 2 |
| `apps/server/src/billing/database/drizzle/types/entities/drizzle-subscription-cancellation.ts` | Create | T4 | FR-10 | completed | none |
| `apps/server/src/billing/database/drizzle/types/entities/index.ts` | Modify | T4 | FR-10 | completed | none |
| `apps/server/src/billing/database/drizzle/mappers/drizzle-subscription-cancellation-mapper.ts` | Create | T4 | FR-10 | completed | none |
| `apps/server/src/billing/database/drizzle/mappers/index.ts` | Modify | T4 | FR-10 | completed | none |
| `apps/server/src/billing/database/drizzle/repositories/drizzle-subscription-cancellations-repository.ts` | Create | T4 | FR-10, AC-05, AC-13 | completed | none |
| `apps/server/src/billing/database/drizzle/repositories/drizzle-subscriptions-repository.ts` | Modify | T4 | FR-03, FR-06, AC-09 | completed | none |
| `apps/server/src/billing/database/drizzle/repositories/index.ts` | Modify | T14 | FR-10, FR-15 | completed | revised for revision 2 |
| `apps/server/src/billing/database/drizzle/index.ts` | Modify | T14 | FR-15 | completed | none |
| `apps/server/src/billing/database/drizzle/models/subscription-change-lock-model.ts` | Create | T14 | FR-15 | completed | none |
| `apps/server/src/billing/database/drizzle/drizzle-subscription-change-lock.ts` | Create | T14 | FR-15, AC-28, AC-29 | completed | none |
| `apps/server/src/billing/fixtures/asaas-stub-server.ts` | Modify | T5 | AC-05, AC-08, AC-13, AC-16 | completed | none |
| `apps/server/src/billing/fixtures/billing-module-fixture.ts` | Modify | T14 | AC-05, AC-06, AC-07, AC-08, AC-09, AC-10, AC-11, AC-12, AC-13, AC-14, AC-15, AC-16, AC-17, AC-18, AC-19, AC-20, AC-21, AC-22, AC-23, FR-15 | completed | revised for revision 2 |
| `apps/server/src/billing/provision/asaas-billing-provider.ts` | Modify | T5 | FR-03, FR-06, FR-13, AC-05, AC-08, AC-13, AC-16, AC-26 | completed | none |
| `apps/server/src/billing/rest/controllers/cancel-subscription.controller.ts` | Create | T14 | FR-03, FR-12, AC-02, AC-05, AC-06, AC-07, AC-08, AC-23, FR-15 | completed | revised for revision 2 |
| `apps/server/src/billing/rest/controllers/resume-subscription.controller.ts` | Create | T14 | FR-06, FR-12, AC-13, AC-14, AC-15, AC-16, AC-23, FR-15 | completed | revised for revision 2 |
| `apps/server/src/billing/rest/controllers/get-current-subscription.controller.ts` | Modify | T6 | FR-11, AC-22 | completed | none |
| `apps/server/src/billing/rest/controllers/index.ts` | Modify | T6 | FR-03, FR-06 | completed | none |
| `apps/server/src/billing/rest/controllers/tests/cancel-subscription.controller.test.ts` | Create | T17 | AC-02, AC-05, AC-06, AC-07, AC-08, AC-23, FR-15, FR-16, AC-31 | completed | revised for revision 4; review cycle 1: FND-29 to FND-31 |
| `apps/server/src/billing/rest/controllers/tests/resume-subscription.controller.test.ts` | Create | T14 | AC-13, AC-14, AC-15, AC-16, AC-23, FR-15 | completed | revised for revision 2; review cycle 1: FND-29 to FND-31 |
| `apps/server/src/billing/rest/controllers/tests/get-current-subscription.controller.test.ts` | Modify | T6 | AC-22 | completed | none |
| `apps/server/src/billing/rest/controllers/tests/get-billing-access.controller.test.ts` | Modify | T6 | AC-18 | completed | none |
| `apps/server/src/billing/rest/controllers/tests/start-billing-checkout.controller.test.ts` | Modify | T6 | AC-19 | completed | none |
| `apps/server/src/billing/rest/dtos/subscription-summary-response.dto.ts` | Modify | T6 | FR-01, FR-11, AC-22 | completed | none |
| `apps/server/src/billing/rest/dtos/subscription-cancellation-response.dto.ts` | Create | T6 | FR-11, AC-22 | completed | none |
| `apps/server/src/billing/rest/dtos/index.ts` | Modify | T6 | FR-11 | completed | none |
| `apps/server/src/analytics/rest/controllers/tests/get-sales-analytics.controller.test.ts` | Modify | T6 | AC-18 | completed | none |
| `apps/server/src/identity/rest/controllers/tests/search-global.controller.test.ts` | Modify | T6 | AC-18 | completed | none |
| `apps/server/src/shared/database/drizzle/migrations/0034_billing_cancellation.sql` | Generate | T4 | FR-10 | completed | none |
| `apps/server/src/shared/database/drizzle/migrations/meta/0034_snapshot.json` | Generate | T4 | FR-10 | completed | none |
| `apps/server/src/shared/database/drizzle/migrations/0035_billing_change_lock.sql` | Generate | T14 | FR-15 | completed | none |
| `apps/server/src/shared/database/drizzle/migrations/meta/0035_snapshot.json` | Generate | T14 | FR-15 | completed | none |
| `apps/server/src/shared/database/drizzle/migrations/meta/_journal.json` | Generate | T14 | FR-10, FR-15 | completed | revised for revision 2 |
| `apps/server/src/shared/provision/telemetry/sentry-telemetry-provider.ts` | Modify | T5 | FR-13, AC-08 | completed | none |

### apps/web

| Path | Change | Task | FR/AC | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| `apps/web/src/rest/services/billing-service.ts` | Modify | T7 | FR-04, FR-07 | completed | none |
| `apps/web/src/rest/mappers/billing/subscription-summary-mapper.ts` | Modify | T7 | FR-01, FR-11, AC-22 | completed | none |
| `apps/web/src/ui/billing/constants/billing-copy.ts` | Modify | T18 | FR-02, FR-04, FR-05, FR-07, FR-09, FR-15, FR-16 | completed | revised for revision 3 |
| `apps/web/src/ui/billing/hooks/use-cancel-subscription-action.ts` | Create | T7 | FR-04, AC-10 | completed | none |
| `apps/web/src/ui/billing/hooks/use-resume-subscription-action.ts` | Create | T7 | FR-07, AC-17 | completed | none |
| `apps/web/src/ui/billing/hooks/use-format-last-access-date.ts` | Create | T9 | FR-05, FR-09 | completed | none |
| `apps/web/src/ui/billing/widgets/components/billing-dialog-layout/index.tsx` | Modify | T8 | FR-02, AC-25 | completed | none |
| `apps/web/src/ui/billing/widgets/components/billing-dialog-actions/index.tsx` | Modify | T8 | FR-02, FR-04, AC-25 | completed | none |
| `apps/web/src/ui/billing/widgets/components/billing-data-card/index.tsx` | Modify | T9 | FR-05, AC-11 | completed | none |
| `apps/web/src/ui/billing/widgets/components/payment-method-card/index.tsx` | Modify | T9 | FR-05, AC-11, AC-12 | completed | none |
| `apps/web/src/ui/billing/widgets/components/payment-method-card/tests/payment-method-card.test.tsx` | Modify | T18 | AC-11, AC-12, FR-16, AC-33 | completed | revised for revision 3 |
| `apps/web/src/ui/billing/widgets/components/billing-data-card/tests/billing-data-card.test.tsx` | Modify | T9 | AC-11 | completed | none |
| `apps/web/src/ui/billing/widgets/components/cancel-subscription-dialog/index.tsx` | Create | T18 | FR-02, FR-04, AC-03, AC-04, AC-10, AC-25, FR-16, AC-34 | completed | revised for revision 3 |
| `apps/web/src/ui/billing/widgets/components/cancel-subscription-dialog/use-cancel-subscription-dialog.ts` | Create | T18 | FR-02, FR-04, AC-10, FR-15, FR-16, AC-34 | completed | revised for revision 3 |
| `apps/web/src/ui/billing/widgets/components/cancel-subscription-dialog/cancellation-summary/index.tsx` | Create | T8 | FR-02, AC-03 | completed | none |
| `apps/web/src/ui/billing/widgets/components/cancel-subscription-dialog/cancellation-reason-field/index.tsx` | Create | T8 | FR-02, AC-03 | completed | none |
| `apps/web/src/ui/billing/widgets/components/cancel-subscription-dialog/tests/cancel-subscription-dialog.test.tsx` | Create | T18 | AC-03, AC-04, AC-10, FR-16, AC-34 | completed | revised for revision 3 |
| `apps/web/src/ui/billing/constants/payment-method-presentation.ts` | Modify | T18 | FR-16, AC-12, AC-33 | completed | revised for revision 3 |
| `apps/web/src/ui/billing/widgets/components/cancel-subscription-dialog/tests/use-cancel-subscription-dialog.test.ts` | Create | T18 | AC-10, FR-15, FR-16, AC-34 | completed | revised for revision 3 |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/index.tsx` | Modify | T9 | FR-05 | completed | none |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/use-subscription-page.ts` | Modify | T18 | FR-01, FR-05, FR-09, AC-01, AC-21, FR-02, FR-16, AC-34 | completed | revised for revision 3 |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/describe-subscription.ts` | Modify | T18 | FR-05, FR-09, FR-16, AC-33 | completed | revised for revision 3 |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/active-view/index.tsx` | Modify | T18 | FR-01, AC-01, FR-16, AC-33 | completed | revised for revision 3 |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/active-view/cancel-subscription-button/index.tsx` | Create | T9 | FR-01, FR-02, AC-01 | completed | none |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/scheduled-cancellation-view/index.tsx` | Create | T9 | FR-05, FR-07, AC-11, AC-12, AC-17, AC-25 | completed | none |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/scheduled-cancellation-view/use-scheduled-cancellation-view.ts` | Create | T15 | FR-07, AC-17, FR-15 | completed | revised for revision 2 |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/scheduled-cancellation-view/tests/scheduled-cancellation-view.test.tsx` | Create | T18 | AC-11, AC-12, AC-17, FR-16 | completed | revised for revision 3 |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/scheduled-cancellation-view/tests/use-scheduled-cancellation-view.test.ts` | Create | T15 | AC-17, FR-15 | completed | revised for revision 2 |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/scheduled-cancellation-view/access-end-panel/index.tsx` | Create | T9 | FR-05, FR-07, AC-11 | completed | none |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/billing-summary-cards/index.tsx` | Modify | T9 | FR-05 | completed | none |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/plan-card/index.tsx` | Modify | T9 | FR-05 | completed | none |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/period-progress/index.tsx` | Modify | T9 | FR-05 | completed | none |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/subscription-status-pill/index.tsx` | Modify | T9 | FR-05 | completed | none |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/tests/subscription-page.test.tsx` | Modify | T18 | AC-01, AC-11, FR-16, AC-12, AC-33 | completed | revised for revision 3 |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/tests/use-subscription-page.test.ts` | Modify | T18 | AC-01, AC-21, FR-16, AC-33, AC-34 | completed | revised for revision 3 |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/checkout-return-message/tests/use-checkout-return-message.test.ts` | Modify | T18 | FR-01, AC-01, FR-16 | completed | revised for revision 3 |
| `apps/web/src/ui/billing/widgets/components/trial-banner/tests/use-trial-banner.test.ts` | Modify | T9 | FR-01, AC-01 | completed | none |
| `apps/web/src/ui/billing/widgets/pages/blocked-module-page/use-blocked-module-page.ts` | Modify | T9 | FR-09, AC-21 | completed | none |
| `apps/web/src/ui/billing/widgets/pages/blocked-module-page/tests/use-blocked-module-page.test.ts` | Modify | T9 | AC-21 | completed | none |
| `apps/web/src/ui/identity/widgets/pages/legal-document-page/content/terms-of-use.ts` | Modify | T11 | FR-14, AC-24 | completed | none |
| `apps/web/src/ui/shared/widgets/components/icon/lucide-icon/icons.ts` | Modify | T7 | FR-02, FR-05, AC-03, AC-11 | completed | none |
| `apps/web/src/ui/shared/widgets/components/icon/types/icon-name.ts` | Modify | T7 | FR-02, FR-05 | completed | none |
| `apps/web/tests/billing/pages/subscription.page.test.ts` | Modify | T18 | AC-01, AC-03, AC-04, AC-10, AC-11, AC-17, AC-21, AC-22, AC-25, FR-15, FR-16, AC-12, AC-33, AC-34 | completed | revised for revision 3 |
| `apps/web/tests/billing/pages/blocked-module.page.test.ts` | Modify | T10 | AC-21 | completed | none |
| `apps/web/tests/fixtures/billing-module-fixture.ts` | Modify | T15 | AC-10, AC-11, AC-17, AC-21, FR-15 | completed | revised for revision 2 |
| `apps/web/tests/identity/pages/legal-document.page.test.ts` | Modify | T11 | AC-24 | completed | none |

### Documentation

| Path | Change | Task | FR/AC | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| `documentation/features/billing/scoops-completo-cancellation/spec.md` | Create | T12 | FR-01, FR-02, FR-03, FR-04, FR-05, FR-06, FR-07, FR-08, FR-09, FR-10, FR-11, FR-12, FR-13, FR-14 | completed | none |

## Criteria without a contracted path

- None
