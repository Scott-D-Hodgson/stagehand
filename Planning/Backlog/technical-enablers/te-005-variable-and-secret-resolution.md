# TE-005 - Variable and secret resolution

**Status:** Proposed
**Priority:** Must
**Related stories:** [ATR-016](../epics/E02-execution-engine/stories/ATR-016.md), [ATR-017](../epics/E02-execution-engine/stories/ATR-017.md)

## Objective

Implement fixed localized input definitions, scope/data-set selection, effective environment preflight, and safe redaction in small slices. The accepted contract is in the related stories; the completed implementation summary and remaining scope are in [M5](../../Work%20Plan/M5-data-and-reuse-semantics.md).

## Acceptance criteria

- Require defaults with optional same-type locale variants; support whole-field variable references and protected environment-reference values.
- Resolve case-sensitive scope/data-set inputs with whole-definition replacement and isolated fixed case contexts.
- Convert number/boolean inputs only for text fields; validate other consuming fields with types preserved.
- Reject unknown selected sets, duplicate names, and missing effective references before browser startup.
- Resolve only effective environment references after overrides and locale selection; accept present empty values and do not require unused branches.
- Preserve protected-value metadata through execution and conversion; redact logs/errors/reports and retained/exposed assertion/axe evidence.
- Document and verify safe representations that preserve result formats and do not expose original raw references through public retained evidence.
- Add focused tests and implementation evidence per slice. Interpolation and
  locator references are now prioritised under [ATR-016](../epics/E02-execution-engine/stories/ATR-016.md);
  loops, chains, mutation, and other out-of-scope locations remain deferred.

## Current gap and sequencing

`result-model` provides a pure `redactEvidence` helper, plan-schema can look up an already-selected protected name from a caller-supplied map, and protected `executeCase` calls redact returned soft failures plus retained accessibility findings/scan history. A direct scan can redact values explicitly supplied by its caller. The CLI supplies its process environment to execution. General runner APIs remain not secret-safe by default; do not treat CLI environment support as proof that every retained-output path is protected. The token helpers are standalone and do not yet change runtime behaviour.

## Implementation approach

Variable definitions/references, ordinary resolution, per-case data-set selection, shared-step execution, the evidence-redaction foundation, and injected-map protected-value lookup are implemented. Continue reviewing protected values at runner and retained-output boundaries in focused slices. The accepted token design supersedes the whole-field-only direction above when integrated; locator and URL fields must reject environment-backed variables. Record tests and remaining limits without claiming complete secret safety.
