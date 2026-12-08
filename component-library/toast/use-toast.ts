'use client';

import * as React from 'react';

const TOAST_REMOVE_DELAY = 300;

export type ToastVariant = 'error' | 'success' | 'warning';

export type ToastInput = {
  variant: ToastVariant;
  title?: React.ReactNode;
  description?: React.ReactNode;
  duration?: number;
};

type StoredToast = ToastInput & {
  id: string;
  open: boolean;
};

type Action =
  | { type: 'add'; toast: StoredToast }
  | { type: 'dismiss'; toastId?: string }
  | { type: 'remove'; toastId?: string };

type State = { toasts: StoredToast[] };

const toastTimeouts = new Map<string, ReturnType<typeof setTimeout>>();
const listeners: Array<(state: State) => void> = [];

let count = 0;
let memoryState: State = { toasts: [] };

function genId() {
  count = (count + 1) % Number.MAX_SAFE_INTEGER;
  return count.toString();
}

function addToRemoveQueue(toastId: string) {
  if (toastTimeouts.has(toastId)) {
    return;
  }

  const timeout = setTimeout(() => {
    toastTimeouts.delete(toastId);
    dispatch({ type: 'remove', toastId });
  }, TOAST_REMOVE_DELAY);

  toastTimeouts.set(toastId, timeout);
}

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'add':
      return {
        toasts: [action.toast, ...state.toasts].slice(0, 2),
      };
    case 'dismiss':
      return {
        toasts: state.toasts.map((item) =>
          item.id === action.toastId || action.toastId === undefined
            ? { ...item, open: false }
            : item,
        ),
      };
    case 'remove':
      if (action.toastId === undefined) {
        return { toasts: [] };
      }
      return {
        toasts: state.toasts.filter((item) => item.id !== action.toastId),
      };
  }
}

function dispatch(action: Action) {
  if (action.type === 'dismiss') {
    if (action.toastId) {
      addToRemoveQueue(action.toastId);
    } else {
      memoryState.toasts.forEach((item) => addToRemoveQueue(item.id));
    }
  }

  memoryState = reducer(memoryState, action);
  listeners.forEach((listener) => listener(memoryState));
}

function dismiss(toastId?: string) {
  dispatch({ type: 'dismiss', toastId });
}

function toast(input: ToastInput) {
  const id = genId();
  for (const item of memoryState.toasts) {
    if (item.open) {
      dismiss(item.id);
    }
  }
  dispatch({ type: 'add', toast: { ...input, id, open: true } });
  return { id, dismiss: () => dismiss(id) };
}

function useToast() {
  const [state, setState] = React.useState<State>(memoryState);

  React.useEffect(() => {
    listeners.push(setState);
    return () => {
      const index = listeners.indexOf(setState);
      if (index > -1) {
        listeners.splice(index, 1);
      }
    };
  }, []);

  return { toasts: state.toasts, toast, dismiss };
}

export { dismiss, toast, useToast };
