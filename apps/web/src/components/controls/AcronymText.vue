<script setup lang="ts">
import { computed } from 'vue';
import { useTranslation } from 'i18next-vue';

const props = defineProps<{ text: string }>();
const { t } = useTranslation();

/*
Separates known acronyms from the surrounding translated text.
---
Inputs: A plain-text label or message.
---
Output: Text segments that can be rendered without interpreting HTML.
*/
const parts = computed(
  () => props.text.split(/(\bCSS\b|\bURL\b|\bms\b)/g)
);
</script>

<template>
  <span>
    <template
      v-for="(part, index) in parts"
      :key="index"
    ><abbr
        v-if="part === 'CSS' || part === 'URL' || part === 'ms'"
        :title="t(part === 'CSS' ? 'editor.cssExpansion' : part === 'URL' ? 'editor.urlExpansion' : 'editor.milliseconds')"
      >{{ part }}</abbr><template
        v-else
      >{{ part }}</template></template>
  </span>
</template>
