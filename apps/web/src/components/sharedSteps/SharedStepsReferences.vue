<script setup lang="ts">
import { computed, ref } from 'vue';
import { useTranslation } from 'i18next-vue';
import type { CaseDraft, PlanDraft } from '../../services/planDraftService';
import IconOnlyButton from '../controls/IconOnlyButton.vue';
import SharedStepsDialog from './dialogs/SharedStepsDialog.vue';
import SharedStepCard from './SharedStepCard.vue';
import ConfirmationModal from '../controls/dialogs/ConfirmationModal.vue';
import BundleIssuesModal from '../plans/dialogs/BundleIssuesModal.vue';
import { findSharedStepsReferences } from '../../services/sharedStepsService';

const props = defineProps<{ caseDrafts: Record<string, CaseDraft>; editing: boolean; plan: PlanDraft; hideHeading?: boolean }>();
const emit = defineEmits<{ create: [id: string, description: string]; remove: [id: string] }>();
const { t } = useTranslation();
const showDialog = ref(false);
const removingId = ref<string>();
const removalIssues = ref<string[]>();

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

/*
Finds shared-step groups without a usable description.
---
Inputs: The current group identifiers and saved descriptions.
---
Output: The identifiers that need attention.
*/
const invalidGroups = computed(
  () => new Set(groups.value.flatMap(([id]) => {
    const description = props.plan.sharedStepsDescriptions?.[id];
    return typeof description !== 'string' || !description.trim() ? [id] : [];
  }))
);

/*
Opens the dialog for creating a group.
---
Inputs: None.
---
Output: The name dialog populated for the selected operation.
*/
function openDialog(): void {
  showDialog.value = true;
}

/*
Closes the dialog and forwards its creation request.
---
Inputs: A valid group identifier.
---
Output: An event for the owning plan bundle.
*/
function saveGroup(id: string, description: string): void {
  showDialog.value = false;
  emit('create', id, description);
}

/*
Requests removal only when no Case or shared group references the target.
---
Inputs: The requested group identifier.
---
Output: A confirmation or a list of blocking references.
*/
function requestRemoval(id: string): void {
  const references = findSharedStepsReferences({ plan: props.plan, cases: props.caseDrafts }, id);
  if (references.length > 0) {
    removalIssues.value = references.map((reference) => `${reference.document}: ${reference.path}`);
    return;
  }
  removingId.value = id;
}

/*
Forwards a confirmed group removal to the plan owner.
---
Inputs: The pending group identifier.
---
Output: A removal request and cleared confirmation state.
*/
function confirmRemoval(): void {
  if (removingId.value !== undefined) {
    emit('remove', removingId.value);
  }
  removingId.value = undefined;
}
</script>

<template>
  <section aria-labelledby="shared-steps-heading">
    <h2
      v-if="!props.hideHeading"
      id="shared-steps-heading"
      class="h3"
    >{{ t('editor.sharedSteps') }}</h2>
    <div
      v-if="invalidGroups.size > 0"
      class="alert alert-danger"
      role="alert"
    >{{ t('editor.invalidSharedStepsSummary', { count: invalidGroups.size }) }}</div>
    <IconOnlyButton
      v-if="props.editing"
      class="btn btn-outline-secondary mb-3"
      icon="fa-solid fa-plus"
      :label="t('editor.add')"
      @click="openDialog()"
    />
    <p
      v-if="groups.length === 0"
      :class="props.hideHeading ? 'visually-hidden' : 'text-body-secondary'"
    >{{ t(props.hideHeading ? 'editor.noPlanSharedSteps' : 'editor.noSharedSteps') }}</p>
    <div
      v-else
      class="row row-cols-1 row-cols-md-2 row-cols-xl-3 g-3 mb-3"
    >
      <div
        v-for="[id, steps] in groups"
        class="col"
        :key="id"
      >
        <SharedStepCard
          :id="id"
          :description="typeof props.plan.sharedStepsDescriptions?.[id] === 'string' ? props.plan.sharedStepsDescriptions[id] : undefined"
          :editing="props.editing"
          :invalid="invalidGroups.has(id)"
          :steps="steps"
          @remove="requestRemoval(id)"
        />
      </div>
    </div>
    <SharedStepsDialog
      v-if="showDialog"
      :existing-ids="groups.map(([id]) => id)"
      @close="showDialog = false"
      @create="saveGroup"
    />
    <ConfirmationModal
      v-if="removingId !== undefined"
      :cancel-label="t('editor.cancel')"
      :confirm-label="t('editor.remove')"
      confirm-style="danger"
      :message="t('editor.removeSharedGroupConfirmation', { id: removingId })"
      :title="t('editor.confirmationTitle')"
      @cancel="removingId = undefined"
      @confirm="confirmRemoval"
    />
    <BundleIssuesModal
      v-if="removalIssues"
      :close-label="t('editor.close')"
      :issues="removalIssues"
      :message="t('editor.sharedGroupRemovalBlocked')"
      :title="t('editor.sharedGroupReferences')"
      @close="removalIssues = undefined"
    />
  </section>
</template>
