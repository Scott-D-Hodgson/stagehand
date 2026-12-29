<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { useTranslation } from 'i18next-vue';
import type { CaseDraft, VariableDefinitionDraft } from '../../services/planDraftService';
import { hiddenCaseFeatures } from '../../modules/preferences/hiddenFeatureUsageService';
import HiddenFeatureWarning from '../controls/HiddenFeatureWarning.vue';
import IconOnlyButton from '../controls/IconOnlyButton.vue';
import { stepActionIcons, type StepAction } from '../steps/step-icons';
import StepWatermark from '../steps/StepWatermark.vue';

const props = defineProps<{ caseDraft?: CaseDraft; caseCount: number; editing: boolean; index: number; invalid: boolean; path: string; planVariables?: Record<string, VariableDefinitionDraft>; sharedGroups?: Record<string, unknown[]> }>();
const emit = defineEmits<{ move: [direction: -1 | 1]; remove: [] }>();
const { t } = useTranslation();
const router = useRouter();

/*
Opens the Case page when the card itself is clicked.
---
Inputs: The card click and Case index.
---
Output: Navigation unless an interactive control handled the click.
*/
function openCase(event: MouseEvent): void {
  if (event.target instanceof Element && event.target.closest('button, a')) return;
  void router.push({ name: 'case', params: { cardIndex: props.index } });
}

/*
Chooses decorative icons for the Case's Step actions.
---
Inputs: The Case draft's Steps.
---
Output: An ordered set of icons, or an empty-set icon for an empty Case.
*/
const icons = computed(
  () => {
    const actions = (props.caseDraft?.steps ?? []).flatMap((step) => {
      if (typeof step !== 'object' || step === null || !('action' in step) || typeof step.action !== 'string' || !Object.hasOwn(stepActionIcons, step.action)) return [];
      return [stepActionIcons[step.action as StepAction]];
    });
    return actions.length ? actions : ['fa-solid fa-empty-set'];
  }
);

/*
Finds the feature warnings associated with this Case.
---
Inputs: The Case draft and Plan variables.
---
Output: Hidden features in use by the Case.
*/
const hiddenFeatures = computed(
  () => hiddenCaseFeatures(props.caseDraft, props.planVariables)
);

/*
Selects a readable name for a possibly incomplete Step.
---
Inputs: A Case or shared-group Step.
---
Output: Its authored name or an action-based fallback.
*/
function stepName(step: unknown): string {
  if (typeof step !== 'object' || step === null) return t('editor.unknownStep');
  if ('name' in step && typeof step.name === 'string' && step.name.trim()) return step.name;
  return 'action' in step && typeof step.action === 'string' ? t(`editor.${step.action}`, { defaultValue: t('editor.unknownStep') }) : t('editor.unknownStep');
}

/*
Finds the Steps referenced by one shared-step reference.
---
Inputs: A Case Step and available shared groups.
---
Output: The referenced Steps, or an empty list when unavailable.
*/
function sharedSteps(step: unknown): unknown[] {
  if (typeof step !== 'object' || step === null || !('action' in step) || step.action !== 'sharedSteps' || !('id' in step) || typeof step.id !== 'string') return [];
  return props.sharedGroups?.[step.id] ?? [];
}
</script>

<template>
  <article
    class="card shadow-sm h-100 bg-body-tertiary overflow-hidden position-relative"
    :class="{ 'border-danger': props.invalid }"
    @click="openCase"
  >
    <StepWatermark
      :icons="icons"
    />
    <h3
      class="card-header h4"
    >
      <RouterLink
        class="stretched-link text-decoration-none text-reset"
        :to="{ name: 'case', params: { cardIndex: props.index } }"
        @click.stop
      >{{ props.index + 1 }}. {{ props.caseDraft?.name || props.caseDraft?.id || props.path }}</RouterLink>
      <span
        v-if="hiddenFeatures.length"
        class="position-relative z-2"
      ><HiddenFeatureWarning
        :features="hiddenFeatures"
      /></span>
    </h3>
    <div
      v-if="props.caseDraft?.description"
      class="card-body border-bottom"
    >
      <p
        class="mb-0"
      >{{ props.caseDraft.description }}</p>
    </div>
    <div
      class="card-body"
    >
      <slot>
        <ul
          v-if="props.caseDraft?.steps.length"
          class="mb-0 text-break"
        >
          <li
            v-for="(step, stepIndex) in props.caseDraft.steps"
            :key="stepIndex"
          >{{ stepName(step) }}
            <ul
              v-if="sharedSteps(step).length"
            >
              <li
                v-for="(nested, nestedIndex) in sharedSteps(step)"
                :key="nestedIndex"
              >{{ stepName(nested) }}</li>
            </ul>
          </li>
        </ul>
      </slot>
    </div>
    <div
      v-if="props.editing"
      class="card-footer position-relative z-2 clearfix"
      @click.stop
    >
      <div
        class="btn-group btn-group-sm float-start"
        role="group"
      >
        <IconOnlyButton
          v-if="props.index !== 0"
          class="btn btn-outline-secondary bg-body"
          icon="fa-solid fa-arrow-up"
          :label="t('editor.moveStepUp')"
          @click="emit('move', -1)"
        />
        <IconOnlyButton
          v-if="props.index !== props.caseCount - 1"
          class="btn btn-outline-secondary bg-body"
          icon="fa-solid fa-arrow-down"
          :label="t('editor.moveStepDown')"
          @click="emit('move', 1)"
        />
      </div>
      <div
        class="btn-group btn-group-sm float-end"
        role="group"
      >
        <IconOnlyButton
          class="btn btn-outline-danger bg-body"
          icon="fa-solid fa-minus"
          :label="t('editor.removeCaseReference')"
          @click="emit('remove')"
        />
      </div>
    </div>
  </article>
</template>
