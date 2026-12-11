'use client';

import { create } from 'zustand';
import { applyTap, mergeSaved, pendingRecords, type ObservationRecord, type ObservationValues } from './buffer';
import type { ObservationValue } from './schemas';

export type SyncStatus = 'idle' | 'saving' | 'saved' | 'error';

type ObservationStore = {
  synced: ObservationValues;
  pending: ObservationValues;
  sample: string[];
  source: 'online' | 'paper';
  status: SyncStatus;
  load: (synced: ObservationValues, sample: string[]) => void;
  tap: (record: ObservationRecord) => void;
  setSample: (studentIds: string[]) => void;
  toggleSampleStudent: (studentId: string) => void;
  setSource: (source: 'online' | 'paper') => void;
  beginSave: () => void;
  markSaved: (saved: ObservationRecord[]) => void;
  markError: () => void;
  pendingList: () => ObservationRecord[];
};

export const useObservationStore = create<ObservationStore>((set, get) => ({
  synced: {},
  pending: {},
  sample: [],
  source: 'online',
  status: 'idle',
  load: (synced, sample) => set({ synced, pending: {}, sample, status: 'idle' }),
  tap: (record) => set((state) => ({ pending: applyTap(state.pending, record), status: state.status === 'error' ? 'idle' : state.status })),
  setSample: (studentIds) => set({ sample: [...new Set(studentIds)] }),
  toggleSampleStudent: (studentId) => set((state) => ({
    sample: state.sample.includes(studentId) ? state.sample.filter((id) => id !== studentId) : [...state.sample, studentId],
  })),
  setSource: (source) => set({ source }),
  beginSave: () => set({ status: 'saving' }),
  markSaved: (saved) => set((state) => {
    const merged = mergeSaved(state.synced, state.pending, saved);
    return { ...merged, status: pendingRecords(merged.synced, merged.pending).length ? 'idle' : 'saved' };
  }),
  markError: () => set({ status: 'error' }),
  pendingList: () => pendingRecords(get().synced, get().pending),
}));

export type { ObservationValue };
