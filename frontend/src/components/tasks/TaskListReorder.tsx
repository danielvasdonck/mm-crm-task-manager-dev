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
    let clearDropDirectionHints: (() => void) | undefined;
    const reorder = createReorder(context, {
      slot: 'item',
      key: 'value',
      draft: 'moving',
      orientation: () => 'horizontal',
      disabled: (item) => item.props.canReorder === false,
      label: (key) => context.options().labels?.[key],
      set: (value, details) => change('value', value, details),
    });

    context.onDestroy(() => clearDropDirectionHints?.());

    function pointerdown(event: PointerEvent, key: string) {
      const root = (event.currentTarget as HTMLElement | null)?.closest<HTMLElement>(
        '[data-task-list-reorder-root]',
      );

      if (event.button !== 0 || event.defaultPrevented || !root) {
        reorder.pointerdown(event, key);
        return;
      }

      clearDropDirectionHints?.();
      const reorderRoot = root;
      const doc = reorderRoot.ownerDocument;
      let lastX = event.clientX;
      let active = true;

      function clear() {
        if (!active) return;
        active = false;
        doc.removeEventListener('pointermove', onPointerMove, true);
        doc.removeEventListener('pointerup', onPointerEnd, true);
        doc.removeEventListener('pointercancel', onPointerEnd, true);
        doc.removeEventListener('keydown', onKeyDown, true);
        reorderRoot
          .querySelectorAll<HTMLElement>('[data-task-list-reorder-item]')
          .forEach((item) => item.removeAttribute('data-drop-direction'));
        if (clearDropDirectionHints === clear) clearDropDirectionHints = undefined;
      }

      function deferClear() {
        doc.defaultView?.setTimeout(clear, 0);
      }

      function onPointerMove(moveEvent: PointerEvent) {
        if (!active || moveEvent.pointerId !== event.pointerId) return;
        const deltaX = moveEvent.clientX - lastX;
        lastX = moveEvent.clientX;
        if (Math.abs(deltaX) < 1) return;

        const direction = deltaX > 0 ? 'right' : 'left';
        reorderRoot
          .querySelectorAll<HTMLElement>('[data-task-list-reorder-item]')
          .forEach((item) => {
            if (item.dataset.reorderKey === key) {
              item.removeAttribute('data-drop-direction');
            } else {
              item.dataset.dropDirection = direction;
            }
          });
      }

      function onPointerEnd(endEvent: PointerEvent) {
        if (endEvent.pointerId === event.pointerId) deferClear();
      }

      function onKeyDown(keyEvent: KeyboardEvent) {
        if (keyEvent.key === 'Escape') deferClear();
      }

      clearDropDirectionHints = clear;
      doc.addEventListener('pointermove', onPointerMove, true);
      doc.addEventListener('pointerup', onPointerEnd, true);
      doc.addEventListener('pointercancel', onPointerEnd, true);
      doc.addEventListener('keydown', onKeyDown, true);
      reorder.pointerdown(event, key);
    }

    return { reorder, pointerdown };
  },
  slots: (slot) => ({
    root: slot<{}, { order: string[] }>({
      state: (state, part) => ({ order: part.api.reorder.order(state) }),
      attrs: () => ({
        'aria-label': 'Shared task lists',
        'aria-describedby': 'task-list-reorder-help',
        'data-task-list-reorder-root': '',
      }),
    }),
    item: slot<{ value: string; canReorder: boolean }>({
      props: { value: 'string', canReorder: 'boolean' },
      attrs: (state, part) => ({
        'data-grabbed': part.api.reorder.dragging(state, part.key) ? '' : undefined,
        'data-moving': part.api.reorder.moving(state, part.key) ? '' : undefined,
        'data-task-list-reorder-item': '',
        'data-reorder-key': part.key,
      }),
      bind: (el, part) => part.api.reorder.bind(el, part),
    }),
    handle: slot<{ value: string; disabled?: boolean }>({
      props: {
        value: { kind: 'string', from: 'item', required: true },
        disabled: 'boolean',
      },
      attrs: (state, part) => ({
        type: 'button',
        disabled: part.props.disabled ? '' : undefined,
        'data-grabbed': part.api.reorder.dragging(state, part.key) ? '' : undefined,
      }),
      on: {
        pointerdown: (event, { api, key }) => api.pointerdown(event, key),
        keydown: (event, { api, key }) => api.reorder.keydown(event, key),
      },
    }),
  }),
  agent: { actions: ['move'] },
});

const {
  Root: TaskListReorderRoot,
  Item: TaskListReorderItem,
  Handle: TaskListReorderHandle,
} = createParts(taskListReorder, { root: 'ol', item: 'li', handle: 'button' });

export { TaskListReorderHandle, TaskListReorderItem, TaskListReorderRoot };
