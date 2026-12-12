<script setup lang="ts">
import { ref } from 'vue';
import { useTranslation } from 'i18next-vue';
import type { LocatorWaitDraft } from '../models/locatorWaitDraft';

const props = defineProps<{ editing: boolean; idPrefix: string; item: LocatorWaitDraft; validationRequested?: boolean }>();
const emit = defineEmits<{ update: [item: LocatorWaitDraft] }>();
const { t } = useTranslation();
const roleWasBlurred = ref(false);
const innerTextWasBlurred = ref(false);

/*
Updates one locator field while preserving the rest of the wait draft.
---
Inputs: A locator role or accessible-name field and its raw text.
---
Output: A replacement locator wait draft.
*/
function updateLocator(field: 'name' | 'role', value: string): void {
  if (!('role' in props.item.waitFor)) {
    return;
  }
  const locator = { ...props.item.waitFor, [field]: value };
  if (field === 'name' && value === '') {
    delete locator.name;
  }
  emit('update', { ...props.item, waitFor: locator });
}

/*
Updates the optional inner-text condition in the local wait form.
---
Inputs: The text entered for a CSS or XPath locator.
---
Output: A replacement wait draft with an empty condition omitted.
*/
function updateInnerText(event: Event): void {
  if (!('css' in props.item.waitFor) && !('xpath' in props.item.waitFor)) {
    return;
  }
  const innerText = (event.target as HTMLInputElement).value;
  const locator = { ...props.item.waitFor };
  if (innerText === '') {
    delete locator.innerText;
  } else {
    locator.innerText = innerText;
  }
  emit('update', { ...props.item, waitFor: locator });
}

/*
Changes the local locator type without applying it to the Wait list.
---
Inputs: The selected locator type.
---
Output: A replacement local draft with the selected locator form.
*/
function changeLocatorType(event: Event): void {
  const type = (event.target as HTMLSelectElement).value;
  emit('update', { ...props.item, waitFor: type === 'css' ? { css: '' } : type === 'xpath' ? { xpath: '' } : type === 'label' ? { label: '' } : { role: '' } });
  roleWasBlurred.value = false;
}

/*
Marks the locator role field as ready to display validation feedback.
---
Inputs: The Role field blur event.
---
Output: Enables Role feedback for the local wait form.
*/
function validateRole(): void {
  roleWasBlurred.value = true;
}

const timeoutWasBlurred = ref(false);

/*
Updates the local Wait description without changing its other fields.
---
Inputs: Text entered into the optional description field.
---
Output: A replacement draft with empty descriptions omitted.
*/
function updateDescription(event: Event): void {
  const description = (event.target as HTMLTextAreaElement).value;
  const next = { ...props.item };
  if (description.trim() === '') {
    delete next.description;
  } else {
    next.description = description;
  }
  emit('update', next);
}

/*
Updates the optional wait timeout while preserving its wait-specific settings.
---
Inputs: A raw timeout number-input event.
---
Output: A replacement wait draft with its timeout updated or removed.
*/
function updateTimeout(event: Event): void {
  const value = (event.target as HTMLInputElement).value;
  const { timeout: _, ...withoutTimeout } = props.item;
  emit('update', value === '' ? withoutTimeout : { ...withoutTimeout, timeout: Number(value) });
}

/*
Marks the optional wait timeout field as ready to display validation feedback.
---
Inputs: The timeout field blur event.
---
Output: Enables timeout feedback for the local wait form.
*/
function validateTimeout(): void {
  timeoutWasBlurred.value = true;
}
</script>

<template>
  <article
    class="card shadow-sm bg-body-tertiary"
  >
    <div
      class="card-body"
    >
      <template
        v-if="props.editing"
      >
        <label
          class="form-label"
          :for="`${props.idPrefix}-description`"
        >{{ t('editor.descriptionOptional') }}</label>
        <textarea
          :id="`${props.idPrefix}-description`"
          class="form-control mb-3"
          :value="props.item.description ?? ''"
          @input="updateDescription"
        ></textarea>
      </template>
      <dl
        v-else-if="props.item.description"
        class="mb-3"
      >
        <dt>{{ t('editor.description') }}</dt>
        <dd
          class="mb-0 text-break"
        >{{ props.item.description }}</dd>
      </dl>
      <template
        v-if="props.editing"
      >
        <label
          class="form-label"
          :for="`${props.idPrefix}-type`"
        >{{ t('editor.locatorType') }}</label>
        <select
          :id="`${props.idPrefix}-type`"
          class="form-select mb-3"
          :value="'css' in props.item.waitFor ? 'css' : 'xpath' in props.item.waitFor ? 'xpath' : 'label' in props.item.waitFor ? 'label' : 'role'"
          @change="changeLocatorType"
        >
          <option
            value="role"
          >{{ t('editor.role') }}</option>
          <option
            value="css"
          >{{ t('editor.cssSelector') }}</option>
          <option
            value="xpath"
          >{{ t('editor.xpathSelector') }}</option>
          <option
            value="label"
          >{{ t('editor.label') }}</option>
        </select>
        <template
          v-if="'role' in props.item.waitFor"
        >
        <label
          class="form-label"
          :for="`${props.idPrefix}-role`"
        >{{ t('editor.role') }}</label>
        <input
          :id="`${props.idPrefix}-role`"
          :class="['form-control', { 'is-invalid': (props.validationRequested || roleWasBlurred) && props.item.waitFor.role.trim() === '' }]"
          :value="props.item.waitFor.role"
          @blur="validateRole"
          @input="updateLocator('role', ($event.target as HTMLInputElement).value)"
        />
        <div
          v-if="(props.validationRequested || roleWasBlurred) && props.item.waitFor.role.trim() === ''"
          class="invalid-feedback d-block"
        >{{ t('editor.roleRequired') }}</div>
        <label
          class="form-label mt-3"
          :for="`${props.idPrefix}-name`"
        >{{ t('editor.accessibleName') }}</label>
        <input
          :id="`${props.idPrefix}-name`"
          class="form-control"
          :value="props.item.waitFor.name"
          @input="updateLocator('name', ($event.target as HTMLInputElement).value)"
        />
        </template>
        <template
          v-else-if="'css' in props.item.waitFor"
        >
          <label
            class="form-label"
            :for="`${props.idPrefix}-css`"
          >{{ t('editor.cssSelector') }}</label>
          <input
            :id="`${props.idPrefix}-css`"
            :class="['form-control', { 'is-invalid': (props.validationRequested || roleWasBlurred) && props.item.waitFor.css.trim() === '' }]"
            :value="props.item.waitFor.css"
            @blur="validateRole"
            @input="emit('update', { ...props.item, waitFor: { ...props.item.waitFor, css: ($event.target as HTMLInputElement).value } })"
          />
          <div
            v-if="(props.validationRequested || roleWasBlurred) && props.item.waitFor.css.trim() === ''"
            class="invalid-feedback d-block"
          >{{ t('editor.cssSelectorRequired') }}</div>
        </template>
        <template
          v-else-if="'xpath' in props.item.waitFor"
        >
          <label
            class="form-label"
            :for="`${props.idPrefix}-xpath`"
          >{{ t('editor.xpathSelector') }}</label>
          <input
            :id="`${props.idPrefix}-xpath`"
            :class="['form-control', { 'is-invalid': (props.validationRequested || roleWasBlurred) && props.item.waitFor.xpath.trim() === '' }]"
            :value="props.item.waitFor.xpath"
            @blur="validateRole"
            @input="emit('update', { ...props.item, waitFor: { ...props.item.waitFor, xpath: ($event.target as HTMLInputElement).value } })"
          />
          <div
            v-if="(props.validationRequested || roleWasBlurred) && props.item.waitFor.xpath.trim() === ''"
            class="invalid-feedback d-block"
          >{{ t('editor.xpathSelectorRequired') }}</div>
        </template>
        <template
          v-else
        >
          <label
            class="form-label"
            :for="`${props.idPrefix}-label`"
          >{{ t('editor.label') }}</label>
          <input
            :id="`${props.idPrefix}-label`"
            :class="['form-control', { 'is-invalid': (props.validationRequested || roleWasBlurred) && props.item.waitFor.label.trim() === '' }]"
            :value="props.item.waitFor.label"
            @blur="validateRole"
            @input="emit('update', { ...props.item, waitFor: { label: ($event.target as HTMLInputElement).value } })"
          />
          <div
            v-if="(props.validationRequested || roleWasBlurred) && props.item.waitFor.label.trim() === ''"
            class="invalid-feedback d-block"
          >{{ t('editor.labelRequired') }}</div>
        </template>
        <template
          v-if="'css' in props.item.waitFor || 'xpath' in props.item.waitFor"
        >
          <label
            class="form-label mt-3"
            :for="`${props.idPrefix}-inner-text`"
          >{{ t('editor.innerTextOptional') }}</label>
          <input
            :id="`${props.idPrefix}-inner-text`"
            :class="['form-control', { 'is-invalid': (props.validationRequested || innerTextWasBlurred) && props.item.waitFor.innerText !== undefined && !props.item.waitFor.innerText.trim() }]"
            :value="props.item.waitFor.innerText ?? ''"
            @blur="innerTextWasBlurred = true"
            @input="updateInnerText"
          />
          <div
            v-if="(props.validationRequested || innerTextWasBlurred) && props.item.waitFor.innerText !== undefined && !props.item.waitFor.innerText.trim()"
            class="invalid-feedback d-block"
          >{{ t('editor.innerTextInvalid') }}</div>
        </template>
      </template>
      <dl
        v-else
        class="mb-0"
      >
        <template
          v-if="'role' in props.item.waitFor"
        >
        <dt>{{ t('editor.role') }}</dt>
        <dd>{{ props.item.waitFor.role }}</dd>
        <dt>{{ t('editor.accessibleName') }}</dt>
        <dd class="mb-0"><template v-if="props.item.waitFor.name">{{ props.item.waitFor.name }}</template><template v-else>&mdash;</template></dd>
        </template>
        <template
          v-else-if="'css' in props.item.waitFor"
        >
          <dt>{{ t('editor.cssSelector') }}</dt>
          <dd
            class="mb-0 text-break"
          >{{ props.item.waitFor.css }}</dd>
        </template>
        <template
          v-else-if="'xpath' in props.item.waitFor"
        >
          <dt>{{ t('editor.xpathSelector') }}</dt>
          <dd
            class="mb-0 text-break"
          >{{ props.item.waitFor.xpath }}</dd>
        </template>
        <template
          v-else
        >
          <dt>{{ t('editor.label') }}</dt>
          <dd
            class="mb-0 text-break"
          >{{ props.item.waitFor.label }}</dd>
        </template>
      </dl>
      <dl
        v-if="!props.editing && ('css' in props.item.waitFor || 'xpath' in props.item.waitFor) && props.item.waitFor.innerText !== undefined"
        class="mt-3 mb-0"
      >
        <dt>{{ t('editor.innerText') }}</dt>
        <dd class="mb-0 text-break">{{ props.item.waitFor.innerText }}</dd>
      </dl>
      <template
        v-if="props.editing"
      >
        <label
          class="form-label mt-3"
          :for="`${props.idPrefix}-timeout`"
        >{{ t('editor.stepTimeout') }}</label>
        <input
          :id="`${props.idPrefix}-timeout`"
          :class="['form-control', { 'is-invalid': (props.validationRequested || timeoutWasBlurred) && props.item.timeout !== undefined && (!Number.isInteger(props.item.timeout) || props.item.timeout < 1) }]"
          min="1"
          type="number"
          :value="props.item.timeout"
          @blur="validateTimeout"
          @input="updateTimeout"
        />
        <div
          v-if="(props.validationRequested || timeoutWasBlurred) && props.item.timeout !== undefined && (!Number.isInteger(props.item.timeout) || props.item.timeout < 1)"
          class="invalid-feedback d-block"
        >{{ t('editor.stepTimeoutInvalid') }}</div>
      </template>
      <dl
        v-else-if="props.item.timeout !== undefined"
        class="mb-0 mt-3"
      >
        <dt>{{ t('editor.stepTimeout') }}</dt>
        <dd
          class="mb-0"
        >{{ props.item.timeout }}</dd>
      </dl>
    </div>
  </article>
</template>
