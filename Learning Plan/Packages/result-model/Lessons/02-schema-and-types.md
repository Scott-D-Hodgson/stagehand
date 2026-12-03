# Lesson 2: Schema and TypeScript

> “Why does the package contain both JSON Schema and TypeScript types?” — Tyler “Type Twin” Tate, Developer

[← Previous: result contract](01-result-contract.md) · [Course outline](../README.md) · [Next: runtime validation →](03-runtime-validation.md)


TypeScript checks code while developers build it. JSON Schema checks actual values at runtime, including data read from JSON. They are two safety nets at different times.

Think of TypeScript as a drafting ruler used at the design desk and JSON Schema as the gauge at the receiving door. The ruler helps produce the intended shape; the gauge still checks what actually arrives.

The schema is normative for emitted JSON. Matching types make implementation work easier, but changing only a TypeScript interface does not change what runtime validation accepts.

For example, an optional Case `attempts` array has a matching
`ResultCaseAttempt` type. Each attempt records its expanded starting step
index, outcome, started steps, and diagnostics. The schema checks those fields;
runner-core decides when an attempt is recorded and what it means.

## Try it

Find one required field in the schema and its matching TypeScript property. Explain what would happen if only one side changed.

## You are ready when

- You can describe compile-time versus runtime checking.
- You know why schema and types must be reviewed together.
- You can locate the schema and type for a Case attempt and explain their boundary with the runner.

[← Previous: result contract](01-result-contract.md) · [Course outline](../README.md) · [Next: runtime validation →](03-runtime-validation.md)
