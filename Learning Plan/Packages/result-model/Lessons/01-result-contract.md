# Lesson 1: The result contract

> “What does `result-model` promise about a saved Stagehand run result?” — Rita “Result Reader” Rhodes, Developer

[← Previous: course outline](../README.md) · [Course outline](../README.md) · [Next: schema and types →](02-schema-and-types.md)


The result v1 JSON Schema is the normative—meaning authoritative—runtime contract. Every result declares `version: 1`, and its `sourcePlan` record retains the source plan's `version`. The contract describes required run metadata, cases, indexed steps, effective settings, findings, counts, and source fingerprint shape.

A contract describes the container, not how every value was produced. A valid result may still contain counts or outcomes that future M6 execution policy would judge inconsistent. The validator also does not calculate the fingerprint; `plan-engine` does that while loading source files.

Each step uses a zero-based `index` within its case's expanded execution order. The current runner records started steps, including a stopping hard failure; unstarted steps are absent. The result does not yet include an author-assigned step ID or the calling case-step and shared-group identity.

The `notification.delivery` diagnostic identifies a delivery warning. Its safe
message may identify the attempt, but the result must not retain the webhook
key. The schema validates the diagnostic shape; runner-core decides to emit the
warning and keeps the Case outcome independent of delivery.

## Try it

Open the synthetic result example and identify which fields describe source identity, case identity, and step identity.
Then explain where a notification warning belongs and why its code alone does
not decide whether the Case passed.

## You are ready when

- You can identify the normative result artifact.
- You can explain why structural validity is not outcome-policy correctness.
- You can explain the boundary between a safe notification diagnostic and the Case outcome.

[← Previous: course outline](../README.md) · [Course outline](../README.md) · [Next: schema and types →](02-schema-and-types.md)
