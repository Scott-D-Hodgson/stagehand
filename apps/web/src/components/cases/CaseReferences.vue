<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useTranslation } from 'i18next-vue';
import type { AccessibilitySettingsDraft, CaseBrowserSettingsDraft, CaseDefaultsUpdate, CaseDraft, PlanBrowserSettingsDraft, PlanDraft, VariableDefinitionDraft } from '../../services/planDraftService';
import type { CaseReferenceCreate } from './models/caseReferenceCreate';
import IconOnlyButton from '../controls/IconOnlyButton.vue';
import CaseDetails from './details/CaseDetails.vue';
import CaseCard from './CaseCard.vue';
import { isMissingSharedReference } from '../../services/sharedReferenceService';
import { getInvalidCaseStepIndexes } from '../../services/validationService';

interface BootstrapModal { dispose(): void; hide(): void; show(): void }

const props = defineProps<{
  caseDrafts: Record<string, CaseDraft>;
  cases: PlanDraft['cases'];
  editing: boolean;
  planAccessibility: AccessibilitySettingsDraft | undefined;
  planBrowser: PlanBrowserSettingsDraft | undefined;
  planLocale: string;
  planTimeout: unknown;
  planVariables?: Record<string, VariableDefinitionDraft>;
  sharedGroups?: Record<string, unknown[]>;
  selectedPath: string;
  overview?: boolean;
  hideHeading?: boolean;
}>();
const emit = defineEmits<{
  add: [details: CaseReferenceCreate];
  move: [index: number, direction: -1 | 1];
  remove: [index: number];
  'remove:step': [path: string, index: number];
  select: [path: string];
  'update:accessibility': [path: string, accessibility: AccessibilitySettingsDraft | undefined];
  'update:browser': [path: string, browser: CaseBrowserSettingsDraft | undefined];
  'update:case-id': [path: string, id: string];
  'update:defaults': [path: string, values: CaseDefaultsUpdate];
  'update:steps': [path: string, steps: unknown[]];
  'update:timeout': [path: string, timeout: unknown | undefined];
}>();

const { t } = useTranslation();
const caseName = ref('');
const caseDescription = ref('');
const nameBlurred = ref(false);
const descriptionBlurred = ref(false);
const casePath = ref('');
const pathError = ref('');
const modalElement = ref<HTMLElement>();
const caseNameInput = ref<HTMLInputElement>();
let modal: BootstrapModal | undefined;

/*
Identifies referenced Cases with Steps that need attention.
---
Inputs: Case drafts, their references, and available shared groups.
---
Output: A set of affected Case reference paths.
*/
const invalidCasePaths = computed(
  () => new Set(props.cases.flatMap((reference) => {
    const draft = props.caseDrafts[reference.path];
    return draft !== undefined && (getInvalidCaseStepIndexes(draft).length > 0 || draft.steps.some((step) => isMissingSharedReference(step, props.sharedGroups)))
      ? [reference.path]
      : [];
  }))
);

/*
Creates a filename-safe suggested path from a case name.
---
Inputs: A case name entered by the author.
---
Output: A relative JSON case-reference path.
*/
function suggestPath(name: string): string {
  return `cases/${name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80) || 'new-case'}.json`;
}

watch(caseName, (name) => {
  casePath.value = suggestPath(name);
});

/*
Prepares and displays the Bootstrap case-reference dialog.
---
Inputs: An Add interaction.
---
Output: An open dialog with the appropriate fields populated.
*/
function openDialog(): void {
  caseName.value = '';
  caseDescription.value = '';
  nameBlurred.value = false;
  descriptionBlurred.value = false;
  casePath.value = '';
  pathError.value = '';
  modal?.show();
}

/*
Closes the Bootstrap case-reference dialog.
---
Inputs: A cancel or successful submission interaction.
---
Output: A hidden dialog.
*/
function closeDialog(): void {
  modal?.hide();
}

/*
Adds a case reference after checking for duplicate paths.
---
Inputs: The current dialog field values.
---
Output: An add event, or a displayed duplicate-path error.
*/
function addReference(): void {
  const path = casePath.value.trim();
  const duplicate = props.cases.some((reference) => reference.path === path);
  if (duplicate) {
    pathError.value = t('editor.duplicateCaseReference');
    return;
  }
  if (path && caseName.value.trim() && caseDescription.value.trim()) {
    emit('add', { path, name: caseName.value.trim(), description: caseDescription.value.trim() });
    closeDialog();
  }
}

/*
Passes a case-reference movement request to the owning plan bundle.
---
Inputs: The selected reference index and an adjacent movement direction.
---
Output: A case-reference movement event.
*/
function moveReference(options: { direction: -1 | 1; index: number }): void {
  emit('move', options.index, options.direction);
}

/*
Passes a case-step removal request to the owning plan bundle.
---
Inputs: A case-reference path and selected step index.
---
Output: A case-step removal event.
*/
function removeStep(path: string, index: number): void {
  emit('remove:step', path, index);
}

/*
Passes a browser override update to the owning plan bundle.
---
Inputs: A case-reference path and optional browser override.
---
Output: A case-browser update event.
*/
function updateBrowserSettings(path: string, browser: CaseBrowserSettingsDraft | undefined): void {
  emit('update:browser', path, browser);
}

/*
Passes an accessibility override update to the owning plan bundle.
---
Inputs: A case-reference path and optional accessibility override.
---
Output: A case-accessibility update event.
*/
function updateAccessibilitySettings(path: string, accessibility: AccessibilitySettingsDraft | undefined): void {
  emit('update:accessibility', path, accessibility);
}

/*
Passes a case identifier update to the owning plan bundle.
---
Inputs: A case-reference path and replacement identifier.
---
Output: A case-ID update event.
*/
function updateCaseId(path: string, id: string): void {
  emit('update:case-id', path, id);
}

/*
Passes a replacement case-step list to the owning plan bundle.
---
Inputs: A case-reference path and ordered step data.
---
Output: A case-step update event.
*/
function updateSteps(path: string, steps: unknown[]): void {
  emit('update:steps', path, steps);
}

/*
Passes a case timeout override update to the owning plan bundle.
---
Inputs: A case-reference path and optional timeout override.
---
Output: A case-timeout update event.
*/
function updateTimeout(path: string, timeout: unknown | undefined): void {
  emit('update:timeout', path, timeout);
}

onMounted(() => {
  modal = new (window as unknown as Window & { bootstrap: { Modal: new (element: HTMLElement, options?: { backdrop?: 'static' }) => BootstrapModal } }).bootstrap.Modal(modalElement.value!, { backdrop: 'static' });
  modalElement.value?.addEventListener('shown.bs.modal', () => caseNameInput.value?.focus());
});
onBeforeUnmount(() => { modal?.dispose(); });
</script>

<template>
  <section
    aria-labelledby="case-references-heading"
  >
    <h2
      v-if="!hideHeading"
      id="case-references-heading"
      class="h3 my-3"
    >{{ t('editor.caseReferences') }}</h2>
    <div
      v-if="invalidCasePaths.size > 0"
      class="alert alert-danger"
      role="alert"
    >{{ t('editor.invalidCaseSummary', { count: invalidCasePaths.size }) }}</div>
    <IconOnlyButton
      v-if="editing"
      class="btn btn-outline-secondary mb-3"
      icon="fa-solid fa-plus"
      :label="t('editor.add')"
      @click="() => openDialog()"
    />
    <p
      v-if="props.overview && cases.length === 0"
      class="visually-hidden"
    >{{ t('editor.noPlanCases') }}</p>
    <TransitionGroup v-if="!props.overview" name="case-reference" tag="div" class="mb-3">
      <CaseDetails
        v-for="(caseReference, index) in cases"
        :key="caseReference.path"
        :case-count="cases.length"
        :case-drafts="caseDrafts"
        :case-index="index"
        :case-path="caseReference.path"
        :editing="editing"
        :expanded="!editing || caseReference.path === selectedPath"
        :plan-accessibility="planAccessibility"
        :plan-browser="planBrowser"
        :plan-locale="planLocale"
        :plan-timeout="planTimeout"
        :shared-groups="props.sharedGroups"
        @move-reference="moveReference"
        @remove-reference="emit('remove', $event)"
        @remove:step="removeStep"
        @select-reference="emit('select', $event)"
        @update:accessibility="updateAccessibilitySettings"
        @update:browser="updateBrowserSettings"
        @update:case-id="updateCaseId"
        @update:defaults="(path, values) => emit('update:defaults', path, values)"
        @update:steps="updateSteps"
        @update:timeout="updateTimeout"
      />
    </TransitionGroup>
    <TransitionGroup v-else name="case-reference" tag="div" class="row row-cols-1 row-cols-md-2 row-cols-xl-3 g-3 mb-3">
      <div v-for="(caseReference, index) in cases" :key="caseReference.path" class="col">
        <CaseCard
          :case-count="cases.length"
          :case-draft="caseDrafts[caseReference.path]"
          :editing="editing"
          :index="index"
          :invalid="invalidCasePaths.has(caseReference.path)"
          :path="caseReference.path"
          :plan-variables="planVariables"
          :shared-groups="props.sharedGroups"
          @move="moveReference({ direction: $event, index })"
          @remove="emit('remove', index)"
        />
      </div>
    </TransitionGroup>
    <div ref="modalElement" class="modal fade" tabindex="-1" aria-labelledby="add-case-heading" aria-hidden="true">
      <div class="modal-dialog modal-dialog-centered">
        <form class="modal-content" @submit.prevent="addReference">
          <div class="modal-header">
            <h4 id="add-case-heading" class="h5 modal-title">{{ t('editor.caseReference') }}</h4>
            <button class="btn-close" type="button" :aria-label="t('editor.close')" @click="closeDialog"></button>
          </div>
          <div class="modal-body">
            <label
              class="form-label"
              for="case-name"
            >{{ t('editor.name') }}</label>
            <input
              v-model="caseName"
              id="case-name"
              ref="caseNameInput"
              :class="['form-control', { 'is-invalid': nameBlurred && !caseName.trim() }]"
              :aria-invalid="nameBlurred && !caseName.trim()"
              :aria-describedby="nameBlurred && !caseName.trim() ? 'case-name-error' : undefined"
              required
              @blur="nameBlurred = true"
            />
            <div
              v-if="nameBlurred && !caseName.trim()"
              id="case-name-error"
              class="invalid-feedback d-block"
            >{{ t('editor.caseNameRequired') }}</div>
            <label
              class="form-label mt-3"
              for="case-create-description"
            >{{ t('editor.description') }}</label>
            <textarea
              v-model="caseDescription"
              id="case-create-description"
              :class="['form-control', { 'is-invalid': descriptionBlurred && !caseDescription.trim() }]"
              :aria-invalid="descriptionBlurred && !caseDescription.trim()"
              :aria-describedby="descriptionBlurred && !caseDescription.trim() ? 'case-create-description-error' : undefined"
              rows="3"
              required
              @blur="descriptionBlurred = true"
            ></textarea>
            <div
              v-if="descriptionBlurred && !caseDescription.trim()"
              id="case-create-description-error"
              class="invalid-feedback d-block"
            >{{ t('editor.descriptionRequired') }}</div>
            <label class="form-label mt-3" for="case-path">{{ t('editor.referencePath') }}</label>
            <input
              v-model="casePath"
              id="case-path"
              class="form-control font-monospace"
              required
            />
            <div v-if="pathError" class="invalid-feedback d-block">{{ pathError }}</div>
          </div>
          <div class="modal-footer">
            <button class="btn btn-outline-secondary" type="button" @click="closeDialog">{{ t('editor.cancel') }}</button>
            <button
              class="btn btn-primary"
              type="submit"
              :disabled="!casePath.trim() || !caseName.trim() || !caseDescription.trim()"
            >{{ t('editor.save') }}</button>
          </div>
        </form>
      </div>
    </div>
  </section>
</template>

<style scoped>
.case-reference-move {
  transition: transform 180ms ease;
}

</style>
