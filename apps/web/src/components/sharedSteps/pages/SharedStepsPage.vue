<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useTranslation } from 'i18next-vue';
import type { CaseDraft, PlanDraft, VariableDefinitionDraft } from '../../../services/planDraftService';
import { findSharedStepsCaseUsages } from '../../../services/sharedStepsService';
import { editorFeatures } from '../../../modules/preferences/featurePreferenceService';
import HiddenFeatureWarning from '../../controls/HiddenFeatureWarning.vue';
import StepReferences from '../../steps/StepReferences.vue';
import StepPattern from '../../steps/StepPattern.vue';
import ConfirmationModal from '../../controls/dialogs/ConfirmationModal.vue';
import { showAppliedChanges } from '../../../modules/feedback/applyFeedback';

const props = defineProps<{ caseDrafts: Record<string, CaseDraft>; description: string; editing: boolean; id: string; locale: string; plan: PlanDraft; steps: unknown[]; variables: Record<string, VariableDefinitionDraft> }>();
const emit = defineEmits<{ 'update:description': [description: string]; 'update:steps': [steps: unknown[]] }>();
const { t } = useTranslation();
const route = useRoute();
const router = useRouter();
const description = ref(props.description);
const touched = ref(false);
const stepsOpen = ref(true);
const matchingCasesOpen = ref(false);
const pendingNavigation = ref<string>();
let navigationConfirmed = false;

watch(() => props.description, (value) => { description.value = value; });

/*
Applies a non-blank description to the selected shared-step group.
---
Inputs: The locally edited description.
---
Output: An updated plan and applied-change feedback.
*/
function applyDescription(): void {
  if (!description.value.trim() || description.value === props.description) {
    return;
  }
  emit('update:description', description.value);
  showAppliedChanges();
}

/*
Discards the local description and continues the requested navigation.
---
Inputs: The saved description and pending destination.
---
Output: Restored form state and navigation to the destination.
*/
function discardDescription(): void {
  description.value = props.description;
  const destination = pendingNavigation.value;
  pendingNavigation.value = undefined;
  if (destination !== undefined) {
    navigationConfirmed = true;
    void router.push(destination);
  }
}

const removeNavigationGuard = router.beforeEach((to) => {
  if (navigationConfirmed || route.name !== 'shared-steps' || !props.editing || description.value === props.description) {
    navigationConfirmed = false;
    return true;
  }
  pendingNavigation.value = to.fullPath;
  return false;
});
onBeforeUnmount(removeNavigationGuard);

/*
Provides the shared step list in the shape used by the existing step editor.
---
Inputs: The selected group's identifier and steps.
---
Output: A temporary editing context that is never stored as a case.
*/
const caseDrafts = computed<Record<string, CaseDraft>>(
  () => ({ shared: { version: 1, id: props.id, steps: props.steps } })
);

/*
Finds Cases that reference the current shared-step group.
---
Inputs: The Plan, Case drafts, and group identifier.
---
Output: Matching Cases in plan order.
*/
const matchingCases = computed(
  () => findSharedStepsCaseUsages({ plan: props.plan, cases: props.caseDrafts }, props.id)
);
</script>

<template>
  <section aria-labelledby="shared-steps-page-heading">
    <h1
      id="shared-steps-page-heading"
      class="h2"
    >{{ props.id }}<HiddenFeatureWarning
      v-if="!editorFeatures.sharedSteps"
      feature="sharedSteps"
    /></h1>
    <div
      v-if="editing"
    >
      <label
        class="form-label"
        for="shared-steps-description"
      >{{ t('editor.description') }}</label>
      <textarea
        v-model="description"
        id="shared-steps-description"
        :class="['form-control', { 'is-invalid': touched && !description.trim() }]"
        :aria-invalid="touched && !description.trim()"
        :aria-describedby="touched && !description.trim() ? 'shared-steps-description-error' : undefined"
        rows="3"
        required
        @blur="touched = true"
      ></textarea>
      <div
        v-if="touched && !description.trim()"
        id="shared-steps-description-error"
        class="invalid-feedback d-block"
      >{{ t('editor.descriptionRequired') }}</div>
      <button
        class="btn btn-primary mt-3"
        type="button"
        :disabled="!description.trim() || description === props.description"
        @click="applyDescription"
      >{{ t('editor.apply') }}</button>
    </div>
    <dl
      v-else
    >
      <dt>{{ t('editor.description') }}</dt>
      <dd class="text-break" style="white-space: pre-wrap">{{ props.description || '—' }}</dd>
    </dl>
    <div
      class="accordion mt-4"
    >
      <div
        class="accordion-item"
      >
        <h2
          id="case-references-heading"
          class="accordion-header"
        >
          <button
            :class="['accordion-button', { collapsed: !stepsOpen }]"
            type="button"
            aria-controls="shared-steps-list"
            aria-describedby="shared-steps-count"
            :aria-expanded="stepsOpen"
            @click="stepsOpen = !stepsOpen"
          >{{ t('editor.steps') }}<span
              class="badge text-bg-secondary ms-2"
              aria-hidden="true"
            >{{ props.steps.length }}</span></button>
        </h2>
        <span
          id="shared-steps-count"
          class="visually-hidden"
        >{{ t('editor.sharedStepsCount', { count: props.steps.length }) }}</span>
        <div
          v-show="stepsOpen"
          id="shared-steps-list"
          class="accordion-collapse collapse show"
        >
          <div
            class="accordion-body"
          >
            <StepReferences
              :case-drafts="caseDrafts"
              :case-index="0"
              :editing="props.editing"
              :plan-locale="props.locale"
              :plan-variables="props.variables"
              selected-path="shared"
              :hide-heading="true"
              :shared-steps-id="props.id"
              @remove:step="(_path, index) => emit('update:steps', props.steps.filter((_, candidate) => candidate !== index))"
              @update:steps="(_path, steps) => emit('update:steps', steps)"
            />
          </div>
        </div>
      </div>
      <div
        class="accordion-item"
      >
        <h2
          class="accordion-header"
        >
          <button
            :class="['accordion-button', { collapsed: !matchingCasesOpen }]"
            type="button"
            :aria-expanded="matchingCasesOpen"
            aria-controls="shared-steps-matching-cases"
            aria-describedby="shared-steps-matching-cases-count"
            @click="matchingCasesOpen = !matchingCasesOpen"
          >{{ t('editor.variableMatchingCases') }}<span
              class="badge text-bg-secondary ms-2"
              aria-hidden="true"
            >{{ matchingCases.length }}</span></button>
        </h2>
        <span
          id="shared-steps-matching-cases-count"
          class="visually-hidden"
        >{{ t('editor.variableCaseCount', { count: matchingCases.length }) }}</span>
        <div
          v-show="matchingCasesOpen"
          id="shared-steps-matching-cases"
          class="accordion-collapse collapse show"
        >
          <div
            class="accordion-body"
          >
            <p
              v-if="matchingCases.length === 0"
              class="visually-hidden"
            >{{ t('editor.sharedStepsMatchingCasesEmpty') }}</p>
            <div
              v-else
              class="row row-cols-1 row-cols-md-2 row-cols-xl-3 g-3"
            >
              <div
                v-for="usage in matchingCases"
                :key="usage.caseIndex"
                class="col"
              >
                <article
                  class="card h-100 bg-body-tertiary shadow-sm overflow-hidden"
                >
                  <div
                    class="card-body position-relative"
                  >
                    <StepPattern
                      :steps="usage.steps"
                    />
                    <h3
                      class="h4 position-relative z-1"
                    ><RouterLink
                        class="stretched-link text-decoration-none"
                        :to="{ name: 'case', params: { cardIndex: usage.caseIndex } }"
                      >{{ usage.caseIndex + 1 }}. {{ usage.caseName }}</RouterLink></h3>
                  </div>
                </article>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
    <div class="mt-4">
      <RouterLink
        class="btn btn-outline-secondary"
        :to="{ name: 'plan' }"
      ><i
        class="fa-solid fa-arrow-turn-down-left"
        aria-hidden="true"
      ></i> {{ t('editor.return') }}</RouterLink>
    </div>
  </section>
  <ConfirmationModal
    v-if="pendingNavigation"
    :cancel-label="t('editor.cancel')"
    :confirm-label="t('editor.discardLocalEdits')"
    :message="t('editor.discardUnappliedChangesConfirmation')"
    :title="t('editor.confirmationTitle')"
    @cancel="pendingNavigation = undefined"
    @confirm="discardDescription"
  />
</template>
