# 0013: Release preparation for 0.1.0

- **Status:** accepted
- **Date:** 2026-12-18

## Context

M7 in the [brief](../brief.md) asks for a README quick start, one docs page per package, an architecture overview, a benchmark table, at least 15 seed issues, and Changesets configured with every package at `0.1.0`, without publishing. It leaves open how docs pages relate to package READMEs, how versions reach `0.1.0`, what a publishable package contains, and how benchmark figures are chosen.

## Decision

**Versions come from Changesets, not hand edits.** One changeset marks all six packages as a minor change from `0.0.0`, and `changeset version` produced `0.1.0`, the changelogs and the updated internal dependency versions. This exercises the same path every later release takes. Internal dependencies stay pinned to exact versions, as Changesets writes them, so packages released together always resolve to each other. The private playground is ignored by Changesets but still has its `@marrowjs/*` versions updated, which npm workspaces need to keep linking the local packages.

**Each package ships `src`, `README.md`, `CHANGELOG.md`, `LICENSE` and `package.json`.** npm only includes a license file from the package's own folder, so the root `LICENSE` is copied into each package. Manifests gained `keywords`, `homepage`, `bugs` and `engines`. Before committing, the packed tarballs were installed into an empty project and imported from Node to check that they work outside the workspace.

**Two layers of docs.** Package READMEs stay short, because npm shows them: what the package is, one example, an API table, and a link to the full page. The full pages live in `docs/packages/`, next to the architecture overview, benchmarks and retargeting guide, so they can link to ADRs and each other with relative paths.

**Benchmarks report the faster of two runs.** The figures come from one laptop, where timings swing 30 to 50% with temperature. Taking the faster run of two reduces noise from background work without hiding real costs, and the page says which machine, which Node version, and how much to trust the numbers. Where Three.js is faster than Marrow (matrix updates for 100 bones), the table says so.

**CI builds the playground** on Node 20, 22 and 24, since the brief's definition of done requires it to be deployable as a static site.

## Consequences

- Package READMEs link to GitHub URLs on `main`, so docs pages must keep their paths.
- The copied `LICENSE` files must change together with the root one.
- Benchmark numbers in the docs are a snapshot. They should be re-measured when hot paths change, and seed issue 3 adds the missing sampling and loading benchmarks.
