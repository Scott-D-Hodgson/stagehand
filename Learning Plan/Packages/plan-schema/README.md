# Course: Understanding `@stagehand/plan-schema`

This course teaches how Stagehand describes valid plan and case documents, checks them, and prepares ordinary variable values. The [package README](../../../packages/plan-schema/README.md) remains the detailed implementation reference.

## In this course you will learn

- What a Stagehand document contract promises.
- How single-document, reference, and bundle validation differ.
- How variables, named data sets, and shared steps are validated and prepared.
- What this package deliberately leaves to file loading and browser execution.

## Do I need this course?

- [ ] I review changes to plan or case JSON.
- [ ] I need to understand a validation error path.
- [ ] I am changing variables, data sets, references, or schema versions.
- [ ] I need to know whether a rule belongs in `plan-schema`, `plan-engine`, or `runner-core`.

If you checked any item, this course is relevant.

## Current boundary

The package validates v1 plan/case shapes, semantic locale/time-zone/URL rules, case references, parsed bundles, variable definitions, data sets, and shared steps. Each Step requires a non-blank name and description. Case `dataSets.default` provides base values; a selected named set layers its changes over that base. Each group requires a non-blank entry in `sharedStepsDescriptions` under its ID. It expands `{ "action": "sharedSteps", "id": "...", "name": "...", "description": "..." }` calls with source identity, then prepares variable references using the calling case's selected context. A Case may specify a retry count and checkpoint markers, including in shared groups; plan execution can replace a session when the page closes or Chromium disconnects. An `{ "env": "NAME" }` reference remains unresolved until a caller supplies an environment map; preparation returns effective values separately for caller-owned redaction. The package does not read files, execute shared steps, read `process.env`, or start a browser. The development-container suite passed 80 tests for the earlier retry-contract slice.

The schemas accept Date variables with a static or Today base, an optional day
offset, and locale-specific formats. The standalone date helper resolves a
supplied calendar date and format independently. Preparation resolves Date
references with a supplied run date; the editor can author them and import
valid ZIP bundles containing them.

Variable definitions may include a non-blank description; it is optional in
the shared schemas even though the web editor requires it for new Plan
variables and applied default edits.

Case notification configuration names an IFTTT event and the environment
variable holding its key. The schema checks that configuration; sending and
failure reporting belong to runner-core.

```mermaid
flowchart LR
    subgraph E[plan-engine]
        A[Parsed plan and cases]
    end
    subgraph S[plan-schema]
        V[Validate and select inputs] --> P[Prepare detached steps]
    end
    A --> V
    M[Caller-supplied environment map] --> P
    P --> B[Prepared case]
    B --> R[runner-core]
```

The package is the rules desk between authored JSON and browser execution. It receives parsed values and optional selected environment values; it never reads files or starts a browser itself.

## Lessons

1. [Contracts](Lessons/01-contracts.md)
2. [Anatomy of the plan schema](Lessons/02-plan-schema-anatomy.md)
3. [Anatomy of the case schema](Lessons/03-case-schema-anatomy.md)
4. [Validation](Lessons/04-validation.md)
5. [Case references](Lessons/05-case-references.md)
6. [Bundle validation](Lessons/06-bundle-validation.md)
7. [Variables](Lessons/07-variables.md)
8. [Data sets](Lessons/08-data-sets.md)
9. [Shared steps](Lessons/09-shared-steps.md)
10. [Public API anatomy](Lessons/10-public-api.md)

Finish with the [course skill check](quiz.md).
