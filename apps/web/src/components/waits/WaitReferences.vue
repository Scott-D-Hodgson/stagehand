<script setup lang="ts">
import { computed, inject, ref } from 'vue';
import { useTranslation } from 'i18next-vue';
import IconOnlyButton from '../controls/IconOnlyButton.vue';
import ConfirmationModal from '../controls/dialogs/ConfirmationModal.vue';
import WaitChooserDialog, { type WaitType } from './dialogs/WaitChooserDialog.vue';
import DelayWaitDialog from './dialogs/DelayWaitDialog.vue';
import CssLocatorWaitDialog from './dialogs/CssLocatorWaitDialog.vue';
import XPathLocatorWaitDialog from './dialogs/XPathLocatorWaitDialog.vue';
import RoleLocatorWaitDialog from './dialogs/RoleLocatorWaitDialog.vue';
import LabelLocatorWaitDialog from './dialogs/LabelLocatorWaitDialog.vue';
import PageStateWaitDialog from './dialogs/PageStateWaitDialog.vue';
import ClockTimeWaitDialog from './dialogs/ClockTimeWaitDialog.vue';
import WaitCard from './WaitCard.vue';
import StepAccordionItem from '../steps/action/controls/StepAccordionItem.vue';
import type { DelayWaitDraft } from './models/delayWaitDraft';
import type { CssLocatorWaitDraft } from './models/cssLocatorWaitDraft';
import type { XPathLocatorWaitDraft } from './models/xpathLocatorWaitDraft';
import type { RoleLocatorWaitDraft } from './models/roleLocatorWaitDraft';
import type { LabelLocatorWaitDraft } from './models/labelLocatorWaitDraft';
import type { PageStateWaitDraft } from './models/pageStateWaitDraft';
import type { ClockTimeWaitDraft } from './models/clockTimeWaitDraft';

type WaitDraft = ClockTimeWaitDraft | DelayWaitDraft | CssLocatorWaitDraft | XPathLocatorWaitDraft | RoleLocatorWaitDraft | LabelLocatorWaitDraft | PageStateWaitDraft;

type WaitListPosition = 'after' | 'before';

const props = defineProps<{ after: unknown[]; before: unknown[]; editing: boolean; chronological?: boolean }>();
const emit = defineEmits<{ 'update:after': [items: unknown[]]; 'update:before': [items: unknown[]] }>();
const { t } = useTranslation();
const requestStepPanelChange = inject<(change: () => void) => void>('stagehandRequestStepPanelChange', (change) => change());
const chooserPosition = ref<WaitListPosition>();
const newWait = ref<{ position: WaitListPosition; type: WaitType }>();
const pendingWaitRemoval = ref<{ index: number; position: WaitListPosition }>();

/*
Reads all waits that run before the step.
---
Inputs: The raw before-wait values.
---
Output: The original before-wait list, including unsupported entries.
*/
const beforeItems = computed(
  () => props.before
);

/*
Reads all waits that run after the step.
---
Inputs: The raw after-wait values.
---
Output: The original after-wait list, including unsupported entries.
*/
const afterItems = computed(
  () => props.after
);

/*
Gets a stable render key for one persisted wait value during list reordering.
---
Inputs: A list position, wait draft, its index, and its ordered wait list.
---
Output: A value-based key that survives immutable draft copying.
*/
function getWaitKey(position: WaitListPosition, item: unknown, index: number, items: unknown[]): string {
  const value = JSON.stringify(item);
  const occurrence = items.slice(0, index).filter((candidate) => JSON.stringify(candidate) === value).length;
  return `${position}-${value}-${occurrence}`;
}

/*
Emits the updated ordered list for one interaction boundary.
---
Inputs: The Before-or-After list and its replacement wait drafts.
---
Output: An immutable interaction wait-list update.
*/
function updateList(position: WaitListPosition, items: unknown[]): void {
  if (position === 'before') {
    emit('update:before', items);
    return;
  }
  emit('update:after', items);
}

/*
Opens the type chooser for a new wait at an interaction boundary.
---
Inputs: The Before-or-After list receiving the new wait.
---
Output: A visible wait-type chooser.
*/
function openChooser(position: WaitListPosition): void {
  if (props.chronological) {
    requestStepPanelChange(() => { chooserPosition.value = position; });
    return;
  }
  chooserPosition.value = position;
}

/*
Opens the selected wait type's details form after the chooser closes.
---
Inputs: A selected wait type from the chooser.
---
Output: A visible wait-details dialog for the selected list position.
*/
function openWaitDialog(type: WaitType): void {
  if (chooserPosition.value === undefined) {
    return;
  }
  newWait.value = { position: chooserPosition.value, type };
  chooserPosition.value = undefined;
}

/*
Adds a validated wait to its selected interaction boundary.
---
Inputs: A completed contract-shaped wait draft.
---
Output: A replacement ordered list with the new final wait.
*/
function addWait(item: WaitDraft): void {
  if (newWait.value === undefined) {
    return;
  }
  const position = newWait.value.position;
  const items = position === 'before' ? beforeItems.value : afterItems.value;
  updateList(position, [...items, item]);
  newWait.value = undefined;
}

/*
Moves one wait by one adjacent ordered position.
---
Inputs: A list position, item index, and promote-or-demote direction.
---
Output: A replacement list with two adjacent waits exchanged.
*/
function moveWait(position: WaitListPosition, index: number, direction: -1 | 1): void {
  if (props.chronological) {
    requestStepPanelChange(() => { moveWaitNow(position, index, direction); });
    return;
  }
  moveWaitNow(position, index, direction);
}

/*
Moves a wait after any pending Step edits have been resolved.
---
Inputs: A list position, item index, and promote-or-demote direction.
---
Output: A replacement ordered wait list.
*/
function moveWaitNow(position: WaitListPosition, index: number, direction: -1 | 1): void {
  const items = [...(position === 'before' ? beforeItems.value : afterItems.value)];
  const destination = index + direction;
  if (destination < 0 || destination >= items.length) {
    return;
  }
  [items[index], items[destination]] = [items[destination]!, items[index]!];
  updateList(position, items);
}

/*
Opens a confirmation dialog before removing one wait.
---
Inputs: A list position and target item index.
---
Output: A pending wait-removal confirmation.
*/
function requestWaitRemoval(position: WaitListPosition, index: number): void {
  if (props.chronological) {
    requestStepPanelChange(() => { pendingWaitRemoval.value = { index, position }; });
    return;
  }
  pendingWaitRemoval.value = { index, position };
}

/*
Removes one confirmed wait from its ordered interaction boundary list.
---
Inputs: The pending wait-removal position and item index.
---
Output: A replacement list without the confirmed wait.
*/
function confirmWaitRemoval(): void {
  if (pendingWaitRemoval.value === undefined) {
    return;
  }
  const { index, position } = pendingWaitRemoval.value;
  const items = [...(position === 'before' ? beforeItems.value : afterItems.value)];
  items.splice(index, 1);
  updateList(position, items);
  pendingWaitRemoval.value = undefined;
}
</script>

<template>
  <section
    :class="{ accordion: props.chronological }"
    :aria-labelledby="props.chronological ? undefined : 'waits-heading'"
  >
    <h2
      v-if="!props.chronological"
      id="waits-heading"
      class="h3 mb-3"
    >{{ t('editor.waits') }}</h2>
    <slot
      name="start"
    ></slot>
    <component
      :is="props.chronological ? StepAccordionItem : 'div'"
      id="click-before-waits"
      :count="props.chronological ? beforeItems.length : undefined"
      :count-description="props.chronological ? t('editor.waitCount', { count: beforeItems.length }) : undefined"
      :title="t('editor.waitsBefore')"
    >
      <section
        aria-labelledby="before-waits-heading"
      >
        <span
          v-if="props.chronological"
          id="before-waits-heading"
          class="visually-hidden"
        >{{ t('editor.waitsBefore') }}</span>
        <h3
          v-else
          id="before-waits-heading"
          class="h5"
        >{{ t('editor.before') }}</h3>
        <IconOnlyButton
          v-if="props.editing"
          class="btn btn-outline-secondary btn-sm my-1"
          icon="fa-solid fa-plus"
          :label="t('editor.add')"
          @click="openChooser('before')"
        />
        <p
          v-if="beforeItems.length === 0"
          class="visually-hidden"
        >{{ t('editor.noWaits') }}</p>
        <TransitionGroup
          v-else
          name="wait"
          tag="div"
          class="row row-cols-1 row-cols-md-2 row-cols-xl-3 g-3 mt-0"
        >
          <div
            v-for="(item, index) in beforeItems"
            :key="getWaitKey('before', item, index, beforeItems)"
            class="col"
          >
            <WaitCard
              :editing="props.editing"
              :index="index"
              :item="item"
              position="before"
              :wait-count="beforeItems.length"
              @move="moveWait('before', index, $event)"
              @remove="requestWaitRemoval('before', index)"
            />
          </div>
        </TransitionGroup>
      </section>
    </component>
    <slot
      name="between"
    ></slot>
    <component
      :is="props.chronological ? StepAccordionItem : 'div'"
      id="click-after-waits"
      :count="props.chronological ? afterItems.length : undefined"
      :count-description="props.chronological ? t('editor.waitCount', { count: afterItems.length }) : undefined"
      :title="t('editor.waitsAfter')"
    >
      <section
        :class="{ 'mt-4': !props.chronological }"
        aria-labelledby="after-waits-heading"
      >
        <span
          v-if="props.chronological"
          id="after-waits-heading"
          class="visually-hidden"
        >{{ t('editor.waitsAfter') }}</span>
        <h3
          v-else
          id="after-waits-heading"
          class="h5"
        >{{ t('editor.after') }}</h3>
        <IconOnlyButton
          v-if="props.editing"
          class="btn btn-outline-secondary btn-sm my-1"
          icon="fa-solid fa-plus"
          :label="t('editor.add')"
          @click="openChooser('after')"
        />
        <p
          v-if="afterItems.length === 0"
          class="visually-hidden"
        >{{ t('editor.noWaits') }}</p>
        <TransitionGroup
          v-else
          name="wait"
          tag="div"
          class="row row-cols-1 row-cols-md-2 row-cols-xl-3 g-3 mt-0"
        >
          <div
            v-for="(item, index) in afterItems"
            :key="getWaitKey('after', item, index, afterItems)"
            class="col"
          >
            <WaitCard
              :editing="props.editing"
              :index="index"
              :item="item"
              position="after"
              :wait-count="afterItems.length"
              @move="moveWait('after', index, $event)"
              @remove="requestWaitRemoval('after', index)"
            />
          </div>
        </TransitionGroup>
      </section>
    </component>
    <slot
      name="end"
    ></slot>
    <WaitChooserDialog
      v-if="chooserPosition !== undefined"
      @choose="openWaitDialog"
      @close="chooserPosition = undefined"
    />
    <DelayWaitDialog
      v-if="newWait?.type === 'delay'"
      @close="newWait = undefined"
      @save="addWait"
    />
    <CssLocatorWaitDialog
      v-else-if="newWait?.type === 'css'"
      @close="newWait = undefined"
      @save="addWait"
    />
    <XPathLocatorWaitDialog
      v-else-if="newWait?.type === 'xpath'"
      @close="newWait = undefined"
      @save="addWait"
    />
    <RoleLocatorWaitDialog
      v-else-if="newWait?.type === 'role'"
      @close="newWait = undefined"
      @save="addWait"
    />
    <LabelLocatorWaitDialog
      v-else-if="newWait?.type === 'label'"
      @close="newWait = undefined"
      @save="addWait"
    />
    <PageStateWaitDialog
      v-else-if="newWait?.type === 'state'"
      @close="newWait = undefined"
      @save="addWait"
    />
    <ClockTimeWaitDialog
      v-else-if="newWait?.type === 'clockTime'"
      @close="newWait = undefined"
      @save="addWait"
    />
    <ConfirmationModal
      v-if="pendingWaitRemoval !== undefined"
      :cancel-label="t('editor.cancel')"
      :confirm-label="t('editor.remove')"
      :message="t('editor.removeWaitConfirmation')"
      :title="t('editor.confirmationTitle')"
      @cancel="pendingWaitRemoval = undefined"
      @confirm="confirmWaitRemoval"
    />
  </section>
</template>

<style scoped>
.wait-move {
  transition: transform 180ms ease-in-out;
}
</style>
