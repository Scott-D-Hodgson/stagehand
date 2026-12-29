<script setup lang="ts">
import { computed, inject, type ComputedRef } from 'vue';
import { useTranslation } from 'i18next-vue';
import IconOnlyButton from '../controls/IconOnlyButton.vue';
import { stepActionIcons } from './step-icons';
import StepWatermark from './StepWatermark.vue';
import StepWaitSummary from './StepWaitSummary.vue';
import StepLocatorSummary from './StepLocatorSummary.vue';
import type { BulkSelectionContext } from './models/bulkSelectionContext';

const props = withDefaults(defineProps<{
  actionLabel: string;
  name?: string;
  description?: string;
  editing: boolean;
  index: number;
  invalid: boolean;
  stepCount: number;
  timeout: unknown;
  step?: unknown;
  navigable?: boolean;
  editable?: boolean;
}>(), { editable: true, navigable: true });

const emit = defineEmits<{
  clone: [];
  edit: [];
  move: [direction: -1 | 1];
  remove: [];
  'update:timeout': [timeout: number | string];
}>();

const { t } = useTranslation();
const isStepPage = inject<ComputedRef<boolean>>('stagehandStepPage', computed(() => false));
const caseIndex = inject<number>('stagehandCaseIndex');
const sharedStepsId = inject<string | undefined>('stagehandSharedStepsId', undefined);
const bulkSelection = inject<ComputedRef<BulkSelectionContext | undefined> | undefined>('stagehandStepBulkSelection', undefined);

/*
Checks whether a Step has waits at the requested position.
---
Inputs: The before or after position and the current Step draft.
---
Output: Whether its wait list contains at least one entry.
*/
function hasWaits(position: 'before' | 'after'): boolean {
  const step = props.step;
  if (typeof step !== 'object' || step === null || !(position in step)) return false;
  const waits = (step as Record<string, unknown>)[position];
  return Array.isArray(waits) && waits.length > 0;
}

/*
Checks whether the Step contains a locator to summarize.
---
Inputs: The current Step draft.
---
Output: Whether a locator object is present.
*/
const hasLocator = computed(
  () => typeof props.step === 'object' && props.step !== null && 'locator' in props.step && typeof props.step.locator === 'object' && props.step.locator !== null
);

/*
Selects the authored name or a repairable fallback for an incomplete draft.
---
Inputs: The Step name and action label.
---
Output: A readable card heading.
*/
const displayName = computed(
  () => props.name?.trim() ? props.name : props.actionLabel
);

/*
Determines the visual icon for this step action.
---
Inputs: The localized action label.
---
Output: The matching Font Awesome icon class, when one is available.
*/
const actionIcon = computed(
  () => ({
    [t('editor.assertHtml')]: stepActionIcons.assertHtml,
    [t('editor.assertText')]: stepActionIcons.assertText,
    [t('editor.assertValue')]: stepActionIcons.assertValue,
    [t('editor.click')]: stepActionIcons.click,
    [t('editor.fill')]: stepActionIcons.fill,
    [t('editor.navigate')]: stepActionIcons.navigate,
    [t('editor.retryCheckpoint')]: stepActionIcons.retryCheckpoint,
    [t('editor.selectOption')]: stepActionIcons.selectOption,
    [t('editor.sharedSteps')]: stepActionIcons.sharedSteps,
    [t('editor.type')]: stepActionIcons.type,
  })[props.actionLabel]
);

</script>

<template>
  <article
    :class="['step-card', 'card', 'bg-body-tertiary', 'shadow-sm', 'h-100', 'overflow-hidden', { 'border-danger': props.invalid }]">
    <StepWatermark
      v-if="actionIcon"
      :icon="actionIcon"
    />
    <h4 class="card-header">
      <RouterLink
        v-if="!bulkSelection && props.navigable !== false && sharedStepsId !== undefined"
        class="text-decoration-none text-reset stretched-link"
        :to="{ name: 'shared-step', params: { sharedStepsId, stepIndex: props.index } }"
      >{{ props.index + 1 }}. {{ displayName }}</RouterLink>
      <RouterLink
        v-else-if="!bulkSelection && props.navigable !== false && caseIndex !== undefined"
        class="text-decoration-none text-reset stretched-link"
        :to="{ name: 'step', params: { cardIndex: caseIndex, stepIndex: props.index } }"
      >{{ props.index + 1 }}. {{ displayName }}</RouterLink>
      <span v-else>{{ props.index + 1 }}. {{ displayName }}</span>
      <span
        v-if="bulkSelection"
        key="selection"
        class="step-card-action-icon float-end"
        aria-hidden="true"
      >
        <span
          v-if="bulkSelection.isSelected(props.index)"
          key="selected"
        ><i class="fa-solid fa-square-check"></i></span>
        <span
          v-else
          key="unselected"
        ><i class="fa-regular fa-square"></i></span>
      </span>
      <span
        v-else-if="actionIcon"
        key="action"
        class="step-card-action-icon float-end"
        aria-hidden="true"
      ><i :class="actionIcon"></i></span>
    </h4>
    <template
      v-if="bulkSelection"
    >
      <input
        :id="`extract-step-${props.index}`"
        class="visually-hidden extraction-checkbox"
        type="checkbox"
        :checked="bulkSelection.isSelected(props.index)"
        :aria-label="t('editor.extractSelectStep', { number: props.index + 1, name: displayName })"
        @change="bulkSelection.toggle(props.index)"
        @click.stop
      />
      <label
        class="extraction-overlay"
        :for="`extract-step-${props.index}`"
        aria-hidden="true"
      ></label>
    </template>
    <div v-if="props.description" class="card-body mb-0 border-bottom">
      <p class="pb-0 mb-0">{{ props.description }}</p>
    </div>
    <div
      v-if="!isStepPage && ($slots['waits-before'] || hasWaits('before'))"
      class="card-body border-bottom"
    >
      <slot name="waits-before">
        <StepWaitSummary
          :step="props.step"
          position="before"
        />
      </slot>
    </div>
    <div
      v-if="!isStepPage && ($slots.locator || hasLocator)"
      class="card-body"
    >
      <slot name="locator">
        <StepLocatorSummary
          :step="props.step"
        />
      </slot>
    </div>
    <div
      v-if="!isStepPage && $slots.value"
      class="card-body"
    >
      <p
        class="mb-0 fw-semibold"
      >{{ t('editor.value') }}</p>
      <slot name="value" />
    </div>
    <div
      v-if="$slots.default || isStepPage"
      class="card-body"
    >
      <div v-if="!isStepPage">
        <slot />
      </div>
    </div>
    <div
      v-if="!isStepPage && ($slots['waits-after'] || hasWaits('after'))"
      class="card-body border-top"
    >
      <slot name="waits-after">
        <StepWaitSummary
          :step="props.step"
          position="after"
        />
      </slot>
    </div>
    <div
      v-if="props.editing"
      class="card-footer position-relative z-2"
      @click.stop
    >
      <div class="btn-group btn-group-sm pe-2 float-start" role="group">
        <IconOnlyButton v-if="props.index !== 0" class="btn btn-outline-secondary bg-body" icon="fa-solid fa-arrow-up"
          :label="t('editor.moveStepUp')" @click="emit('move', -1)" />
        <IconOnlyButton v-if="props.index !== props.stepCount - 1" class="btn btn-outline-secondary bg-body"
          icon="fa-solid fa-arrow-down" :label="t('editor.moveStepDown')" @click="emit('move', 1)" />
      </div>
      <div class="btn-group btn-group-sm float-none" role="group">
        <IconOnlyButton v-if="props.editable !== false" class="btn btn-outline-secondary bg-body" icon="fa-solid fa-pen"
          :label="t('editor.edit')" @click="emit('edit')" />
        <IconOnlyButton class="btn btn-outline-secondary bg-body" icon="fa-solid fa-clone" :label="t('editor.clone')"
          @click="emit('clone')" />
      </div>
      <div class="btn-group btn-group-sm ps-2 float-end" role="group">
        <IconOnlyButton class="btn btn-outline-danger bg-body" icon="fa-solid fa-minus"
          :label="t('editor.removeCaseReference')" @click="emit('remove')" />
      </div>
      <div v-if="props.invalid" class="position-relative z-1 mt-2 text-danger">{{ t('editor.invalidStepMessage') }}
      </div>
    </div>
  </article>
</template>

<style scoped>
.step-card {
  position: relative;
}
.extraction-checkbox {
  border: 0;
  clip: rect(0, 0, 0, 0);
  height: 1px;
  margin: -1px;
  overflow: hidden;
  padding: 0;
  position: absolute;
  white-space: nowrap;
  width: 1px;
}
.extraction-overlay {
  background: transparent;
  border: 0;
  cursor: pointer;
  inset: 0;
  margin: 0;
  position: absolute;
  z-index: 3;
}
.extraction-checkbox:focus-visible + .extraction-overlay {
  outline: 3px solid var(--bs-primary);
  outline-offset: -3px;
}
.card-body :deep(button),
.card-body :deep(a:not(.stretched-link)),
.card-body :deep(code[title]) {
  position: relative;
  z-index: 2;
}
</style>
