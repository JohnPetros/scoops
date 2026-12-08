---
description: Rules for infrastructure providers and external adapters used by server and web modules.
---

# Provision Layer Rules

These rules apply to shared providers under
`apps/server/src/shared/provision` and external adapters under
`apps/web/src/provision`.

## Shared providers have one server implementation

A technical capability used by more than one module must have a single
implementation under:

```text
apps/server/src/shared/provision/<concern>/
```

For example, date and time access belongs in:

```text
apps/server/src/shared/provision/datetime/datetime-provider.ts
```

Do not create one copy of the same provider inside each feature module.
Module-specific gateways and integrations remain owned by their module unless the
capability is intentionally shared.

Cross-module infrastructure adapters also live under shared provision. They implement an explicit
contract owned by the consuming core module and may depend only on contracts and registrations
exported by the authoritative provider module. They translate facts without moving business rules,
repositories, controllers, or policy into shared code. Do not create a separate root composition
module or `apps/server/src/compositions` tree for this wiring.

## Core declares the contract

The infrastructure-independent contract belongs in `packages/core/src/shared/interfaces` for a
general technical capability, or in the consuming core module when the capability serves one
module. The server provider implements that contract.

```ts
@Injectable()
export class DatetimeProvider implements DatetimeProviderContract {
  now(): Date {
    return new Date()
  }
}
```

Core code must depend on the contract, never on NestJS, configuration services, or
the concrete server provider.

Provider methods must expose the smallest capability the domain needs. For date
and time, use `now(): Date`; do not expose an entire third-party date library.

## ProvisionModule owns registration

The shared `ProvisionModule` must register and export shared provider
implementations. Feature modules import `ProvisionModule` to make them available
to controllers and other server adapters.

When a shared provider implements a module-owned contract, a focused shared provision module binds
the provider to the consuming module's injection token and imports only the provider module required
to resolve its exported dependency. The consuming feature modules import that focused shared module;
the base `ProvisionModule` remains limited to providers that are generally available without a
feature dependency.

Do not register duplicate provider implementations in feature modules and do not
instantiate providers manually in controllers.

## Current business time comes from DatetimeProvider

Any use case that needs the current date or time must receive `DatetimeProvider`
through its constructor and call `now()`. This includes creating or changing business
timestamps, selecting a current reporting period, evaluating deadlines, comparing
against today, and deriving date ranges from the current instant. Do not call
zero-argument `new Date()` or `Date.now()` inside a use case to obtain the current
time.

Constructing a `Date` from explicit input, a persisted timestamp, or deterministic
calendar parts remains allowed for parsing, normalization, range calculation, and
formatting. Such construction must not be used as a hidden replacement for
provider-backed current time.

This rule makes current time explicit, deterministic in unit tests, and replaceable
without changing domain behavior.

## Providers contain infrastructure concerns only

Provision-layer classes may wrap framework or environment APIs, normalize their
outputs, and expose them through core contracts. They must not implement business
rules or orchestrate module use cases.

Environment access must be wrapped by the shared environment provider instead of
reading `process.env` throughout feature modules.

## Web integrations use a client plus an owning adapter

Web integrations with third-party services use this shape:

```text
apps/web/src/provision/<concern>/<provider>/
├── <provider>-client.ts
└── <provider>-provider.ts or the owning realtime channel
```

The client file creates the configured singleton client. A provider factory or
owning realtime channel receives an optional client dependency, defaulting to
that singleton, and exposes the application contract implemented by the
integration:

```ts
export const CookieAuthProvider = (
  client: AuthClient = authClient,
): AuthProvider => {
  return {
    // adapter operations
  }
}
```

This keeps the integration replaceable in tests and keeps third-party calls out
of contexts, widgets, route middleware, and services. A realtime channel may
also own the shared EventSource lifecycle, validation, retry, fan-out and
cleanup when direct channel subscriptions are the intended application boundary.
A public, credential-free, read-only lookup that the browser calls directly, such as the
ViaCEP postal-code lookup, is not a provision integration. It holds no secret, session or
lifecycle, so it is a REST service in `apps/web/src/rest/services/` over a second
`RestClient` without credentials, with its response mapper in `apps/web/src/rest/mappers/`.
Any web integration that needs a credential, a session, a subscription or cleanup still
follows the client-plus-adapter shape above.

Web authentication uses
credentialed requests and an `HttpOnly` cookie issued by the server; browser
code must not read, persist, or synthesize session tokens. Better Auth secrets
and email-provider credentials belong to server infrastructure and must never be
bundled into the web app.

Transactional email adapters belong to Communication provision. A
Communication-owned `EmailProvider` contract may have a Resend implementation
for staging/production and an SMTP implementation for local Mailpit. Identity
publishes its facts through domain events and must not depend on either adapter.

The provider or channel should map third-party responses to core structures and
preserve the owning application contract. The shared auth context or realtime
shell consumes the adapter result and owns only React state and subscription
lifecycle.

## Providers and channels are tested through consumers

Provider implementations, provider factories, realtime channels and external
adapters must not receive dedicated test files. Their infrastructure behavior is
covered through the owning consumer boundary: use-case tests mock provider
contracts, while controller, widget, route, or browser integration tests
exercise observable application behavior. Do not place a provider or channel
test inside an allowed widget directory to bypass this rule.

## Provider tests use mocks, not fakers

Use-case unit tests must mock provider contracts with
`vitest-mock-extended`. Do not create faker factories for datetime, environment,
storage, or other providers.

Configure mocked provider methods with explicit deterministic values:

```ts
const datetimeProvider = mock<DatetimeProviderContract>()
const now = new Date('2026-07-24T12:00:00.000Z')

datetimeProvider.now.mockReturnValue(now)
```

Domain fakers are reserved for entities and structures.
