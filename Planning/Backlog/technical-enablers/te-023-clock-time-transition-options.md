# TE-023 - Clock-time Wait transition options

**Status:** Proposed

**Priority:** Could

## Objective

Consider author-configurable handling and diagnostics for clock-time Waits
when a time-zone offset transition makes a local time ambiguous or nonexistent.

## Context

The clock-time Wait uses a deterministic initial policy: choose the earlier
occurrence of an ambiguous time and move a nonexistent time forward by the
transition gap. Configurable transition handling remains deferred. Revisit the
policy with real use cases and avoid silently changing existing plan behaviour.

## Acceptance criteria

- Decide whether authors need transition-specific choices or diagnostics and
  define their interaction with the selected time zone and past-time policy.
- Specify compatibility for plans written before any new options exist.
- Verify repeated and skipped times with synthetic zones and transition dates,
  including the selected next-day behaviour.

## Scheduling and boundaries

This is future work; recording it does not implement configurable transition
handling or change the existing initial policy.
