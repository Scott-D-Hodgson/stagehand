<script setup lang="ts">
import { computed } from 'vue';
import type { VariableDefinitionDraft } from '../../../services/planDraftService';
import StepWatermark from '../../steps/StepWatermark.vue';
import { variableIcon } from '../models/variableIcon';

const props = defineProps<{ definition: VariableDefinitionDraft }>();

/*
Selects the decorative icon for the variable's default type.
---
Inputs: A variable definition.
---
Output: Its Font Awesome icon class.
*/
const icon = computed(
  () => variableIcon(props.definition)
);
</script>

<template>
  <StepWatermark
    :icon="icon"
  />
</template>
