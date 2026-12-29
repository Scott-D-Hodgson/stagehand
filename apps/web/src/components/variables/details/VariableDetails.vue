<script setup lang="ts">
import { computed } from 'vue';
import { useTranslation } from 'i18next-vue';
import type { VariableDefinitionDraft } from '../../../services/planDraftService';
import { editorFeatures } from '../../../modules/preferences/featurePreferenceService';
import { findActiveLocaleValue } from '../../../modules/preferences/hiddenLocaleService';
import HiddenFeatureWarning from '../../controls/HiddenFeatureWarning.vue';
import { previewDateVariable } from '../../../services/dateVariableService';

const props = defineProps<{
  definition: VariableDefinitionDraft;
  name: string;
  planLocale?: string;
  hideName?: boolean;
  card?: boolean;
}>();

const { t } = useTranslation();

/*
Determines the author-facing variable type from its default value.
---
Inputs: One plan-variable definition.
---
Output: A localized text, number, or boolean type name.
*/
const variableType = computed(
  () => props.definition.type === 'date'
    ? t('editor.variableTypeDate')
    : typeof props.definition.default === 'boolean'
    ? t('editor.variableTypeBoolean')
    : typeof props.definition.default === 'number'
      ? t('editor.variableTypeNumber')
      : typeof props.definition.default === 'object'
        ? t('editor.variableTypeEnvironment')
        : t('editor.variableTypeText')
);

/*
Determines the visible default-value summary for a variable.
---
Inputs: One plan-variable definition.
---
Output: Its literal default or the selected environment-variable name.
*/
const defaultValue = computed(
  () => {
    if (props.definition.type === 'date') {
      const preview = previewDateVariable(props.definition, props.planLocale ?? 'en-CA');
      return preview.resolved ? preview.value : t('editor.variableValueRequired');
    }
    return typeof props.definition.default === 'object'
      ? (editorFeatures.value.variables ? `$${props.definition.default.env}` : t('editor.hiddenVariableUnknown'))
      : String(activeLocale.value === undefined ? props.definition.default : props.definition.locales?.[activeLocale.value]);
  }
);

/*
Finds the authored locale matching the configured Plan locale.
---
Inputs: The Plan locale and variable locale overrides.
---
Output: The matching authored locale tag, if any.
*/
const activeLocale = computed(
  () => props.planLocale === undefined ? undefined : findActiveLocaleValue(Object.keys(props.definition.locales ?? {}).map((locale) => ({ locale, value: locale })), props.planLocale)
);
</script>

<template>
  <dl
    class="mb-0"
  >
    <dt
      v-if="!props.hideName"
      class="h4 mb-2 text-primary"
    >{{ props.name }}</dt>
    <dt
      class="visually-hidden"
    >{{ t('editor.variableType') }}</dt>
    <dd
      :class="props.card ? 'visually-hidden' : 'mb-1 text-body-secondary'"
    >{{ variableType }}</dd>
    <dt
      :class="props.card ? 'fw-semibold' : 'visually-hidden'"
    >{{ t(props.card ? 'editor.value' : 'editor.defaultValue') }}</dt>
    <dd
      class="mb-0"
    >{{ defaultValue }} <span
      v-if="activeLocale && editorFeatures.locale"
      class="badge rounded-pill text-bg-light"
    >{{ activeLocale }}</span><HiddenFeatureWarning
      v-if="activeLocale && !editorFeatures.locale"
      feature="locale"
    /><HiddenFeatureWarning
      v-if="!editorFeatures.variables"
      feature="variables"
    /></dd>
  </dl>
</template>
