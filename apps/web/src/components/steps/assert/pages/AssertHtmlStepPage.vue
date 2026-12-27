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
import LocaleOverridesTab from '../controls/LocaleOverridesTab.vue';
import WaitReferences from '../../../waits/WaitReferences.vue';
import StepTimeoutOverride from '../../StepTimeoutOverride.vue';
import VariableTokenCompletion from '../../../variables/controls/VariableTokenCompletion.vue';
import HiddenTokenValue from '../../../variables/controls/HiddenTokenValue.vue';
import { containsVariableToken } from '../../../../services/tokenValueService';
import { parseVariableTemplate } from '@stagehand/plan-schema';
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
  'save:locator': [locator: Record<string, string>];
  save: [defaultPanel?: boolean];
}>();
const { t } = useTranslation();
let currentStep = props.step;
watch(() => props.step, (step) => { currentStep = step; }, { flush: 'sync' });


/*
Reads the assertion default without assuming recovered data is valid.
---
Inputs: The selected Assert HTML draft.
---
Output: A literal or variable reference for the form.
*/
const defaultExpected = computed<string>(
  () => {
    const expected = props.step.expected;
    if (typeof expected !== 'object' || expected === null || !('default' in expected)) return '';
    const value = expected.default;
    if (typeof value === 'string') return value;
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
const expected = ref(defaultExpected.value);

/*
Finds a hidden locale override that applies to the current plan.
---
Inputs: The plan locale, authored overrides, and visibility preference.
---
Output: The active hidden literal value, if any.
*/
const hiddenLocaleValue = computed(
  () => !editorFeatures.value.locale ? findActiveLocaleValue(overrides.value, props.planLocale) : undefined
);
const expectedWasBlurred = ref(false);

watch(defaultExpected, (value) => { expected.value = value; });

/*
Checks whether the expected value can be applied.
---
Inputs: The selected source, literal HTML, and Plan variables.
---
Output: Whether the current expectation is valid.
*/
const expectedValid = computed(
  () => expected.value.trim() !== '' && parseVariableTemplate(expected.value).valid
);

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
  updateExpected();
  emit('save');
}

</script>

<template>
  <section
    aria-label="Assert HTML step details"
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
          id="assert-html-locator"
          :title="t('editor.locator')"
        >
          <LocatorDetails
            :editing="props.editing"
            :locator="props.step.locator"
            @save="emit('save:locator', $event)"
          />
        </StepAccordionItem>
        <StepAccordionItem
          id="assert-html-expected"
          :title="t('editor.expectedHtml')"
        >
          <template
            v-if="props.editing"
          >
            <label
              v-if="hiddenLocaleValue === undefined"
              class="form-label mt-3"
              :for="`assert-html-expected-${props.index}`"
            >{{ t('editor.expectedHtml') }}</label>
            <HiddenTokenValue
              v-if="hiddenLocaleValue === undefined && !editorFeatures.variables && containsVariableToken(expected)"
              :text="expected"
            />
            <textarea
              v-else-if="hiddenLocaleValue === undefined"
              :id="`assert-html-expected-${props.index}`"
              v-model="expected"
              :class="['form-control', { 'is-invalid': expectedWasBlurred && expected.trim() === '' }]"
              required
              @blur="validateExpected"
              rows="6"
              @input="updateExpected"
            ></textarea>
            <VariableTokenCompletion
              v-if="hiddenLocaleValue === undefined && editorFeatures.variables"
              :target-id="`assert-html-expected-${props.index}`"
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
            >{{ t('editor.expectedHtmlRequired') }}</div>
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
            <dt>{{ t('editor.expectedHtml') }}</dt>
          <dd
            class="mb-0 text-break"
          >
            <span
              v-if="hiddenLocaleValue !== undefined"
            >{{ hiddenLocaleValue }}<HiddenFeatureWarning
              feature="locale"
            /></span>
            <HiddenTokenValue
              v-else-if="!editorFeatures.variables && containsVariableToken(defaultExpected)"
              :text="defaultExpected"
            />
            <template
              v-else
            >{{ defaultExpected }}</template>
          </dd>
          </dl>
        </StepAccordionItem>
      </template>
      <template
        #end
      >
        <StepAccordionItem
          v-if="editorFeatures.locale"
          id="assert-html-locales"
          :count="overrides.length"
          :count-description="t('editor.localeOverrideCount', { count: overrides.length })"
          :title="t('editor.localeOverrides')"
        >
          <LocaleOverridesTab
            :editing="props.editing"
            :overrides="overrides"
            @add="emit('add:override')"
            @edit="emit('edit:override', $event)"
            @remove="emit('remove:override', $event)"
          />
        </StepAccordionItem>
        <StepAccordionItem
          v-if="editorFeatures.overrides"
          id="assert-html-overrides"
          :title="t('editor.overridesTab')"
        >
          <template
            v-if="props.editing"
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
              :id-prefix="`assert-html-${props.index}`"
              :soft="props.step.soft === true"
            />
          </template>
        </StepAccordionItem>
      </template>
    </WaitReferences>
  </section>
</template>
