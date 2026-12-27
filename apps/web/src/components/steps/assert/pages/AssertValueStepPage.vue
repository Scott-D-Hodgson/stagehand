<script setup lang="ts">
import AcronymText from '../../../controls/AcronymText.vue';
import StepAccordionItem from '../../action/controls/StepAccordionItem.vue';
import LocatorDetails from '../../controls/LocatorDetails.vue';
import { editorFeatures } from '../../../../modules/preferences/featurePreferenceService';
import { findActiveLocaleValue } from '../../../../modules/preferences/hiddenLocaleService';
import HiddenFeatureWarning from '../../../controls/HiddenFeatureWarning.vue';
import { computed, ref, watch } from 'vue';
import { useTranslation } from 'i18next-vue';
import AssertionBehaviour from '../controls/AssertionBehaviour.vue';
import LocaleOverridesTab, { type LocaleOverrideItem } from '../controls/LocaleOverridesTab.vue';
import StepTimeoutOverride from '../../StepTimeoutOverride.vue';
import WaitReferences from '../../../waits/WaitReferences.vue';
import VariableTokenCompletion from '../../../variables/controls/VariableTokenCompletion.vue';
import HiddenTokenValue from '../../../variables/controls/HiddenTokenValue.vue';
import { containsVariableToken } from '../../../../services/tokenValueService';
import { parseVariableTemplate } from '@stagehand/plan-schema';
import type { VariableDefinitionDraft } from '../../../../services/planDraftService';
import { createAssociatedLabelDraft } from '../../../../services/associatedLabelService';
import { createAssertionExpectation } from '../../../../services/assertionExpectationService';
import type { AssertValueStepDraft } from '../models/assertValueStepDraft';

const props = defineProps<{ editing: boolean; step: AssertValueStepDraft; index: number; inheritedTimeout: number; planLocale: string; savedAssociatedLabelLiteral: boolean; variables: Record<string, VariableDefinitionDraft> }>();
const emit = defineEmits<{ 'add:associated-label-override': []; 'add:override': []; 'edit:associated-label-override': [override: LocaleOverrideItem]; 'edit:override': [override: LocaleOverrideItem]; 'remove:associated-label-override': [override: LocaleOverrideItem]; 'remove:override': [override: LocaleOverrideItem]; 'update:after': [items: unknown[]]; 'update:before': [items: unknown[]]; 'update:step': [step: AssertValueStepDraft]; 'update:soft': [soft: boolean]; 'update:timeout': [timeout: number | string]; 'save:locator': [locator: Record<string, string>]; save: [defaultPanel?: boolean] }>();
const { t } = useTranslation();
let currentStep = props.step;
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
      const fallback = typeof raw === 'string' ? raw : '';
      const locales = 'locales' in value && typeof value.locales === 'object' && value.locales !== null ? Object.fromEntries(Object.entries(value.locales).filter(([, item]) => typeof item === 'string')) as Record<string, string> : undefined;
      return { default: fallback, locales };
    };
    const expected = readExpectation(props.step.expected);
    const associatedLabel = readExpectation(props.step.associatedLabel);
    return { role, name, expected: expected?.default ?? '', associatedLabel, overrides: Object.entries(expected?.locales ?? {}).map(([locale, value]) => ({ locale, value })), associatedLabelOverrides: Object.entries(associatedLabel?.locales ?? {}).map(([locale, value]) => ({ locale, value })) };
  }
);
const expected = ref(view.value.expected);

/*
Finds a hidden locale override that applies to the current plan.
---
Inputs: The plan locale, authored overrides, and visibility preference.
---
Output: The active hidden literal value, if any.
*/
const hiddenLocaleValue = computed(
  () => !editorFeatures.value.locale ? findActiveLocaleValue(view.value.overrides, props.planLocale) : undefined
);
const expectedWasBlurred = ref(false);
const associatedLabelExpected = ref(view.value.associatedLabel?.default ?? '');

/*
Finds a hidden associated-label override selected by the plan locale.
---
Inputs: The plan locale, label overrides, and visibility preference.
---
Output: The active hidden label value, if any.
*/
const hiddenLabelLocaleValue = computed(
  () => !editorFeatures.value.locale ? findActiveLocaleValue(view.value.associatedLabelOverrides, props.planLocale) : undefined
);
const associatedLabelLocales = ref(view.value.associatedLabel?.locales);
const associatedLabelWasBlurred = ref(false);
const associatedLabelEnabled = ref(view.value.associatedLabel !== undefined);

watch(() => props.step.expected, () => {
  expected.value = view.value.expected;
});
watch(() => props.step.associatedLabel, () => {
  const value = view.value.associatedLabel;
  associatedLabelEnabled.value = value !== undefined;
  if (value === undefined) {
    return;
  }
  associatedLabelLocales.value = value.locales;
  associatedLabelExpected.value = value.default;
});

/*
Checks whether the expected value can be applied.
---
Inputs: The selected source, literal value, and Plan variables.
---
Output: Whether the current expectation is valid.
*/
const expectedValid = computed(
  () => expected.value.trim() !== '' && parseVariableTemplate(expected.value).valid
);

/*
Checks whether the associated-label expectation is valid.
---
Inputs: The selected source, literal text, and Plan variables.
---
Output: Whether the optional check can be applied.
*/
const associatedLabelValid = computed(
  () => !associatedLabelEnabled.value || (associatedLabelExpected.value.trim() !== '' && parseVariableTemplate(associatedLabelExpected.value).valid)
);

/*
Synchronizes the optional associated-label form with the local step draft.
---
Inputs: The enabled state, selected source, value, and locale overrides.
---
Output: An updated local associated-label expectation.
*/
function updateAssociatedLabel(): void {
  const associatedLabel = createAssociatedLabelDraft({ enabled: associatedLabelEnabled.value, literal: associatedLabelExpected.value, locales: associatedLabelLocales.value });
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
  const previous = currentStep.expected;
  const locales = typeof previous === 'object' && previous !== null && 'locales' in previous && typeof previous.locales === 'object' && previous.locales !== null ? previous.locales as Record<string, string> : undefined;
  currentStep = { ...currentStep, expected: createAssertionExpectation(expected.value, locales) };
  emit('update:step', currentStep);
}

/*
Marks the expected value as ready to show validation feedback.
---
Inputs: The expected-value field blur event.
---
Output: Local validation feedback and a synchronized draft.
*/
function validateExpected(): void {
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
  updateExpected();
  emit('save');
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
  emit('save');
}

</script>

<template>
  <section
    aria-label="Assert value step details"
  >
    <WaitReferences
      chronological
      :after="Array.isArray(props.step.after) ? props.step.after : []"
      :before="Array.isArray(props.step.before) ? props.step.before : []"
      :editing="props.editing"
      @update:after="emit('update:after', $event)"
      @update:before="emit('update:before', $event)"
    >
      <template
        #between
      >
        <StepAccordionItem
          id="assert-value-locator"
          :title="t('editor.locator')"
        >
          <LocatorDetails
            :editing="props.editing"
            :locator="props.step.locator"
            @save="emit('save:locator', $event)"
          />
        </StepAccordionItem>
        <StepAccordionItem
          id="assert-value-expected"
          :title="t('editor.expectedValue')"
        >
          <template
            v-if="props.editing"
          >
            <label
              v-if="hiddenLocaleValue === undefined"
              class="form-label mt-3"
              :for="`assert-value-expected-${props.index}`"
            >Expected value</label>
            <HiddenTokenValue
              v-if="hiddenLocaleValue === undefined && !editorFeatures.variables && containsVariableToken(expected)"
              :text="expected"
            />
            <input
              v-if="hiddenLocaleValue === undefined && (editorFeatures.variables || !containsVariableToken(expected))"
              :id="`assert-value-expected-${props.index}`"
              v-model="expected"
              :class="['form-control', { 'is-invalid': expectedWasBlurred && !expectedValid }]"
              required
              @blur="validateExpected()"
              @input="updateExpected"
            />
            <VariableTokenCompletion
              v-if="hiddenLocaleValue === undefined"
              :target-id="`assert-value-expected-${props.index}`"
              :variables="props.variables"
              :locale="props.planLocale"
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
            >{{ t('editor.expectedValueRequired') }}</div>
            <button
              class="btn btn-primary mt-3 d-block"
              type="button"
              :disabled="!expectedValid"
              @click="applyDefault"
            >{{ t('editor.apply') }}</button>
          </template>
          <dl
            v-else
            class="mb-0"
          >
            <dt>{{ t('editor.expectedValue') }}</dt>
          <dd
            class="mb-0 text-break"
          >
            <span
              v-if="hiddenLocaleValue !== undefined"
            >{{ hiddenLocaleValue }}<HiddenFeatureWarning
              feature="locale"
            /></span>
            <HiddenTokenValue
              v-else-if="!editorFeatures.variables && containsVariableToken(view.expected)"
              :text="view.expected"
            />
            <template
              v-else
            >{{ view.expected }}</template>
          </dd>
          </dl>
        </StepAccordionItem>
      </template>
      <template
        #end
      >
        <StepAccordionItem
          id="assert-value-associated-label"
          :title="t('editor.associatedLabel')"
        >
          <template
            v-if="props.editing"
          >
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
            <label
              v-if="hiddenLabelLocaleValue === undefined"
              class="form-label mt-3"
              :for="`assert-value-associated-label-${props.index}`"
            >{{ t('editor.expectedLabel') }}</label>
            <HiddenTokenValue
              v-if="hiddenLabelLocaleValue === undefined && !editorFeatures.variables && containsVariableToken(associatedLabelExpected)"
              :text="associatedLabelExpected"
            />
            <input
              v-if="hiddenLabelLocaleValue === undefined && (editorFeatures.variables || !containsVariableToken(associatedLabelExpected))"
              :id="`assert-value-associated-label-${props.index}`"
              v-model="associatedLabelExpected"
              :class="['form-control', { 'is-invalid': associatedLabelWasBlurred && !associatedLabelValid }]"
              @blur="associatedLabelWasBlurred = true"
              @input="updateAssociatedLabel"
            />
            <VariableTokenCompletion
              v-if="hiddenLabelLocaleValue === undefined"
              :target-id="`assert-value-associated-label-${props.index}`"
              :variables="props.variables"
              :locale="props.planLocale"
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
            >{{ t('editor.expectedLabelRequired') }}</div>
          </template>
          <button
            class="btn btn-primary mt-3 d-block"
            type="button"
            :disabled="!associatedLabelValid"
            @click="applyAssociatedLabel(associatedLabelEnabled)"
          >{{ t('editor.apply') }}</button>
          <LocaleOverridesTab
            v-if="associatedLabelEnabled && editorFeatures.locale"
            class="mt-3"
            show-heading
            :allow-changes="props.savedAssociatedLabelLiteral"
            :editing="props.editing"
            :overrides="view.associatedLabelOverrides"
            @add="emit('add:associated-label-override')"
            @edit="emit('edit:associated-label-override', $event)"
            @remove="emit('remove:associated-label-override', $event)"
          />
          </template>
          <template
            v-else
          >
          <p
            v-if="view.associatedLabel === undefined"
            class="mb-0 text-body-secondary"
          >{{ t('editor.associatedLabelNotChecked') }}</p>
          <template
            v-else
          >
            <dl
              class="mb-3"
            >
              <dt>{{ t('editor.expectedLabel') }}</dt>
              <dd
                class="mb-0 text-break"
              >
                <span
                  v-if="hiddenLabelLocaleValue !== undefined"
                >{{ hiddenLabelLocaleValue }}<HiddenFeatureWarning
                  feature="locale"
                /></span>
                <HiddenTokenValue
                  v-else-if="!editorFeatures.variables && containsVariableToken(view.associatedLabel.default)"
                  :text="view.associatedLabel.default"
                />
                <template
                  v-else
                >{{ view.associatedLabel.default }}</template>
              </dd>
            </dl>
            <LocaleOverridesTab
              v-if="editorFeatures.locale"
              show-heading
              :editing="false"
              :overrides="view.associatedLabelOverrides"
            />
          </template>
          </template>
        </StepAccordionItem>
        <StepAccordionItem
          v-if="editorFeatures.locale"
          id="assert-value-locales"
          :count="view.overrides.length"
          :count-description="t('editor.localeOverrideCount', { count: view.overrides.length })"
          :title="t('editor.localeOverrides')"
        >
          <LocaleOverridesTab
            :editing="props.editing"
            :overrides="view.overrides"
            @add="emit('add:override')"
            @edit="emit('edit:override', $event)"
            @remove="emit('remove:override', $event)"
          />
        </StepAccordionItem>
        <StepAccordionItem
          v-if="editorFeatures.overrides"
          id="assert-value-overrides"
          :title="t('editor.overridesTab')"
        >
          <template
            v-if="props.editing"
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
          </template>
          <template
            v-else
          >
            <dl
              class="mb-0"
            >
              <dt>
                <AcronymText
                  :text="t('editor.stepTimeout')"
                />
              </dt>
              <dd
                class="mb-0"
              >{{ props.step.timeout ?? t('editor.inherited') }}</dd>
            </dl>
            <AssertionBehaviour
              :editing="false"
              :id-prefix="`assert-value-${props.index}`"
              :soft="props.step.soft === true"
            />
          </template>
        </StepAccordionItem>
      </template>
    </WaitReferences>
  </section>
</template>
