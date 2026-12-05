export type StepAction = 'assertHtml' | 'assertText' | 'assertValue' | 'click' | 'fill' | 'navigate' | 'retryCheckpoint' | 'selectOption' | 'sharedSteps' | 'type';

export const stepActionIcons: Record<StepAction, string> = {
  assertHtml: 'fa-solid fa-code',
  assertText: 'fa-solid fa-message-check',
  assertValue: 'fa-solid fa-input-text',
  click: 'fa-solid fa-arrow-pointer',
  fill: 'fa-solid fa-pen-to-square',
  navigate: 'fa-solid fa-location-arrow',
  retryCheckpoint: 'fa-solid fa-flag',
  selectOption: 'fa-solid fa-list-dropdown',
  sharedSteps: 'fa-solid fa-layer-group',
  type: 'fa-solid fa-keyboard',
};
