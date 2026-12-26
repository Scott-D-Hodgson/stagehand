<script setup lang="ts">
import AcronymText from '../../../controls/AcronymText.vue';
import { computed, inject, onBeforeUnmount, ref, watch } from 'vue';
import { useTranslation } from 'i18next-vue';
import ScrollIntoViewOption from '../../ScrollIntoViewOption.vue';
import StepTimeoutOverride from '../../StepTimeoutOverride.vue';

const props = defineProps<{ editing: boolean; inheritedTimeout: number; timeout: unknown; scrollIntoView: boolean; index: number; kind: 'click' | 'fill' | 'type' | 'selectOption' | 'navigate' }>();
const emit = defineEmits<{ apply: [settings: { timeout: number | string; scrollIntoView: boolean }] }>();
const { t } = useTranslation();
const setNestedFormDirty = inject<(dirty: boolean) => void>('stagehandSetNestedFormDirty', () => undefined);
const timeout = ref<unknown>(props.timeout);
const scrollIntoView = ref(props.scrollIntoView);
const originalTimeout = ref<unknown>(props.timeout);
const originalScrollIntoView = ref(props.scrollIntoView);

/*
Checks whether the override form has unapplied changes.
---
Inputs: The local fields and their last applied values.
---
Output: Whether the form has unapplied changes.
*/
const dirty = computed(
  () => !Object.is(timeout.value, originalTimeout.value) || scrollIntoView.value !== originalScrollIntoView.value
);

/*
Checks the local timeout before enabling Apply.
---
Inputs: The optional timeout override.
---
Output: Whether the timeout can be applied.
*/
const valid = computed(
  () => timeout.value === undefined || (typeof timeout.value === 'number' && Number.isInteger(timeout.value) && timeout.value >= 1)
);
watch(dirty, (value) => setNestedFormDirty(value), { immediate: true, flush: 'sync' });

/*
Updates the local timeout without mutating the Step draft.
---
Inputs: A timeout from the override control.
---
Output: A local override or the inherited setting.
*/
function updateTimeout(value: number | string): void {
  timeout.value = value === '' ? undefined : value;
}

/*
Applies the validated local overrides to the owning Step.
---
Inputs: The current local timeout and scrolling settings.
---
Output: An explicit apply event and a clean local form.
*/
function apply(): void {
  if (!valid.value) {
    return;
  }
  originalTimeout.value = timeout.value;
  originalScrollIntoView.value = scrollIntoView.value;
  emit('apply', { timeout: typeof timeout.value === 'number' ? timeout.value : '', scrollIntoView: scrollIntoView.value });
}

onBeforeUnmount(() => {
  setNestedFormDirty(false);
});
</script>

<template>
  <div>
  <StepTimeoutOverride
    v-if="props.editing"
    :id-prefix="`${props.kind}-${props.index}`"
    :inherited-timeout="props.inheritedTimeout"
    :timeout="timeout"
    @update:timeout="updateTimeout"
  />
  <dl
    v-else
    class="mb-0"
  >
    <dt>
      <AcronymText
        :text="t('editor.stepTimeout')"
      />
    </dt>
    <dd>{{ timeout ?? t('editor.inherited') }}</dd>
  </dl>
  <ScrollIntoViewOption
    v-if="props.kind !== 'navigate'"
    :editing="props.editing"
    :id-prefix="`${props.kind}-${props.index}`"
    :scroll-into-view="scrollIntoView"
    @update:scroll-into-view="scrollIntoView = $event"
  />
  <button
    v-if="props.editing"
    class="btn btn-primary mt-3"
    type="button"
    :disabled="!valid"
    @click="apply"
  >{{ t('editor.apply') }}</button>
  </div>
</template>
