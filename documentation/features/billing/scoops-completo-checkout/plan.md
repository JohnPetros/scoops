---
title: Scoops Completo subscription checkout — plan
spec: ./spec.md
spec_revision: 3
evaluation: ./evaluation.md
status: in_progress
updated_at: 2026-12-08
---

# Plan — Scoops Completo subscription checkout

<!-- Created by plan-spec from the Spec's Path map. Keep headings and the first cells of
each row exactly as below: pnpm check:spec-implementation reads Tasks by position (Task,
Outcome, Builder, Depends on, Status, Notes) and Progress rows by position (Path, Change,
Task, FR/AC, Status, Notes). Statuses: pending, in_progress, completed. Builder: Direct,
unassigned or a kebab-case <responsibility>-builder name. -->

## Tasks

| Task | Outcome | Builder | Depends on | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| T1 | Core: Billing checkout domain (attempt entity, events, settlement strategy, structures) and port interfaces, with fakers and the telemetry port | core-billing-contracts-builder | none | completed | none |
| T2 | Core: Billing use cases for billing data, checkout start, provider events, deadline and summary, with unit tests; the two replaced use cases removed | core-billing-use-cases-builder | T1 | completed | none |
| T3 | Validation: billing-data, checkout, webhook, event, response, web form, route-search and Asaas environment schemas | validation-billing-schemas-builder | T1 | completed | Review cycle of PR 89 (FND-40 to FND-51) |
| T4 | Server persistence: four tables, repositories, mappers, migration, seeder and database wiring | server-billing-persistence-builder | T1 | completed | none |
| T5 | Server provision: Asaas adapter, local Asaas stub, module fixture and provider-call telemetry | server-asaas-provider-builder | T1, T3 | completed | none |
| T6 | Server REST: billing-data, checkout and webhook routes with guard, DTOs, summary extension, trust proxy, REST examples and controller tests | server-billing-rest-builder | T2, T3, T4, T5 | completed | Review cycle of PR 89 (FND-40 to FND-51) |
| T7 | Server messaging: apply-event and deadline jobs with their concurrency, registration and job tests | server-billing-jobs-builder | T2, T3, T4, T5 | completed | none |
| T8 | Deploy configuration: Asaas environment example, CI and CD values, and the deploy environment check with its tests | deploy-asaas-config-builder | T3 | completed | Review cycle of PR 89 (FND-40 to FND-51) |
| T9 | Web billing foundation: REST service, mappers, queries and actions, route search, navigation, copy, icons and anchor search support | web-billing-foundation-builder | T1, T3 | completed | Review cycle of PR 89 (FND-40 to FND-51) |
| T10 | Web dialogs: Billing Details and checkout summary dialogs with the shared billing-data and payment-method cards, with widget tests | web-billing-dialogs-builder | T1, T3, T9 | completed | none |
| T11 | Web Subscription page: pending and active views, open-attempt notice, return messages, trial and blocked entry points and trial banner link, with widget tests | web-subscription-page-builder | T9, T10 | completed | none |
| T12 | Web browser coverage: Playwright billing fixture and the Subscription page and trial banner suites | web-checkout-playwright-builder | T10, T11 | completed | Review cycle of PR 89 (FND-40 to FND-51) |
| T13 | Web legal documents: Terms of Use and Privacy Policy wording and versions with their Playwright test | web-legal-documents-builder | T1 | completed | none |
| T14 | Authority documents: this Spec, architecture and infrastructure documentation | Direct | none | completed | Review cycle of PR 89 (FND-40 to FND-51) |
| T15 | Web and core: CEP address lookup (FR-18) with its service, mapper, schema, context entry and hook tests | Direct | T1, T3, T9 | completed | Added by Spec revision 2 |

## Progress

### packages/core

| Path | Change | Task | FR/AC | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| `packages/core/src/billing/domain/entities/billing-checkout.ts` | Create | T1 | FR-05, FR-06, AC-13, AC-17 | completed | none |
| `packages/core/src/billing/domain/entities/index.ts` | Modify | T1 | FR-05, AC-13 | completed | none |
| `packages/core/src/billing/domain/entities/fakers/billing-checkout-faker.ts` | Create | T1 | FR-06, FR-08, AC-17, AC-27 | completed | none |
| `packages/core/src/billing/domain/entities/fakers/billing-profile-faker.ts` | Create | T1 | FR-01, FR-02, AC-07 | completed | none |
| `packages/core/src/billing/domain/entities/fakers/index.ts` | Modify | T1 | FR-08, AC-27 | completed | none |
| `packages/core/src/billing/domain/events/billing-checkout-started-event.ts` | Create | T1 | FR-09, AC-13, AC-35 | completed | none |
| `packages/core/src/billing/domain/events/billing-provider-event-received-event.ts` | Create | T1 | FR-07, FR-08, AC-24 | completed | none |
| `packages/core/src/billing/domain/events/index.ts` | Modify | T1 | FR-07, AC-24 | completed | none |
| `packages/core/src/billing/domain/strategies/billing-checkout-settlement-strategy.ts` | Create | T1 | FR-08, FR-09, AC-27, AC-28, AC-29, AC-30, AC-31, AC-35 | completed | none |
| `packages/core/src/billing/domain/strategies/automatic-pix-activation-strategy.ts` | Create | T1 | FR-08, FR-09, AC-28, AC-32 | completed | Review cycle of PR 89: FND-43 |
| `packages/core/src/billing/domain/strategies/automatic-pix-authorization-strategy.ts` | Create | T1 | FR-08, FR-09, AC-28, AC-32 | completed | Review cycle of PR 89: FND-43 |
| `packages/core/src/billing/domain/strategies/index.ts` | Modify | T1 | FR-08, FR-09, AC-27, AC-32 | completed | Review cycle of PR 89: FND-43 |
| `packages/core/src/billing/domain/structures/billing-checkout-status.ts` | Create | T1 | FR-06, AC-17 | completed | none |
| `packages/core/src/billing/domain/structures/brazilian-state.ts` | Create | T1 | FR-01, AC-02 | completed | none |
| `packages/core/src/billing/domain/structures/billing-legal-document-versions.ts` | Create | T1 | FR-04, FR-16, AC-12, AC-44 | completed | none |
| `packages/core/src/billing/domain/structures/billing-provider-event-type.ts` | Create | T1 | FR-07, FR-08, AC-24 | completed | none |
| `packages/core/src/billing/domain/structures/billing-provider-payment.ts` | Create | T1 | FR-08, AC-27 | completed | none |
| `packages/core/src/billing/domain/structures/billing-address.ts` | Modify | T1 | FR-01, AC-02 | completed | none |
| `packages/core/src/billing/domain/structures/billing-checkout-request.ts` | Modify | T1 | FR-05, AC-13, AC-14 | completed | none |
| `packages/core/src/billing/domain/structures/checkout-session.ts` | Modify | T1 | FR-05, AC-13, AC-14 | completed | none |
| `packages/core/src/billing/domain/structures/billing-provider-customer.ts` | Modify | T1 | FR-05, AC-13 | completed | none |
| `packages/core/src/billing/domain/structures/billing-provider-event.ts` | Modify | T1 | FR-07, AC-24 | completed | none |
| `packages/core/src/billing/domain/structures/subscription-summary.ts` | Modify | T1 | FR-06, FR-12, AC-21, AC-40 | completed | none |
| `packages/core/src/billing/domain/structures/index.ts` | Modify | T1 | FR-05, AC-13 | completed | none |
| `packages/core/src/billing/interfaces/billing-checkouts-repository.ts` | Create | T1 | FR-06, AC-17, AC-19 | completed | none |
| `packages/core/src/billing/interfaces/billing-provider.ts` | Modify | T1 | FR-05, FR-08, AC-13, AC-27 | completed | none |
| `packages/core/src/billing/interfaces/billing-database.ts` | Modify | T1 | FR-06, AC-17 | completed | none |
| `packages/core/src/billing/interfaces/billing-provider-events-repository.ts` | Modify | T1 | FR-07, AC-25 | completed | none |
| `packages/core/src/billing/interfaces/subscriptions-repository.ts` | Modify | T1 | FR-07, AC-24 | completed | none |
| `packages/core/src/billing/interfaces/billing-profiles-repository.ts` | Modify | T1 | FR-01, AC-03 | completed | none |
| `packages/core/src/billing/interfaces/billing-acceptances-repository.ts` | Modify | T1 | FR-04, AC-12 | completed | none |
| `packages/core/src/billing/interfaces/billing-service.ts` | Modify | T1 | FR-01, FR-05, AC-01, AC-13 | completed | none |
| `packages/core/src/billing/domain/structures/postal-code-address.ts` | Create | T15 | FR-18, AC-48 | completed | none |
| `packages/core/src/billing/interfaces/postal-code-service.ts` | Create | T15 | FR-18, AC-48 | completed | none |
| `packages/core/src/billing/interfaces/index.ts` | Modify | T1 | FR-06, AC-17 | completed | none |
| `packages/core/src/billing/use-cases/get-billing-profile-use-case.ts` | Create | T2 | FR-01, FR-02, AC-01, AC-06 | completed | none |
| `packages/core/src/billing/use-cases/save-billing-profile-use-case.ts` | Create | T2 | FR-01, FR-02, AC-03, AC-07 | completed | none |
| `packages/core/src/billing/use-cases/start-billing-checkout-use-case.ts` | Create | T2 | FR-04, FR-05, FR-06, AC-12, AC-13, AC-14, AC-15, AC-16, AC-17, AC-18, AC-19 | completed | none |
| `packages/core/src/billing/use-cases/receive-billing-provider-event-use-case.ts` | Create | T2 | FR-07, AC-24, AC-25, AC-26 | completed | none |
| `packages/core/src/billing/use-cases/apply-billing-provider-event-use-case.ts` | Create | T2 | FR-08, FR-13, AC-27, AC-28, AC-29, AC-30, AC-31, AC-32, AC-33, AC-34 | completed | none |
| `packages/core/src/billing/use-cases/expire-billing-checkout-use-case.ts` | Create | T2 | FR-09, AC-35 | completed | none |
| `packages/core/src/billing/use-cases/get-subscription-summary-use-case.ts` | Modify | T2 | FR-06, FR-12, AC-21, AC-40 | completed | none |
| `packages/core/src/billing/use-cases/create-billing-checkout-use-case.ts` | Remove | T2 | FR-05, AC-13 | completed | none |
| `packages/core/src/billing/use-cases/process-billing-webhook-use-case.ts` | Remove | T2 | FR-07, FR-08, AC-24 | completed | none |
| `packages/core/src/billing/use-cases/index.ts` | Modify | T2 | FR-05, AC-13 | completed | none |
| `packages/core/src/billing/use-cases/tests/get-billing-profile-use-case.test.ts` | Create | T2 | FR-01, AC-01 | completed | none |
| `packages/core/src/billing/use-cases/tests/save-billing-profile-use-case.test.ts` | Create | T2 | FR-02, AC-07 | completed | none |
| `packages/core/src/billing/use-cases/tests/start-billing-checkout-use-case.test.ts` | Create | T2 | FR-04, FR-05, FR-06, AC-12, AC-13, AC-14, AC-15, AC-16, AC-17, AC-18, AC-19, AC-44 | completed | none |
| `packages/core/src/billing/use-cases/tests/receive-billing-provider-event-use-case.test.ts` | Create | T2 | FR-07, AC-24, AC-25, AC-26 | completed | none |
| `packages/core/src/billing/use-cases/tests/apply-billing-provider-event-use-case.test.ts` | Create | T2 | FR-08, AC-27, AC-28, AC-29, AC-30, AC-31, AC-32, AC-33, AC-34 | completed | none |
| `packages/core/src/billing/use-cases/tests/expire-billing-checkout-use-case.test.ts` | Create | T2 | FR-09, AC-35 | completed | none |
| `packages/core/src/billing/use-cases/tests/get-subscription-summary-use-case.test.ts` | Modify | T2 | FR-06, FR-12, AC-21 | completed | none |
| `packages/core/src/shared/interfaces/telemetry-provider.ts` | Modify | T1 | FR-17, AC-16 | completed | none |

### packages/validation

| Path | Change | Task | FR/AC | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| `packages/validation/src/billing/cpf-schema.ts` | Create | T3 | FR-01, AC-02, AC-03 | completed | none |
| `packages/validation/src/billing/cnpj-schema.ts` | Create | T3 | FR-01, AC-02, AC-03 | completed | none |
| `packages/validation/src/billing/brazilian-phone-schema.ts` | Create | T3 | FR-01, AC-02 | completed | none |
| `packages/validation/src/billing/postal-code-schema.ts` | Create | T3 | FR-01, AC-02 | completed | none |
| `packages/validation/src/billing/brazilian-state-schema.ts` | Create | T3 | FR-01, AC-02 | completed | none |
| `packages/validation/src/billing/billing-address-schema.ts` | Create | T3 | FR-01, AC-02 | completed | none |
| `packages/validation/src/billing/save-billing-profile-schema.ts` | Create | T3 | FR-01, FR-02, AC-04 | completed | none |
| `packages/validation/src/billing/start-billing-checkout-schema.ts` | Create | T3 | FR-04, AC-12 | completed | none |
| `packages/validation/src/billing/asaas-webhook-payload-schema.ts` | Create | T3 | FR-07, AC-23 | completed | none |
| `packages/validation/src/billing/billing-profile-response-schema.ts` | Create | T3 | FR-02, AC-06 | completed | none |
| `packages/validation/src/billing/http-url-schema.ts` | Create | T3 | FR-05, AC-13, AC-20 | completed | none |
| `packages/validation/src/billing/billing-checkout-response-schema.ts` | Create | T3 | FR-05, AC-13 | completed | none |
| `packages/validation/src/billing/subscription-summary-response-schema.ts` | Modify | T3 | FR-06, FR-12, AC-21 | completed | none |
| `packages/validation/src/billing/billing-checkout-started-event-schema.ts` | Create | T3 | FR-09, AC-35 | completed | none |
| `packages/validation/src/billing/billing-provider-event-received-event-schema.ts` | Create | T3 | FR-08, AC-27 | completed | none |
| `packages/validation/src/billing/postal-code-lookup-response-schema.ts` | Create | T15 | FR-18, AC-48 | completed | none |
| `packages/validation/src/web/billing-details-form-schema.ts` | Create | T3 | FR-01, AC-02 | completed | none |
| `packages/validation/src/web/subscription-search-schema.ts` | Create | T3 | FR-10, AC-36, AC-38 | completed | none |
| `packages/validation/src/environment/server-env-schema.ts` | Modify | T3 | FR-04, FR-17, AC-45, AC-46 | completed | Review cycle of PR 89: FND-48 |
| `packages/validation/src/index.ts` | Modify | T3 | FR-01, AC-02 | completed | none |

### apps/server

| Path | Change | Task | FR/AC | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| `apps/server/.env.example` | Modify | T8 | FR-04, FR-17, AC-45, AC-46 | completed | Review cycle of PR 89: FND-48 |
| `apps/server/rest-client/billing/subscriptions.rest` | Modify | T6 | FR-05, AC-13 | completed | none |
| `apps/server/rest-client/billing/billing-profile.rest` | Create | T6 | FR-01, AC-01 | completed | none |
| `apps/server/rest-client/billing/billing-webhooks.rest` | Create | T6 | FR-07, AC-24 | completed | none |
| `apps/server/src/app.ts` | Modify | T6 | FR-04, FR-17, AC-46 | completed | Review cycle of PR 89: FND-48 |
| `apps/server/src/main.ts` | Modify | T6 | FR-04, FR-17, AC-46 | completed | Review cycle of PR 89: FND-48 |
| `apps/server/src/app.module.ts` | Modify | T7 | FR-08, FR-09, AC-27, AC-35 | completed | none |
| `apps/server/src/shared/rest/tests/rest-fixture.ts` | Modify | T6 | FR-04, FR-17, AC-46 | completed | Review cycle of PR 89: FND-48 |
| `apps/server/src/shared/provision/telemetry/sentry-telemetry-provider.ts` | Modify | T5 | FR-17, AC-16 | completed | none |
| `apps/server/src/shared/database/drizzle/migrations/0033_billing_checkout.sql` | Generate | T4 | FR-01, FR-06, FR-07, AC-03, AC-19, AC-25 | completed | none |
| `apps/server/src/shared/database/drizzle/migrations/meta/0033_snapshot.json` | Generate | T4 | FR-06, AC-19 | completed | none |
| `apps/server/src/shared/database/drizzle/migrations/meta/_journal.json` | Generate | T4 | FR-06, AC-19 | completed | none |
| `apps/server/src/billing/billing.module.ts` | Modify | T6 | FR-01, FR-05, FR-07, AC-01 | completed | none |
| `apps/server/src/billing/constants/billing-repositories.ts` | Modify | T4 | FR-06, AC-17 | completed | none |
| `apps/server/src/billing/constants/billing-checkout-concurrency.ts` | Create | T7 | FR-08, FR-09, AC-34 | completed | none |
| `apps/server/src/billing/constants/index.ts` | Modify | T7 | FR-08, AC-34 | completed | none |
| `apps/server/src/billing/decorators/billing-profile-controller.ts` | Create | T6 | FR-01, AC-01 | completed | none |
| `apps/server/src/billing/decorators/billing-webhooks-controller.ts` | Create | T6 | FR-07, AC-22 | completed | none |
| `apps/server/src/billing/decorators/index.ts` | Modify | T6 | FR-07, AC-22 | completed | none |
| `apps/server/src/billing/rest/controllers/get-billing-profile.controller.ts` | Create | T6 | FR-02, AC-06, AC-42 | completed | none |
| `apps/server/src/billing/rest/controllers/save-billing-profile.controller.ts` | Create | T6 | FR-01, FR-02, AC-03, AC-07 | completed | none |
| `apps/server/src/billing/rest/controllers/start-billing-checkout.controller.ts` | Create | T6 | FR-04, FR-05, AC-12, AC-13, AC-14, AC-15, AC-16, AC-17, AC-18, AC-19 | completed | none |
| `apps/server/src/billing/rest/controllers/receive-asaas-webhook.controller.ts` | Create | T6 | FR-07, AC-22, AC-23, AC-24, AC-25, AC-26 | completed | none |
| `apps/server/src/billing/rest/controllers/get-current-subscription.controller.ts` | Modify | T6 | FR-06, FR-12, AC-21 | completed | none |
| `apps/server/src/billing/rest/controllers/index.ts` | Modify | T6 | FR-01, AC-01 | completed | none |
| `apps/server/src/billing/rest/controllers/tests/get-billing-profile.controller.test.ts` | Create | T6 | FR-02, FR-14, AC-06, AC-42 | completed | none |
| `apps/server/src/billing/rest/controllers/tests/save-billing-profile.controller.test.ts` | Create | T6 | FR-01, FR-02, FR-14, AC-03, AC-04, AC-07, AC-42 | completed | none |
| `apps/server/src/billing/rest/controllers/tests/start-billing-checkout.controller.test.ts` | Create | T6 | FR-04, FR-05, FR-06, FR-14, FR-17, AC-12, AC-13, AC-14, AC-15, AC-16, AC-17, AC-18, AC-19, AC-42, AC-46 | completed | none |
| `apps/server/src/billing/rest/controllers/tests/receive-asaas-webhook.controller.test.ts` | Create | T6 | FR-07, AC-22, AC-23, AC-24, AC-25, AC-26 | completed | none |
| `apps/server/src/billing/rest/controllers/tests/get-current-subscription.controller.test.ts` | Modify | T6 | FR-06, FR-12, AC-21 | completed | none |
| `apps/server/src/billing/rest/guards/asaas-webhook-token.guard.ts` | Create | T6 | FR-07, AC-22 | completed | none |
| `apps/server/src/billing/rest/dtos/billing-profile-response.dto.ts` | Create | T6 | FR-02, AC-06 | completed | none |
| `apps/server/src/billing/rest/dtos/billing-address-response.dto.ts` | Create | T6 | FR-02, AC-06 | completed | none |
| `apps/server/src/billing/rest/dtos/billing-checkout-response.dto.ts` | Create | T6 | FR-05, AC-13 | completed | none |
| `apps/server/src/billing/rest/dtos/payment-method-response.dto.ts` | Create | T6 | FR-12, AC-40 | completed | none |
| `apps/server/src/billing/rest/dtos/latest-billing-checkout-response.dto.ts` | Create | T6 | FR-06, AC-21 | completed | none |
| `apps/server/src/billing/rest/dtos/subscription-summary-response.dto.ts` | Modify | T6 | FR-06, FR-12, AC-21 | completed | none |
| `apps/server/src/billing/rest/dtos/index.ts` | Modify | T6 | FR-05, AC-13 | completed | none |
| `apps/server/src/billing/database/billing-database.module.ts` | Modify | T4 | FR-01, FR-06, AC-01, AC-17 | completed | none |
| `apps/server/src/billing/database/billing-seeder.ts` | Modify | T4 | FR-06, AC-17 | completed | none |
| `apps/server/src/billing/database/drizzle/drizzle-billing-database.ts` | Modify | T4 | FR-01, FR-06, FR-07, AC-17 | completed | none |
| `apps/server/src/billing/database/drizzle/models/billing-profile-model.ts` | Create | T4 | FR-01, AC-03 | completed | none |
| `apps/server/src/billing/database/drizzle/models/billing-acceptance-model.ts` | Create | T4 | FR-04, AC-12 | completed | none |
| `apps/server/src/billing/database/drizzle/models/billing-checkout-model.ts` | Create | T4 | FR-06, AC-19 | completed | none |
| `apps/server/src/billing/database/drizzle/models/billing-provider-event-model.ts` | Create | T4 | FR-07, AC-24, AC-25 | completed | none |
| `apps/server/src/billing/database/drizzle/models/billing-holder-type-model.ts` | Create | T4 | FR-01, AC-03 | completed | none |
| `apps/server/src/billing/database/drizzle/models/payment-method-type-model.ts` | Create | T4 | FR-05, AC-13 | completed | none |
| `apps/server/src/billing/database/drizzle/models/billing-checkout-status-model.ts` | Create | T4 | FR-06, AC-17 | completed | none |
| `apps/server/src/billing/database/drizzle/models/billing-provider-event-type-model.ts` | Create | T4 | FR-07, AC-24 | completed | none |
| `apps/server/src/billing/database/drizzle/models/subscription-model.ts` | Modify | T4 | FR-07, AC-24 | completed | none |
| `apps/server/src/billing/database/drizzle/models/index.ts` | Modify | T4 | FR-06, AC-17 | completed | none |
| `apps/server/src/billing/database/drizzle/mappers/drizzle-billing-profile-mapper.ts` | Create | T4 | FR-01, AC-03 | completed | none |
| `apps/server/src/billing/database/drizzle/mappers/drizzle-billing-acceptance-mapper.ts` | Create | T4 | FR-04, AC-12 | completed | none |
| `apps/server/src/billing/database/drizzle/mappers/drizzle-billing-checkout-mapper.ts` | Create | T4 | FR-06, AC-17 | completed | none |
| `apps/server/src/billing/database/drizzle/mappers/drizzle-billing-provider-event-mapper.ts` | Create | T4 | FR-07, AC-24 | completed | none |
| `apps/server/src/billing/database/drizzle/mappers/index.ts` | Modify | T4 | FR-06, AC-17 | completed | none |
| `apps/server/src/billing/database/drizzle/repositories/drizzle-billing-profiles-repository.ts` | Create | T4 | FR-01, AC-03 | completed | none |
| `apps/server/src/billing/database/drizzle/repositories/drizzle-billing-acceptances-repository.ts` | Create | T4 | FR-04, AC-12 | completed | none |
| `apps/server/src/billing/database/drizzle/repositories/drizzle-billing-checkouts-repository.ts` | Create | T4 | FR-06, AC-19 | completed | none |
| `apps/server/src/billing/database/drizzle/repositories/drizzle-billing-provider-events-repository.ts` | Create | T4 | FR-07, AC-25 | completed | none |
| `apps/server/src/billing/database/drizzle/repositories/drizzle-subscriptions-repository.ts` | Modify | T4 | FR-07, AC-24 | completed | none |
| `apps/server/src/billing/database/drizzle/repositories/unavailable-billing-repositories.ts` | Modify | T4 | FR-01, FR-07, AC-01 | completed | none |
| `apps/server/src/billing/database/drizzle/repositories/index.ts` | Modify | T4 | FR-06, AC-17 | completed | none |
| `apps/server/src/billing/database/drizzle/types/entities/drizzle-billing-profile.ts` | Create | T4 | FR-01, AC-03 | completed | none |
| `apps/server/src/billing/database/drizzle/types/entities/drizzle-billing-acceptance.ts` | Create | T4 | FR-04, AC-12 | completed | none |
| `apps/server/src/billing/database/drizzle/types/entities/drizzle-billing-checkout.ts` | Create | T4 | FR-06, AC-17 | completed | none |
| `apps/server/src/billing/database/drizzle/types/entities/drizzle-billing-provider-event.ts` | Create | T4 | FR-07, AC-24 | completed | none |
| `apps/server/src/billing/database/drizzle/types/entities/index.ts` | Modify | T4 | FR-06, AC-17 | completed | none |
| `apps/server/src/billing/messaging/billing-messaging.module.ts` | Modify | T7 | FR-08, FR-09, AC-27, AC-35 | completed | none |
| `apps/server/src/billing/messaging/inngest/jobs/apply-billing-provider-event-job.ts` | Create | T7 | FR-08, AC-27, AC-28, AC-29, AC-30, AC-31, AC-32, AC-33, AC-34 | completed | none |
| `apps/server/src/billing/messaging/inngest/jobs/expire-billing-checkout-job.ts` | Create | T7 | FR-09, AC-35 | completed | none |
| `apps/server/src/billing/messaging/inngest/jobs/index.ts` | Modify | T7 | FR-08, AC-27 | completed | none |
| `apps/server/src/billing/messaging/inngest/jobs/tests/apply-billing-provider-event-job.test.ts` | Create | T7 | FR-08, FR-13, FR-14, AC-27, AC-28, AC-29, AC-30, AC-33, AC-34, AC-42 | completed | none |
| `apps/server/src/billing/messaging/inngest/jobs/tests/expire-billing-checkout-job.test.ts` | Create | T7 | FR-09, AC-35 | completed | none |
| `apps/server/src/billing/provision/asaas-billing-provider.ts` | Create | T5 | FR-05, FR-08, FR-17, AC-13, AC-16, AC-27 | completed | none |
| `apps/server/src/billing/provision/billing-provision.module.ts` | Modify | T5 | FR-05, AC-13 | completed | none |
| `apps/server/src/billing/fixtures/asaas-stub-server.ts` | Create | T5 | FR-05, FR-08, AC-13, AC-27 | completed | none |
| `apps/server/src/billing/fixtures/billing-module-fixture.ts` | Modify | T5 | FR-05, FR-08, AC-13, AC-27 | completed | none |

### apps/web

| Path | Change | Task | FR/AC | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| `apps/web/src/routes/_authenticated/subscription/index.tsx` | Modify | T9 | FR-10, AC-38 | completed | none |
| `apps/web/src/rest/services/billing-service.ts` | Modify | T9 | FR-01, FR-05, AC-01, AC-13 | completed | none |
| `apps/web/src/rest/axios/axios-rest-client.ts` | Modify | T15 | FR-18, AC-48 | completed | none |
| `apps/web/src/rest/services/postal-code-service.ts` | Create | T15 | FR-18, AC-48 | completed | none |
| `apps/web/src/rest/mappers/billing/postal-code-address-mapper.ts` | Create | T15 | FR-18, AC-48 | completed | none |
| `apps/web/src/ui/shared/contexts/rest-context/types/rest-context-value.ts` | Modify | T15 | FR-18, AC-48 | completed | none |
| `apps/web/src/ui/shared/contexts/rest-context/use-rest-context-provider.ts` | Modify | T15 | FR-18, AC-48 | completed | none |
| `apps/web/src/rest/mappers/billing/billing-profile-mapper.ts` | Create | T9 | FR-02, AC-06 | completed | none |
| `apps/web/src/rest/mappers/billing/billing-checkout-mapper.ts` | Create | T9 | FR-05, AC-13 | completed | none |
| `apps/web/src/rest/mappers/billing/subscription-summary-mapper.ts` | Modify | T9 | FR-06, FR-12, AC-21 | completed | none |
| `apps/web/src/rest/mappers/billing/index.ts` | Modify | T9 | FR-02, AC-06 | completed | none |
| `apps/web/src/ui/billing/hooks/use-billing-profile-query.ts` | Create | T9 | FR-01, FR-02, AC-01 | completed | none |
| `apps/web/src/ui/billing/hooks/use-save-billing-profile-action.ts` | Create | T9 | FR-01, FR-02, AC-07 | completed | none |
| `apps/web/src/ui/billing/hooks/use-start-billing-checkout-action.ts` | Create | T9 | FR-05, AC-13, AC-16, AC-49 | completed | Review cycle of PR 89: FND-50 |
| `apps/web/src/ui/billing/hooks/ensure-billing-response.ts` | Create | T9 | FR-05, AC-16 | completed | none |
| `apps/web/src/ui/billing/hooks/use-subscription-summary-query.ts` | Modify | T9 | FR-10, AC-36 | completed | none |
| `apps/web/src/ui/billing/constants/billing-copy.ts` | Modify | T9 | FR-03, FR-10, AC-08, AC-36 | completed | none |
| `apps/web/src/ui/billing/constants/payment-method-presentation.ts` | Create | T9 | FR-12, AC-40 | completed | none |
| `apps/web/src/ui/billing/widgets/components/billing-details-dialog/index.tsx` | Create | T10 | FR-01, FR-02, AC-01, AC-02 | completed | none |
| `apps/web/src/ui/billing/widgets/components/billing-details-dialog/use-billing-details-dialog.ts` | Create | T10 | FR-01, AC-02, AC-03 | completed | none |
| `apps/web/src/ui/billing/widgets/components/billing-details-dialog/tests/billing-details-dialog.test.tsx` | Create | T10 | FR-01, FR-02, AC-02, AC-05 | completed | none |
| `apps/web/src/ui/billing/widgets/components/billing-details-dialog/tests/use-billing-details-dialog.test.ts` | Create | T10 | FR-01, AC-02 | completed | none |
| `apps/web/src/ui/billing/widgets/components/checkout-summary-dialog/index.tsx` | Create | T10 | FR-03, AC-08, AC-09, AC-10 | completed | none |
| `apps/web/src/ui/billing/widgets/components/checkout-summary-dialog/use-checkout-summary-dialog.ts` | Create | T10 | FR-03, FR-05, AC-10, AC-16 | completed | none |
| `apps/web/src/ui/billing/widgets/components/checkout-summary-dialog/tests/checkout-summary-dialog.test.tsx` | Create | T10 | FR-03, AC-06, AC-08, AC-09, AC-10, AC-16 | completed | none |
| `apps/web/src/ui/billing/widgets/components/checkout-summary-dialog/tests/use-checkout-summary-dialog.test.ts` | Create | T10 | FR-03, FR-05, AC-10, AC-16 | completed | none |
| `apps/web/src/ui/billing/widgets/components/billing-data-card/index.tsx` | Create | T10 | FR-02, AC-06 | completed | none |
| `apps/web/src/ui/billing/widgets/components/payment-method-card/index.tsx` | Create | T10 | FR-11, FR-12, AC-39, AC-40 | completed | none |
| `apps/web/src/ui/billing/utils/billing-input-masks.ts` | Create | T10 | FR-01, AC-02, AC-03 | completed | none |
| `apps/web/src/ui/billing/utils/billing-details-form.ts` | Create | T10 | FR-01, AC-02 | completed | none |
| `apps/web/src/ui/billing/widgets/components/billing-dialog-layout/index.tsx` | Create | T10 | FR-01, FR-03, AC-43 | completed | none |
| `apps/web/src/ui/billing/widgets/components/billing-dialog-actions/index.tsx` | Create | T10 | FR-01, FR-03, AC-43 | completed | none |
| `apps/web/src/ui/billing/widgets/components/billing-inline-alert/index.tsx` | Create | T10 | FR-01, FR-03, AC-05 | completed | none |
| `apps/web/src/ui/billing/widgets/components/billing-details-dialog/billing-text-field/index.tsx` | Create | T10 | FR-01, AC-02 | completed | none |
| `apps/web/src/ui/billing/widgets/components/billing-details-dialog/billing-text-field/use-billing-text-field.ts` | Create | T10 | FR-01, AC-02 | completed | none |
| `apps/web/src/ui/billing/widgets/components/billing-details-dialog/billing-text-field/tests/use-billing-text-field.test.ts` | Create | T10 | FR-01, AC-02 | completed | none |
| `apps/web/src/ui/billing/widgets/components/billing-details-dialog/billing-holder-type-field/index.tsx` | Create | T10 | FR-01, AC-01 | completed | none |
| `apps/web/src/ui/billing/widgets/components/billing-details-dialog/billing-holder-type-field/use-billing-holder-type-field.ts` | Create | T10 | FR-01, AC-01 | completed | none |
| `apps/web/src/ui/billing/widgets/components/billing-details-dialog/billing-holder-type-field/tests/use-billing-holder-type-field.test.ts` | Create | T10 | FR-01, AC-01 | completed | none |
| `apps/web/src/ui/billing/widgets/components/billing-details-dialog/billing-holder-section/index.tsx` | Create | T10 | FR-01, AC-02 | completed | none |
| `apps/web/src/ui/billing/widgets/components/billing-details-dialog/billing-holder-section/use-billing-holder-section.ts` | Create | T10 | FR-01, AC-02 | completed | none |
| `apps/web/src/ui/billing/widgets/components/billing-details-dialog/billing-holder-section/tests/use-billing-holder-section.test.ts` | Create | T10 | FR-01, AC-02 | completed | none |
| `apps/web/src/ui/billing/widgets/components/billing-details-dialog/billing-address-section/index.tsx` | Create | T10 | FR-01, AC-02 | completed | none |
| `apps/web/src/ui/billing/widgets/components/billing-details-dialog/billing-address-section/use-billing-address-section.ts` | Create | T10 | FR-01, AC-02 | completed | none |
| `apps/web/src/ui/billing/widgets/components/billing-details-dialog/billing-address-section/tests/use-billing-address-section.test.ts` | Create | T10 | FR-01, AC-02 | completed | none |
| `apps/web/src/ui/billing/widgets/components/billing-details-dialog/billing-locality-fields/index.tsx` | Create | T10 | FR-01, AC-02 | completed | none |
| `apps/web/src/ui/billing/widgets/components/billing-details-dialog/billing-locality-fields/use-billing-locality-fields.ts` | Create | T10 | FR-01, AC-02 | completed | none |
| `apps/web/src/ui/billing/widgets/components/billing-details-dialog/billing-locality-fields/tests/use-billing-locality-fields.test.ts` | Create | T10 | FR-01, AC-02 | completed | none |
| `apps/web/src/ui/billing/widgets/components/billing-details-dialog/billing-state-field/index.tsx` | Create | T10 | FR-01, AC-02 | completed | none |
| `apps/web/src/ui/billing/widgets/components/checkout-summary-dialog/plan-summary/index.tsx` | Create | T10 | FR-03, AC-08, AC-09 | completed | none |
| `apps/web/src/ui/billing/widgets/components/checkout-summary-dialog/plan-summary/use-plan-summary.ts` | Create | T10 | FR-03, AC-08, AC-09 | completed | none |
| `apps/web/src/ui/billing/widgets/components/checkout-summary-dialog/plan-summary/tests/use-plan-summary.test.ts` | Create | T10 | FR-03, AC-08, AC-09 | completed | none |
| `apps/web/src/ui/billing/widgets/components/checkout-summary-dialog/payment-method-field/index.tsx` | Create | T10 | FR-03, FR-05, AC-10 | completed | none |
| `apps/web/src/ui/billing/widgets/components/checkout-summary-dialog/acceptance-field/index.tsx` | Create | T10 | FR-03, AC-10, AC-16 | completed | none |
| `apps/web/src/ui/billing/widgets/components/checkout-summary-dialog/secure-payment-note/index.tsx` | Create | T10 | FR-03, AC-08 | completed | none |
| `apps/web/src/ui/billing/widgets/components/billing-data-card/billing-data-edit-button/index.tsx` | Create | T10 | FR-02, AC-06 | completed | none |
| `apps/web/src/ui/billing/widgets/components/billing-data-card/billing-holder-identity/index.tsx` | Create | T10 | FR-02, AC-06 | completed | none |
| `apps/web/src/ui/billing/widgets/components/billing-data-card/tests/billing-data-card.test.tsx` | Create | T10 | FR-02, AC-06 | completed | none |
| `apps/web/src/ui/billing/widgets/components/payment-method-card/tests/payment-method-card.test.tsx` | Create | T10 | FR-11, FR-12, AC-39, AC-40 | completed | none |
| `apps/web/src/ui/billing/widgets/components/trial-banner/index.tsx` | Modify | T11 | FR-03, AC-11 | completed | none |
| `apps/web/src/ui/billing/widgets/components/trial-banner/tests/trial-banner.test.tsx` | Modify | T11 | FR-03, AC-11 | completed | none |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/active-view/index.tsx` | Create | T11 | FR-12, AC-40 | completed | none |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/pending-payment-view/index.tsx` | Create | T11 | FR-11, AC-39 | completed | none |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/open-checkout-notice/index.tsx` | Create | T11 | FR-06, AC-20 | completed | none |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/checkout-return-message/index.tsx` | Create | T11 | FR-10, AC-36, AC-37 | completed | none |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/checkout-return-message/use-checkout-return-message.ts` | Create | T11 | FR-10, AC-36 | completed | none |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/checkout-return-message/tests/checkout-return-message.test.tsx` | Create | T11 | FR-10, AC-36, AC-37 | completed | none |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/checkout-return-message/tests/use-checkout-return-message.test.ts` | Create | T11 | FR-10, AC-36 | completed | none |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/subscribe-action/index.tsx` | Modify | T11 | FR-03, AC-01, AC-08 | completed | none |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/subscription-status-pill/index.tsx` | Modify | T11 | FR-11, FR-12, AC-39, AC-40 | completed | none |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/trial-view/index.tsx` | Modify | T11 | FR-06, AC-20 | completed | none |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/blocked-view/index.tsx` | Modify | T11 | FR-06, AC-20 | completed | none |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/plan-card/index.tsx` | Modify | T11 | FR-11, FR-12, AC-39, AC-40 | completed | none |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/use-subscription-page.ts` | Modify | T11 | FR-03, FR-10, FR-11, FR-12, FR-13, AC-11, AC-41 | completed | none |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/describe-subscription.ts` | Create | T11 | FR-10, FR-11, FR-12, AC-36, AC-39, AC-40 | completed | none |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/status-banner/index.tsx` | Create | T11 | FR-10, FR-11, AC-36, AC-39 | completed | none |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/period-progress/index.tsx` | Create | T11 | FR-12, AC-40 | completed | none |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/billing-summary-cards/index.tsx` | Create | T11 | FR-11, FR-12, AC-39, AC-40 | completed | none |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/index.tsx` | Modify | T11 | FR-10, FR-11, FR-12, AC-36 | completed | none |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/tests/subscription-page.test.tsx` | Modify | T11 | FR-11, FR-12, AC-39, AC-40 | completed | none |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/tests/use-subscription-page.test.ts` | Modify | T11 | FR-03, FR-10, FR-13, AC-11, AC-41 | completed | none |
| `apps/web/src/ui/shared/widgets/components/anchor/index.tsx` | Modify | T9 | FR-03, AC-11 | completed | none |
| `apps/web/src/ui/shared/widgets/components/icon/types/icon-name.ts` | Modify | T9 | FR-03, FR-06, AC-20 | completed | none |
| `apps/web/src/ui/shared/widgets/components/icon/lucide-icon/icons.ts` | Modify | T9 | FR-03, FR-06, AC-20 | completed | none |
| `apps/web/src/ui/shared/hooks/use-navigation.ts` | Modify | T9 | FR-05, AC-13 | completed | none |
| `apps/web/src/ui/identity/widgets/pages/legal-document-page/content/terms-of-use.ts` | Modify | T13 | FR-16, AC-44 | completed | none |
| `apps/web/src/ui/identity/widgets/pages/legal-document-page/content/privacy-policy.ts` | Modify | T13 | FR-16, AC-44 | completed | none |
| `apps/web/tests/fixtures/billing-module-fixture.ts` | Modify | T12 | FR-01, FR-02, FR-03, FR-04, FR-05, FR-06, FR-07, FR-08, FR-09, FR-10, FR-11, FR-12, AC-01 | completed | none |
| `apps/web/tests/billing/pages/subscription.page.test.ts` | Modify | T12 | FR-01, FR-02, FR-03, FR-04, FR-05, FR-06, FR-07, FR-08, FR-09, FR-10, FR-11, FR-12, FR-13, FR-14, FR-15, AC-01, AC-02, AC-03, AC-04, AC-05, AC-06, AC-07, AC-08, AC-09, AC-10, AC-11, AC-12, AC-13, AC-14, AC-15, AC-16, AC-17, AC-18, AC-19, AC-20, AC-21, AC-22, AC-23, AC-24, AC-25, AC-26, AC-27, AC-28, AC-29, AC-30, AC-31, AC-32, AC-33, AC-34, AC-35, AC-36, AC-37, AC-38, AC-39, AC-40, AC-41, AC-42, AC-43, AC-49 | completed | Review cycle of PR 89: FND-40, FND-50 |
| `apps/web/tests/billing/layouts/trial-banner.layout.test.ts` | Modify | T12 | FR-03, AC-11 | completed | none |
| `apps/web/tests/identity/pages/legal-document.page.test.ts` | Modify | T13 | FR-16, AC-44 | completed | none |

### Documentation, CI and scripts

| Path | Change | Task | FR/AC | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| `documentation/features/billing/scoops-completo-checkout/spec.md` | Create | T14 | FR-01, AC-01 | completed | none |
| `documentation/infrastructure.md` | Modify | T14 | FR-17, AC-45, AC-46 | completed | Review cycle of PR 89: FND-48 |
| `documentation/architecture.md` | Modify | T14 | FR-07, AC-22 | completed | none |
| `documentation/rules/ui-layer-rules.md` | Modify | T14 | FR-18, AC-48 | completed | Review cycle of PR 89: FND-41 |
| `documentation/rules/rest-layer-rules.md` | Modify | T14 | FR-18, AC-48 | completed | Review cycle of PR 89: FND-41 |
| `documentation/rules/provision-layer-rules.md` | Modify | T14 | FR-18, AC-48 | completed | Review cycle of PR 89: FND-41 |
| `.github/workflows/server-app-ci.yml` | Modify | T8 | FR-17, AC-45 | completed | none |
| `.github/workflows/server-app-cd.yml` | Modify | T8 | FR-17, AC-45 | completed | none |
| `scripts/validate-deploy-env.mjs` | Modify | T8 | FR-17, AC-45 | completed | none |
| `scripts/tests/validate-deploy-env.test.mjs` | Modify | T8 | FR-17, AC-45, AC-46 | completed | Review cycle of PR 89: FND-48 |

## Criteria without a contracted path

- `AC-47` — no Path map row names it in `Serves`. Startup refusal of missing or short Asaas secrets is delivered by the `packages/validation/src/environment/server-env-schema.ts` row (T3, FR-17, AC-45) and proven only by MV-06 against the integrated server.
