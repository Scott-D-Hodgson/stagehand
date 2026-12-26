<script setup lang="ts">
import { ref } from 'vue';
import { useTranslation } from 'i18next-vue';
import { editorFeatures } from '../../../../modules/preferences/featurePreferenceService';
import StepAccordionItem from '../controls/StepAccordionItem.vue';
import InteractionOverrides from '../controls/InteractionOverrides.vue';
import WaitReferences from '../../../waits/WaitReferences.vue';
import type { NavigateStepDraft } from '../models/navigateStepDraft';
import type { VariableDefinitionDraft } from '../../../../services/planDraftService';
import TypeTextForm from '../controls/TypeTextForm.vue';

const props = defineProps<{ editing: boolean; index: number; inheritedTimeout: number; step: NavigateStepDraft; planLocale: string; variables: Record<string, VariableDefinitionDraft> }>();
const emit = defineEmits<{ 'update:after': [items: unknown[]]; 'update:before': [items: unknown[]]; 'update:timeout': [timeout: number | string]; 'update:step': [step: NavigateStepDraft]; save: [defaultPanel?: boolean] }>();
const { t } = useTranslation();
const valueValid = ref(false);

/*
Updates the address and its protocol together.
---
Inputs: The address and HTTP protocol entered by the author.
---
Output: An updated local Navigate Step.
*/
function updateAddress(url: string, protocol: 'http://' | 'https://'): void {
  emit('update:step', { ...props.step, url, protocol });
}

/*
Applies the validated overrides to the owning Navigate Step.
---
Inputs: Locally edited timeout and scrolling settings.
---
Output: An explicit Step update followed by an Apply request.
*/
function applyOverrides(settings: { timeout: number | string; scrollIntoView: boolean }): void {
  emit('update:timeout', settings.timeout);
  emit('save');
}

</script>

<template>
  <section
    aria-label="Navigate step details"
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
          id="navigate-address"
          :title="t('editor.navigateUrl')"
        >
          <template
            v-if="props.editing"
          >
            <label
              class="form-label"
              :for="`navigate-protocol-${props.index}`"
            >{{ t('editor.protocol') }}</label>
            <select
              :id="`navigate-protocol-${props.index}`"
              class="form-select"
              :value="props.step.protocol === 'http://' ? 'http://' : 'https://'"
              @change="emit('update:step', { ...props.step, protocol: ($event.target as HTMLSelectElement).value })"
            >
              <option
                value="https://"
              >https://</option>
              <option
                value="http://"
              >http://</option>
            </select>
            <TypeTextForm
              :editing="true"
              :index="props.index"
              :plan-locale="props.planLocale"
              :protocol="props.step.protocol === 'http://' ? 'http://' : 'https://'"
              :label="t('editor.navigateUrl')"
              :value="typeof props.step.url === 'string' ? props.step.url : (typeof props.step.url === 'object' && props.step.url !== null && 'var' in props.step.url && typeof props.step.url.var === 'string' ? { var: props.step.url.var } : '')"
              :variables="props.variables"
              @update:value="emit('update:step', { ...props.step, url: $event })"
              @update:address="updateAddress"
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
            <TypeTextForm
              :editing="false"
              :index="props.index"
              :plan-locale="props.planLocale"
              :protocol="props.step.protocol === 'http://' ? 'http://' : 'https://'"
              :label="t('editor.navigateUrl')"
              :value="typeof props.step.url === 'string' ? props.step.url : (typeof props.step.url === 'object' && props.step.url !== null && 'var' in props.step.url && typeof props.step.url.var === 'string' ? { var: props.step.url.var } : '')"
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
          id="navigate-overrides"
          :title="t('editor.overridesTab')"
        >
          <InteractionOverrides
            :editing="props.editing"
            :index="props.index"
            :inherited-timeout="props.inheritedTimeout"
            kind="navigate"
            :scroll-into-view="true"
            :timeout="props.step.timeout"
            @apply="applyOverrides"
          />
        </StepAccordionItem>
      </template>
    </WaitReferences>
  </section>
</template>
