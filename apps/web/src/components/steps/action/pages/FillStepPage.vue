<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute } from 'vue-router';
import { useTranslation } from 'i18next-vue';
import { editorFeatures } from '../../../../modules/preferences/featurePreferenceService';
import StepDescription from '../../StepDescription.vue';
import StepWatermark from '../../StepWatermark.vue';
import StepAccordionItem from '../controls/StepAccordionItem.vue';
import InteractionOverrides from '../controls/InteractionOverrides.vue';
import WaitReferences from '../../../waits/WaitReferences.vue';
import type { FillStepDraft } from '../models/fillStepDraft';
import type { VariableDefinitionDraft } from '../../../../services/planDraftService';
import FillValueForm from '../controls/FillValueForm.vue';

const props = defineProps<{ editing: boolean; index: number; inheritedTimeout: number; step: FillStepDraft; planLocale: string; variables: Record<string, VariableDefinitionDraft> }>();
const emit = defineEmits<{ 'update:after': [items: unknown[]]; 'update:before': [items: unknown[]]; 'update:scroll-into-view': [enabled: boolean]; 'update:timeout': [timeout: number | string]; 'update:step': [step: FillStepDraft]; save: [defaultPanel?: boolean] }>();
const route = useRoute();
const { t } = useTranslation();
const valueValid = ref(false);

/*
Applies the validated overrides to the owning Fill Step.
---
Inputs: Locally edited timeout and scrolling settings.
---
Output: An explicit Step update followed by an Apply request.
*/
function applyOverrides(settings: { timeout: number | string; scrollIntoView: boolean }): void {
  emit('update:timeout', settings.timeout);
  emit('update:scroll-into-view', settings.scrollIntoView);
  emit('save');
}

/*
Summarizes the selected Fill locator without editing it.
---
Inputs: The current local Fill draft.
---
Output: A labelled target and optional inner-text condition.
*/
const locatorSummary = computed(
  () => {
    const locator = props.step.locator;
    if (typeof locator !== 'object' || locator === null) return { target: '', innerText: '' };
    const innerText = 'innerText' in locator && typeof locator.innerText === 'string' ? locator.innerText : '';
    if ('css' in locator && typeof locator.css === 'string') return { target: `${t('editor.cssSelector')}: ${locator.css}`, innerText };
    if ('xpath' in locator && typeof locator.xpath === 'string') return { target: `${t('editor.xpathSelector')}: ${locator.xpath}`, innerText };
    if ('label' in locator && typeof locator.label === 'string') return { target: `${t('editor.label')}: ${locator.label}`, innerText: '' };
    if ('role' in locator && typeof locator.role === 'string') return { target: `${t('editor.role')}: ${locator.role}${'name' in locator && typeof locator.name === 'string' && locator.name ? `: ${locator.name}` : ''}`, innerText: '' };
    return { target: '', innerText: '' };
  }
);

/*
Selects the watermark icon for the Fill locator type.
---
Inputs: The current local locator.
---
Output: The decorative icon class for the locator card.
*/
const locatorIcon = computed(
  () => {
    const locator = props.step.locator;
    if (typeof locator !== 'object' || locator === null) return 'fa-solid fa-crosshairs';
    if ('css' in locator) return 'fa-solid fa-brackets-curly';
    if ('xpath' in locator) return 'fa-solid fa-diagram-project';
    if ('role' in locator) return 'fa-solid fa-user-tag';
    if ('label' in locator) return 'fa-solid fa-tag';
    return 'fa-solid fa-crosshairs';
  }
);
</script>

<template>
  <section
    aria-label="Fill step details"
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
        #start
      >
        <StepAccordionItem
          id="fill-description"
          :title="t('editor.description')"
        >
          <template
            v-if="props.editing"
          >
            <StepDescription
              :editing="true"
            />
            <button
              class="btn btn-primary mt-3"
              type="button"
              @click="emit('save', true)"
            >{{ t('editor.apply') }}</button>
          </template>
          <dl
            v-else
          >
            <StepDescription
              :editing="false"
            />
          </dl>
        </StepAccordionItem>
      </template>
      <template
        #between
      >
        <StepAccordionItem
          id="fill-locator"
          :title="t('editor.locator')"
        >
          <article
            class="card shadow-sm overflow-hidden"
          >
            <div
              class="card-body position-relative"
            >
              <StepWatermark
                :icon="locatorIcon"
              />
              <h3
                class="h4"
              >
                <RouterLink
                  :to="route.params.sharedStepsId ? { name: 'shared-step-locator', params: { sharedStepsId: route.params.sharedStepsId, stepIndex: route.params.stepIndex } } : { name: 'step-locator', params: { cardIndex: route.params.cardIndex, stepIndex: route.params.stepIndex } }"
                  class="stretched-link text-decoration-none"
                >{{ t('editor.locator') }}</RouterLink>
              </h3>
              <p
                class="mb-0 text-break"
              >{{ locatorSummary.target }}</p>
              <p
                v-if="locatorSummary.innerText"
                class="mb-0 text-body-secondary text-break"
              >{{ t('editor.innerText') }}: {{ locatorSummary.innerText }}</p>
            </div>
          </article>
        </StepAccordionItem>
        <StepAccordionItem
          id="fill-value"
          initially-open
          :title="t('editor.value')"
        >
          <template
            v-if="props.editing"
          >
            <FillValueForm
              :editing="true"
              :index="props.index"
              :plan-locale="props.planLocale"
              :value="typeof props.step.value === 'string' ? props.step.value : (typeof props.step.value === 'object' && props.step.value !== null && 'var' in props.step.value && typeof props.step.value.var === 'string' ? { var: props.step.value.var } : '')"
              :variables="props.variables"
              @update:value="emit('update:step', { ...props.step, value: $event })"
              @valid="valueValid = $event"
            />
            <button
              class="btn btn-primary mt-3"
              type="button"
              :disabled="!valueValid"
              @click="emit('save')"
            >{{ t('editor.apply') }}</button>
          </template>
          <template
            v-else
          >
            <FillValueForm
              :editing="false"
              :index="props.index"
              :plan-locale="props.planLocale"
              :value="typeof props.step.value === 'string' ? props.step.value : (typeof props.step.value === 'object' && props.step.value !== null && 'var' in props.step.value && typeof props.step.value.var === 'string' ? { var: props.step.value.var } : '')"
              :variables="props.variables"
            />
          </template>
        </StepAccordionItem>
      </template>
      <template
        #end
      >
        <StepAccordionItem
          v-if="editorFeatures.overrides"
          id="fill-overrides"
          :title="t('editor.overridesTab')"
        >
          <InteractionOverrides
            :editing="props.editing"
            :index="props.index"
            :inherited-timeout="props.inheritedTimeout"
            kind="fill"
            :scroll-into-view="props.step.scrollIntoView !== false"
            :timeout="props.step.timeout"
            @apply="applyOverrides"
          />
        </StepAccordionItem>
      </template>
    </WaitReferences>
  </section>
</template>
