<script setup lang="ts">
import { computed } from 'vue';
import { useTranslation } from 'i18next-vue';
import { useRouter } from 'vue-router';
import IconOnlyButton from '../controls/IconOnlyButton.vue';
import { stepActionIcons, type StepAction } from '../steps/step-icons';
import StepWatermark from '../steps/StepWatermark.vue';

const props = defineProps<{ id: string; description?: string; steps: unknown[]; editing: boolean; invalid: boolean }>();
const emit = defineEmits<{ remove: [] }>();
const { t } = useTranslation();
const router = useRouter();

/*
Opens the shared group when its card body is clicked.
---
Inputs: The current shared group identifier.
---
Output: Navigation to its page.
*/
function openGroup(): void {
  void router.push({ name: 'shared-steps', params: { sharedStepsId: props.id } });
}

/*
Chooses a repeating set of icons for the shared group's Steps.
---
Inputs: The group's ordered Steps.
---
Output: Their action icons, or an empty-set icon when none are available.
*/
const icons = computed(
  () => {
    const actions = props.steps.flatMap((step) => {
      if (typeof step !== 'object' || step === null || !('action' in step) || typeof step.action !== 'string' || !Object.hasOwn(stepActionIcons, step.action)) return [];
      return [stepActionIcons[step.action as StepAction]];
    });
    return actions.length > 0 ? actions : ['fa-solid fa-empty-set'];
  }
);

/*
Selects a readable name for an incomplete recovered Step.
---
Inputs: A Step from the shared group.
---
Output: Its name or an action-based fallback.
*/
function stepName(step: unknown): string {
  if (typeof step !== 'object' || step === null) return t('editor.unknownStep');
  if ('name' in step && typeof step.name === 'string' && step.name.trim()) return step.name;
  return 'action' in step && typeof step.action === 'string' ? t(`editor.${step.action}`, { defaultValue: t('editor.unknownStep') }) : t('editor.unknownStep');
}
</script>

<template>
  <article
    class="card shadow-sm h-100 bg-body-tertiary overflow-hidden position-relative"
    :class="{ 'border-danger': props.invalid }"
    @click="openGroup"
  >
    <StepWatermark
      :icons="icons"
    />
    <h3
      class="card-header h4"
    >
      <RouterLink
        class="stretched-link text-decoration-none text-reset"
        :to="{ name: 'shared-steps', params: { sharedStepsId: props.id } }"
        @click.stop
      >{{ props.id }}</RouterLink>
    </h3>
    <div
      v-if="props.description"
      class="card-body border-bottom"
    >
      <p
        class="mb-0"
      >{{ props.description }}</p>
    </div>
    <div
      class="card-body"
    >
      <p
        class="mb-2 text-body-secondary"
      >{{ t('editor.sharedStepsCount', { count: props.steps.length }) }}</p>
      <slot>
        <ul
          v-if="props.steps.length"
          class="mb-0 text-break"
        >
          <li
            v-for="(step, index) in props.steps"
            :key="index"
          >{{ stepName(step) }}</li>
        </ul>
      </slot>
    </div>
    <div
      v-if="props.editing"
      class="card-footer position-relative z-2 clearfix"
      @click.stop
    >
      <div
        class="btn-group btn-group-sm float-end"
        role="group"
      >
        <IconOnlyButton
          class="btn btn-outline-danger bg-body"
          icon="fa-solid fa-minus"
          :label="t('editor.remove')"
          @click="emit('remove')"
        />
      </div>
    </div>
  </article>
</template>
