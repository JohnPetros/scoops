---
description: Organization and implementation rules for module-owned database layers.
---

# Database Layer Rules

These rules apply to database code under `apps/server/src`.

## Database code belongs to the owning module

Each module must own its persistence implementation under:

```text
apps/server/src/<module>/database/
├── drizzle/
│   ├── mappers/
│   ├── models/
│   ├── repositories/
│   └── types/
├── <module>-database.module.ts
└── <module>-seeder.ts
```

A module must not define or import another module's tables, repositories, mappers,
or seed data. Cross-module relationships must use identifiers and the integration
mechanisms defined by the owning domains.

Every directory that exposes declarations must have an `index.ts` barrel. Barrel
files must only re-export declarations.

## Drizzle models are declarations, not classes

Drizzle schema declarations belong in
`database/drizzle/models`. Do not create schema classes or a module-local
`schema.ts`.

Declare each `pgTable`, `pgEnum`, or equivalent PostgreSQL declaration in its own
file. Model filenames must end in `-model.ts`, and exported values must end in
`Model`:

```ts
// intake-model.ts
export const intakeModel = pgTable('intakes', {
  // ...
})

// intake-status-model.ts
export const intakeStatusModel = pgEnum('intake_status', [
  // ...
])
```

Shared infrastructure may own persistence that has no business-module owner. For
example, the shared transactional outbox may keep its Drizzle models under
`apps/server/src/shared/database/drizzle/outbox/` because the outbox is a
transport boundary rather than an Identity, MRP, PDV, Billing or Communication
aggregate. It must still use `*-model.ts` declarations, persistence-only
`Drizzle*` types under a `types/entities/` subtree, and barrels at each exported
directory; the exception does not permit Core or feature modules to import those
Drizzle declarations. Its provider-neutral `OutboxDatabase` contract is intentionally shared by
the publisher and reprocessor and therefore belongs in `packages/core/src/shared/interfaces/`;
the Nest runtime injection token and Drizzle-specific implementation remain in Server infrastructure.

The shared database schema used by Drizzle and migration tooling must re-export
the models owned by every module. Models remain defined in their module.

Migrations belong to the shared database migration infrastructure and must be
generated from that shared schema barrel. Do not hand-maintain a second schema
representation inside a feature module.

## Persistence types translate Drizzle records

Types that represent rows returned by Drizzle belong in:

```text
database/drizzle/types/entities/
```

Shared outbox persistence types use the equivalent
`apps/server/src/shared/database/drizzle/outbox/types/entities/` subtree.

Name them with the `Drizzle` prefix and infer them from the corresponding model:

```ts
export type DrizzleIntake = InferSelectModel<typeof intakeModel>
```

Do not leak a Drizzle row type into `packages/core` or use it as a domain entity.
Persistence-only insert, join, or projection types must stay under the module's
`database/drizzle/types`.

## Mappers define the persistence boundary

Every repository that returns domain data must use a mapper from
`database/drizzle/mappers`.

A mapper must expose `toDomain` when converting a persisted record into a domain
object. Do not add `toDrizzle` merely to copy an object unchanged. Add a write-side
mapping method only when the database representation genuinely differs from the
domain input.

The mapper is responsible for representation differences, including converting
database `null` values to domain `undefined` values when the domain declares a
property as optional.

```ts
export class DrizzleIntakeMapper {
  static toDomain(record: DrizzleIntake): Intake {
    return {
      ...record,
      closedAt: record.closedAt ?? undefined,
    }
  }
}
```

Mappers must not contain business rules. Business decisions belong to core use
cases.

## Repository contracts belong to core

Repository interfaces must be declared by the owning module under:

```text
packages/core/src/<module>/interfaces/
```

Repository names are plural, such as `IntakesRepository`. Method and parameter
names must describe the operation and target explicitly.

Repository methods describe persistence capabilities, not business actions or
use-case vocabulary. A use case translates domain intent into the generic
persistence operation before calling the repository. For example, Entry and
Write-off map to positive and negative quantities respectively, while an
accumulator repository exposes `add`; it must not expose methods named
`entry`, `writeOff`, `adjustStock`, or accept a domain operation enum merely to
decide the arithmetic direction.

Use the following write vocabulary:

- `add(input)` inserts one record.
- `add(target, signedQuantity, constraints?)` atomically adds a signed numeric
  quantity when the repository owns an accumulator or balance. Positive and
  negative values express arithmetic direction; domain intent is mapped by the
  caller. Optional persistence constraints may guard the resulting value.
- `addMany(inputs)` inserts several records.
- `replace(id, changes, ...)` updates an existing record.
- `remove(id)` removes one record.
- `removeAll()` removes all records, only for explicit maintenance or seed
  workflows that require a full reset.

Do not use the ambiguous method name `save` for inserts or updates. Use explicit
parameter names such as `intakeId`, `changes`, and `expectedVersion` instead of
generic names such as `id`, `data`, or `value` when context would otherwise be
lost.

Do not use `delete` or `deleteAll` as repository method names; use `remove` or
`removeAll` instead.

Creation and update inputs are domain types, not database types. A repository
must not accept a Drizzle model or expose query-builder details in its contract.

Do not overload one repository's `add` method with both insertion and numeric
addition. Choose the form that matches the resource represented by that
repository. Numeric-add parameters must be explicit—such as `signedQuantity`
and `minimumQuantity`—rather than generic `value` or a domain-specific command.
The implementation must perform the addition atomically in the database; it
must not read the current value and then issue an absolute replacement.

`addMany` must:

- return an empty array without querying the database when its input is empty;
- perform one batch insert rather than one insert per item;
- return all inserted records mapped to domain objects.

## Drizzle repositories implement core contracts

Concrete repositories belong in `database/drizzle/repositories` and use the
`Drizzle<Plural>Repository` naming pattern:

```ts
@Injectable()
export class DrizzleIntakesRepository implements IntakesRepository {
  // ...
}
```

They must use the shared Drizzle database infrastructure, map returned rows to the
domain, and implement exactly the semantics declared by the core contract.
Repositories may compose queries and enforce persistence concerns such as
optimistic version matching, but they must not decide business policy.

## PostgreSQL realtime wake-ups belong to infrastructure

PostgreSQL `LISTEN/NOTIFY` is a post-commit wake-up mechanism, not a second
source of truth. A trigger may publish only the minimum identifiers needed to
locate a committed record, such as the notification, recipient, and
establishment IDs. The durable row in PostgreSQL remains authoritative;
notifications that roll back must not produce a delivery, and the wake-up
payload must never be treated as the complete domain object.

The process-level Communication subscriber must use a dedicated `LISTEN`
connection. It must validate the wake-up payload before querying, perform a
committed-row lookup scoped by the notification, recipient, and establishment
identifiers, and fan out the resulting complete domain notification to its
subscribers. A subscriber must not emit an unscoped row, reconstruct a domain
notification from the wake-up payload, or replay missed records.

The subscription port belongs to Core. Database infrastructure implements that
port and exposes complete domain notifications to the owning use case. The
repository capability used to resolve a wake-up must remain recipient- and
establishment-scoped and return no record when any scope identifier does not
match. Do not widen a lookup-by-ID for realtime delivery merely because the
event originated inside the database.

Subscriber lifecycle, reconnect, shutdown, malformed-payload handling and
diagnostic error handling belong to the infrastructure adapter. These concerns
must not leak into Core repository contracts or use cases. A process subscriber
must be registered as a singleton for its Communication channel and clean up
its listener and callbacks during application shutdown.

Migration files own PostgreSQL trigger and function definitions, including the
canonical `pg_notify` channel name. Keep channel naming in the migration and
the corresponding infrastructure registration aligned; do not create trigger
definitions from application startup code or feature repositories. Migrations
must preserve the transaction boundary: the trigger publishes only after a
successful commit and does not provide rollback or replay behavior.

Database adapters may enforce persistence integrity and query scope, but they
must not apply business filtering such as actor eligibility, current-session
validation, subscription capacity, queue limits, or delivery policy. Those
decisions belong to Core use cases after the adapter has resolved the scoped
committed domain record.

## Repositories do not receive tests

Do not create test files for repository implementations, mappers, Drizzle models,
or database adapters. This prohibition applies to both isolated unit tests and
Testcontainers integration tests whose direct subject is a repository.

Business behavior must be covered by core use-case tests with mocked repository
contracts. Database behavior is validated indirectly through the server integration
tests for controllers or complete application flows that consume the repository.
Do not expose a concrete repository through a fixture solely to test it directly.

## Shared transaction context coordinates infrastructure participants

`DatabaseTransactionContext` is shared database infrastructure. It binds the
current Drizzle transaction to one asynchronous execution chain so independently
injected repositories and infrastructure participants can reuse the same commit
boundary without placing those participants in a feature database-scope object.
The implementation must isolate concurrent requests, support nested access to the
same transaction, clear context after completion, and never expose Drizzle types
to Core.

A use case that requires state/event atomicity must call
`scope.eventsRepository.add(event)` inside its owning `database.run` callback.
The provider-neutral `EventsRepository` is part of every module database scope;
its Server implementation writes through the active transaction. Do not use
process-global mutable transaction variables or pass transaction objects through
Core contracts. Messaging/application integration tests must prove shared commit,
rollback, concurrent isolation, and the standalone behavior; do not create a
repository-only test that violates this Rule's testing boundary.

## Repository injection uses module tokens

Each module must declare its repository tokens under
`apps/server/src/<module>/constants`, following this shape:

```ts
export const INTAKE_REPOSITORIES = {
  intakes: Symbol('INTAKE_REPOSITORIES.intakes'),
} as const
```

All repository tokens must be `Symbol` values. Do not use string tokens such as
`'identity:clients-repository'`, even when the string is namespaced. Consumers
must always import and use the exported token constant; they must not recreate a
symbol or use a token literal directly.

The module database provider must register the concrete repository and bind the
token with `useExisting`. Export the token so consumers inject the interface
without depending on the Drizzle implementation:

```ts
{
  provide: INTAKE_REPOSITORIES.intakes,
  useExisting: DrizzleIntakesRepository,
}
```

Consumers must use `@Inject(INTAKE_REPOSITORIES.intakes)` with the core repository
interface as the TypeScript type. Never inject the concrete Drizzle repository
outside database infrastructure.

## Every module owns a seeder

Every persisted module must provide an injectable seeder at:

```text
apps/server/src/<module>/database/<module>-seeder.ts
```

The seeder must receive the module repository through its repository token and
delegate bulk insertion to `addMany`. It receives domain creation records; it must
not duplicate insert queries, construct Drizzle rows, or invent identifiers owned
by another module.

Register and export the seeder from the module's database module so application
bootstrap and integration tests can reuse the same entry point.

Seeders must also follow these rules:

- expose `clear()` for destructive reset and `run()` for data insertion;
- implement `clear()` through the injected repository contracts and their
  `removeAll()` methods; never import `DrizzleClient`, `DrizzleDB`, models,
  query builders, or SQL into a seeder or the seed orchestration entrypoint;
- make `clear()` a complete module reset: every table owned by the module must
  be emptied before any module `run()` begins. Delete dependent rows in
  reverse foreign-key order, including rows protected by `RESTRICT`; clearing
  only a root table or relying on database cascades is insufficient;
- implement `run()` through repository methods, normally `addMany()`, and pass
  domain creation records rather than persistence rows;
- use domain fakers for generated development records. Fixed credentials or
  other values required to make a development account usable may remain
  explicit;
- keep cleanup ownership inside module seeders. The central orchestrator must
  call every module `clear()` before calling any module `run()`, and must call
  module clears and runs in dependency order when cross-module foreign keys
  require it;
- centralize execution in `apps/server/src/shared/database/seed.ts`. It must
  verify `SCOOPS_SERVER_APP_MODE` is `dev` or `stg` before any cleanup or
  insertion, abort in every other mode, and close the Nest application context in
  a `finally` block;
- take the seed accounts' password from `SCOOPS_SEED_USER_PASSWORD`, parsed by
  the shared seed env schema. In `dev` it is optional and falls back to the
  public development password `12345678`. In `stg` it is required and must not
  be that public password, because the repository is public and staging is
  reachable from the internet. Never log or print the password;
- expose the operation through the server's `db:seed` command. Running seeds
  must never be part of application bootstrap or any deployment. The staging
  database is reseeded only when someone runs `db:seed` against it by hand.

## Server imports use aliases

Imports between files inside `apps/server/src` must use the `@/` alias. Keep
package imports such as `@nestjs/common` and `@hms/core/...` unchanged. Do not
introduce long relative imports between server modules.
