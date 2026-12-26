<script setup lang="ts">
import AcronymText from './AcronymText.vue';
import { useTranslation } from 'i18next-vue';
import type { LocatorPreference } from '../../modules/preferences/locatorPreferenceService';

const props = defineProps<{ idPrefix: string; selected: LocatorPreference }>();
const emit = defineEmits<{ select: [type: LocatorPreference] }>();
const { t } = useTranslation();
</script>

<template>
  <fieldset>
    <legend
      class="form-label fs-6"
    >{{ t('editor.locatorType') }}</legend>
    <div
      class="btn-group flex-wrap mb-3"
    >
      <template
        v-for="type in (['role', 'label', 'css', 'xpath'] as const)"
        :key="type"
      >
        <input
          :id="`${props.idPrefix}-locator-choice-${type}`"
          class="btn-check"
          type="radio"
          :name="`${props.idPrefix}-locator-choice`"
          :checked="props.selected === type"
          @change="emit('select', type)"
        />
        <label
          class="btn btn-outline-secondary"
          :for="`${props.idPrefix}-locator-choice-${type}`"
        >
          <AcronymText
            :text="t(type === 'role' ? 'editor.role' : type === 'label' ? 'editor.label' : type === 'css' ? 'editor.cssSelector' : 'editor.xpathSelector')"
          />
        </label>
      </template>
    </div>
  </fieldset>
</template>
