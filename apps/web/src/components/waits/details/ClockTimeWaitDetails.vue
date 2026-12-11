<script setup lang="ts">
import { computed, inject, ref, type ComputedRef } from 'vue';
import { useTranslation } from 'i18next-vue';
import { isValidClockTimeWait, type ClockTimeWaitDraft } from '../models/clockTimeWaitDraft';

const props = defineProps<{ editing: boolean; idPrefix: string; item: ClockTimeWaitDraft; validationRequested?: boolean }>();
const emit = defineEmits<{ update: [item: ClockTimeWaitDraft] }>();
const { t } = useTranslation();
const planTimeZone = inject<ComputedRef<unknown>>('stagehandPlanTimeZone', computed(() => undefined));
const timeBlurred = ref(false);
const zoneBlurred = ref(false);

/*
Checks whether the entered clock time is valid.
---
Inputs: The local clock-time draft.
---
Output: Whether the time needs correction.
*/
const invalidTime = computed(
  () => !isValidClockTimeWait({ waitUntil: props.item.waitUntil }, undefined)
);

/*
Checks whether the selected Plan time zone is available.
---
Inputs: The selected time-zone mode and Plan configuration.
---
Output: Whether the Plan time zone is missing.
*/
const invalidZone = computed(
  () => props.item.timeZone === 'plan' && (typeof planTimeZone.value !== 'string' || planTimeZone.value.trim() === '')
);

/*
Updates the optional description on the local draft.
---
Inputs: A description field event.
---
Output: A replacement draft without a blank description.
*/
function updateDescription(event: Event): void {
  const description = (event.target as HTMLTextAreaElement).value;
  const next = { ...props.item };
  if (description.trim() === '') {
    delete next.description;
  } else {
    next.description = description;
  }
  emit('update', next);
}
</script>

<template>
  <article
    class="card shadow-sm bg-body-tertiary"
  >
    <div
      class="card-body"
    >
      <template
        v-if="props.editing"
      >
        <label
          class="form-label"
          :for="`${props.idPrefix}-description`"
        >{{ t('editor.descriptionOptional') }}</label>
        <textarea
          :id="`${props.idPrefix}-description`"
          class="form-control mb-3"
          :value="props.item.description ?? ''"
          @input="updateDescription"
        ></textarea>
        <label
          class="form-label"
          :for="`${props.idPrefix}-time`"
        >{{ t('editor.clockTime') }}</label>
        <input
          :id="`${props.idPrefix}-time`"
          class="form-control"
          :class="{ 'is-invalid': (timeBlurred || props.validationRequested) && invalidTime }"
          type="time"
          step="1"
          :value="props.item.waitUntil"
          @blur="timeBlurred = true"
          @input="emit('update', { ...props.item, waitUntil: ($event.target as HTMLInputElement).value })"
        />
        <div
          v-if="(timeBlurred || props.validationRequested) && invalidTime"
          class="invalid-feedback d-block"
        >{{ t('editor.clockTimeInvalid') }}</div>
        <label
          class="form-label mt-3"
          :for="`${props.idPrefix}-zone`"
        >{{ t('editor.timeZone') }}</label>
        <select
          :id="`${props.idPrefix}-zone`"
          class="form-select"
          :class="{ 'is-invalid': (zoneBlurred || props.validationRequested) && invalidZone }"
          :value="props.item.timeZone ?? 'local'"
          @blur="zoneBlurred = true"
          @change="emit('update', { ...props.item, timeZone: ($event.target as HTMLSelectElement).value as 'local' | 'plan' })"
        >
          <option
            value="local"
          >{{ t('editor.clockLocalZone') }}</option>
          <option
            value="plan"
          >{{ t('editor.clockPlanZone') }}</option>
        </select>
        <div
          v-if="(zoneBlurred || props.validationRequested) && invalidZone"
          class="invalid-feedback d-block"
        >{{ t('editor.clockPlanZoneRequired') }}</div>
        <label
          class="form-label mt-3"
          :for="`${props.idPrefix}-past`"
        >{{ t('editor.clockPast') }}</label>
        <select
          :id="`${props.idPrefix}-past`"
          class="form-select"
          :value="props.item.past ?? 'immediate'"
          @change="emit('update', { ...props.item, past: ($event.target as HTMLSelectElement).value as 'immediate' | 'nextDay' })"
        >
          <option
            value="immediate"
          >{{ t('editor.clockImmediate') }}</option>
          <option
            value="nextDay"
          >{{ t('editor.clockNextDay') }}</option>
        </select>
      </template>
      <dl
        v-else
        class="mb-0"
      >
        <template
          v-if="props.item.description"
        >
          <dt>{{ t('editor.description') }}</dt>
          <dd>{{ props.item.description }}</dd>
        </template>
        <dt>{{ t('editor.clockTime') }}</dt>
        <dd>{{ props.item.waitUntil }}</dd>
        <dt>{{ t('editor.timeZone') }}</dt>
        <dd>{{ t(props.item.timeZone === 'plan' ? 'editor.clockPlanZone' : 'editor.clockLocalZone') }}</dd>
        <dt>{{ t('editor.clockPast') }}</dt>
        <dd
          class="mb-0"
        >{{ t(props.item.past === 'nextDay' ? 'editor.clockNextDay' : 'editor.clockImmediate') }}</dd>
      </dl>
    </div>
  </article>
</template>
