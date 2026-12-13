import { create } from 'zustand';

interface DialogState {
  message: string | null;
  confirmLabel: string;
  cancelLabel: string;
  resolve: ((ok: boolean) => void) | null;
  ask: (message: string, opts?: { confirmLabel?: string; cancelLabel?: string }) => Promise<boolean>;
  respond: (ok: boolean) => void;
}

// Promise-based confirm dialog, usable from anywhere: await useDialog.getState().ask('...')
export const useDialog = create<DialogState>((set, get) => ({
  message: null,
  confirmLabel: 'Leave',
  cancelLabel: 'Stay',
  resolve: null,
  ask: (message, opts = {}) => new Promise<boolean>((resolve) => {
    set({
      message,
      confirmLabel: opts.confirmLabel || 'Leave',
      cancelLabel: opts.cancelLabel || 'Stay',
      resolve,
    });
  }),
  respond: (ok) => {
    const resolver = get().resolve;
    set({ message: null, resolve: null });
    resolver?.(ok);
  },
}));
