<script setup lang="ts">
import { useRouter } from 'vue-router';
import { useTranslation } from 'i18next-vue';
import type { VariableDefinitionDraft } from '../../services/planDraftService';
import IconOnlyButton from '../controls/IconOnlyButton.vue';
import VariableWatermark from './controls/VariableWatermark.vue';
import VariableDetails from './details/VariableDetails.vue';
import { variableIcon } from './models/variableIcon';

const props = defineProps<{ name: string; definition: VariableDefinitionDraft; planLocale: string; editing: boolean }>();
const emit = defineEmits<{ remove: [] }>();
const { t } = useTranslation();
const router = useRouter();

/*
Opens the variable page when the card body is clicked.
---
Inputs: The variable name and click target.
---
Output: Navigation unless an interactive control handled the click.
*/
function openVariable(event: MouseEvent): void {
  if (event.target instanceof Element && event.target.closest('button, a')) return;
  void router.push({ name: 'variable', params: { variableName: props.name } });
}
</script>

<template>
  <article
    class="card shadow-sm h-100 bg-body-tertiary overflow-hidden position-relative"
    @click="openVariable"
  >
    <VariableWatermark
      :definition="props.definition"
    />
    <h3
      class="card-header h4"
    >
      <RouterLink
        class="stretched-link text-decoration-none text-reset"
        :to="{ name: 'variable', params: { variableName: props.name } }"
        @click.stop
      >{{ props.name }}</RouterLink>
      <span
        class="float-end"
        aria-hidden="true"
      ><i
        :class="variableIcon(props.definition)"
      ></i></span>
    </h3>
    <div
      v-if="props.definition.description"
      class="card-body border-bottom"
    >
      <p
        class="mb-0"
      >{{ props.definition.description }}</p>
    </div>
    <div
      class="card-body"
    >
      <slot>
        <VariableDetails
          :definition="props.definition"
          :name="props.name"
          :plan-locale="props.planLocale"
          :hide-name="true"
          :card="true"
        />
      </slot>
    </div>
    <div
      v-if="$slots['matching-cases']"
      class="card-body border-top"
    >
      <slot name="matching-cases" />
    </div>
    <div
      v-if="$slots['matching-steps']"
      class="card-body border-top"
    >
      <slot name="matching-steps" />
    </div>
    <div
      v-if="$slots['matching-shared-steps']"
      class="card-body border-top"
    >
      <slot name="matching-shared-steps" />
    </div>
    <div
      v-if="props.editing"
      class="card-footer position-relative z-2 clearfix"
      @click.stop
    >
      <div
        class="btn-group btn-group-sm float-end"
        role="group"
      >
        <IconOnlyButton
          class="btn btn-outline-danger bg-body"
          icon="fa-solid fa-minus"
          :label="t('editor.remove')"
          @click="emit('remove')"
        />
      </div>
    </div>
  </article>
</template>

<style scoped>
.card-body :deep(button),
.card-body :deep(a) {
  position: relative;
  z-index: 2;
}
</style>
