<script setup lang="ts">
import AcronymText from '../../../controls/AcronymText.vue';
import { computed } from 'vue';
import { ref, watch } from 'vue';
import { useTranslation } from 'i18next-vue';
import type { SelectOptionStepDraft } from '../models/selectOptionStepDraft';
import type { LocatorPreference } from '../../../../modules/preferences/locatorPreferenceService';

const props = defineProps<{ editing: boolean; index: number; inheritedTimeout: number; step: SelectOptionStepDraft }>();
const emit = defineEmits<{ 'update:after': [items: unknown[]]; 'update:before': [items: unknown[]]; 'update:step': [step: SelectOptionStepDraft]; 'update:scroll-into-view': [enabled: boolean]; 'update:timeout': [timeout: number | string]; save: [defaultPanel?: boolean] }>();
const { t } = useTranslation();
/*
Reads the supported Role locator fields without assuming recovered data is valid.
---
Inputs: The selected Select option Step draft.
---
Output: Safe Role and Accessible name values for the existing editor.
*/
const roleLocator = computed(
  () => {
    const locator = props.step.locator;
    if (typeof locator !== 'object' || locator === null || !('role' in locator)) return { role: '', name: '' };
    return { role: typeof locator.role === 'string' ? locator.role : '', name: 'name' in locator && typeof locator.name === 'string' ? locator.name : '' };
  }
);
const role = ref(roleLocator.value.role);
const name = ref(roleLocator.value.name);
const roleWasBlurred = ref(false);
const locatorType = ref<'role' | 'css' | 'xpath' | 'label'>('role');
const locatorValue = ref('');
const innerText = ref('');
const innerTextWasBlurred = ref(false);

watch(() => props.step.locator, (locator) => {
  innerText.value = typeof locator === 'object' && locator !== null && 'innerText' in locator && typeof locator.innerText === 'string' ? locator.innerText : '';
  if (typeof locator !== 'object' || locator === null || 'role' in locator) { locatorType.value = 'role'; locatorValue.value = ''; return; }
  if ('css' in locator && typeof locator.css === 'string') { locatorType.value = 'css'; locatorValue.value = locator.css; return; }
  if ('xpath' in locator && typeof locator.xpath === 'string') { locatorType.value = 'xpath'; locatorValue.value = locator.xpath; return; }
  if ('label' in locator && typeof locator.label === 'string') { locatorType.value = 'label'; locatorValue.value = locator.label; }
}, { immediate: true, deep: true });

watch(() => roleLocator.value.role, (value) => {
  role.value = value;
});
watch(() => roleLocator.value.name, (value) => {
  name.value = value;
});

/*
Emits the current locator fields from the dedicated Select option page.
---
Inputs: A changed Role or Accessible name field.
---
Output: A replacement Select option draft preserving the other Step fields.
*/
function updateLocator(): void {
  const locator = locatorType.value === 'role' ? { role: role.value, ...(name.value ? { name: name.value } : {}) } : locatorType.value === 'css' ? { css: locatorValue.value, ...(innerText.value ? { innerText: innerText.value } : {}) } : locatorType.value === 'xpath' ? { xpath: locatorValue.value, ...(innerText.value ? { innerText: innerText.value } : {}) } : { label: locatorValue.value };
  emit('update:step', { ...props.step, locator });
}

/*
Changes the local Select option locator type without applying the form.
---
Inputs: The selected locator type.
---
Output: An empty local locator and reset validation feedback.
*/
function changeLocatorType(type: LocatorPreference): void {
  if (type === locatorType.value) {
    return;
  }
  locatorType.value = type;
  role.value = '';
  name.value = '';
  locatorValue.value = '';
  innerText.value = '';
  innerTextWasBlurred.value = false;
  roleWasBlurred.value = false;
  updateLocator();
}

/*
Marks the Select option locator Role field as ready to show validation feedback.
---
Inputs: The Role field blur event.
---
Output: Enables localized Role feedback and updates the local form.
*/
function validateRole(): void {
  roleWasBlurred.value = true;
  updateLocator();
}

/*
Applies the current Select option locator after synchronizing local fields.
---
Inputs: The current Role and Accessible name field values.
---
Output: A synchronized local step followed by an Apply request.
*/
function applyDefault(): void {
  updateLocator();
  emit('save');
}

</script>

<template>
  <section
    aria-labelledby="select-option-locator-heading"
  >
    <h1
      id="select-option-locator-heading"
      class="h2"
    >{{ t('editor.locator') }}</h1>
    <div
      v-if="props.editing"
      class="btn-group flex-wrap my-3"
      role="group"
      :aria-label="t('editor.locatorType')"
    >
      <button
        v-for="type in (['role', 'label', 'css', 'xpath'] as const)"
        :id="`select-option-locator-type-${type}`"
        :class="['btn', 'btn-outline-secondary', { active: locatorType === type }]"
        :key="type"
        type="button"
        :aria-pressed="locatorType === type"
        @click="changeLocatorType(type)"
      >
        <AcronymText
          :text="t(type === 'role' ? 'editor.role' : type === 'label' ? 'editor.label' : type === 'css' ? 'editor.cssSelector' : 'editor.xpathSelector')"
        />
      </button>
    </div>
    <div
      class="card shadow-sm bg-body-tertiary"
    >
      <div
        class="card-body"
      >
        <template
          v-if="props.editing"
        >
          <template
            v-if="locatorType === 'role'"
          >
            <label
              class="form-label"
              :for="`select-option-role-${props.index}`"
            >Role</label>
            <input
              v-model="role"
              :id="`select-option-role-${props.index}`"
              :class="['form-control', { 'is-invalid': roleWasBlurred && role.trim() === '' }]"
              required
              @blur="validateRole"
              @input="updateLocator"
            />
            <div
              v-if="roleWasBlurred && role.trim() === ''"
              class="invalid-feedback d-block"
            >{{ t('editor.roleRequired') }}</div>
            <label
              class="form-label mt-3"
              :for="`select-option-name-${props.index}`"
            >Accessible name</label>
            <input
              v-model="name"
              :id="`select-option-name-${props.index}`"
              class="form-control"
              @input="updateLocator"
            />
          </template>
          <template
            v-else
          >
            <label
              class="form-label"
              :for="`select-option-locator-value-${props.index}`"
            >
              <AcronymText
                :text="t(locatorType === 'css' ? 'editor.cssSelector' : locatorType === 'xpath' ? 'editor.xpathSelector' : 'editor.label')"
              />
            </label>
            <input
              v-model="locatorValue"
              :id="`select-option-locator-value-${props.index}`"
              :class="['form-control', { 'is-invalid': roleWasBlurred && locatorValue.trim() === '' }]"
              @blur="validateRole"
              @input="updateLocator"
            />
            <div
              v-if="roleWasBlurred && locatorValue.trim() === ''"
              class="invalid-feedback d-block"
            >
              <AcronymText
                :text="t(locatorType === 'css' ? 'editor.cssSelectorRequired' : locatorType === 'xpath' ? 'editor.xpathSelectorRequired' : 'editor.labelRequired')"
              />
            </div>
          </template>
          <template
            v-if="locatorType === 'css' || locatorType === 'xpath'"
          >
            <label
              class="form-label mt-3"
              :for="`select-option-inner-text-${props.index}`"
            >{{ t('editor.innerTextOptional') }}</label>
            <input
              v-model="innerText"
              :id="`select-option-inner-text-${props.index}`"
              :class="['form-control', { 'is-invalid': innerTextWasBlurred && innerText !== '' && !innerText.trim() }]"
              @blur="innerTextWasBlurred = true"
              @input="updateLocator"
            />
            <div
              v-if="innerTextWasBlurred && innerText !== '' && !innerText.trim()"
              class="invalid-feedback d-block"
            >{{ t('editor.innerTextInvalid') }}</div>
          </template>
          <button
            class="btn btn-primary mt-3 d-block"
            type="button"
            :disabled="(locatorType === 'role' ? role : locatorValue).trim() === '' || ((locatorType === 'css' || locatorType === 'xpath') && innerText !== '' && !innerText.trim())"
            @click="applyDefault"
          >{{ t('editor.apply') }}</button>
        </template>
        <dl
          v-else
          class="mb-0"
        >
          <template
            v-if="locatorType === 'role'"
          >
            <dt>{{ t('editor.role') }}</dt>
            <dd>{{ roleLocator.role }}</dd>
            <dt>{{ t('editor.accessibleName') }}</dt>
            <dd>
              <template
                v-if="roleLocator.name"
              >{{ roleLocator.name }}</template>
              <template
                v-else
              >&mdash;</template>
            </dd>
          </template>
          <template
            v-else
          >
            <dt>
              <AcronymText
                :text="t(locatorType === 'css' ? 'editor.cssSelector' : locatorType === 'xpath' ? 'editor.xpathSelector' : 'editor.label')"
              />
            </dt>
            <dd>{{ locatorValue }}</dd>
          </template>
          <template
            v-if="(locatorType === 'css' || locatorType === 'xpath') && innerText"
          >
            <dt>{{ t('editor.innerText') }}</dt>
            <dd>{{ innerText }}</dd>
          </template>
        </dl>
      </div>
    </div>
  </section>
</template>
