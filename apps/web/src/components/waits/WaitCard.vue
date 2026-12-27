<script setup lang="ts">
import AcronymText from '../controls/AcronymText.vue';
import { useRoute } from 'vue-router';
import { computed, inject, type ComputedRef } from 'vue';
import { useTranslation } from 'i18next-vue';
import IconOnlyButton from '../controls/IconOnlyButton.vue';
import WaitWatermark from './WaitWatermark.vue';
import { isDelayWaitDraft, type DelayWaitDraft } from './models/delayWaitDraft';
import { isCssLocatorWaitDraft, type CssLocatorWaitDraft } from './models/cssLocatorWaitDraft';
import { isXPathLocatorWaitDraft, type XPathLocatorWaitDraft } from './models/xpathLocatorWaitDraft';
import { isRoleLocatorWaitDraft, type RoleLocatorWaitDraft } from './models/roleLocatorWaitDraft';
import { isLabelLocatorWaitDraft, type LabelLocatorWaitDraft } from './models/labelLocatorWaitDraft';
import { isPageStateWaitDraft, type PageStateWaitDraft } from './models/pageStateWaitDraft';
import { isClockTimeWaitDraft, type ClockTimeWaitDraft } from './models/clockTimeWaitDraft';
import type { CaseDraft, VariableDefinitionDraft } from '../../services/planDraftService';
import { previewVariableTemplate } from '../../modules/preferences/hiddenVariableService';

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

const props = defineProps<{ editing: boolean; index: number; item: unknown; position: 'after' | 'before'; waitCount: number }>();
const emit = defineEmits<{ move: [direction: -1 | 1]; remove: [] }>();
const route = useRoute();
const { t } = useTranslation();
const variableContext = inject<ComputedRef<{ locale: string; planVariables: Record<string, VariableDefinitionDraft>; caseDraft?: CaseDraft; step?: unknown }>>('stagehandHiddenVariableContext');

/*
Resolves the visible parts of a wait locator without exposing protected values.
---
Inputs: The authored locator text and current plan, case, and step context.
---
Output: A locale-aware, safely redacted summary.
*/
function preview(text: string): string {
  return previewVariableTemplate({ text, context: variableContext?.value, redacted: t('editor.protectedVariableRedacted'), unavailable: (name) => t('editor.variableUnavailable', { name }) });
}

/*
Identifies a wait the editor can safely display and edit.
---
Inputs: The original wait-list item.
---
Output: A supported editor draft, or undefined for an unsupported entry.
*/
const wait = computed(
  () => (isDelayWaitDraft(props.item) || isLocatorWaitDraft(props.item) || isPageStateWaitDraft(props.item) || isClockTimeWaitDraft(props.item)) ? props.item : undefined
);

/*
Selects the decorative icon for the wait type.
---
Inputs: The supported wait draft.
---
Output: A Font Awesome icon class, or no icon for an unsupported wait.
*/
const waitIcon = computed(
  () => wait.value === undefined ? undefined
    : 'delay' in wait.value ? 'fa-solid fa-hourglass-half'
      : 'waitFor' in wait.value ? ('css' in wait.value.waitFor ? 'fa-solid fa-brackets-curly'
        : 'xpath' in wait.value.waitFor ? 'fa-solid fa-diagram-project'
          : 'role' in wait.value.waitFor ? 'fa-solid fa-user-tag'
            : 'fa-solid fa-tag')
        : 'waitUntil' in wait.value ? 'fa-solid fa-clock'
          : 'fa-solid fa-window-maximize'
);

/*
Gets the readable action label for a contract-supported wait.
---
Inputs: A wait draft from an interaction boundary list.
---
Output: A concise wait-type label.
*/
function getWaitTypeLabel(item: WaitDraft): string {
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
</script>

<template>
  <article
    class="card shadow-sm h-100 bg-body overflow-hidden"
  >
    <div
      class="card-body position-relative pb-5"
    >
      <WaitWatermark
        v-if="waitIcon"
        :icon="waitIcon"
      />
      <h3
        class="h5"
      >
        <RouterLink
          v-if="wait !== undefined"
          :to="route.params.sharedStepsId ? { name: 'shared-wait', params: { sharedStepsId: route.params.sharedStepsId, position: props.position, stepIndex: route.params.stepIndex, waitIndex: props.index } } : { name: 'wait', params: { cardIndex: route.params.cardIndex, position: props.position, stepIndex: route.params.stepIndex, waitIndex: props.index } }"
          class="stretched-link text-decoration-none"
        >{{ props.index + 1 }}.
          <AcronymText
            :text="getWaitTypeLabel(wait)"
          />
        </RouterLink>
        <span
          v-else
        >{{ props.index + 1 }}. {{ t('editor.unsupportedWait') }}</span>
      </h3>
      <dl
        v-if="wait !== undefined"
        class="mb-0"
      >
        <template
          v-if="'delay' in wait"
        >
          <dt>
            <AcronymText
              :text="t('editor.delayMilliseconds')"
            />
          </dt>
          <dd
            class="mb-0"
          >{{ wait.delay }}</dd>
        </template>
        <template
          v-else-if="'waitFor' in wait && 'role' in wait.waitFor"
        >
          <dt>{{ t('editor.role') }}</dt>
          <dd>{{ preview(wait.waitFor.role) }}</dd>
          <dt>{{ t('editor.accessibleName') }}</dt>
          <dd
            class="mb-0"
          ><template
            v-if="wait.waitFor.name"
          >{{ preview(wait.waitFor.name) }}</template><template
            v-else
          >&mdash;</template></dd>
        </template>
        <template
          v-else-if="'waitFor' in wait && 'css' in wait.waitFor"
        >
          <dt>
            <AcronymText
              :text="t('editor.cssSelector')"
            />
          </dt>
          <dd
            class="mb-0 text-break"
          >{{ preview(wait.waitFor.css) }}</dd>
        </template>
        <template
          v-else-if="'waitFor' in wait && 'xpath' in wait.waitFor"
        >
          <dt>{{ t('editor.xpathSelector') }}</dt>
          <dd
            class="mb-0 text-break"
          >{{ preview(wait.waitFor.xpath) }}</dd>
        </template>
        <template
          v-else-if="'waitFor' in wait && 'label' in wait.waitFor"
        >
          <dt>{{ t('editor.label') }}</dt>
          <dd
            class="mb-0 text-break"
          >{{ preview(wait.waitFor.label) }}</dd>
        </template>
        <template
          v-else-if="'waitUntil' in wait"
        >
          <dt>{{ t('editor.clockTime') }}</dt>
          <dd>{{ wait.waitUntil }}</dd>
          <dt>{{ t('editor.timeZone') }}</dt>
          <dd
          >{{ t(wait.timeZone === 'plan' ? 'editor.clockPlanZone' : 'editor.clockLocalZone') }}</dd>
          <dt>{{ t('editor.clockPast') }}</dt>
          <dd
            class="mb-0"
          >{{ t(wait.past === 'nextDay' ? 'editor.clockNextDay' : 'editor.clockImmediate') }}</dd>
        </template>
        <template v-else-if="'waitForState' in wait">
          <dt>{{ t('editor.waitForState') }}</dt>
          <dd class="mb-0">{{ wait.waitForState }}</dd>
        </template>
      </dl>
      <p
        v-else
        class="mb-0 text-body-secondary"
      >{{ t('editor.unsupportedWaitExplanation') }}</p>
      <pre
        v-if="wait === undefined"
        class="mt-2 mb-0 text-break text-body-secondary"
      >{{ JSON.stringify(props.item, null, 2) }}</pre>
      <dl
        v-if="wait !== undefined && 'waitFor' in wait && ('css' in wait.waitFor || 'xpath' in wait.waitFor) && wait.waitFor.innerText !== undefined"
        class="mt-3 mb-0"
      >
        <dt>{{ t('editor.innerText') }}</dt>
        <dd
          class="mb-0 text-break"
        >{{ preview(wait.waitFor.innerText) }}</dd>
      </dl>
      <dl
        v-if="wait !== undefined && 'timeout' in wait && wait.timeout !== undefined"
        class="mb-0 mt-3"
      >
        <dt>
          <AcronymText
            :text="t('editor.stepTimeout')"
          />
        </dt>
        <dd class="mb-0">{{ wait.timeout }}</dd>
      </dl>
      <div v-if="props.editing" class="position-absolute bottom-0 end-0 z-1" style="bottom: 1rem !important; right: 1rem !important;">
        <div class="btn-group btn-group-sm" role="group">
          <IconOnlyButton v-if="props.index > 0" class="btn btn-outline-secondary bg-body-tertiary" icon="fa-solid fa-arrow-up" :label="t('editor.moveStepUp')" @click.stop="emit('move', -1)" />
          <IconOnlyButton v-if="props.index < props.waitCount - 1" class="btn btn-outline-secondary bg-body-tertiary" icon="fa-solid fa-arrow-down" :label="t('editor.moveStepDown')" @click.stop="emit('move', 1)" />
          <RouterLink
            v-if="wait !== undefined"
            class="btn btn-outline-secondary bg-body-tertiary"
            :to="route.params.sharedStepsId ? { name: 'shared-wait', params: { sharedStepsId: route.params.sharedStepsId, position: props.position, stepIndex: route.params.stepIndex, waitIndex: props.index } } : { name: 'wait', params: { cardIndex: route.params.cardIndex, position: props.position, stepIndex: route.params.stepIndex, waitIndex: props.index } }"
          ><i class="fa-solid fa-pen" aria-hidden="true"></i><span class="visually-hidden">{{ t('editor.edit') }}</span></RouterLink>
          <IconOnlyButton class="btn btn-outline-danger bg-body-tertiary" icon="fa-solid fa-minus" :label="t('editor.remove')" @click.stop="emit('remove')" />
        </div>
      </div>
    </div>
  </article>
</template>
