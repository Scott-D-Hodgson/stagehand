# `result-model` course skill check

1. Which artifact is the normative runtime result contract?
2. What different jobs do TypeScript and JSON Schema perform?
3. What does `validateResult` return for malformed input?
4. Does a passing validation prove that case counts match outcomes?
5. Who calculates `sha256-v1`?
6. Why are effective accessibility tags separate from finding tags?
7. What does `redactEvidence` do, and what must its caller provide?
8. Practical task: make one synthetic result invalid, predict its issue path, and confirm it through the public import.
9. Which two public functions check a result and make a safe evidence copy?
10. What does an optional Case attempt record contain, and who decides when to create it?
11. What does `notification.delivery` describe, and does the schema decide the Case outcome from it?

## Answer key

1. The result v1 JSON Schema.
2. TypeScript checks implementation code at compile time; JSON Schema checks actual runtime values.
3. `{ valid: false, issues }` with path, keyword, and message details.
4. No. Cross-field aggregation and status rules belong to M6 execution policy.
5. `plan-engine`; this package only validates the fingerprint's shape.
6. Effective tags record requested assessment scope even if no findings exist; finding tags describe one reported rule.
7. It returns a detached JSON-like copy with supplied non-empty protected literals replaced in nested strings. The caller must identify and supply protected values; the helper does not read environment variables or independently protect every runner history.
8. A strong answer uses a schema-owned rule, predicts a precise JSON Pointer path, and avoids adding an M6 policy rule to the validator.
9. `validateResult` checks a result; `redactEvidence` makes a detached redacted evidence copy.
10. It contains an expanded start index, outcome, started steps, and diagnostics. Runner-core decides when to record an attempt; result-model validates its shape.
11. It identifies a safe notification-delivery diagnostic. The schema validates the record; runner-core determines the outcome independently of delivery.
