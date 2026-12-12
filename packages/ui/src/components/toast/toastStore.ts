import type { ReactNode } from 'react';

export const notificationType = {
  success: 'success',
  error: 'error',
  info: 'info',
  warning: 'warning',
} as const;

export type ToastType = keyof typeof notificationType;

export interface ToastItem {
  id: string;
  type: ToastType;
  message: ReactNode;
  duration: number;
}

export interface ShowToastInput {
  type?: ToastType;
  message: ReactNode;
  duration?: number;
  id?: string;
}

const DEFAULT_DURATION = 3000;

let items: ToastItem[] = [];
const listeners = new Set<() => void>();
const timers = new Map<string, number>();
let counter = 0;

export const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const getSnapshot = () => items;

const emit = () => {
  listeners.forEach((listener) => listener());
};

export const clearTimer = (id: string) => {
  const timer = timers.get(id);
  if (timer !== undefined) {
    window.clearTimeout(timer);
    timers.delete(id);
  }
};

export const dismissToast = (id: string) => {
  items = items.filter((item) => item.id !== id);
  emit();
};

export function showToast({
  type = notificationType.info,
  message,
  duration = DEFAULT_DURATION,
  id,
}: ShowToastInput) {
  const toastId = id ?? `toast-${Date.now()}-${counter}`;
  counter += 1;
  clearTimer(toastId);
  const safeDuration =
    Number.isFinite(duration) && duration > 0 ? duration : DEFAULT_DURATION;
  items = [
    ...items.filter((item) => item.id !== toastId),
    { id: toastId, type, message, duration: safeDuration },
  ];
  emit();
  timers.set(
    toastId,
    window.setTimeout(() => {
      timers.delete(toastId);
      dismissToast(toastId);
    }, safeDuration),
  );
}
