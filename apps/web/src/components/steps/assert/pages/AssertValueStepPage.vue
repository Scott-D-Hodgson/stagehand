<script setup lang="ts">
import StepDescription from '../../StepDescription.vue';
import { inject } from 'vue';
import { editorFeatures } from '../../../../modules/preferences/featurePreferenceService';
import { findActiveLocaleValue } from '../../../../modules/preferences/hiddenLocaleService';
import HiddenFeatureWarning from '../../../controls/HiddenFeatureWarning.vue';
import { computed, ref, watch } from 'vue';
import { useTranslation } from 'i18next-vue';
import AssertionBehaviour from '../controls/AssertionBehaviour.vue';
import LocaleOverridesTab, { type LocaleOverrideItem } from '../controls/LocaleOverridesTab.vue';
import StepTimeoutOverride from '../../StepTimeoutOverride.vue';
import WaitReferences from '../../../waits/WaitReferences.vue';
import VariableReferencePicker from '../../../variables/controls/VariableReferencePicker.vue';
import HiddenVariableValue from '../../../variables/controls/HiddenVariableValue.vue';
import type { VariableDefinitionDraft } from '../../../../services/planDraftService';
import { createAssociatedLabelDraft } from '../../../../services/associatedLabelService';
import { createAssertionExpectation } from '../../../../services/assertionExpectationService';
import type { AssertValueStepDraft } from '../models/assertValueStepDraft';

const props = defineProps<{ editing: boolean; step: AssertValueStepDraft; index: number; inheritedTimeout: number; planLocale: string; variables: Record<string, VariableDefinitionDraft> }>();
const emit = defineEmits<{ 'add:associated-label-override': []; 'add:override': []; 'edit:associated-label-override': [override: LocaleOverrideItem]; 'edit:override': [override: LocaleOverrideItem]; 'remove:associated-label-override': [override: LocaleOverrideItem]; 'remove:override': [override: LocaleOverrideItem]; 'update:after': [items: unknown[]]; 'update:before': [items: unknown[]]; 'update:step': [step: AssertValueStepDraft]; 'update:soft': [soft: boolean]; 'update:timeout': [timeout: number | string]; save: [defaultPanel?: boolean] }>();
const { t } = useTranslation();
let currentStep = props.step;
let pendingLiteralLocales: Record<string, string> | undefined;
watch(() => props.step, (step) => { currentStep = step; }, { flush: 'sync' });

/*
Reads displayable assertion data from an incomplete or recovered draft.
---
Inputs: The selected Assert value draft.
---
Output: Safe form and summary values without changing the draft.
*/
const view = computed(
  () => {
    const locator = props.step.locator;
    const role = typeof locator === 'object' && locator !== null && 'role' in locator && typeof locator.role === 'string' ? locator.role : '';
    const name = typeof locator === 'object' && locator !== null && 'name' in locator && typeof locator.name === 'string' ? locator.name : '';
    const readExpectation = (value: unknown) => {
      if (typeof value !== 'object' || value === null) return undefined;
      const raw = 'default' in value ? value.default : undefined;
      const fallback = typeof raw === 'string' ? raw : typeof raw === 'object' && raw !== null && 'var' in raw && typeof raw.var === 'string' ? { var: raw.var } : '';
      const locales = 'locales' in value && typeof value.locales === 'object' && value.locales !== null ? Object.fromEntries(Object.entries(value.locales).filter(([, item]) => typeof item === 'string')) as Record<string, string> : undefined;
      return { default: fallback, locales };
    };
    const expected = readExpectation(props.step.expected);
    const associatedLabel = readExpectation(props.step.associatedLabel);
    return { role, name, expected: expected?.default ?? '', associatedLabel, overrides: Object.entries(expected?.locales ?? {}).map(([locale, value]) => ({ locale, value })), associatedLabelOverrides: Object.entries(associatedLabel?.locales ?? {}).map(([locale, value]) => ({ locale, value })) };
  }
);
const requestStepPanelChange = inject<(changePanel: () => void) => void>('stagehandRequestStepPanelChange', (changePanel) => changePanel());
const selectedTab = ref<'associatedLabel' | 'default' | 'locales' | 'overrides' | 'waits'>('default');
watch(editorFeatures, (features) => {
  if ((selectedTab.value === 'overrides' && !features.overrides) || (selectedTab.value === 'locales' && !features.locale)) {
    selectedTab.value = 'default';
  }
});
const role = ref(view.value.role);
const name = ref(view.value.name);
const locatorType = ref<'role' | 'css' | 'xpath' | 'label'>('role');
const locatorValue = ref('');
const innerText = ref('');
const innerTextWasBlurred = ref(false);

watch(() => props.step.locator, (locator) => {
  innerText.value = typeof locator === 'object' && locator !== null && 'innerText' in locator && typeof locator.innerText === 'string' ? locator.innerText : '';
  if (typeof locator !== 'object' || locator === null || 'role' in locator) { locatorType.value = 'role'; locatorValue.value = ''; return; }
  if ('css' in locator && typeof locator.css === 'string') { locatorType.value = 'css'; locatorValue.value = locator.css; return; }
  if ('xpath' in locator && typeof locator.xpath === 'string') { locatorType.value = 'xpath'; locatorValue.value = locator.xpath; return; }
  if ('label' in locator && typeof locator.label === 'string') { locatorType.value = 'label'; locatorValue.value = locator.label; }
}, { immediate: true, deep: true });
const expected = ref(typeof view.value.expected === 'string' ? view.value.expected : '');
const variable = ref(typeof view.value.expected === 'string' ? '' : view.value.expected.var);
const useVariable = ref(typeof view.value.expected !== 'string');

/*
Finds a hidden locale override that applies to the current plan.
---
Inputs: The plan locale, authored overrides, and visibility preference.
---
Output: The active hidden literal value, if any.
*/
const hiddenLocaleValue = computed(
  () => !editorFeatures.value.locale && !useVariable.value ? findActiveLocaleValue(view.value.overrides, props.planLocale) : undefined
);
const roleWasBlurred = ref(false);
const expectedWasBlurred = ref(false);
const associatedLabelExpected = ref(typeof view.value.associatedLabel?.default === 'string' ? view.value.associatedLabel.default : '');
const associatedLabelVariable = ref(typeof view.value.associatedLabel?.default === 'object' ? view.value.associatedLabel.default.var : '');
const associatedLabelUsesVariable = ref(typeof view.value.associatedLabel?.default === 'object');

/*
Finds a hidden associated-label override selected by the plan locale.
---
Inputs: The plan locale, label overrides, and visibility preference.
---
Output: The active hidden label value, if any.
*/
const hiddenLabelLocaleValue = computed(
  () => !editorFeatures.value.locale && !associatedLabelUsesVariable.value ? findActiveLocaleValue(view.value.associatedLabelOverrides, props.planLocale) : undefined
);
const associatedLabelLocales = ref(view.value.associatedLabel?.locales);
const associatedLabelWasBlurred = ref(false);
const associatedLabelEnabled = ref(view.value.associatedLabel !== undefined);

watch(useVariable, (value) => {
  if (value && selectedTab.value === 'locales') {
    selectedTab.value = 'default';
  }
});
watch(() => view.value.role, (value) => { role.value = value; });
watch(() => view.value.name, (value) => { name.value = value; });
watch(() => props.step.expected, () => {
  const value = view.value.expected;
  if (typeof value === 'string') {
    expected.value = value;
    useVariable.value = false;
  } else {
    variable.value = value.var;
    useVariable.value = true;
  }
});
watch(() => props.step.associatedLabel, () => {
  const value = view.value.associatedLabel;
  associatedLabelEnabled.value = value !== undefined;
  if (value === undefined) {
    return;
  }
  if (typeof value.default === 'object') {
    associatedLabelVariable.value = value.default.var;
    associatedLabelUsesVariable.value = true;
  } else {
    associatedLabelLocales.value = value.locales;
    associatedLabelExpected.value = value.default ?? '';
    associatedLabelUsesVariable.value = false;
  }
});

/*
Checks whether the expected value can be applied.
---
Inputs: The selected source, literal value, and Plan variables.
---
Output: Whether the current expectation is valid.
*/
const expectedValid = computed(
  () => useVariable.value ? Object.hasOwn(props.variables, variable.value) : expected.value.trim() !== ''
);

/*
Checks whether the associated-label expectation is valid.
---
Inputs: The selected source, literal text, and Plan variables.
---
Output: Whether the optional check can be applied.
*/
const associatedLabelValid = computed(
  () => !associatedLabelEnabled.value || (associatedLabelUsesVariable.value ? Object.hasOwn(props.variables, associatedLabelVariable.value) : associatedLabelExpected.value.trim() !== '')
);

/*
Synchronizes the optional associated-label form with the local step draft.
---
Inputs: The enabled state, selected source, value, and locale overrides.
---
Output: An updated local associated-label expectation.
*/
function updateAssociatedLabel(): void {
  const associatedLabel = createAssociatedLabelDraft({ enabled: associatedLabelEnabled.value, literal: associatedLabelExpected.value, locales: associatedLabelLocales.value, useVariable: associatedLabelUsesVariable.value, variable: associatedLabelVariable.value });
  currentStep = { ...currentStep };
  if (associatedLabel === undefined) delete currentStep.associatedLabel;
  else currentStep.associatedLabel = associatedLabel;
  emit('update:step', currentStep);
}

/*
Updates the local assertion expectation.
---
Inputs: The selected source and its current value.
---
Output: A literal value or whole-field variable reference.
*/
function updateExpected(): void {
  const value = useVariable.value ? { var: variable.value } : expected.value;
  const previous = currentStep.expected;
  const previousDefault = typeof previous === 'object' && previous !== null && 'default' in previous ? previous.default : '';
  const locales = typeof previous === 'object' && previous !== null && 'locales' in previous && typeof previous.locales === 'object' && previous.locales !== null ? previous.locales as Record<string, string> : undefined;
  if (typeof previousDefault === 'string' && typeof value !== 'string') pendingLiteralLocales = locales;
  const retained = typeof value === 'string' && typeof previousDefault !== 'string' ? pendingLiteralLocales : locales;
  currentStep = { ...currentStep, expected: createAssertionExpectation(value, retained) };
  emit('update:step', currentStep);
}

/*
Emits the current locator fields from the dedicated Assert value page.
---
Inputs: A changed Role or Accessible name field.
---
Output: A replacement role/name locator.
*/
function updateLocator(): void {
  const locator = locatorType.value === 'role' ? { role: role.value, ...(name.value ? { name: name.value } : {}) } : locatorType.value === 'css' ? { css: locatorValue.value, ...(innerText.value ? { innerText: innerText.value } : {}) } : locatorType.value === 'xpath' ? { xpath: locatorValue.value, ...(innerText.value ? { innerText: innerText.value } : {}) } : { label: locatorValue.value };
  currentStep = { ...currentStep, locator };
  emit('update:step', currentStep);
}

/*
Changes the local assertion locator type before applying the form.
---
Inputs: The selected locator type.
---
Output: An empty local locator and reset validation feedback.
*/
function changeLocatorType(): void {
  role.value = '';
  name.value = '';
  locatorValue.value = '';
  innerText.value = '';
  innerTextWasBlurred.value = false;
  roleWasBlurred.value = false;
  updateLocator();
}

/*
Validates the required Assert value fields after focus leaves them.
---
Inputs: A Role or Expected value field name.
---
Output: Local feedback and synchronized local form data.
*/
function validateDefaultField(field: 'expected' | 'role'): void {
  if (field === 'role') {
    roleWasBlurred.value = true;
    updateLocator();
    return;
  }
  expectedWasBlurred.value = true;
  updateExpected();
}

/*
Applies the current Assert value fields after synchronizing local values.
---
Inputs: The current locator and Expected value field values.
---
Output: A synchronized local step followed by an Apply request.
*/
function applyDefault(): void {
  updateLocator();
  updateExpected();
  pendingLiteralLocales = undefined;
  emit('save', true);
}

/*
Applies the optional associated-label assertion from its local form.
---
Inputs: The enabled state and expected associated-label text.
---
Output: A synchronized optional label assertion followed by an Apply request.
*/
function applyAssociatedLabel(enabled: boolean): void {
  associatedLabelWasBlurred.value = true;
  if (enabled && !associatedLabelValid.value) {
    return;
  }
  updateAssociatedLabel();
  if (enabled && associatedLabelUsesVariable.value) {
    associatedLabelLocales.value = undefined;
  }
  emit('save');
}

</script>

<template>
  <section
    aria-label="Assert value step details"
  >
    <ul
      class="nav nav-pills my-3"
      role="tablist"
    >
      <li
        class="nav-item"
        role="presentation"
      >
        <button
          :class="['nav-link', { active: selectedTab === 'default' }]"
          type="button"
          @click="requestStepPanelChange(() => { selectedTab = 'default'; })"
        >{{ t('editor.defaultTab') }}</button>
      </li>
      <li
        v-if="editorFeatures.overrides"
        class="nav-item"
        role="presentation"
      >
        <button
          :class="['nav-link', { active: selectedTab === 'overrides' }]"
          type="button"
          @click="requestStepPanelChange(() => { selectedTab = 'overrides'; })"
        >{{ t('editor.overridesTab') }}</button>
      </li>
      <li
        v-if="editorFeatures.locale && (!useVariable)"
        class="nav-item"
        role="presentation"
      >
        <button
          :class="['nav-link', { active: selectedTab === 'locales' }]"
          type="button"
          @click="requestStepPanelChange(() => { selectedTab = 'locales'; })"
        >{{ t('editor.localeOverrides') }}</button>
      </li>
      <li
        class="nav-item"
        role="presentation"
      >
        <button
          :class="['nav-link', { active: selectedTab === 'associatedLabel' }]"
          type="button"
          @click="requestStepPanelChange(() => { selectedTab = 'associatedLabel'; })"
        >{{ t('editor.associatedLabel') }}</button>
      </li>
      <li
        class="nav-item"
        role="presentation"
      >
        <button
          :class="['nav-link', { active: selectedTab === 'waits' }]"
          type="button"
          @click="requestStepPanelChange(() => { selectedTab = 'waits'; })"
        >{{ t('editor.waits') }}</button>
      </li>
    </ul>
    <div
      class="card shadow-sm bg-body-tertiary"
    >
      <div
        class="card-body"
      >
        <h2
          v-if="selectedTab !== 'waits'"
          class="h3"
        >{{ selectedTab === 'default' ? t('editor.defaultTab') : selectedTab === 'overrides' ? t('editor.overridesTab') : selectedTab === 'associatedLabel' ? t('editor.associatedLabel') : t('editor.localeOverrides') }}</h2>
        <template
          v-if="props.editing && selectedTab !== 'locales' && selectedTab !== 'waits' && selectedTab !== 'associatedLabel'"
        >
          <section
            v-if="selectedTab === 'default'"
          >
            <StepDescription
              :editing="true"
            />
            <label
              class="form-label"
              :for="`assert-value-locator-type-${props.index}`"
            >{{ t('editor.locatorType') }}</label>
            <select
              v-model="locatorType"
              :id="`assert-value-locator-type-${props.index}`"
              class="form-select mb-3"
              @change="changeLocatorType"
            >
              <option
                value="role"
              >{{ t('editor.role') }}</option>
              <option
                value="css"
              >{{ t('editor.cssSelector') }}</option>
              <option
                value="xpath"
              >{{ t('editor.xpathSelector') }}</option>
              <option
                value="label"
              >{{ t('editor.label') }}</option>
            </select>
            <template
              v-if="locatorType === 'role'"
            >
            <label
              class="form-label"
              :for="`assert-value-role-${props.index}`"
            >Role</label>
            <input
              :id="`assert-value-role-${props.index}`"
              v-model="role"
              :class="['form-control', { 'is-invalid': roleWasBlurred && role.trim() === '' }]"
              required
              @blur="validateDefaultField('role')"
              @input="updateLocator"
            />
            <div
              v-if="roleWasBlurred && role.trim() === ''"
              class="invalid-feedback d-block"
            >{{ t('editor.roleRequired') }}</div>
            <label
              class="form-label mt-3"
              :for="`assert-value-name-${props.index}`"
            >Accessible name</label>
            <input
              :id="`assert-value-name-${props.index}`"
              v-model="name"
              class="form-control"
              @input="updateLocator"
            />
            </template>
            <template
              v-else
            >
              <label
                class="form-label"
                :for="`assert-value-locator-value-${props.index}`"
              >{{ t(locatorType === 'css' ? 'editor.cssSelector' : locatorType === 'xpath' ? 'editor.xpathSelector' : 'editor.label') }}</label>
              <input
                v-model="locatorValue"
                :id="`assert-value-locator-value-${props.index}`"
                :class="['form-control', { 'is-invalid': roleWasBlurred && locatorValue.trim() === '' }]"
                @blur="validateDefaultField('role')"
                @input="updateLocator"
              />
              <div
                v-if="roleWasBlurred && locatorValue.trim() === ''"
                class="invalid-feedback d-block"
              >{{ t(locatorType === 'css' ? 'editor.cssSelectorRequired' : locatorType === 'xpath' ? 'editor.xpathSelectorRequired' : 'editor.labelRequired') }}</div>
            </template>
            <template
              v-if="locatorType === 'css' || locatorType === 'xpath'"
            >
              <label
                class="form-label mt-3"
                :for="`assert-value-inner-text-${props.index}`"
              >{{ t('editor.innerTextOptional') }}</label>
              <input
                v-model="innerText"
                :id="`assert-value-inner-text-${props.index}`"
                :class="['form-control', { 'is-invalid': innerTextWasBlurred && innerText !== '' && !innerText.trim() }]"
                @blur="innerTextWasBlurred = true"
                @input="updateLocator"
              />
              <div
                v-if="innerTextWasBlurred && innerText !== '' && !innerText.trim()"
                class="invalid-feedback d-block"
              >{{ t('editor.innerTextInvalid') }}</div>
            </template>
            <div
              v-if="editorFeatures.variables"
              class="form-check form-switch mt-3"
            >
              <input
                :id="`assert-value-variable-${props.index}`"
                v-model="useVariable"
                class="form-check-input"
                type="checkbox"
                @change="expectedWasBlurred = false; updateExpected()"
              />
              <label
                class="form-check-label"
                :for="`assert-value-variable-${props.index}`"
              >{{ t('editor.useVariable') }}</label>
            </div>
            <label
              v-if="!useVariable && hiddenLocaleValue === undefined"
              class="form-label mt-3"
              :for="`assert-value-expected-${props.index}`"
            >Expected value</label>
            <input
              v-if="!useVariable && hiddenLocaleValue === undefined"
              :id="`assert-value-expected-${props.index}`"
              v-model="expected"
              :class="['form-control', { 'is-invalid': expectedWasBlurred && expected.trim() === '' }]"
              required
              @blur="validateDefaultField('expected')"
              @input="updateExpected"
            />
            <span
              v-if="(useVariable && !editorFeatures.variables) || hiddenLocaleValue !== undefined"
              class="form-label mt-3 d-block"
            >{{ t('editor.expectedValue') }}</span>
            <VariableReferencePicker
              v-if="useVariable"
              :id="`assert-value-variable-picker-${props.index}`"
              v-model="variable"
              :locale="props.planLocale"
              :variables="props.variables"
              @update:model-value="updateExpected"
            />
            <p
              v-if="hiddenLocaleValue !== undefined"
              class="mt-3 mb-0 text-break"
            >{{ hiddenLocaleValue }}<HiddenFeatureWarning
              feature="locale"
            /></p>
            <div
              v-if="expectedWasBlurred && !expectedValid"
              class="invalid-feedback d-block"
            >{{ t(useVariable ? 'editor.variableRequired' : 'editor.expectedValueRequired') }}</div>
            <button
              class="btn btn-primary mt-3 d-block"
              type="button"
              :disabled="(locatorType === 'role' ? role : locatorValue).trim() === '' || !expectedValid || ((locatorType === 'css' || locatorType === 'xpath') && innerText !== '' && !innerText.trim())"
              @click="applyDefault"
            >{{ t('editor.apply') }}</button>
          </section>
          <section
            v-else
          >
            <StepTimeoutOverride
              :id-prefix="`assert-value-${props.index}`"
              :inherited-timeout="props.inheritedTimeout"
              :timeout="props.step.timeout"
              @update:timeout="emit('update:timeout', $event)"
            />
            <AssertionBehaviour
              :editing="true"
              :id-prefix="`assert-value-${props.index}`"
              :soft="props.step.soft === true"
              @update:soft="emit('update:soft', $event)"
            />
            <button
              class="btn btn-primary mt-3 d-block"
              type="button"
              :disabled="typeof props.step.timeout === 'number' && (!Number.isInteger(props.step.timeout) || props.step.timeout < 1)"
              @click="emit('save')"
            >{{ t('editor.apply') }}</button>
          </section>
        </template>
        <template v-else-if="props.editing && selectedTab === 'associatedLabel'">
          <div
            class="form-check"
          >
            <input
              :id="`assert-value-associated-label-enabled-${props.index}`"
              v-model="associatedLabelEnabled"
              class="form-check-input"
              type="checkbox"
              @change="updateAssociatedLabel"
            />
            <label
              class="form-check-label"
              :for="`assert-value-associated-label-enabled-${props.index}`"
            >{{ t('editor.checkAssociatedLabel') }}</label>
          </div>
          <template
            v-if="associatedLabelEnabled"
          >
            <div
              v-if="editorFeatures.variables"
              class="form-check form-switch mt-3"
            >
              <input
                :id="`assert-value-label-variable-${props.index}`"
                v-model="associatedLabelUsesVariable"
                class="form-check-input"
                type="checkbox"
                @change="associatedLabelWasBlurred = false; updateAssociatedLabel()"
              />
              <label
                class="form-check-label"
                :for="`assert-value-label-variable-${props.index}`"
              >{{ t('editor.useVariable') }}</label>
            </div>
            <label
              v-if="!associatedLabelUsesVariable && hiddenLabelLocaleValue === undefined"
              class="form-label mt-3"
              :for="`assert-value-associated-label-${props.index}`"
            >{{ t('editor.expectedLabel') }}</label>
            <input
              v-if="!associatedLabelUsesVariable && hiddenLabelLocaleValue === undefined"
              :id="`assert-value-associated-label-${props.index}`"
              v-model="associatedLabelExpected"
              :class="['form-control', { 'is-invalid': associatedLabelWasBlurred && !associatedLabelValid }]"
              @blur="associatedLabelWasBlurred = true"
              @input="updateAssociatedLabel"
            />
            <span
              v-if="(associatedLabelUsesVariable && !editorFeatures.variables) || hiddenLabelLocaleValue !== undefined"
              class="form-label mt-3 d-block"
            >{{ t('editor.expectedLabel') }}</span>
            <VariableReferencePicker
              v-if="associatedLabelUsesVariable"
              :id="`assert-value-label-picker-${props.index}`"
              v-model="associatedLabelVariable"
              :locale="props.planLocale"
              :variables="props.variables"
              @update:model-value="updateAssociatedLabel"
            />
            <p
              v-if="hiddenLabelLocaleValue !== undefined"
              class="mt-3 mb-0 text-break"
            >{{ hiddenLabelLocaleValue }}<HiddenFeatureWarning
              feature="locale"
            /></p>
            <div
              v-if="associatedLabelWasBlurred && !associatedLabelValid"
              class="invalid-feedback d-block"
            >{{ t(associatedLabelUsesVariable ? 'editor.variableRequired' : 'editor.expectedLabelRequired') }}</div>
            <LocaleOverridesTab
              v-if="editorFeatures.locale && !associatedLabelUsesVariable"
              :editing="props.editing"
              :overrides="view.associatedLabelOverrides"
              @add="emit('add:associated-label-override')"
              @edit="emit('edit:associated-label-override', $event)"
              @remove="emit('remove:associated-label-override', $event)"
            />
          </template>
          <button
            class="btn btn-primary mt-3 d-block"
            type="button"
            :disabled="!associatedLabelValid"
            @click="applyAssociatedLabel(associatedLabelEnabled)"
          >{{ t('editor.apply') }}</button>
        </template>
        <dl v-else-if="!props.editing && selectedTab === 'default'" class="mb-0">
          <StepDescription
            :editing="false"
          />
          <template
            v-if="locatorType === 'role'"
          >
            <dt>{{ t('editor.role') }}</dt>
            <dd>{{ view.role }}</dd>
            <dt>{{ t('editor.accessibleName') }}</dt>
            <dd><template v-if="view.name">{{ view.name }}</template><template v-else>&mdash;</template></dd>
          </template>
          <template
            v-else
          >
            <dt>{{ t(locatorType === 'css' ? 'editor.cssSelector' : locatorType === 'xpath' ? 'editor.xpathSelector' : 'editor.label') }}</dt>
            <dd>{{ locatorValue }}</dd>
          </template>
          <template
            v-if="(locatorType === 'css' || locatorType === 'xpath') && innerText"
          >
            <dt>{{ t('editor.innerText') }}</dt>
            <dd>{{ innerText }}</dd>
          </template>
          <dt>{{ t('editor.expectedValue') }}</dt>
          <dd
            class="mb-0 text-break"
          >
            <span
              v-if="hiddenLocaleValue !== undefined"
            >{{ hiddenLocaleValue }}<HiddenFeatureWarning
              feature="locale"
            /></span>
            <HiddenVariableValue
              v-else-if="!editorFeatures.variables && typeof view.expected !== 'string'"
              :name="view.expected.var"
            />
            <template
              v-else
            >{{ typeof view.expected === 'string' ? view.expected : `${t('editor.variable')}: ${view.expected.var}` }}</template>
          </dd>
        </dl>
        <template v-else-if="!props.editing && selectedTab === 'overrides'">
          <dl class="mb-0">
            <dt>{{ t('editor.stepTimeout') }}</dt>
            <dd class="mb-0">{{ props.step.timeout ?? t('editor.inherited') }}</dd>
          </dl>
          <AssertionBehaviour :editing="false" :id-prefix="`assert-value-${props.index}`" :soft="props.step.soft === true" />
        </template>
        <template v-else-if="!props.editing && selectedTab === 'associatedLabel'">
          <p v-if="view.associatedLabel === undefined" class="mb-0 text-body-secondary">{{ t('editor.associatedLabelNotChecked') }}</p>
          <template v-else>
            <dl class="mb-3">
              <dt>{{ t('editor.expectedLabel') }}</dt>
              <dd
                class="mb-0 text-break"
              >
                <span
                  v-if="hiddenLabelLocaleValue !== undefined"
                >{{ hiddenLabelLocaleValue }}<HiddenFeatureWarning
                  feature="locale"
                /></span>
                <HiddenVariableValue
                  v-else-if="!editorFeatures.variables && typeof view.associatedLabel.default === 'object'"
                  :name="view.associatedLabel.default.var"
                />
                <template
                  v-else
                >{{ typeof view.associatedLabel.default === 'object' ? `${t('editor.variable')}: ${view.associatedLabel.default.var}` : view.associatedLabel.default }}</template>
              </dd>
            </dl>
            <LocaleOverridesTab v-if="editorFeatures.locale && typeof view.associatedLabel.default !== 'object'" :editing="false" :overrides="view.associatedLabelOverrides" />
          </template>
        </template>
        <LocaleOverridesTab v-else-if="selectedTab === 'locales'" :editing="props.editing" :overrides="view.overrides" @add="emit('add:override')" @edit="emit('edit:override', $event)" @remove="emit('remove:override', $event)" />
        <WaitReferences v-else :after="(Array.isArray(props.step.after) ? props.step.after : [])" :before="(Array.isArray(props.step.before) ? props.step.before : [])" :editing="props.editing" @update:after="emit('update:after', $event)" @update:before="emit('update:before', $event)" />
      </div>
    </div>
  </section>
</template>
