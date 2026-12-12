---
description: Developer tooling used in the Scoops monorepo for installation, local development, validation, testing, database work, messaging, and local infrastructure.
---

# Tooling

This document describes how to install, run, validate, and test the Scoops
monorepo. For application architecture and runtime technology choices, see
[`architecture.md`](./architecture.md).

## Requirements

- **Node.js** `>= 20.0.0`, as declared by the root `package.json` and required by Vitest 4.
- **pnpm** `9.0.0`, pinned through the root `packageManager` field.
- **Docker Engine with Docker Compose** for the local PostgreSQL, Mailpit, and
  Inngest services. MinIO is optional local infrastructure reserved for future
  object-storage work.

Enable Corepack so the repository's pnpm version is selected automatically:

```bash
corepack enable
pnpm install
```

## Monorepo layout

The repository is a pnpm workspace configured by `pnpm-workspace.yaml`:

```text
apps/
├── server/       NestJS backend
└── web/          TanStack Start frontend

packages/
├── core/         Shared domain entities, events, contracts, and use cases
├── validation/   Shared Zod schemas for application boundaries
└── email/        Communication-owned React Email templates and renderers
```

Run a command in one workspace with `--filter`:

```bash
pnpm --filter web dev
pnpm --filter server dev
pnpm --filter @scoops/core check:types
pnpm --filter @scoops/validation check:types
```

## Package management with pnpm

Install all workspace dependencies from the repository root:

```bash
pnpm install
```

Add a dependency to one application:

```bash
pnpm --filter web add <package>
pnpm --filter server add <package>
```

Add the local core package to an application with the workspace protocol:

```bash
pnpm --filter server add @scoops/core@workspace:*
```

Add the shared Validation package only to a workspace that consumes its schemas:

```bash
pnpm --filter web add @scoops/validation@workspace:*
pnpm --filter server add @scoops/validation@workspace:*
```

Commit `pnpm-lock.yaml` whenever dependency declarations change. Use pnpm for
workspace installation and dependency updates; do not generate a new npm lockfile
for workspace changes.

## Environment setup

The repository provides separate templates for Docker Compose and both runnable
applications:

```bash
cp .env.example .env
cp apps/server/.env.example apps/server/.env
cp apps/web/.env.example apps/web/.env
```

The root `.env` configures Docker Compose. The server `.env` configures NestJS,
PostgreSQL, Better Auth, trusted origins, cookie scope, email delivery, local
service URLs, and Inngest. The web `.env` contains browser-safe Vite variables;
only variables prefixed with `VITE_` are exposed to browser code.

Local email uses SMTP through Mailpit. Staging and production use Resend through
server-only `RESEND_API_KEY` and sender configuration. Better Auth secrets,
Resend keys, SMTP credentials, database URLs, and real production credentials
must never be committed or exposed through `VITE_` variables.

## Task orchestration with Turborepo

Turborepo is configured in `turbo.json`. The functional root orchestration
commands are:

| Root command | Behavior |
| --- | --- |
| `pnpm build` | Runs each workspace `build` task and builds dependencies first. |
| `pnpm dev` | Runs persistent development tasks without caching. |
| `pnpm format` | Formats the complete repository with Biome. |

The repository currently names workspace validation scripts `check:lint` and
`check:types`, while the root Turbo tasks are named `lint` and `check-types`.
Until those names are aligned, run validation through the workspace commands
documented below instead of assuming `pnpm lint` or `pnpm check-types` validates
every workspace.

## TypeScript

Each workspace owns its TypeScript configuration and version:

- `apps/web` uses bundler resolution, JSX, the `@/*` source alias, and strict
  no-emit checks.
- `apps/server` uses NodeNext resolution, NestJS decorators, the `@/*` source
  alias, and emits its build to `apps/server/dist`.
- `packages/core` uses bundler resolution, no emit, package subpath exports, and
  internal aliases such as `#identity/*`, `#billing/*`, and `#shared/*`.
- `packages/validation` uses bundler resolution, no emit, a root package export,
  and source-backed ESM imports with explicit `.ts` extensions internally.
- `packages/email` uses NodeNext resolution, JSX, strict no-emit checks, and
  the public `@scoops/email/templates` export.

Run type checks independently:

```bash
pnpm --filter web check:types
pnpm --filter server check:types
pnpm --filter @scoops/core check:types
pnpm --filter @scoops/validation check:types
pnpm --filter @scoops/email check:types
```

## Linting and formatting with Biome

Biome is configured centrally in `biome.json`.

- Formatting uses two spaces, a line width of 90, single quotes, JSX single
  quotes, and semicolons only as needed.
- The CSS parser recognizes Tailwind directives.
- Generated route metadata, build output, and local infrastructure volumes are
  excluded from formatting or linting as appropriate.
- Import organization is disabled so repository import grouping remains
  intentional and follows
  [`rules/code-conventions-rules.md`](./rules/code-conventions-rules.md).

Format the repository:

```bash
pnpm format
```

Check each workspace's source:

```bash
pnpm --filter web check:lint
pnpm --filter server check:lint
pnpm --filter @scoops/core check:lint
pnpm --filter @scoops/validation check:lint
```

## Complexity analysis with CodeMultiVitals

CodeMultiVitals is pinned in the root `package.json` and lockfile. The
repository configuration in `.code-multivitals.json` sets the warning and error
limits for cyclomatic complexity, cognitive complexity, function length, nesting
depth and Halstead volume. A value above a limit reaches that level.
`scripts/check-complexity.mjs` measures production source with the CodeMultiVitals
analyser, excluding tests and generated route metadata.

The gate judges a change, not the whole codebase. It measures each changed source
file on the target branch and in the change, in the same run, so no baseline file
is committed. Functions are matched by file and name, never by line number, and
git rename detection follows moved files. Each function is then compared metric by
metric:

| Function and metric on the target branch | Blocking result |
| --- | --- |
| New function | Any metric over its error limit |
| Metric at or below its error limit | It goes over the error limit |
| Cyclomatic complexity, cognitive complexity or nesting depth over the error limit | Any increase |
| Function length or Halstead volume over the error limit | An increase of more than 10% |

Warnings do not block. The output lists the metrics that are newly at warning
level. The maintainability index is not part of the gate.

Cyclomatic complexity and function length include nested functions, while the
other three metrics cover only the function's own code. Adding a branching handler
inside a React hook or component therefore raises the outer function's cyclomatic
complexity too.

Run the gate on every workspace, comparing the working tree, including untracked
files, with the point where the branch left `origin/main`:

```bash
pnpm check:complexity
```

Run the same gate for one workspace:

```bash
pnpm --filter @scoops/core check:complexity
pnpm --filter @scoops/validation check:complexity
pnpm --filter server check:complexity
pnpm --filter web check:complexity
pnpm --filter @scoops/email check:complexity
```

Fetch `origin` first so the comparison is current. Use `--base <git-ref>` to
compare with another branch and `--head <git-ref>` to measure a commit instead of
the working tree.

Keep these limits of the comparison in mind:

- A renamed function, or a function moved to another file, counts as new.
- A file counts as new when git does not recognize its rename. Rename tracked
  files with `git mv`, so a local run can follow them.
- Size can still grow by up to 10% in each pull request.
- The analyser reads every file as TSX. The gate fails on a changed file it cannot
  parse, such as a `.ts` generic arrow written `<T>() => {}`; write `<T,>() => {}`.

Core, Validation, Server, Web and Email CI each have a separate `Complexity` job.
It runs the checker tests, then the gate for that workflow's production source
against the pull request's target branch (`--base HEAD^1`), and writes the result
to the job summary. Changes to the CodeMultiVitals configuration, dependency
lockfile, complexity scripts or their tests also trigger the relevant jobs.

When there are blocking results or new warnings, or the gate cannot measure the
change, the job also comments on the pull request through
`scripts/comment-complexity-report.mjs`. Each workspace keeps one comment and
updates it on later runs, including to `PASS`. A pull request with nothing to
report gets no comment, pull requests from forks are not commented, and a failure
before the gate runs, such as in the checker tests, posts nothing.
`--output <path>` writes the report that the comment publishes.

## Architecture boundaries

Each workspace exposes a `check:architecture` command backed by Dependency Cruiser. Its
shared `.dependency-cruiser.mjs` policy parses TypeScript dependencies and enforces the
dependency direction documented in
[`architecture.md`](./architecture.md): Core remains framework-independent, Validation
depends only on Zod and Core structures, Web cannot import authoritative server or
use-case implementation, and Server shared/module boundaries remain explicit.

Run every architecture check from the repository root:

```bash
pnpm check:architecture
```

The repository also enforces test ownership through an explicit allowlist in
`test-integrity.config.mjs`. Only sources classified as `required` or `allowed`
may own direct tests. Sources classified as `indirect`—for example the Inngest
broker, repositories, database adapters, REST services, and query/action hooks—
must be tested through their consumers and cannot have corresponding test files.
Web UI direct tests are limited to widget folders under `apps/web/src/ui/**/widgets`;
context, storage, query/action-hook, and provider tests are not direct-test
boundaries; the integrity checker also rejects tests that import a provision or
provider implementation, even when the test is placed under an allowed widget
directory. Browser tests outside widget source folders are limited to the
explicit route and health smoke-test patterns in the same policy.

Run the check from the repository root:

```bash
pnpm check:test-integrity
```

Run one boundary independently:

```bash
pnpm --filter web check:architecture
pnpm --filter server check:architecture
pnpm --filter @scoops/core check:architecture
pnpm --filter @scoops/validation check:architecture
```

## Testing

### Web unit tests

The web application uses Vitest, Testing Library, and jsdom. Unit tests are
discovered from `apps/web/src/**/*.test.{ts,tsx}`:

```bash
pnpm --filter web test
```

### Web browser tests

Playwright runs browser integration tests from `apps/web/tests`. Route suites
under `apps/web/tests` use mocked transport and the shared fixture factory;
the repository does not permit committed suites under `apps/web/tests/integration`;
real-service scenarios are manual Playwright CLI evidence and require their
documented Server/PostgreSQL prerequisites. The committed route suite starts an isolated
Vite server on `http://127.0.0.1:4001` with the SSR-auth fixture enabled; override the
port with `PLAYWRIGHT_PORT` when needed. The current mocked notification SSE responses in
`tests/fixtures/communication-module-fixture.ts` and
`tests/communication/layouts/notification-toast.layout.test.ts` still set the allowed origin to
`http://localhost:4001`; use the default port for suites exercising those fixtures. An alternate
port can therefore pass the login health check while failing notification/CORS assertions.
Do not treat those failures as production-server authorization evidence or weaken the
assertions to accommodate them.

Use the Playwright CLI for all repository browser interaction, inspection and
validation, including manual or exploratory flows. Do not use `browser-use`, CDP
workflows or Playwright MCP.

Run locally only the Playwright files that cover the changed code, by naming them. Do not
run the complete Web browser suite locally; it is slow and CI owns it.

```bash
pnpm --filter web exec playwright test tests/pdv/pages/orders.page.test.ts
pnpm --filter web test:integration:ui
```

`pnpm --filter web test:integration` runs the complete suite and is reserved for CI. The
checked-in Web CI workflow runs only the mocked route suite:

```bash
pnpm --filter web exec playwright test tests --workers=1
```

Run a real-service scenario explicitly only after starting the required Server,
database, and Mailpit services; mocked route coverage is not persistence,
authorization, or external-email evidence.

For authenticated real-service scenarios, sign in through the Playwright CLI with
the local Manager and Operator seed accounts. Do not commit saved browser session
state or publish session credentials.

Browser screenshots used for validation are ephemeral. Write them to Playwright's
`test-results/` output or retain them as CI artifacts; do not write implementation
captures under `documentation/features/**/evidence/`.

The configured browser project is Chromium. Install the Playwright browser when
required by a new machine:

```bash
pnpm --filter web exec playwright install chromium
```

### Server tests

The server uses Vitest with a Node environment and requires Docker. Its tests are
split into two suites, declared as Vitest projects in
`apps/server/vitest.config.mts`. Test files run one at a time.

```bash
pnpm --filter server test
pnpm --filter server test:watch
pnpm --filter server test:coverage
```

These commands run both suites. The `test` command currently passes when no test
files are present.

#### Controller tests

HTTP integration tests under `src/<module>/rest/controllers/tests/`, backed by
Testcontainers PostgreSQL. Better Auth controller fixtures use the same standard
PostgreSQL contract and do not require an external authentication gateway. Tests
and lifecycle hooks have a 60-second timeout to allow container startup. See the
[controller testing rules](./rules/controllers-testing-rules.md).

```bash
pnpm --filter server test:controllers
```

The `controllers` project selects every server test outside the job suite, so a
test file in another location still runs.

#### Job tests

Inngest and Nest scheduled-job tests under
`src/<module>/messaging/**/jobs/tests/`.
`shared/messaging/inngest/inngest-fixture.ts` provides a Docker-backed Inngest
development server, and email jobs require the Mailpit service. Tests and
lifecycle hooks have a 120-second timeout. See the
[job testing rules](./rules/jobs-testing-rules.md).

```bash
pnpm --filter server test:jobs
```

The Core package uses Vitest for use-case unit tests:

```bash
pnpm --filter @scoops/core test
```

### Core mutation tests

Core uses Stryker with the Vitest runner, related-test selection and per-test
coverage analysis. Mutation commands require Node.js 22.18 or later (Node.js 22 is
used by Core CI). The mutation-specific Vitest config extends the normal config
with its experimental filesystem module cache disabled: enabling it can skip
related tests on subsequent mutants and produce false survivors. Mutation testing
targets only direct use-case files matching `src/**/use-cases/*-use-case.ts`.
Helpers such as `order-pricing.ts`, entities, structures, events, errors,
interfaces and shared supporting code remain consumed by use-case tests but are
not mutation targets. Tests, fixtures, fakers, declarations, generated files and
pure export barrels are also excluded. Web and Server do not have mutation suites.

Run against changed eligible Core use cases locally, or preview the selected scope:

```bash
pnpm --filter @scoops/core test:mutation
pnpm --filter @scoops/core test:mutation --dry-run
pnpm --filter @scoops/core test:mutation --base origin/main
```

Use `--files` with exact eligible package-relative use-case paths to select a scope explicitly;
globs are not accepted. `--all`, `--base` and `--files` are mutually exclusive.
Shared test/configuration changes require an explicit scope rather than assuming
that changed use-case files cover their impact. `--force` bypasses incremental
reuse; otherwise unchanged inputs may reuse guarded incremental results.
Supporting-code changes alone do not select mutation targets. When mutation proof
is needed for their effect on use cases, name the affected eligible use cases with
`--files`.

```bash
pnpm --filter @scoops/core test:mutation --files src/pdv/use-cases/update-sales-channel-use-case.ts
pnpm --filter @scoops/core test:mutation --all
pnpm --filter @scoops/core test:mutation --all --force
```

To reproduce one CI shard locally:

```bash
pnpm --filter @scoops/core test:mutation --all --shard 1/4 --force
```

`--shard N/M` requires `--all`, with a one-based index. Eligible files are assigned
once to deterministic buckets, balancing source bytes as an estimate of mutation
work. Their union is the complete use-case scope. Each shard needs a separate
checkout when run concurrently because report paths are shared within a checkout.
A single shard is partial mutation evidence, not proof for the complete package.

HTML and JSON reports are ignored outputs under `packages/core/reports/mutation/`.
A dry run is not executed mutation evidence. An empty selection fails with guidance
to choose an explicit scope or `--all`; it never silently falls back to a full run.

Core CI runs four parallel `Mutation` shards that collectively run every eligible
Core use case, regardless of the local selection. Each uses
`--all --shard N/4 --force` and uploads its own HTML/JSON reports even when
execution fails.
`fail-fast: false` lets the other shards finish if one fails. No static mutants or
mutation operators are skipped. Sharding reduces elapsed CI time by using more
runner resources; the actual result depends on runner capacity and queue time.
Changes to the mutation launcher, report writers, score checker and their tests
also trigger Core CI. The job fails when the Stryker process exits unsuccessfully;
individual mutant `RuntimeError` results remain in reports and do not independently
fail a shard command. CI measures both the PR candidate and its target branch in
the same workflow run. Each revision uses its own source, workspace manifests,
lockfile, regular Vitest configuration and dependencies. The target-branch run may
use the same pinned Stryker CLI/runner and mutation-only harness required to execute
the comparison, but it must not inherit candidate dependencies, regular test
configuration or `node_modules`. After the shards finish, a separate `Mutation score` job
combines each revision's JSON reports and applies a hybrid gate:

- an included module must score at least 70%; a module already below 70% on the target branch
  must not drop;
- a new eligible use-case source file, and a changed one that was at or above 70% on the target
  branch, must score at least 70%;
- a changed file already below 70% on the target branch must not drop, unless it reaches 70%;
- every unchanged eligible use-case file in an included module must preserve or improve its
  target-branch score.

Scores are compared exactly, without rounding or any allowed decrease.

The included modules are Analytics, Communication, Identity, MRP and PDV. The job
uploads its complete score/comparison report even when a gate fails. Billing
is temporarily excluded from module and per-file thresholds because its current use-case mutants have no related tests
and cannot produce a meaningful score. Remove this exclusion once Billing tests
cover its use cases, and then require its score to meet the same rules. For every
included module, no scoreable mutants fails closed. A file that had no scoreable
mutants on both revisions remains N/A; if only one revision is scoreable, the
candidate must meet the 70% floor. Missing,
incomplete or invalid base/candidate reports and a missing comparable baseline for
an unchanged file also fail closed. A stale report from an earlier run cannot
substitute for the same-run target-branch measurement.
Scores use killed plus timed-out mutants divided by all mutants except Ignored, RuntimeError
and CompileError, as Stryker classifies them. Uncovered mutants, survivors and any unfinished
or unknown status count against the score.

Each shard labels mutation results by module (Analytics, Billing, Communication,
Identity, MRP and PDV) in the GitHub Actions summary and the artifact's
`module-summary.md`. Rows show files, mutant totals, the shard-local mutation score,
and separate outcome counts, including uncovered mutants and execution errors. Each summary covers only its
shard; a module's full results span the four artifacts. This grouping does not
change the deterministic source-size-balanced partition or mutation acceptance.
When execution produces no JSON report, no module result is claimed.

The package passes mutation CI only if all required base/candidate shard jobs and
the hybrid score gate pass. The complete score and per-file comparison report is
published as the `core-mutation-score-*` workflow artifact. The module score table
is automatically posted as a pull request comment, and CI updates the same comment
on later runs. Fork pull requests receive the Actions summary and artifact but skip
the comment because their workflow token cannot safely receive pull-request write
permission.

The initial Stryker 10/Vitest 4.1.10 run exposed runner `RuntimeError` results for
notification-stream loop mutations: the runner can fail to stringify an unhandled
error with `TypeError: Cannot convert object to primitive value`. Keep those results
visible as incomplete proof for the affected scope; do not count them as killed
mutants or accepted semantic evidence.

For changed business rules or correctness-critical logic in eligible Core use cases,
the Spec must define the required targeted mutation scope and semantic pass conditions.
Evaluation records the actual scope, command, results and report paths, with
dispositions for surviving, uncovered and equivalent mutants and execution errors.
Strengthen behavior assertions for actionable gaps without weakening ordinary test
ownership or coverage gates. Stryker completing successfully proves execution,
not acceptance; applicable mutation pass conditions must also be satisfied.

### Unit-test coverage

Core, Server and Web use Vitest's V8 coverage provider. Coverage includes unimported production
source files so an untested file remains visible at `0%`; tests, fixtures, generated route
metadata and pure export barrels are excluded where applicable. Server coverage also excludes
the development seed script, `apps/server/src/shared/database/seed.ts`, which no test boundary
owns.

Run all coverage suites from the repository root:

```bash
pnpm test:coverage
```

Run one workspace independently:

```bash
pnpm --filter @scoops/core test:coverage
pnpm --filter server test:coverage
pnpm --filter web test:coverage
```

Each workspace writes ignored HTML, JSON and LCOV reports to its local `coverage/` directory and
prints a text summary. CI runs these commands and enforces the measured no-regression floors
configured in each Vitest file. Falling below any statements, branches, functions or lines floor
makes Vitest exit non-zero and fails the CI job. Automatic threshold updates are disabled. These
floors are not the quality target and must never be lowered to make a change pass.

Server CI runs the controller and job suites as separate jobs through `test:blob`, which records
coverage without enforcing floors on a partial run. The `Server coverage` job then runs
`test:coverage:merge` to combine both reports and enforce the Server floors.

After a workspace coverage gate passes, its CI workflow writes the metrics to the GitHub Actions
job summary and creates or updates that workspace's coverage comment on internal pull requests.
The complete HTML, JSON and LCOV output is uploaded as a workflow artifact with 14-day retention.
Pull requests from forks still receive the job summary and artifact, but skip the comment because
their workflow token cannot safely receive pull-request write permission. No external coverage
service or upload token is required.

| Workspace | Statements | Branches | Functions | Lines |
| --- | ---: | ---: | ---: | ---: |
| Core floor | 82.8% | 79.8% | 86.8% | 83.9% |
| Server floor | 77.2% | 61.4% | 79.6% | 80.0% |
| Web floor | 56.6% | 54.3% | 57.5% | 58.3% |
| Project target | 85.0% | 80.0% | 85.0% | 85.0% |

Floors sit about one point below the results measured on 2026-11-26. Raise them when the measured
results rise.

Pull requests also gate the coverage of changed lines. In the same CI job,
`scripts/check-changed-coverage.mjs` compares the workspace LCOV report with the lines the pull
request adds or modifies under that workspace's `src/`, and requires at least 80% of the changed
executable lines and 70% of the branches on changed lines. Files that the coverage configuration
excludes are not measured, and a change with no executable lines passes. Web coverage comes from
unit and widget tests only, so Playwright route tests do not count toward this gate. The result is
appended to the workspace coverage comment. To reproduce it after a workspace coverage run:

```bash
node scripts/check-changed-coverage.mjs web apps/web/coverage/lcov.info --base "$(git merge-base origin/main HEAD)" --working-tree
```

`--working-tree` also measures uncommitted and untracked lines.

The project target is at least 85% lines, statements and functions and 80% branches in every
workspace. New and materially changed behavior must add scenario-complete tests and improve or
preserve the workspace result until those targets become the enforced floors. Coverage
percentages supplement behavioral assertions; they do not prove acceptance, authorization,
failure, persistence, integration or user-journey correctness by themselves.

## Frontend tooling

The web application is built with TanStack Start, TanStack Router, React, Vite,
Tailwind CSS, and Nitro.

| Command | Purpose |
| --- | --- |
| `pnpm --filter web dev` | Start development on port 4000. |
| `pnpm --filter web generate-routes` | Regenerate `src/routeTree.gen.ts`. |
| `pnpm --filter web build` | Build the client, SSR bundle, and Nitro server output. |
| `pnpm --filter web start` | Run `.output/server/index.mjs`. |
| `pnpm --filter web preview` | Preview the Vite production build. |

`apps/web/src/routeTree.gen.ts` is generated by TanStack Router and must not be
edited manually. Nitro is enabled for production builds; development SSR is
served directly by TanStack Start and Vite.

Browser-visible configuration is validated in
`apps/web/src/constants/browser-env.ts`.

PostHog collection uses the build-time variables in `apps/web/.env.example`:
`VITE_POSTHOG_ENABLED`, `VITE_POSTHOG_PROJECT_TOKEN`, and
`VITE_POSTHOG_API_HOST`. Local development and tests force collection off. Deployed
builds default to off; when enabled, the project token and exact HTTPS API origin
are required and validated before bundling. Use separate PostHog projects for
staging and production. The project token is browser-visible and must not be an
admin or personal API key. Configure the project's **Discard IP data** privacy
setting before enabling collection. The staging image receives these values as
build arguments; do not put project values in source code or `.env.example`.

## Backend tooling

The server uses NestJS and its CLI:

| Command | Purpose |
| --- | --- |
| `pnpm --filter server start` | Start the server through NestJS. |
| `pnpm --filter server dev` | Start NestJS in watch mode. |
| `pnpm --filter server debug` | Start watch mode with the Node debugger. |
| `pnpm --filter server build` | Compile the server into `apps/server/dist`. |
| `pnpm --filter server prod` | Run the compiled `dist/main` entrypoint. |

The server imports `@scoops/core`, `@scoops/email`, and `@scoops/validation` through
package subpath exports. Its Nest build uses `apps/server/webpack.config.cjs` to
bundle those workspace packages into the server artifact while leaving normal Node
dependencies external. This prevents the production Node process from trying to
execute workspace TypeScript source exports directly.

### Database tooling

Drizzle Kit reads `apps/server/drizzle.config.ts`. It uses the shared schema
barrel and writes generated migrations to
`apps/server/src/shared/database/drizzle/migrations`.

Set `DATABASE_URL` in `apps/server/.env` before running database commands:

```bash
pnpm --filter server db:migration:generate
pnpm --filter server db:migration:apply
pnpm --filter server db:schema:push
pnpm --filter server db:studio
```

Use migration generation and application for tracked schema changes. Direct
schema push is intended for local development.

### Inngest tooling

The server exposes all registered background jobs through `/api/inngest`.
`AppModule` performs the single root registration with
`InngestModule.forRoot({ client, functions })`.

For local development, set `INNGEST_DEV=1` in `apps/server/.env` and run the
Docker Compose Inngest service. Production removes `INNGEST_DEV` and supplies
`INNGEST_EVENT_KEY` and `INNGEST_SIGNING_KEY` through the deployment environment.

Messaging implementation rules are documented in
[`rules/messaging-layer-rules.md`](./rules/messaging-layer-rules.md).

## Local infrastructure with Docker Compose

`docker-compose.yaml` and `volumes/` provide:

- standard PostgreSQL for business and Better Auth schemas;
- Mailpit for local email capture;
- optional MinIO plus an initialization container for future S3-compatible storage;
- the Inngest development server.

Start and inspect the stack from the repository root:

```bash
docker compose up -d
docker compose ps
docker compose logs -f
```

The default command does not start MinIO or its initialization container. They belong to
the `storage` Compose profile; start them only when needed:

```bash
docker compose --profile storage up -d
```

As of 2026-12-10, `quay.io` refuses anonymous pulls of both MinIO images, so the `storage`
profile fails on a machine that does not already have them.

Stop containers without deleting named data volumes:

```bash
docker compose down
```

Default local endpoints are:

| Service | URL |
| --- | --- |
| Web application | `http://localhost:4000` |
| Server application | `http://localhost:4444` |
| PostgreSQL | `postgresql://postgres:postgres@localhost:54322/postgres` |
| Mailpit UI | `http://localhost:54324` |
| Mailpit SMTP | `localhost:54325` |
| MinIO API | `http://localhost:9000` |
| MinIO Console | `http://localhost:9001` |
| Inngest UI/API | `http://localhost:8298` |

Ports and local credentials can be overridden in the root `.env`.

## Public tunnel with cloudflared

`cloudflared` gives the local server a temporary public HTTPS address. Use it when an
outside service must call your machine, such as the Asaas Sandbox webhooks during a local
checkout. Automated tests do not need it, and neither does cancelling or resuming a
subscription.

Install it on Debian or Ubuntu (amd64), including WSL. Builds for other systems are on the
[releases page](https://github.com/cloudflare/cloudflared/releases).

```bash
curl -L -o /tmp/cloudflared.deb https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64.deb
sudo dpkg -i /tmp/cloudflared.deb
cloudflared --version
```

Open a quick tunnel to the server, which needs no Cloudflare account. Replace `4444` if
you changed `SCOOPS_SERVER_APP_PORT`.

```bash
cloudflared tunnel --url http://localhost:4444
```

The command prints a `https://<random-name>.trycloudflare.com` address. For Asaas, set the
Sandbox webhook to that address followed by `/billing/webhooks/asaas`, use the value of
`ASAAS_WEBHOOK_TOKEN` as its authentication token, and subscribe the events that
`apps/server/src/billing/provision/asaas-billing-provider.ts` maps. The callback domain and
`localhost` restrictions are in
[Billing provider](infrastructure.md#billing-provider).

- The address changes on every start, so update the webhook each time.
- A 502 answer means the tunnel works but nothing is listening on that port.
- While the tunnel is open, anyone with the address can reach the local server, including
  the seed accounts and their known passwords. Do not share it, never open it over a
  database with real data, and stop it with `Ctrl+C` when you finish.

## Helper scripts

The repository provides prompt and agent synchronization helpers:

```bash
pnpm sync:commands
pnpm sync:agents
pnpm test:scripts
```

`sync-commands.mjs` synchronizes Markdown prompts from `documentation/prompts` into command files
for Cursor, Claude, and OpenCode, and generates matching local agent skills under
`.agents/skills`. It creates symlinks when supported and copies files as a
fallback.

`sync-agents.mjs` validates the canonical `documentation/agents/*-agent.md` contracts, removes
stale managed definitions, and generates matching Codex, Claude Code, and OpenCode agent
configuration.

`open-doop.mjs` (`pnpm doop [url]`) opens the Scoops Doop canvas in a dedicated Chrome
profile with background throttling disabled. See [`doop-rules.md`](rules/doop-rules.md).

`test:scripts` runs the tests under `scripts/tests` with Node's built-in test runner.

### Spec path implementation check

For legacy Specs or explicit required artifacts classified as `Create`, `Modify`,
`Generate` or `Remove`, check their declared paths against the filesystem and Git
state relative to `main`:

```bash
pnpm check:spec-implementation -- documentation/features/<domain>/<feature>/spec.md
```

Use `--base <git-ref>` to select another local baseline and `--json` for machine-readable output.
The command does not fetch. It requires every `Create`, `Modify`, `Generate` and `Remove` path to
have the corresponding final filesystem and Git-diff state, rejects duplicate or non-exact paths,
and ignores unrelated changed files. This is structural conformance only; semantic behavior and
test correctness remain owned by the Spec's validation commands and Evaluation evidence.
Run it on the integrated candidate when those declarations exist; rerun only when
a change invalidates its structural claims. Record results in Evaluation. New lean
Specs do not require exhaustive internal path inventories or this checker when
no classified paths exist; use their contracted checkers and inspect the scoped
diff and required artifacts instead.

## Commit conventions

Commit message conventions are documented in
[`rules/commit-rules.md`](./rules/commit-rules.md). The repository does not
currently configure Husky or commitlint hooks, so these conventions are not
automatically enforced by local Git hooks.

## GitHub Actions CI status

The repository contains five path-filtered GitHub Actions validation workflows. The workflow
files are authoritative for their exact triggers, path filters and commands; this section provides
the maintained summary:

- `.github/workflows/core-package-ci.yml` (`Core CI`) runs Core code, architecture, type
  and coverage checks as parallel jobs, alongside mutation testing and its score gate for
  Core and shared tooling inputs;
- `.github/workflows/validation-package-ci.yml` (`Validation CI`) runs Validation code,
  architecture and type checks as parallel jobs for Validation or Core inputs;
- `.github/workflows/email-package-ci.yml` (`Email CI`) runs only the complexity gate
  for Email template inputs;
- `.github/workflows/server-app-ci.yml` (`Server CI`) runs Server code, architecture,
  type, controller test, job test and build checks as parallel jobs for Server,
  Validation or Core inputs. A coverage job then merges both test reports, failing if
  either is missing, and enforces the Server floors;
- `.github/workflows/web-app-ci.yml` (`Web CI`) runs route generation with Web code,
  architecture, type, widget test with coverage, route test (mocked Playwright, in four
  shards) and build checks in parallel jobs for Web, Validation or Core inputs.
  Real-service browser scenarios are validated separately with their required
  Server/PostgreSQL environment.

Each Core, Validation, Server and Web workflow finishes its primary checks with an aggregate `Web`,
`Server`, `Core` or `Validation` job that requires all split validation jobs to pass.
These aggregate check names remain stable for branch protection; the individual jobs
expose the failing validation directly. Core mutation shards and their score gate remain
separate checks.

Each of the five workflows also has a separate `Complexity` job that runs the
[complexity gate](#complexity-analysis-with-codemultivitals) for its workspace.

Core, Server and Web validation run on matching pull requests. Validation also runs on
matching pushes to `main`. Separate
[`server-app-cd.yml`](../.github/workflows/server-app-cd.yml) and
[`web-app-cd.yml`](../.github/workflows/web-app-cd.yml) workflows
deploy matching pushes to `main` to Coolify staging. Merging a release PR into
`production` runs [`release.yml`](../.github/workflows/release.yml),
which tags the version, publishes the GitHub Release and deploys production. See
[`infrastructure.md`](./infrastructure.md) for environment topology. New GitHub
automation must use Scoops-specific workflow names, secrets and environment
variables.

## Recommended local validation

Before handing off a change, run only the checks for the code you changed. This covers every
check, not only tests: linting, types, architecture, complexity, coverage, mutation, builds and
test suites. CI runs the complete checks on the pull request.

Scope each check to the changed code where its tool allows it, and to the affected workspaces
otherwise:

```bash
pnpm --filter @scoops/core exec biome check src/pdv/use-cases/register-order-use-case.ts
pnpm --filter @scoops/core exec vitest run src/pdv/use-cases/tests/register-order-use-case.test.ts
pnpm --filter @scoops/core test:mutation --files src/pdv/use-cases/register-order-use-case.ts

pnpm --filter web check:types
pnpm --filter web exec playwright test tests/pdv/pages/orders.page.test.ts
```

### Check changed code

`pnpm check:changed` runs the local checks for everything changed since the branch left
`origin/main`, including uncommitted and untracked files. Fetch `origin` first.

```bash
pnpm check:changed
pnpm check:changed --dry-run
pnpm check:changed --tests apps/server/src/pdv/rest/controllers/tests/<name>.controller.test.ts
```

| Check | What it covers |
| --- | --- |
| Lint | Changed files |
| Complexity | Functions in changed source files |
| Types | Changed workspaces, and the workspaces that depend on changed source |
| Architecture | Changed workspaces |
| Script tests | Tests named after changed scripts |
| Test integrity | Runs when a test file changed |
| Core and Web tests | Tests that import a changed file (`vitest related`) |
| Server tests | Changed tests, and tests named after changed files |
| Changed-lines coverage | Changed lines, measured from the tests above |
| Playwright | Changed spec files only |
| Mutation | Changed eligible use cases, and those whose tests changed |

It runs no coverage floor, build or whole suite, although a widely imported Core or Web
file selects many tests. A Server controller test boots the whole application, so Server
tests are matched by name: `tests/<name>.test.ts` beside `<name>.ts`. Add other tests that cover a change with `--tests`. Notes at the end list
changes to shared code that may need a broader check, and changed UI whose Playwright files
you should run.

The command exits with 0 when every check passed, 1 when a check failed and 2 when a check
was skipped, such as Server tests without Docker. `REVIEW` marks a finished mutation run:
compare each file's score with 70%.

### Local check scope

- **Scope to changed files.** Lint with `biome check <changed files>`, test with
  `vitest run <path>` or `vitest related <changed files>`, run the Playwright files for the
  changed web routes, and mutation-test only the changed eligible use cases with `--files`.
- **Scope to affected workspaces.** Tools that analyze a whole project, such as `tsc`,
  dependency-cruiser and the complexity check, run only in the workspaces whose code, or whose
  dependencies' public contracts, changed. Do not run them in unrelated workspaces.
- **Run the broad version only when shared code changed.** Run a workspace's full unit suite,
  full coverage or build only when its shared code, such as fixtures, configuration, common
  widgets or generated artifacts, changed, or when a coverage floor needs checking.
- **Never run the complete Web Playwright suite locally.** CI runs it on the pull request.
- **Do not use an unrelated check as evidence.** Report unrelated failures, such as missing
  Docker or Mailpit services, separately and do not fix them as part of the change.
- Add Docker-backed integration checks only when persistence or external service behavior
  changes.

### SDD verification and evidence reuse

During implementation, use focused unit/component and static checks. After the candidate is
integrated, run only the checks for the changed code (see Local check scope), never the
complete Web Playwright suite; leave the complete checks to PR CI. Fix failures and rerun failed and affected
checks until passing. Review and conclusion reuse valid local
evidence. Later changes reopen checks whose claims or dependencies they affect;
role transitions, status updates and documentation-only handoffs do not require
another behavioral run. Keep Evaluation `ready` as a local checkpoint rather than
pushing a standalone status-only commit. After candidate PR CI passes, batch its
recorded results and the completed Spec/Evaluation state into one closure commit.
Required coverage floors and actual candidate- and final-head PR CI remain mandatory.
Record commands, test counts, fixtures and evidence limits in Evaluation; mocked
browser routes cannot establish real authenticated, persisted behavior.
