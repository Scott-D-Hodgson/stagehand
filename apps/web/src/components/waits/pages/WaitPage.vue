<script setup lang="ts">
import AcronymText from '../../controls/AcronymText.vue';
import { computed, inject, onBeforeUnmount, ref, toRaw, watch, type ComputedRef } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useTranslation } from 'i18next-vue';
import DelayWaitPage from './DelayWaitPage.vue';
import CssLocatorWaitPage from './CssLocatorWaitPage.vue';
import XPathLocatorWaitPage from './XPathLocatorWaitPage.vue';
import RoleLocatorWaitPage from './RoleLocatorWaitPage.vue';
import LabelLocatorWaitPage from './LabelLocatorWaitPage.vue';
import PageStateWaitPage from './PageStateWaitPage.vue';
import ClockTimeWaitPage from './ClockTimeWaitPage.vue';
import { isDelayWaitDraft, type DelayWaitDraft } from '../models/delayWaitDraft';
import { isCssLocatorWaitDraft, type CssLocatorWaitDraft } from '../models/cssLocatorWaitDraft';
import { isXPathLocatorWaitDraft, type XPathLocatorWaitDraft } from '../models/xpathLocatorWaitDraft';
import { isRoleLocatorWaitDraft, type RoleLocatorWaitDraft } from '../models/roleLocatorWaitDraft';
import { isLabelLocatorWaitDraft, type LabelLocatorWaitDraft } from '../models/labelLocatorWaitDraft';
import { isPageStateWaitDraft, type PageStateWaitDraft } from '../models/pageStateWaitDraft';
import { isClockTimeWaitDraft, isValidClockTimeWait, type ClockTimeWaitDraft } from '../models/clockTimeWaitDraft';

import ConfirmationModal from '../../controls/dialogs/ConfirmationModal.vue';
import { showAppliedChanges } from '../../../modules/feedback/applyFeedback';

type LocatorWaitDraft = CssLocatorWaitDraft | XPathLocatorWaitDraft | RoleLocatorWaitDraft | LabelLocatorWaitDraft;

/*
Identifies one of the supported locator waits.
---
Inputs: A recovered or imported wait.
---
Output: Whether one of the individual locator drafts matches.
*/
function isLocatorWaitDraft(value: unknown): value is LocatorWaitDraft {
  return isCssLocatorWaitDraft(value) || isXPathLocatorWaitDraft(value) || isRoleLocatorWaitDraft(value) || isLabelLocatorWaitDraft(value);
}

type WaitDraft = ClockTimeWaitDraft | DelayWaitDraft | LocatorWaitDraft | PageStateWaitDraft;

const props = defineProps<{ after: unknown[]; before: unknown[]; editing: boolean }>();
const emit = defineEmits<{ 'update:after': [items: unknown[]]; 'update:before': [items: unknown[]] }>();
const route = useRoute();
const router = useRouter();
const { t } = useTranslation();
const planTimeZone = inject<ComputedRef<unknown>>('stagehandPlanTimeZone', computed(() => undefined));

/*
Determines whether the route addresses before or after waits.
---
Inputs: The route position parameter.
---
Output: A supported wait-list position.
*/
const position = computed(
  () => route.params.position === 'before' ? 'before' : 'after'
);

/*
Determines the addressed wait index.
---
Inputs: The route wait-index parameter.
---
Output: The numeric index used to select a wait.
*/
const waitIndex = computed(
  () => Number(route.params.waitIndex)
);

/*
Reads all waits for the active route position.
---
Inputs: The selected position and the supplied wait lists.
---
Output: The original wait list, including unsupported entries.
*/
const items = computed(
  () => position.value === 'before' ? props.before : props.after
);

/*
Determines the wait addressed by the current route.
---
Inputs: The active wait list and numeric index.
---
Output: The selected wait, when it exists.
*/
const selectedWait = computed(
  () => (isDelayWaitDraft(items.value[waitIndex.value]) || isLocatorWaitDraft(items.value[waitIndex.value]) || isPageStateWaitDraft(items.value[waitIndex.value]) || isClockTimeWaitDraft(items.value[waitIndex.value])) ? items.value[waitIndex.value] as WaitDraft : undefined
);
const formWait = ref<WaitDraft>();
const validationRequested = ref(false);

/*
Determines whether the local wait form can be applied.
---
Inputs: The local wait draft.
---
Output: Whether the draft satisfies wait validation.
*/
const isFormWaitValid = computed(
  () => formWait.value !== undefined && isValidWait(formWait.value)
);
const pendingNavigation = ref<string>();
let navigationConfirmed = false;

/*
Copies reactive wait data into plain values suitable for local editing.
---
Inputs: A primitive, array, or object from a Vue-reactive wait draft.
---
Output: An independent plain value with no Vue proxies.
*/
function copyWaitValue(value: unknown): unknown {
  const rawValue = toRaw(value);
  if (Array.isArray(rawValue)) {
    return rawValue.map(copyWaitValue);
  }
  if (typeof rawValue === 'object' && rawValue !== null) {
    return Object.fromEntries(Object.entries(rawValue).map(([key, nestedValue]) => [key, copyWaitValue(nestedValue)]));
  }
  return rawValue;
}

/*
Determines whether the local wait form differs from its persisted value.
---
Inputs: The editable wait form and selected persisted wait.
---
Output: Whether leaving would discard local changes.
*/
const hasUnappliedChanges = computed(
  () => JSON.stringify(copyWaitValue(formWait.value)) !== JSON.stringify(copyWaitValue(selectedWait.value))
);

watch(selectedWait, (item) => {
  formWait.value = item === undefined ? undefined : copyWaitValue(item) as WaitDraft;
  validationRequested.value = false;
}, { immediate: true });

/*
Confirms navigation that would discard an unapplied wait form.
---
Inputs: A destination captured by the route-leave guard.
---
Output: Navigation resumes only after explicit confirmation.
*/
function discardUnappliedChanges(): void {
  const destination = pendingNavigation.value;
  pendingNavigation.value = undefined;
  if (destination === undefined) {
    return;
  }
  navigationConfirmed = true;
  void router.push(destination);
}

const removeNavigationGuard = router.beforeEach((to) => {
  if (navigationConfirmed || !hasUnappliedChanges.value) {
    navigationConfirmed = false;
    return true;
  }
  pendingNavigation.value = to.fullPath;
  return false;
});

onBeforeUnmount(removeNavigationGuard);

/*
Gets the readable action label for the selected wait page.
---
Inputs: The selected contract-supported wait draft.
---
Output: A concise wait-type label.
*/
function getWaitTypeLabel(item: WaitDraft | undefined): string {
  if (item === undefined) {
    return t('editor.wait');
  }
  if ('waitUntil' in item) {
    return t('editor.waitForClockTime');
  }
  if ('delay' in item) {
    return t('editor.waitForDelay');
  }
  if ('waitFor' in item) {
    return t('css' in item.waitFor ? 'editor.waitForCssLocator' : 'xpath' in item.waitFor ? 'editor.waitForXpathLocator' : 'label' in item.waitFor ? 'editor.waitForLabelLocator' : 'editor.waitForRoleLocator');
  }
  return t('editor.waitForState');
}

/*
Updates the local wait form without changing the owning interaction list.
---
Inputs: A replacement wait draft from the dedicated Wait page.
---
Output: A local draft awaiting explicit application.
*/
function updateFormWait(item: WaitDraft): void {
  formWait.value = item;
}

/*
Determines whether a local wait form can be applied to its owning list.
---
Inputs: A local wait draft with type-specific fields.
---
Output: Whether all required values and optional timeout are valid.
*/
function isValidWait(item: WaitDraft): boolean {
  if ('waitUntil' in item) {
    return isValidClockTimeWait(item, planTimeZone.value);
  }
  if ('delay' in item) {
    return Number.isInteger(item.delay) && item.delay >= 1 && item.delay <= 30_000;
  }
  if ('waitFor' in item && ('role' in item.waitFor ? item.waitFor.role : 'css' in item.waitFor ? item.waitFor.css : 'xpath' in item.waitFor ? item.waitFor.xpath : item.waitFor.label).trim() === '') {
    return false;
  }
  if ('waitFor' in item && ('css' in item.waitFor || 'xpath' in item.waitFor) && item.waitFor.innerText !== undefined && item.waitFor.innerText.trim() === '') {
    return false;
  }
  return item.timeout === undefined || (Number.isInteger(item.timeout) && item.timeout >= 1);
}

/*
Applies the validated local wait form to its owning interaction list.
---
Inputs: The current local wait form.
---
Output: An immutable Before-or-After list update while remaining on this page.
*/
function applyWait(): void {
  if (formWait.value === undefined) {
    return;
  }
  validationRequested.value = true;
  if (!isValidWait(formWait.value)) {
    return;
  }
  const next = [...items.value];
  next[waitIndex.value] = formWait.value;
  if (position.value === 'before') {
    emit('update:before', next);
  } else {
    emit('update:after', next);
  }
  showAppliedChanges();
}
</script>

<template>
  <section
    v-if="selectedWait && formWait"
    aria-labelledby="wait-page-heading"
  >
    <h1
      id="wait-page-heading"
      class="h2"
    >{{ waitIndex + 1 }}.
      <AcronymText
        :text="getWaitTypeLabel(selectedWait)"
      />
    </h1>
    <DelayWaitPage
      v-if="'delay' in formWait"
      :editing="props.editing"
      :id-prefix="`${position}-wait-${waitIndex}`"
      :index="waitIndex"
      :item="formWait"
      :validation-requested="validationRequested"
      :wait-count="items.length"
      @update="updateFormWait"
    />
    <CssLocatorWaitPage
      v-else-if="isCssLocatorWaitDraft(formWait)"
      :editing="props.editing"
      :id-prefix="`${position}-wait-${waitIndex}`"
      :item="formWait"
      :validation-requested="validationRequested"
      @update="updateFormWait"
    />
    <XPathLocatorWaitPage
      v-else-if="isXPathLocatorWaitDraft(formWait)"
      :editing="props.editing"
      :id-prefix="`${position}-wait-${waitIndex}`"
      :item="formWait"
      :validation-requested="validationRequested"
      @update="updateFormWait"
    />
    <RoleLocatorWaitPage
      v-else-if="isRoleLocatorWaitDraft(formWait)"
      :editing="props.editing"
      :id-prefix="`${position}-wait-${waitIndex}`"
      :item="formWait"
      :validation-requested="validationRequested"
      @update="updateFormWait"
    />
    <LabelLocatorWaitPage
      v-else-if="isLabelLocatorWaitDraft(formWait)"
      :editing="props.editing"
      :id-prefix="`${position}-wait-${waitIndex}`"
      :item="formWait"
      :validation-requested="validationRequested"
      @update="updateFormWait"
    />
    <ClockTimeWaitPage
      v-else-if="'waitUntil' in formWait"
      :editing="props.editing"
      :id-prefix="`${position}-wait-${waitIndex}`"
      :item="formWait"
      :validation-requested="validationRequested"
      @update="updateFormWait"
    />
    <PageStateWaitPage
      v-else
      :editing="props.editing"
      :id-prefix="`${position}-wait-${waitIndex}`"
      :index="waitIndex"
      :item="formWait"
      :validation-requested="validationRequested"
      :wait-count="items.length"
      @update="updateFormWait"
    />
    <div
      class="d-flex justify-content-between mt-4"
    >
      <RouterLink
        :to="route.params.sharedStepsId ? { name: 'shared-step', params: { sharedStepsId: route.params.sharedStepsId, stepIndex: route.params.stepIndex } } : { name: 'step', params: { cardIndex: route.params.cardIndex, stepIndex: route.params.stepIndex } }"
        class="btn btn-outline-secondary"
      ><i class="fa-solid fa-arrow-turn-down-left" aria-hidden="true"></i> {{ t('editor.return') }}</RouterLink>
      <button
        v-if="props.editing"
        class="btn btn-primary"
        type="button"
        :disabled="!isFormWaitValid"
        @click="applyWait"
      >{{ t('editor.apply') }}</button>
    </div>
  </section>
  <section
    v-else-if="Number.isInteger(waitIndex) && waitIndex >= 0 && waitIndex < items.length"
    aria-labelledby="unsupported-wait-heading"
  >
    <h1
      id="unsupported-wait-heading"
      class="h2"
    >{{ waitIndex + 1 }}. {{ t('editor.unsupportedWait') }}</h1>
    <p>{{ t('editor.unsupportedWaitExplanation') }}</p>
    <pre
      class="text-break"
    >{{ JSON.stringify(items[waitIndex], null, 2) }}</pre>
    <RouterLink
      :to="route.params.sharedStepsId ? { name: 'shared-step', params: { sharedStepsId: route.params.sharedStepsId, stepIndex: route.params.stepIndex } } : { name: 'step', params: { cardIndex: route.params.cardIndex, stepIndex: route.params.stepIndex } }"
      class="btn btn-outline-secondary"
    ><i class="fa-solid fa-arrow-turn-down-left" aria-hidden="true"></i> {{ t('editor.return') }}</RouterLink>
  </section>
  <ConfirmationModal
    v-if="pendingNavigation"
    :cancel-label="t('editor.cancel')"
    :confirm-label="t('editor.discardLocalEdits')"
    :message="t('editor.discardUnappliedChangesConfirmation')"
    :title="t('editor.confirmationTitle')"
    @cancel="pendingNavigation = undefined"
    @confirm="discardUnappliedChanges"
  />
</template>
