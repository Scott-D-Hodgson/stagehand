<script setup lang="ts">
import { useTranslation } from 'i18next-vue';

const props = defineProps<{ label: string }>();
const { t } = useTranslation();
</script>

<template>
  {{ props.label.split('(ms)')[0] }}(<abbr
    :title="t('editor.milliseconds')"
  >ms</abbr>)
</template>
