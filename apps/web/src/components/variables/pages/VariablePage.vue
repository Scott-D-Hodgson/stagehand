<script setup lang="ts">
import { editorFeatures } from '../../../modules/preferences/featurePreferenceService';
import { findActiveLocaleValue } from '../../../modules/preferences/hiddenLocaleService';
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useTranslation } from 'i18next-vue';
import { useRouter } from 'vue-router';
import LocaleOverrideDialog from '../../steps/assert/dialogs/LocaleOverrideDialog.vue';
import IconOnlyButton from '../../controls/IconOnlyButton.vue';
import type { CaseDraft, PlanDraft, VariableDefinitionDraft } from '../../../services/planDraftService';
import { findVariableCaseUsages, findVariableStepUsages } from '../../../services/variableReferenceService';
import VariableDetails from '../details/VariableDetails.vue';
import ConfirmationModal from '../../controls/dialogs/ConfirmationModal.vue';
import type { VariableKind } from '../dialogs/VariableDialog.vue';
import { showAppliedChanges } from '../../../modules/feedback/applyFeedback';
import StepWatermark from '../../steps/StepWatermark.vue';
import StepPattern from '../../steps/StepPattern.vue';
import { stepActionIcons, type StepAction } from '../../steps/step-icons';
import DateVariableFields from '../controls/DateVariableFields.vue';
import { previewDateVariable } from '../../../services/dateVariableService';
import type { DateVariableDefinitionDraft } from '../../../services/planDraftService';

const props = defineProps<{
  definition: VariableDefinitionDraft;
  editing: boolean;
  name: string;
  plan: PlanDraft;
  caseDrafts: Record<string, CaseDraft>;
}>();

const emit = defineEmits<{
  update: [definition: VariableDefinitionDraft];
}>();

const { t } = useTranslation();
const router = useRouter();
const localesOpen = ref(false);
const matchingStepsOpen = ref(false);
const matchingCasesOpen = ref(false);

/*
Detects an active variable locale hidden by the current preferences.
---
Inputs: The saved variable locales and plan locale.
---
Output: Whether the effective value must be shown without locale editing.
*/
const hasHiddenLocale = computed(
  () => !editorFeatures.value.locale && findActiveLocaleValue(Object.entries(props.definition.locales ?? {}).map(([localeName, item]) => ({ locale: localeName, value: String(item) })), props.plan.defaults.locale) !== undefined
);
const locale = ref('');
const value = ref('');
const localeDialogOpen = ref(false);
const originalLocale = ref<string>();
const localeToRemove = ref<string>();
const formValue = ref('');
const formDescription = ref(props.definition.description ?? '');
const descriptionBlurred = ref(false);
const dateForm = ref<DateVariableDefinitionDraft>({ type: 'date', base: 'today', offsetDays: 0, format: 'MM/dd/yyyy' });
const valueBlurred = ref(false);
const pendingNavigation = ref<string>();
let navigationConfirmed = false;

/*
Reads the editable scalar or environment name from a variable definition.
---
Inputs: A variable definition.
---
Output: The default represented as form text.
*/
function readDefault(definition: VariableDefinitionDraft): string {
  return typeof definition.default === 'object' ? definition.default.env : String(definition.default);
}

watch(() => props.definition.default, () => {
  formValue.value = readDefault(props.definition);
  valueBlurred.value = false;
}, { immediate: true });
watch([() => props.definition.type === 'date' ? props.definition.base : undefined, () => props.definition.type === 'date' ? props.definition.offsetDays : undefined, () => props.definition.type === 'date' ? props.definition.format : undefined], () => {
  if (props.definition.type === 'date') {
    dateForm.value = { ...props.definition, ...(props.definition.locales === undefined ? {} : { locales: { ...props.definition.locales } }) };
  }
}, { immediate: true });
watch(() => props.definition.description, (description) => {
  formDescription.value = description ?? '';
  descriptionBlurred.value = false;
});

/*
Determines whether the default form contains a valid value.
---
Inputs: The variable kind and form value.
---
Output: Whether the default can be applied.
*/
const defaultValid = computed(
  () => formDescription.value.trim().length > 0 && (props.definition.type === 'date' ? previewDateVariable({ ...dateForm.value, locales: {} }, props.plan.defaults.locale).resolved : formValue.value.trim().length > 0 && (variableKind.value !== 'number' || Number.isFinite(Number(formValue.value))))
);

/*
Determines whether the editable scalar value is valid.
---
Inputs: The variable kind and local value.
---
Output: Whether the scalar value can be applied.
*/
const scalarValueValid = computed(
  () => formValue.value.trim().length > 0 && (variableKind.value !== 'number' || Number.isFinite(Number(formValue.value)))
);

/*
Determines whether the default form differs from the applied value.
---
Inputs: The form and saved variable default.
---
Output: Whether the form contains unapplied changes.
*/
const defaultDirty = computed(
  () => formDescription.value !== (props.definition.description ?? '') || (props.definition.type === 'date' ? dateForm.value.base !== props.definition.base || dateForm.value.offsetDays !== props.definition.offsetDays || dateForm.value.format !== props.definition.format : formValue.value !== readDefault(props.definition))
);

const removeNavigationGuard = router.beforeEach((to) => {
  if (navigationConfirmed || !defaultDirty.value) {
    navigationConfirmed = false;
    return true;
  }
  pendingNavigation.value = to.fullPath;
  return false;
});
onBeforeUnmount(removeNavigationGuard);

/*
Continues a navigation after the user discards unapplied changes.
---
Inputs: The destination held by the navigation guard.
---
Output: Navigation to the confirmed destination.
*/
function discardChanges(): void {
  const destination = pendingNavigation.value;
  pendingNavigation.value = undefined;
  if (destination !== undefined) {
    navigationConfirmed = true;
    void router.push(destination);
  }
}

/*
Determines whether this variable can have literal locale overrides.
---
Inputs: The variable default value.
---
Output: Whether the default is not an environment-variable reference.
*/
const supportsLocales = computed(
  () => props.definition.type === 'date' || typeof props.definition.default !== 'object'
);

/*
Determines the locale overrides in alphabetical order.
---
Inputs: The variable locale map.
---
Output: Ordered locale-value entries.
*/
const localeValues = computed(
  () => Object.entries(props.definition.locales ?? {}).sort(([left], [right]) => left.localeCompare(right))
);

/*
Finds distinct Case steps with a matching variable reference.
---
Inputs: The plan, its case drafts, and the variable name.
---
Output: Ordered Case and Step locations.
*/
const usages = computed(
  () => findVariableStepUsages({ plan: props.plan, cases: props.caseDrafts }, props.name)
);

/*
Finds Cases using the Plan variable under their default execution settings.
---
Inputs: The plan, its case drafts, and the variable name.
---
Output: Ordered matching Case locations.
*/
const matchingCases = computed(
  () => findVariableCaseUsages({ plan: props.plan, cases: props.caseDrafts }, props.name)
);

/*
Determines the variable dialog appropriate for the routed definition.
---
Inputs: The variable default value.
---
Output: The matching supported variable kind.
*/
const variableKind = computed<VariableKind>(
  () => props.definition.type === 'date'
    ? 'date'
    : typeof props.definition.default === 'boolean'
    ? 'boolean'
    : typeof props.definition.default === 'number'
      ? 'number'
      : typeof props.definition.default === 'object'
        ? 'environment'
        : 'text'
);

/*
Saves one typed locale value without changing the variable default.
---
Inputs: A selected locale and its raw form value.
---
Output: An updated variable definition containing the locale value.
*/
function saveLocale(): void {
  if (locale.value === '' || value.value === '') {
    return;
  }
  if (props.definition.type === 'date') {
    const locales = { ...props.definition.locales, [locale.value]: value.value };
    if (originalLocale.value !== undefined && originalLocale.value !== locale.value) {
      delete locales[originalLocale.value];
    }
    emit('update', { ...props.definition, locales });
    locale.value = '';
    value.value = '';
    return;
  }
  const defaultValue = props.definition.default;
  const localizedValue = typeof defaultValue === 'boolean'
    ? value.value === 'true'
    : typeof defaultValue === 'number'
      ? Number(value.value)
      : value.value;
  if (typeof localizedValue === 'number' && !Number.isFinite(localizedValue)) {
    return;
  }
  const locales: Record<string, boolean | number | string> = { ...props.definition.locales, [locale.value]: localizedValue };
  if (originalLocale.value !== undefined && originalLocale.value !== locale.value) {
    delete locales[originalLocale.value];
  }
  emit('update', {
    ...props.definition,
    locales,
  });
  locale.value = '';
  value.value = '';
}

/*
Loads one locale value into the editable locale form.
---
Inputs: A locale and its existing scalar value.
---
Output: The form is ready to replace that locale value.
*/
function editLocale(selectedLocale: string, selectedValue: boolean | number | string): void {
  locale.value = selectedLocale;
  value.value = String(selectedValue);
  originalLocale.value = selectedLocale;
  localeDialogOpen.value = true;
}

/*
Opens a blank locale-override dialog.
---
Inputs: An Add action.
---
Output: A new uncommitted locale form.
*/
function addLocale(): void {
  locale.value = '';
  value.value = '';
  originalLocale.value = undefined;
  localeDialogOpen.value = true;
}

/*
Removes one locale value without changing the variable default.
---
Inputs: A locale entry selected for removal.
---
Output: An updated definition with the entry omitted.
*/
function removeLocale(selectedLocale: string): void {
  if (props.definition.type === 'date') {
    const locales = { ...props.definition.locales };
    delete locales[selectedLocale];
    const { locales: _, ...definition } = props.definition;
    emit('update', { ...definition, ...(Object.keys(locales).length === 0 ? {} : { locales }) });
    return;
  }
  const remainingLocales: Record<string, boolean | number | string> = { ...props.definition.locales };
  delete remainingLocales[selectedLocale];
  const { locales: _, ...definition } = props.definition;
  emit('update', {
    ...definition,
    ...(Object.keys(remainingLocales).length === 0 ? {} : { locales: remainingLocales }),
  });
}

/*
Opens confirmation before removing one localized literal value.
---
Inputs: A locale selected for removal.
---
Output: A pending destructive locale-removal action.
*/
function requestLocaleRemoval(selectedLocale: string): void {
  localeToRemove.value = selectedLocale;
}

/*
Removes the locale selected in the confirmation dialog.
---
Inputs: A confirmed locale-removal action.
---
Output: An updated definition and cleared pending action.
*/
function confirmLocaleRemoval(): void {
  if (localeToRemove.value !== undefined) {
    removeLocale(localeToRemove.value);
  }
  localeToRemove.value = undefined;
}

/*
Saves a changed default from the dedicated variable dialog.
---
Inputs: The variable name and replacement definition.
---
Output: A definition update that preserves existing localized values.
*/
function saveDefault(): void {
  if (props.definition.type === 'date') {
    if (defaultValid.value && defaultDirty.value) {
      emit('update', { ...props.definition, base: dateForm.value.base, offsetDays: dateForm.value.offsetDays, format: dateForm.value.format, description: formDescription.value.trim() });
      showAppliedChanges();
    }
    return;
  }
  if (!defaultValid.value || !defaultDirty.value) {
    return;
  }
  const updated = variableKind.value === 'boolean' ? formValue.value === 'true' : variableKind.value === 'number' ? Number(formValue.value) : variableKind.value === 'environment' ? { env: formValue.value.trim() } : formValue.value;
  emit('update', { ...props.definition, default: updated, description: formDescription.value.trim() });
  showAppliedChanges();
}
</script>

<template>
  <section>
    <h1>{{ props.name }}</h1>
    <p
      v-if="!props.editing || !editorFeatures.variables"
      class="text-body-secondary"
    >{{ props.definition.description }}</p>
    <VariableDetails
      v-if="!props.editing || !editorFeatures.variables || hasHiddenLocale"
      :definition="props.definition"
      :name="props.name"
      :plan-locale="hasHiddenLocale ? props.plan.defaults.locale : undefined"
    />
    <form
      v-if="props.editing && editorFeatures.variables"
      @submit.prevent="saveDefault"
    >
      <label
        class="form-label"
        for="variable-page-description"
      >{{ t('editor.description') }}</label>
      <textarea
        v-model="formDescription"
        id="variable-page-description"
        :class="['form-control mb-3', { 'is-invalid': descriptionBlurred && !formDescription.trim() }]"
        :aria-invalid="descriptionBlurred && !formDescription.trim()"
        :aria-describedby="descriptionBlurred && !formDescription.trim() ? 'variable-page-description-error' : undefined"
        required
        @blur="descriptionBlurred = true"
      ></textarea>
      <div
        v-if="descriptionBlurred && !formDescription.trim()"
        id="variable-page-description-error"
        class="invalid-feedback d-block"
      >{{ t('editor.descriptionRequired') }}</div>
      <template
        v-if="!hasHiddenLocale"
      >
        <DateVariableFields
          v-if="variableKind === 'date'"
          v-model="dateForm"
          :locale="props.plan.defaults.locale"
        />
        <template
          v-else
        >
          <label
            class="form-label"
            for="variable-page-value"
          >{{ variableKind === 'environment' ? t('editor.environmentVariableName') : t('editor.value') }}</label>
          <select
            v-if="variableKind === 'boolean'"
            id="variable-page-value"
            v-model="formValue"
            class="form-select"
            @blur="valueBlurred = true"
          >
            <option value="true">{{ t('editor.booleanTrue') }}</option>
            <option value="false">{{ t('editor.booleanFalse') }}</option>
          </select>
          <input
            v-else
            id="variable-page-value"
            v-model="formValue"
            :class="['form-control', { 'is-invalid': valueBlurred && !scalarValueValid }]"
            :type="variableKind === 'number' ? 'number' : 'text'"
            @blur="valueBlurred = true"
          />
          <div
            v-if="valueBlurred && !scalarValueValid"
            class="invalid-feedback d-block"
          >{{ t('editor.variableValueRequired') }}</div>
        </template>
      </template>
      <button
        class="btn btn-primary mt-3"
        type="submit"
        :disabled="!defaultValid || !defaultDirty"
      >{{ t('editor.apply') }}</button>
    </form>
    <div
      class="accordion mt-4"
    >
      <div
        v-if="editorFeatures.locale && editorFeatures.variables && supportsLocales"
        class="accordion-item"
      >
        <h2
          class="accordion-header"
        >
          <button
            :class="['accordion-button', { collapsed: !localesOpen }]"
            type="button"
            aria-controls="variable-locales"
            aria-describedby="variable-locales-count"
            :aria-expanded="localesOpen"
            @click="localesOpen = !localesOpen"
          >{{ t('editor.locales') }}<span
              class="badge text-bg-secondary ms-2"
              aria-hidden="true"
            >{{ localeValues.length }}</span></button>
        </h2>
        <span
          id="variable-locales-count"
          class="visually-hidden"
        >{{ t('editor.localeOverrideCount', { count: localeValues.length }) }}</span>
        <div
          v-show="localesOpen"
          id="variable-locales"
          class="accordion-collapse collapse show"
        >
          <div
            class="accordion-body"
          >
            <IconOnlyButton
              v-if="props.editing"
              class="btn btn-outline-secondary btn-sm mb-3"
              icon="fa-solid fa-plus"
              :label="t('editor.add')"
              @click="addLocale"
            />
            <p
              v-if="localeValues.length === 0"
              class="visually-hidden"
            >{{ t('editor.noVariableLocales') }}</p>
            <ul
              v-else
              class="list-group"
            >
              <li
                v-for="[localeName, localeValue] in localeValues"
                :key="localeName"
                class="list-group-item d-flex justify-content-between align-items-center"
              >
                <span>{{ localeName }}: {{ localeValue }}</span>
                <div
                  v-if="props.editing"
                  class="btn-group btn-group-sm"
                  role="group"
                >
                  <IconOnlyButton
                    class="btn btn-outline-secondary"
                    icon="fa-solid fa-pen"
                    :label="t('editor.edit')"
                    @click="editLocale(localeName, localeValue)"
                  />
                  <IconOnlyButton
                    class="btn btn-outline-danger"
                    icon="fa-solid fa-minus"
                    :label="t('editor.remove')"
                    @click="requestLocaleRemoval(localeName)"
                  />
                </div>
              </li>
            </ul>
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
            :class="['accordion-button', { collapsed: !matchingStepsOpen }]"
            type="button"
            :aria-expanded="matchingStepsOpen"
            aria-controls="variable-matching-steps"
            aria-describedby="variable-matching-steps-count"
            @click="matchingStepsOpen = !matchingStepsOpen"
          >{{ t('editor.variableUsages') }}<span
              class="badge text-bg-secondary ms-2"
              aria-hidden="true"
            >{{ usages.length }}</span></button>
        </h2>
        <span
          id="variable-matching-steps-count"
          class="visually-hidden"
        >{{ t('editor.variableStepCount', { count: usages.length }) }}</span>
        <div
          v-show="matchingStepsOpen"
          id="variable-matching-steps"
          class="accordion-collapse collapse show"
        >
          <div
            class="accordion-body"
          >
            <p
              v-if="usages.length === 0"
              class="text-body-secondary"
            >{{ t('editor.variableStepCount', { count: 0 }) }}</p>
            <div
              v-else
              class="row row-cols-1 row-cols-md-2 row-cols-xl-3 g-3"
            >
              <div
                v-for="usage in usages"
                :key="`${usage.caseIndex}-${usage.stepIndex}`"
                class="col"
              >
                <div
                  class="card h-100 bg-body-tertiary shadow-sm overflow-hidden"
                >
                  <div
                    class="card-body position-relative"
                  >
                    <StepWatermark
                      v-if="Object.hasOwn(stepActionIcons, usage.action)"
                      :icon="stepActionIcons[usage.action as StepAction]"
                    />
                    <RouterLink
                      class="stretched-link text-decoration-none position-relative z-1"
                      :to="{ name: 'step', params: { cardIndex: usage.caseIndex, stepIndex: usage.stepIndex } }"
                    >{{ usage.stepIndex + 1 }}. {{ Object.hasOwn(stepActionIcons, usage.action) ? t(`editor.${usage.action}`) : usage.action }}</RouterLink>
                    <p
                      class="mb-0 text-body-secondary position-relative z-1"
                    >{{ props.plan.id }} › {{ usage.caseName }}</p>
                  </div>
                </div>
              </div>
            </div>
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
            aria-controls="variable-matching-cases"
            aria-describedby="variable-matching-cases-count"
            @click="matchingCasesOpen = !matchingCasesOpen"
          >{{ t('editor.variableMatchingCases') }}<span
              class="badge text-bg-secondary ms-2"
              aria-hidden="true"
            >{{ matchingCases.length }}</span></button>
        </h2>
        <span
          id="variable-matching-cases-count"
          class="visually-hidden"
        >{{ t('editor.variableCaseCount', { count: matchingCases.length }) }}</span>
        <div
          v-show="matchingCasesOpen"
          id="variable-matching-cases"
          class="accordion-collapse collapse show"
        >
          <div
            class="accordion-body"
          >
            <p
              v-if="matchingCases.length === 0"
              class="visually-hidden"
            >{{ t('editor.variableCaseCount', { count: 0 }) }}</p>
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
    <RouterLink
      class="btn btn-outline-secondary mt-3"
      :to="{ name: 'plan' }"
    ><i class="fa-solid fa-arrow-turn-down-left" aria-hidden="true"></i> {{ t('editor.return') }}</RouterLink>
    <LocaleOverrideDialog
      v-if="localeDialogOpen"
      :locale="locale"
      :unavailable-locales="Object.keys(props.definition.locales ?? {}).filter((item) => item !== originalLocale)"
      :value="value"
      :value-kind="variableKind === 'environment' ? 'text' : variableKind === 'date' ? 'dateFormat' : variableKind"
      :value-label="variableKind === 'date' ? t('editor.dateFormat') : t('editor.value')"
      :value-validation-message="variableKind === 'date' ? t('editor.dateInvalid') : t('editor.variableValueRequired')"
      @close="localeDialogOpen = false"
      @reset="locale = ''; value = ''"
      @save="saveLocale"
      @update:locale="locale = $event"
      @update:value="value = $event"
    />
    <ConfirmationModal
      v-if="pendingNavigation !== undefined"
      :cancel-label="t('editor.cancel')"
      :confirm-label="t('editor.discardLocalEdits')"
      confirm-style="danger"
      :message="t('editor.discardUnappliedChangesConfirmation')"
      :title="t('editor.confirmationTitle')"
      @cancel="pendingNavigation = undefined"
      @confirm="discardChanges"
    />
    <ConfirmationModal
      v-if="localeToRemove !== undefined"
      :cancel-label="t('editor.cancel')"
      :confirm-label="t('editor.remove')"
      confirm-style="danger"
      :message="t('editor.removeLocaleConfirmation', { locale: localeToRemove })"
      :title="t('editor.confirmationTitle')"
      @cancel="localeToRemove = undefined"
      @confirm="confirmLocaleRemoval"
    />
  </section>
</template>
