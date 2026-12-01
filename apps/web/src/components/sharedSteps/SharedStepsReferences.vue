<script setup lang="ts">
import { computed, ref } from 'vue';
import { useTranslation } from 'i18next-vue';
import type { PlanDraft } from '../../services/planDraftService';
import IconOnlyButton from '../controls/IconOnlyButton.vue';
import SharedStepsDialog from './dialogs/SharedStepsDialog.vue';
import StepPattern from '../steps/StepPattern.vue';

const props = defineProps<{ editing: boolean; plan: PlanDraft }>();
const emit = defineEmits<{ create: [id: string] }>();
const { t } = useTranslation();
const showDialog = ref(false);

/*
Lists shared-step groups in a predictable order.
---
Inputs: The plan's shared-step definitions.
---
Output: Alphabetically ordered identifiers and step lists.
*/
const groups = computed(
  () => Object.entries(props.plan.sharedSteps ?? {}).sort(([left], [right]) => left.localeCompare(right))
);
</script>

<template>
  <section aria-labelledby="shared-steps-heading">
    <h2
      id="shared-steps-heading"
      class="h3"
    >{{ t('editor.sharedSteps') }}</h2>
    <IconOnlyButton
      v-if="props.editing"
      class="btn btn-outline-secondary mb-3"
      icon="fa-solid fa-plus"
      :label="t('editor.add')"
      @click="showDialog = true"
    />
    <p
      v-if="groups.length === 0"
      class="text-body-secondary"
    >{{ t('editor.noSharedSteps') }}</p>
    <div
      v-else
      class="row row-cols-1 row-cols-md-2 row-cols-xl-3 g-3 mb-3"
    >
      <div
        v-for="[id, steps] in groups"
        class="col"
        :key="id"
      >
        <article class="card shadow-sm h-100 bg-body-tertiary overflow-hidden">
          <div class="card-body position-relative">
            <StepPattern
              :steps="steps"
            />
            <h3 class="h5 position-relative z-1">
              <RouterLink
                class="stretched-link text-decoration-none"
                :to="{ name: 'shared-steps', params: { sharedStepsId: id } }"
              >{{ id }}</RouterLink>
            </h3>
            <p class="position-relative z-1 mb-0 text-body-secondary">{{ t('editor.sharedStepsCount', { count: steps.length }) }}</p>
          </div>
        </article>
      </div>
    </div>
    <SharedStepsDialog
      v-if="showDialog"
      :existing-ids="groups.map(([id]) => id)"
      @close="showDialog = false"
      @create="(id) => { showDialog = false; emit('create', id); }"
    />
  </section>
</template>
