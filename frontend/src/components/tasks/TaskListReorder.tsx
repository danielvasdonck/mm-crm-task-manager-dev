import {
  createChange,
  createReorder,
  definePrimitive,
  type ChangeDetails,
  type ReorderDraft,
  type ReorderReason,
} from '@ui-sdk/core';
import { createParts } from '@ui-sdk/react/primitive';

type TaskListReorderOptions = {
  value?: string[];
  onValueChange?: (value: string[], details: ChangeDetails<ReorderReason>) => void;
  labels?: Record<string, string>;
};

const taskListReorder = definePrimitive({
  name: 'task-list-reorder',
  options: {
    value: 'list',
    onValueChange: 'callback',
    labels: 'value',
  },
  controlled: ['value'],
  state: (options: TaskListReorderOptions) => ({
    value: options.value ?? [],
    moving: null as ReorderDraft | null,
  }),
  sync: (options) => (options.value === undefined ? {} : { value: options.value }),
  api: (context) => {
    const change = createChange(context);
    const reorder = createReorder(context, {
      slot: 'item',
      key: 'value',
      draft: 'moving',
      orientation: () => 'horizontal',
      label: (key) => context.options().labels?.[key],
      set: (value, details) => change('value', value, details),
    });

    return { reorder };
  },
  slots: (slot) => ({
    root: slot<{}, { order: string[] }>({
      state: (state, part) => ({ order: part.api.reorder.order(state) }),
      attrs: () => ({
        'aria-label': 'My task lists',
        'aria-describedby': 'task-list-reorder-help',
      }),
    }),
    item: slot<{ value: string }>({
      props: { value: 'string' },
      attrs: (state, part) => ({
        'data-grabbed': part.api.reorder.dragging(state, part.key) ? '' : undefined,
        'data-moving': part.api.reorder.moving(state, part.key) ? '' : undefined,
      }),
      bind: (el, part) => part.api.reorder.bind(el, part),
    }),
    handle: slot<{ value: string }>({
      props: { value: { kind: 'string', from: 'item', required: true } },
      attrs: (state, part) => ({
        type: 'button',
        'data-grabbed': part.api.reorder.dragging(state, part.key) ? '' : undefined,
      }),
      on: {
        pointerdown: (event, { api, key }) => api.reorder.pointerdown(event, key),
        keydown: (event, { api, key }) => api.reorder.keydown(event, key),
      },
    }),
  }),
});

const {
  Root: TaskListReorderRoot,
  Item: TaskListReorderItem,
  Handle: TaskListReorderHandle,
} = createParts(taskListReorder, { root: 'ol', item: 'li', handle: 'button' });

export { TaskListReorderHandle, TaskListReorderItem, TaskListReorderRoot };
