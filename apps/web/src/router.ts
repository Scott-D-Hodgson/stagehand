import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router';

const routes: RouteRecordRaw[] = [
  { component: { template: '<div />' }, name: 'home', path: '/' },
  { component: { template: '<div />' }, name: 'plan', path: '/plan' },
  { component: { template: '<div />' }, name: 'variable', path: '/plan/variable/:variableName' },
  { component: { template: '<div />' }, name: 'shared-steps', path: '/plan/shared-steps/:sharedStepsId' },
  { component: { template: '<div />' }, name: 'shared-step', path: '/plan/shared-steps/:sharedStepsId/step/:stepIndex(\\d+)' },
  { component: { template: '<div />' }, name: 'shared-step-locator', path: '/plan/shared-steps/:sharedStepsId/step/:stepIndex(\\d+)/locator' },
  { component: { template: '<div />' }, name: 'shared-wait', path: '/plan/shared-steps/:sharedStepsId/step/:stepIndex(\\d+)/wait/:position(before|after)/:waitIndex(\\d+)' },
  { component: { template: '<div />' }, name: 'case', path: '/plan/card/:cardIndex(\\d+)' },
  { component: { template: '<div />' }, name: 'step', path: '/plan/card/:cardIndex(\\d+)/step/:stepIndex(\\d+)' },
  { component: { template: '<div />' }, name: 'step-locator', path: '/plan/card/:cardIndex(\\d+)/step/:stepIndex(\\d+)/locator' },
  { component: { template: '<div />' }, name: 'wait', path: '/plan/card/:cardIndex(\\d+)/step/:stepIndex(\\d+)/wait/:position(before|after)/:waitIndex(\\d+)' },
];

export const router = createRouter({
  history: createWebHistory(),
  routes,
});
