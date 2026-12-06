---
description: How Scoops changes move through GitHub, from branch and pull request to staging, release PR and production.
---

# GitHub Flow

This document defines how Scoops changes move through GitHub: branching,
commits, pull requests, review, CI, staging and production releases. The
environments and deploy mechanics behind it are in
[`infrastructure.md`](infrastructure.md).

Scoops uses a **trunk-based flow with a release branch** and two permanent
branches:

- `main` is the integration branch. Every change reaches it through a pull
  request, and every matching push deploys staging.
- `production` holds the version released to production. It changes only by
  merging release pull requests.

Every change starts from `main` and returns to `main`. A version reaches
`production` only through a release PR from `release/vX.Y.Z`, cut at an exact
snapshot of `main`.

---

## Permanent branches

| Branch       | Responsibility                    | Deployment                                                     |
| ------------ | --------------------------------- | -------------------------------------------------------------- |
| `main`       | Integration of approved changes   | Server and Web staging, on matching pushes                     |
| `production` | The published production version  | Server, then Web, to production after a release PR merges     |

Rules:

- do not develop directly on `main` or `production`;
- integrate changes through pull requests, and never push to `production`;
- start every working branch from the latest `origin/main`;
- open every regular pull request against `main`, never against a personal or
  intermediate branch;
- do not create production tags or GitHub Releases by hand: `release.yml`
  creates them after a release PR merges.

---

## Branch naming

Working branches follow this format:

```text
<category>/<short-kebab-case-description>
```

| Category   | Purpose                                         | Example                         |
| ---------- | ----------------------------------------------- | ------------------------------- |
| `feat`     | New functionality                               | `feat/global-search`            |
| `fix`      | Defect correction                               | `fix/pdv-change-rounding`       |
| `refactor` | Behavior-preserving restructuring               | `refactor/auth-session`         |
| `chore`    | Maintenance, configuration or infrastructure    | `chore/coolify-staging`         |
| `docs`     | Documentation                                   | `docs/pdv-payment-method`       |
| `design`   | Doop frames and design artifacts                | `design/product-category-palette` |
| `test`     | Test coverage or test infrastructure            | `test/mrp-stock-coverage`       |
| `ci`       | GitHub Actions and automation                   | `ci/release-workflow`           |

The release branch is the only other allowed shape:

```text
release/vX.Y.Z
```

A Spec delivery branch uses only `feat/`, `fix/` or `chore/`, as
[`prompts/conclude-spec-prompt.md`](prompts/conclude-spec-prompt.md) requires;
the other categories are for direct changes outside the Spec workflow.

Use only lowercase letters, numbers, `/` and `-`, keep the name tied to one
intent, and do not use `main` or `production` as the category. There are no
`hotfix/*` branches: an urgent production fix is a regular `fix/*` branch from
`main`, validated in staging and shipped as a patch release.

---

## Development cycle

### 1. Update `main` and branch from it

```bash
git switch main
git pull --ff-only origin main
git switch -c feat/global-search
```

### 2. Implement and validate

- Read the rules the change touches before the first edit, as
  [`AGENTS.md`](../AGENTS.md) and the [rule router](rules.md) require.
- Keep the change within its issue or Spec scope, and update the tests it needs.
- Run only the checks for the changed code (`pnpm check:changed`); CI runs the
  full suites. See [`tooling.md`](tooling.md#recommended-local-validation).
- Do not include secrets, `.env` files or unrelated local changes.

### 3. Commit

Commits are atomic and follow Conventional Commits, as defined in
[`rules/commit-rules.md`](rules/commit-rules.md):

```text
feat(web): add sign-up form validation
fix(server): keep the session cookie on the API origin
```

Do not bypass hooks or amend published commits.
[`prompts/commit-prompt.md`](prompts/commit-prompt.md) is the automated
procedure.

### 4. Synchronize with `main`

Before publishing, merge the latest `origin/main` into the branch; do not rebase:

```bash
git fetch origin main
git merge origin/main
```

Resolve simple textual conflicts in files the change owns and rerun the affected
checks. When a conflict touches business behavior, authorization, migrations or
generated files, stop and settle it with whoever owns the other change.

### 5. Publish and open the pull request

```bash
git push -u origin feat/global-search
```

Open or update the PR against `main` with `gh`, following
[`prompts/open-pr-prompt.md`](prompts/open-pr-prompt.md):

- the title is a short noun phrase, with no Conventional Commit prefix;
- the body keeps the sections the prompt defines, including
  `## PRD and Spec traceability`, which names the PRD and `PRQ-*` items the PR
  delivers or says it has none. The release PR reads that section to list the
  PRDs in each version.

### 6. Review and merge

Fix CI failures and review comments until the PR is mergeable. Resolve review
comments with
[`prompts/resolve-pr-feedback-prompt.md`](prompts/resolve-pr-feedback-prompt.md).
On a Spec delivery, CI failures go through
[`prompts/conclude-spec-prompt.md`](prompts/conclude-spec-prompt.md), which owns
the final CI gate and calls `implement-spec` for corrections. Merge into `main` only when the scope is reviewed, every actionable comment is
resolved, the required CI passes, the branch has no conflicts with `main`, and
any skipped validation or known risk is written in the PR.

A push to `main` deploys staging, so a PR that adds a required server secret
must not merge until that secret exists in Coolify for staging. Production needs
it before the release PR that carries the change merges. The secret list is in
[`infrastructure.md`](infrastructure.md).

---

## Continuous integration

Pull requests against `main` run the CI of every area their paths touch:

| Workflow                    | Checks                                                                 |
| --------------------------- | ---------------------------------------------------------------------- |
| `core-package-ci.yml`       | Code, architecture, types, coverage, complexity and mutation for Core  |
| `validation-package-ci.yml` | Code, architecture, types and complexity for Validation               |
| `email-package-ci.yml`      | Complexity for the Email templates                                     |
| `server-app-ci.yml`         | Code, architecture, types, controller and job tests, coverage and build |
| `web-app-ci.yml`            | Code, architecture, types, widget and route tests, coverage and build  |

Each workflow is filtered by paths, so a PR runs only the workflows of the
areas it changes. [`tooling.md`](tooling.md#github-actions-ci-status) describes
the jobs and the aggregate check names used for branch protection.

---

## Staging

A push to `main` that touches the Server or its packages runs
`server-app-cd.yml`, and one that touches the Web App or its packages runs
`web-app-cd.yml`, both against the `staging` GitHub environment. Each run builds
the image, pushes `stg-<sha>` to GHCR, validates and syncs the runtime settings
to Coolify, and deploys. The Server run applies the Drizzle migrations first.
The staging database is never reseeded by CD.

Validate the change in staging (`web-staging.scoops.com.br`) before it goes into
a release.

---

## Release pull request

When `main` is approved in staging, open a release PR:

```text
release/vX.Y.Z -> production
```

The release branch is created at the exact SHA of `origin/main` and receives no
further commits. Use the `open-release-pr` prompt
([`prompts/open-release-pr-prompt.md`](prompts/open-release-pr-prompt.md)): it
lists the included PRs and affected PRDs, chooses the Semantic Version, and
shows the draft for approval before creating the branch and the PR.

- The title is exactly `Release vX.Y.Z`, and the branch name matches it.
- The body becomes the GitHub Release notes.
- Do not enable auto-merge. A person merges the release PR after CI, review and
  staging validation.

### Merge and production deployment

Merging the release PR runs `release.yml`, which:

1. checks the title and the branch, and that the merged `production` tree equals
   the release branch tree;
2. creates the annotated tag `vX.Y.Z` on the merge commit;
3. publishes the GitHub Release from the PR body and comments the links on the PR;
4. deploys the Server to production, applying its migrations, and then the Web
   App, both against the `production` GitHub environment with `prod-<sha>`
   images.

The deploys are called from `release.yml` rather than triggered by the
published release, because events created with the workflow's `GITHUB_TOKEN`
never start other workflows. Release runs share the `scoops-production-release`
concurrency group, and each app's production deploy has its own group, so two
releases never deploy at the same time.

### Correcting an open release PR

The version lives in both the PR title and the branch name, and
`release.yml` requires them to match. Only the first two problems below
can be fixed on the open release PR.

| Problem                                       | Action                                                                                                                                                                   |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Wrong description, or a title that does not match a correct branch | Edit the same release PR                                                                                                                                  |
| Transient GitHub Actions failure              | Rerun the failed workflow                                                                                                                                                |
| Wrong version                                 | Close the release PR, then open a new one from a new `release/vX.Y.Z` branch cut at the intended `origin/main` SHA                                                     |
| Code defect or missing functionality          | Fix it through a PR into `main`. Then close the release PR and, with approval, delete its branch, and cut the release branch again from the new `origin/main` SHA |

Closing the old release PR keeps a superseded snapshot from being merged into
`production`, and deleting its branch lets the same version be cut again. Never
commit to `release/vX.Y.Z` or to `production` to repair a release, and do not
merge while CI or review is pending.

### After the merge

A defect found in production is fixed through `main` and shipped as a new patch
release, for example `v1.2.0 -> v1.2.1`. To redeploy or roll back without a new
release, run `server-app-cd.yml` or `web-app-cd.yml` by hand with
`environment: production`: use the current release tag as `ref` to redeploy it,
and the previous release tag only to roll back. A rollback does not undo
migrations, so a migration that cannot run backwards needs a forward fix.

---

## Lifecycle

The diagram shows the successful path.

```mermaid
flowchart LR
    mainStart(["main"])

    subgraph developmentPhase ["Development"]
        direction LR
        workBranch["Working branch"] --> localChecks["Commits and checks"]
        localChecks --> syncMain["Merge origin/main"]
        syncMain --> developmentPR["PR to main"]
        developmentPR --> reviewChecks{"CI and review pass?"}
    end

    subgraph stagingPhase ["Integration and staging"]
        direction LR
        mergeMain["Merge into main"] --> stagingDeploy["Staging deploy"]
        stagingDeploy --> stagingValidation{"Staging approved?"}
    end

    subgraph releasePhase ["Release"]
        direction LR
        releasePR["release/vX.Y.Z to production"] --> releaseChecks{"CI and review pass?"}
        releaseChecks --> mergeProduction["Merge into production"]
        mergeProduction --> productionRelease(["Tag, Release and deploy"])
    end

    mainStart --> workBranch
    reviewChecks -->|"Yes"| mergeMain
    stagingValidation -->|"Yes"| releasePR

    reviewChecks -.->|"No: update branch"| workBranch
    stagingValidation -.->|"No: create fix"| workBranch
```
