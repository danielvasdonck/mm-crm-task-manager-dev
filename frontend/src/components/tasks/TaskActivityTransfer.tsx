import {
  createChange,
  createTransfer,
  definePrimitive,
  type ChangeDetails,
  type TransferDraft,
  type TransferLists,
  type TransferReason,
} from '@ui-sdk/core';
import { createParts } from '@ui-sdk/react/primitive';

type TaskActivityTransferOptions = {
  value?: TransferLists;
  onValueChange?: (
    value: TransferLists,
    details: ChangeDetails<TransferReason> & {
      key: string;
      from: string;
      to: string;
      index: number;
    },
  ) => void;
  labels?: Record<string, string>;
  listLabels?: Record<string, string>;
};

const taskActivityTransfer = definePrimitive({
  name: 'task-activity-transfer',
  options: {
    value: 'value',
    onValueChange: 'callback',
    labels: 'value',
    listLabels: 'value',
  },
  controlled: ['value'],
  state: (options: TaskActivityTransferOptions) => ({
    value: options.value ?? {},
    moving: null as TransferDraft | null,
  }),
  sync: (options) => (options.value === undefined ? {} : { value: options.value }),
  api: (context) => {
    const change = createChange(context);
    const transfer = createTransfer(context, {
      key: 'value',
      draft: 'moving',
      label: (key) => context.options().labels?.[key],
      listLabel: (key) => context.options().listLabels?.[key],
      set: (value, details) => change('value', value, details),
    });

    return { transfer };
  },
  slots: (slot) => ({
    root: slot<{}, { lists: TransferLists }>({
      state: (state, part) => ({ lists: part.api.transfer.lists(state) }),
      attrs: () => ({
        role: 'group',
        'aria-label': 'Activity lists',
        'aria-describedby': 'task-activity-transfer-help',
      }),
    }),
    list: slot<{ value: string }>({
      props: { value: 'string' },
      bind: (el, part) => part.api.transfer.bindList(el, part.key),
    }),
    item: slot<{ value: string }>({
      props: { value: 'string' },
      attrs: (state, part) => ({
        'data-moving': part.api.transfer.moving(state, part.key) ? '' : undefined,
        'data-dragging': part.api.transfer.dragging(state, part.key) ? '' : undefined,
      }),
      bind: (el, part) => part.api.transfer.bindItem(el, part.key),
    }),
    handle: slot<{ value: string }>({
      props: { value: { kind: 'string', from: 'item', required: true } },
      attrs: () => ({ type: 'button' }),
      on: {
        pointerdown: (event, { api, key }) => api.transfer.pointerdown(event, key),
        keydown: (event, { api, key }) => api.transfer.keydown(event, key),
      },
    }),
  }),
});

const {
  Root: TaskActivityTransferRoot,
  List: TaskActivityTransferList,
  Item: TaskActivityTransferItem,
  Handle: TaskActivityTransferHandle,
} = createParts(taskActivityTransfer, {
  root: 'div',
  list: 'ul',
  item: 'li',
  handle: 'button',
});

export {
  TaskActivityTransferHandle,
  TaskActivityTransferItem,
  TaskActivityTransferList,
  TaskActivityTransferRoot,
};
