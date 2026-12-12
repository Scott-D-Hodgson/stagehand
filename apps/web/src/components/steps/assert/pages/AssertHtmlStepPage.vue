<script setup lang="ts">
import StepDescription from '../../StepDescription.vue';
import { inject } from 'vue';
import { editorFeatures } from '../../../../modules/preferences/featurePreferenceService';
import { findActiveLocaleValue } from '../../../../modules/preferences/hiddenLocaleService';
import HiddenFeatureWarning from '../../../controls/HiddenFeatureWarning.vue';
import { computed, ref, watch } from 'vue';
import { useTranslation } from 'i18next-vue';
import AssertionBehaviour from '../controls/AssertionBehaviour.vue';
import LocaleOverridesTab from '../controls/LocaleOverridesTab.vue';
import WaitReferences from '../../../waits/WaitReferences.vue';
import StepTimeoutOverride from '../../StepTimeoutOverride.vue';
import VariableReferencePicker from '../../../variables/controls/VariableReferencePicker.vue';
import HiddenVariableValue from '../../../variables/controls/HiddenVariableValue.vue';
import type { VariableDefinitionDraft } from '../../../../services/planDraftService';
import { createAssertionExpectation } from '../../../../services/assertionExpectationService';
import type { AssertHtmlStepDraft } from '../models/assertHtmlStepDraft';

interface LocaleOverride {
  locale: string;
  value: string;
}

const props = defineProps<{
  editing: boolean;
  step: AssertHtmlStepDraft;
  index: number;
  inheritedTimeout: number;
  planLocale: string;
  variables: Record<string, VariableDefinitionDraft>;
}>();
const emit = defineEmits<{
  'add:override': [];
  'edit:override': [override: LocaleOverride];
  'remove:override': [override: LocaleOverride];
  'update:step': [step: AssertHtmlStepDraft];
  'update:after': [items: unknown[]];
  'update:before': [items: unknown[]];
  'update:soft': [soft: boolean];
  'update:timeout': [timeout: number | string];
  save: [defaultPanel?: boolean];
}>();
const { t } = useTranslation();
let currentStep = props.step;
let pendingLiteralLocales: Record<string, string> | undefined;
watch(() => props.step, (step) => { currentStep = step; }, { flush: 'sync' });

/*
Reads the Role locator fields without assuming recovered data is valid.
---
Inputs: The selected Assert HTML draft.
---
Output: Safe Role and Accessible name values for the form.
*/
const roleLocator = computed(
  () => {
    const locator = props.step.locator;
    if (typeof locator !== 'object' || locator === null || !('role' in locator)) return { role: '', name: '' };
    return { role: typeof locator.role === 'string' ? locator.role : '', name: 'name' in locator && typeof locator.name === 'string' ? locator.name : '' };
  }
);

/*
Reads the assertion default without assuming recovered data is valid.
---
Inputs: The selected Assert HTML draft.
---
Output: A literal or variable reference for the form.
*/
const defaultExpected = computed<string | { var: string }>(
  () => {
    const expected = props.step.expected;
    if (typeof expected !== 'object' || expected === null || !('default' in expected)) return '';
    const value = expected.default;
    if (typeof value === 'string') return value;
    if (typeof value === 'object' && value !== null && 'var' in value && typeof value.var === 'string') return { var: value.var };
    return '';
  }
);

/*
Reads displayable literal locale overrides from the assertion draft.
---
Inputs: The selected Assert HTML draft.
---
Output: Locale and text pairs for the existing locale controls.
*/
const overrides = computed<LocaleOverride[]>(
  () => {
    const expected = props.step.expected;
    if (typeof expected !== 'object' || expected === null || !('locales' in expected) || typeof expected.locales !== 'object' || expected.locales === null) return [];
    return Object.entries(expected.locales).flatMap(([locale, value]) => typeof value === 'string' ? [{ locale, value }] : []);
  }
);
const requestStepPanelChange = inject<(changePanel: () => void) => void>('stagehandRequestStepPanelChange', (changePanel) => changePanel());
const selectedTab = ref<'default' | 'locales' | 'overrides' | 'waits'>('default');
watch(editorFeatures, (features) => {
  if ((selectedTab.value === 'overrides' && !features.overrides) || (selectedTab.value === 'locales' && !features.locale)) {
    selectedTab.value = 'default';
  }
});
const role = ref(roleLocator.value.role);
const name = ref(roleLocator.value.name);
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
const expected = ref(typeof defaultExpected.value === 'string' ? defaultExpected.value : '');
const variable = ref(typeof defaultExpected.value === 'string' ? '' : defaultExpected.value.var);
const useVariable = ref(typeof defaultExpected.value !== 'string');

/*
Finds a hidden locale override that applies to the current plan.
---
Inputs: The plan locale, authored overrides, and visibility preference.
---
Output: The active hidden literal value, if any.
*/
const hiddenLocaleValue = computed(
  () => !editorFeatures.value.locale && !useVariable.value ? findActiveLocaleValue(overrides.value, props.planLocale) : undefined
);
const roleWasBlurred = ref(false);
const expectedWasBlurred = ref(false);

watch(useVariable, (value) => {
  if (value && selectedTab.value === 'locales') {
    selectedTab.value = 'default';
  }
});
watch(() => roleLocator.value.role, (value) => { role.value = value; });
watch(() => roleLocator.value.name, (value) => { name.value = value; });
watch(defaultExpected, (value) => {
  if (typeof value === 'string') {
    expected.value = value;
    useVariable.value = false;
  } else {
    variable.value = value.var;
    useVariable.value = true;
  }
});

/*
Checks whether the expected value can be applied.
---
Inputs: The selected source, literal HTML, and Plan variables.
---
Output: Whether the current expectation is valid.
*/
const expectedValid = computed(
  () => useVariable.value ? Object.hasOwn(props.variables, variable.value) : expected.value.trim() !== ''
);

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
Emits the current locator fields from the dedicated Assert HTML page.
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
Marks the Assert HTML Role field as ready to show validation feedback.
---
Inputs: The Role field blur event.
---
Output: Enables localized Role feedback and updates the local form.
*/
function validateRole(): void {
  roleWasBlurred.value = true;
  updateLocator();
}

/*
Marks the Assert HTML expected-value field as ready to show validation feedback.
---
Inputs: The Expected HTML field blur event.
---
Output: Enables localized expected-HTML feedback and updates the local form.
*/
function validateExpected(): void {
  expectedWasBlurred.value = true;
  updateExpected();
}

/*
Applies the current Assert HTML fields after synchronizing local values.
---
Inputs: The current locator and Expected HTML field values.
---
Output: A synchronized local step followed by an Apply request.
*/
function applyDefault(): void {
  updateLocator();
  updateExpected();
  pendingLiteralLocales = undefined;
  emit('save', true);
}

</script>

<template>
  <section
    aria-label="Assert HTML step details"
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
        >{{ selectedTab === 'default' ? t('editor.defaultTab') : selectedTab === 'overrides' ? t('editor.overridesTab') : t('editor.localeOverrides') }}</h2>
        <template
          v-if="props.editing && selectedTab !== 'locales' && selectedTab !== 'waits'"
        >
          <section
            v-if="selectedTab === 'default'"
          >
            <StepDescription
              :editing="true"
            />
            <label
              class="form-label"
              :for="`assert-html-locator-type-${props.index}`"
            >{{ t('editor.locatorType') }}</label>
            <select
              v-model="locatorType"
              :id="`assert-html-locator-type-${props.index}`"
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
              :for="`assert-html-role-${props.index}`"
            >Role</label>
            <input
              :id="`assert-html-role-${props.index}`"
              v-model="role"
              :class="['form-control', { 'is-invalid': roleWasBlurred && role.trim() === '' }]"
              required
              @blur="validateRole"
              @input="updateLocator"
            />
            <div
              v-if="roleWasBlurred && role.trim() === ''"
              class="invalid-feedback d-block"
            >{{ t('editor.roleRequired') }}</div>
            <label
              class="form-label mt-3"
              :for="`assert-html-name-${props.index}`"
            >Accessible name</label>
            <input
              :id="`assert-html-name-${props.index}`"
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
                :for="`assert-html-locator-value-${props.index}`"
              >{{ t(locatorType === 'css' ? 'editor.cssSelector' : locatorType === 'xpath' ? 'editor.xpathSelector' : 'editor.label') }}</label>
              <input
                v-model="locatorValue"
                :id="`assert-html-locator-value-${props.index}`"
                :class="['form-control', { 'is-invalid': roleWasBlurred && locatorValue.trim() === '' }]"
                @blur="validateRole"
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
                :for="`assert-html-inner-text-${props.index}`"
              >{{ t('editor.innerTextOptional') }}</label>
              <input
                v-model="innerText"
                :id="`assert-html-inner-text-${props.index}`"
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
                :id="`assert-html-variable-${props.index}`"
                v-model="useVariable"
                class="form-check-input"
                type="checkbox"
                @change="expectedWasBlurred = false; updateExpected()"
              />
              <label
                class="form-check-label"
                :for="`assert-html-variable-${props.index}`"
              >{{ t('editor.useVariable') }}</label>
            </div>
            <label
              v-if="!useVariable && hiddenLocaleValue === undefined"
              class="form-label mt-3"
              :for="`assert-html-expected-${props.index}`"
            >Expected HTML</label>
            <textarea
              v-if="!useVariable && hiddenLocaleValue === undefined"
              :id="`assert-html-expected-${props.index}`"
              v-model="expected"
              :class="['form-control', { 'is-invalid': expectedWasBlurred && expected.trim() === '' }]"
              required
              @blur="validateExpected"
              rows="6"
              @input="updateExpected"
            ></textarea>
            <span
              v-if="(useVariable && !editorFeatures.variables) || hiddenLocaleValue !== undefined"
              class="form-label mt-3 d-block"
            >{{ t('editor.expectedHtml') }}</span>
            <VariableReferencePicker
              v-if="useVariable"
              :id="`assert-html-variable-picker-${props.index}`"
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
            >{{ t(useVariable ? 'editor.variableRequired' : 'editor.expectedHtmlRequired') }}</div>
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
              :id-prefix="`assert-html-${props.index}`"
              :inherited-timeout="props.inheritedTimeout"
              :timeout="props.step.timeout"
              @update:timeout="emit('update:timeout', $event)"
            />
            <AssertionBehaviour
              :editing="true"
              :id-prefix="`assert-html-${props.index}`"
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
        <dl v-else-if="!props.editing && selectedTab === 'default'" class="mb-0">
          <StepDescription
            :editing="false"
          />
          <template
            v-if="locatorType === 'role'"
          >
            <dt>{{ t('editor.role') }}</dt>
            <dd>{{ roleLocator.role }}</dd>
            <dt>{{ t('editor.accessibleName') }}</dt>
            <dd><template v-if="roleLocator.name">{{ roleLocator.name }}</template><template v-else>&mdash;</template></dd>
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
          <dt>{{ t('editor.expectedHtml') }}</dt>
          <dd
            class="mb-0 text-break"
          >
            <span
              v-if="hiddenLocaleValue !== undefined"
            >{{ hiddenLocaleValue }}<HiddenFeatureWarning
              feature="locale"
            /></span>
            <HiddenVariableValue
              v-else-if="!editorFeatures.variables && typeof defaultExpected !== 'string'"
              :name="defaultExpected.var"
            />
            <template
              v-else
            >{{ typeof defaultExpected === 'string' ? defaultExpected : `${t('editor.variable')}: ${defaultExpected.var}` }}</template>
          </dd>
        </dl>
        <template v-else-if="!props.editing && selectedTab === 'overrides'">
          <dl class="mb-0">
            <dt>{{ t('editor.stepTimeout') }}</dt>
            <dd class="mb-0">{{ props.step.timeout ?? t('editor.inherited') }}</dd>
          </dl>
          <AssertionBehaviour :editing="false" :id-prefix="`assert-html-${props.index}`" :soft="props.step.soft === true" />
        </template>
        <LocaleOverridesTab v-else-if="selectedTab === 'locales'" :editing="props.editing" :overrides="overrides" @add="emit('add:override')" @edit="emit('edit:override', $event)" @remove="emit('remove:override', $event)" />
        <WaitReferences v-else :after="Array.isArray(props.step.after) ? props.step.after : []" :before="Array.isArray(props.step.before) ? props.step.before : []" :editing="props.editing" @update:after="emit('update:after', $event)" @update:before="emit('update:before', $event)" />
      </div>
    </div>
  </section>
</template>
