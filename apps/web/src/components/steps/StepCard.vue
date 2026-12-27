<script setup lang="ts">
import { computed, inject, type ComputedRef } from 'vue';
import { useTranslation } from 'i18next-vue';
import IconOnlyButton from '../controls/IconOnlyButton.vue';
import { stepActionIcons } from './step-icons';
import StepWatermark from './StepWatermark.vue';

const props = withDefaults(defineProps<{
  actionLabel: string;
  name?: string;
  description?: string;
  editing: boolean;
  index: number;
  invalid: boolean;
  stepCount: number;
  timeout: unknown;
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
    :class="['card', 'bg-body-tertiary', 'shadow-sm', 'h-100', 'overflow-hidden', { 'border-danger': props.invalid }]">
    <h4 class="card-header">
      <RouterLink v-if="props.navigable !== false && sharedStepsId !== undefined"
        :to="{ name: 'shared-step', params: { sharedStepsId, stepIndex: props.index } }" class="text-decoration-none">
        {{ props.index + 1 }}. {{ displayName }}</RouterLink>
      <RouterLink v-else-if="props.navigable !== false && caseIndex !== undefined"
        :to="{ name: 'step', params: { cardIndex: caseIndex, stepIndex: props.index } }" class="text-decoration-none">
        {{ props.index + 1 }}. {{ displayName }}</RouterLink>
      <span v-else>{{ props.index + 1 }}. {{ displayName }}</span>
      <i v-if="actionIcon" :class="['step-card-action-icon', actionIcon, 'float-end']" aria-hidden="true"></i>
    </h4>
    <div v-if="props.description" class="card-body mb-0 border-bottom">
      <p class="pb-0 mb-0">{{ props.description }}</p>
    </div>
    <div class="card-body">
      <StepWatermark v-if="actionIcon" :icon="actionIcon" />
      <div v-if="!isStepPage">
        <slot />
      </div>
    </div>
    <div v-if="props.editing" class="card-footer">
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
</style>
