<script setup lang="ts">
import { computed, ref } from 'vue';
import { useTranslation } from 'i18next-vue';
import type { CaseDraft, PlanDraft, VariableDefinitionDraft } from '../../services/planDraftService';
import { findVariableCaseUsages, findVariableReferences, findVariableSharedGroupUsages, findVariableStepUsages } from '../../services/variableReferenceService';
import BundleIssuesModal from '../plans/dialogs/BundleIssuesModal.vue';
import IconOnlyButton from '../controls/IconOnlyButton.vue';
import ConfirmationModal from '../controls/dialogs/ConfirmationModal.vue';
import VariableChooserDialog from './dialogs/VariableChooserDialog.vue';
import VariableDialog, { type VariableKind } from './dialogs/VariableDialog.vue';
import VariableCard from './VariableCard.vue';

const props = defineProps<{
  editing: boolean;
  plan: PlanDraft;
  caseDrafts: Record<string, CaseDraft>;
  hideHeading?: boolean;
}>();

const emit = defineEmits<{
  remove: [name: string];
  save: [name: string, definition: VariableDefinitionDraft];
}>();

const { t } = useTranslation();
const removingName = ref<string>();
const showDialog = ref(false);
const showChooser = ref(false);
const selectedKind = ref<VariableKind>();
const removalIssues = ref<string[]>();

/*
Determines plan variables ordered for predictable display.
---
Inputs: The optional plan-variable collection.
---
Output: Alphabetically ordered variable names and definitions.
*/
const variables = computed(
  () => Object.entries(props.plan.variables ?? {}).sort(([left], [right]) => left.localeCompare(right))
);

/*
Collects the matching Cases, Steps, and shared groups for each variable card.
---
Inputs: The current plan, Case drafts, and variable definitions.
---
Output: Ordered cards and their reference summaries.
*/
const variableCards = computed(
  () => {
    const bundle = { plan: props.plan, cases: props.caseDrafts };
    return variables.value.map(([name, definition]) => ({
      name,
      definition,
      cases: findVariableCaseUsages(bundle, name),
      steps: findVariableStepUsages(bundle, name).map((usage) => {
        const reference = props.plan.cases[usage.caseIndex];
        const draft = reference === undefined ? undefined : props.caseDrafts[reference.path];
        const step = draft?.steps[usage.stepIndex];
        const stepName = typeof step === 'object' && step !== null && 'name' in step && typeof step.name === 'string' && step.name.trim() ? step.name : t(`editor.${usage.action}`, { defaultValue: t('editor.unknownStep') });
        return { ...usage, caseName: draft?.name || draft?.id || usage.caseName, stepName };
      }),
      groups: findVariableSharedGroupUsages(bundle, name),
    }));
  }
);

/*
Opens a fresh variable dialog.
---
Inputs: An Add interaction.
---
Output: A dialog with no selected existing variable.
*/
function addVariable(): void {
  showChooser.value = true;
}

/*
Opens the dedicated dialog selected from the variable-type chooser.
---
Inputs: A selected variable type.
---
Output: A matching variable form dialog.
*/
function chooseVariableKind(kind: VariableKind): void {
  selectedKind.value = kind;
  showChooser.value = false;
  showDialog.value = true;
}

/*
Saves a variable from the dialog through the owning plan draft.
---
Inputs: A new variable name and definition.
---
Output: An immutable plan-variable update and closed dialog.
*/
function saveVariable(name: string, definition: VariableDefinitionDraft): void {
  emit('save', name, definition);
  showDialog.value = false;
}

/*
Opens the confirmation dialog for one variable removal.
---
Inputs: A plan-variable name.
---
Output: A pending destructive action.
*/
function requestRemoval(name: string): void {
  const references = findVariableReferences({ plan: props.plan, cases: props.caseDrafts }, name);
  if (references.length > 0) {
    removalIssues.value = references.map((reference) => `${reference.document}: ${reference.path}`);
    return;
  }
  removingName.value = name;
}

/*
Removes the confirmed plan variable.
---
Inputs: A confirmation action.
---
Output: A variable removal event and cleared pending action.
*/
function removeVariable(): void {
  if (removingName.value !== undefined) {
    emit('remove', removingName.value);
  }
  removingName.value = undefined;
}

</script>

<template>
  <section
    aria-labelledby="plan-variables-heading"
  >
    <h2
      v-if="!props.hideHeading"
      id="plan-variables-heading"
      class="h3"
    >{{ t('editor.variables') }}</h2>
    <IconOnlyButton
      v-if="props.editing"
      class="btn btn-outline-secondary mb-3"
      icon="fa-solid fa-plus"
      :label="t('editor.add')"
      @click="addVariable"
    />
    <p
      v-if="variables.length === 0"
      :class="props.hideHeading ? 'visually-hidden' : 'mb-0 text-body-secondary'"
    >{{ t(props.hideHeading ? 'editor.noPlanVariables' : 'editor.noVariables') }}</p>
    <div
      v-else
      class="row row-cols-1 row-cols-md-2 row-cols-xl-3 g-3 mb-3"
    >
      <div
        v-for="card in variableCards"
        class="col"
        :key="card.name"
      >
        <VariableCard
          :definition="card.definition"
          :editing="props.editing"
          :name="card.name"
          :plan-locale="props.plan.defaults.locale"
          @remove="requestRemoval(card.name)"
        >
          <template
            v-if="card.cases.length"
            #matching-cases
          >
            <p
              class="mb-0 fw-semibold"
            >{{ t('editor.variableMatchingCases') }}</p>
            <ul
              class="mb-0"
            >
              <li
                v-for="usage in card.cases"
                :key="usage.caseIndex"
              >{{ usage.caseName }}</li>
            </ul>
          </template>
          <template
            v-if="card.steps.length"
            #matching-steps
          >
            <p
              class="mb-0 fw-semibold"
            >{{ t('editor.variableUsages') }}</p>
            <ul
              class="mb-0"
            >
              <li
                v-for="usage in card.steps"
                :key="`${usage.caseIndex}-${usage.stepIndex}`"
              >{{ usage.caseName }}: {{ usage.stepName }}</li>
            </ul>
          </template>
          <template
            v-if="card.groups.length"
            #matching-shared-steps
          >
            <p
              class="mb-0 fw-semibold"
            >{{ t('editor.variableMatchingSharedSteps') }}</p>
            <ul
              class="mb-0"
            >
              <li
                v-for="group in card.groups"
                :key="group"
              >{{ group }}</li>
            </ul>
          </template>
        </VariableCard>
      </div>
    </div>
    <VariableDialog
      v-if="showDialog && selectedKind !== undefined"
      :existing-names="Object.keys(props.plan.variables ?? {})"
      :kind="selectedKind"
      @close="showDialog = false"
      @save="saveVariable"
    />
    <VariableChooserDialog
      v-if="showChooser"
      @choose="chooseVariableKind"
      @close="showChooser = false"
    />
    <ConfirmationModal
      v-if="removingName !== undefined"
      :cancel-label="t('editor.cancel')"
      :confirm-label="t('editor.remove')"
      confirm-style="danger"
      :message="t('editor.removeVariableConfirmation', { name: removingName })"
      :title="t('editor.confirmationTitle')"
      @cancel="removingName = undefined"
      @confirm="removeVariable"
    />
    <BundleIssuesModal
      v-if="removalIssues"
      :close-label="t('editor.close')"
      :issues="removalIssues"
      :message="t('editor.variableRemovalBlocked')"
      :title="t('editor.variableDependencyTitle')"
      @close="removalIssues = undefined"
    />
  </section>
</template>
