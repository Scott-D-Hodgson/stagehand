# Lesson 1: Full-plan orchestration

> “How does one validated plan become a complete, orderly test run?” — Orson “Orchestration Operator” Owens, Developer

[← Previous: phase outline](../README.md) · [Phase outline](../README.md) · [Next: case isolation →](02-case-isolation.md)


**Orchestration** means coordinating the whole run: resolve inputs, start the required browser resources, execute cases, collect outcomes, and finish cleanly. It is the conductor of the orchestra, not the musician playing every action.

The CLI loads and validates a JSON plan or portable ZIP bundle and delegates sequential case execution to runner-core. It can write a validated JSON result for a completed pass or failure; further execution options remain to be developed. The coordinator builds on the existing loaders, validators, and case-step runner rather than duplicating them.

## Try it

Draw the run from a plan filename to a final result. Mark which package owns each boundary.

## You are ready when

You can explain the coordinator's job without moving validation or individual step behaviour into it.

[← Previous: phase outline](../README.md) · [Phase outline](../README.md) · [Next: case isolation →](02-case-isolation.md)
