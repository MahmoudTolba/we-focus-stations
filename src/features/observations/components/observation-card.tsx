'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Badge, Button, Card } from '@/components/ui';
import { flushWithRetry, pendingRecords } from '../buffer';
import { saveObservationValuesAction } from '../actions';
import { useObservationStore } from '../store';
import type { ObservationValue } from '../schemas';
import type { ObservationStudent } from '../types';

type Slot = { id: string; slot_time: string };
const options: { value: ObservationValue; symbol: string; nameKey: 'onTask' | 'offTask' | 'unavailable' }[] = [
  { value: 'on_task', symbol: '✓', nameKey: 'onTask' },
  { value: 'off_task', symbol: '✗', nameKey: 'offTask' },
  { value: 'unavailable', symbol: '—', nameKey: 'unavailable' },
];

function readSample(sessionId: string, students: ObservationStudent[]): string[] {
  try {
    const raw = window.localStorage.getItem(`observation-sample:${sessionId}`);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    const valid = new Set(students.map((student) => student.id));
    return parsed.filter((id): id is string => typeof id === 'string' && valid.has(id));
  } catch {
    return [];
  }
}

export function ObservationCard({ sessionId, slots, students, initialValues }: {
  sessionId: string; slots: Slot[]; students: ObservationStudent[]; initialValues: Record<string, ObservationValue>;
}) {
  const t = useTranslations('observations');
  const synced = useObservationStore((state) => state.synced);
  const pending = useObservationStore((state) => state.pending);
  const sample = useObservationStore((state) => state.sample);
  const source = useObservationStore((state) => state.source);
  const status = useObservationStore((state) => state.status);
  const [activeSlotId, setActiveSlotId] = useState(slots[0]?.id ?? '');
  const [showSampleSetup, setShowSampleSetup] = useState(false);
  const loadedFor = useRef('');
  const sampleReady = useRef(false);
  const flushTimer = useRef<number | null>(null);

  useEffect(() => {
    if (loadedFor.current === sessionId) return;
    loadedFor.current = sessionId;
    useObservationStore.getState().load(initialValues, readSample(sessionId, students));
    sampleReady.current = true;
  }, [initialValues, sessionId, students]);

  useEffect(() => {
    if (!sampleReady.current) return;
    try { window.localStorage.setItem(`observation-sample:${sessionId}`, JSON.stringify(sample)); } catch { /* private mode */ }
  }, [sample, sessionId]);

  async function flush() {
    const store = useObservationStore.getState();
    const records = store.pendingList();
    if (!records.length) return;
    store.beginSave();
    const outcome = await flushWithRetry(async () => {
      const result = await saveObservationValuesAction({ sessionId, source: store.source, records });
      if (!result.ok) throw new Error(result.error);
      return result;
    });
    if (outcome.ok) store.markSaved(records);
    else store.markError();
  }

  function scheduleFlush() {
    if (flushTimer.current != null) window.clearTimeout(flushTimer.current);
    flushTimer.current = window.setTimeout(() => { void flush(); }, 700);
  }

  const pendingCount = pendingRecords(synced, pending).length;
  const visibleStudents = sample.length ? students.filter((student) => sample.includes(student.id)) : students;
  const activeSlot = slots.find((slot) => slot.id === activeSlotId) ?? slots[0];

  return <div className="space-y-4">
    <div className="sticky top-16 z-30 -mx-1 space-y-3 rounded-2xl bg-surface/95 px-1 py-2 backdrop-blur lg:top-0">
    <div className="flex flex-wrap items-center gap-2" role="status" aria-live="polite">
      <span className="font-semibold">{t('syncStatus')}:</span>
      <span>{status === 'saving' ? t('syncSaving') : status === 'error' ? t('syncError') : status === 'saved' ? t('syncSaved') : pendingCount ? t('syncPending', { count: pendingCount }) : t('syncIdle')}</span>
      {pendingCount > 0 && status !== 'saving' && <Button type="button" variant="secondary" onClick={() => { void flush(); }}>{status === 'error' ? t('retry') : t('saveNow')}</Button>}
      <span className="ms-auto flex gap-2" role="group" aria-label={t('sourceLabel')}>
        {(['online', 'paper'] as const).map((value) => (
          <Button key={value} type="button" variant={source === value ? 'primary' : 'secondary'} aria-pressed={source === value} onClick={() => useObservationStore.getState().setSource(value)}>{value === 'online' ? t('sourceOnline') : t('sourcePaper')}</Button>
        ))}
      </span>
    </div>

    {!!slots.length && <div className="flex flex-wrap gap-2" role="group" aria-label={t('slotsLabel')}>
      {slots.map((slot) => (
        <Button key={slot.id} type="button" size="lg" variant={activeSlot?.id === slot.id ? 'primary' : 'secondary'} aria-pressed={activeSlot?.id === slot.id} onClick={() => setActiveSlotId(slot.id)}>
          <span dir="ltr">{slot.slot_time.slice(0, 5)}</span>
        </Button>
      ))}
    </div>}
    {!slots.length && <p>{t('noSlots')}</p>}
    </div>

    <div className="flex flex-wrap items-center gap-2">
      <Button type="button" variant="secondary" aria-expanded={showSampleSetup} onClick={() => setShowSampleSetup((current) => !current)}>{t('sampleToggle')}</Button>
      {sample.length > 0 && <Badge>{t('sampleActive', { count: sample.length })}</Badge>}
      {sample.length > 0 && <Button type="button" variant="ghost" onClick={() => useObservationStore.getState().setSample([])}>{t('sampleClear')}</Button>}
    </div>
    {showSampleSetup && <Card className="space-y-3">
      <p className="text-sm text-muted">{t('sampleHint')}</p>
      <div className="flex flex-wrap gap-2">
        {students.map((student) => {
          const selected = sample.includes(student.id);
          return <Button key={student.id} type="button" variant={selected ? 'primary' : 'secondary'} aria-pressed={selected} onClick={() => useObservationStore.getState().toggleSampleStudent(student.id)}>{selected ? '✓ ' : ''}{student.code} · {student.display_name}</Button>;
        })}
      </div>
    </Card>}

    {!students.length && <p>{t('noStudents')}</p>}
    {activeSlot && <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
      {visibleStudents.map((student) => {
        const key = `${activeSlot.id}:${student.id}`;
        const value = pending[key] ?? synced[key];
        return <div key={student.id} className="grid gap-2 rounded-2xl border border-line bg-surface p-3 shadow-card">
          <span className="text-lg font-semibold">{student.code} · {student.display_name}</span>
          <span className="grid grid-cols-3 gap-2" role="group" aria-label={`${student.code} ${activeSlot.slot_time.slice(0, 5)}`}>
            {options.map((option) => (
              <Button key={option.value} type="button" variant={value === option.value ? 'primary' : 'secondary'} aria-pressed={value === option.value}
                onClick={() => { useObservationStore.getState().tap({ slotId: activeSlot.id, studentId: student.id, value: option.value }); scheduleFlush(); }}>
                <span aria-hidden="true">{option.symbol}</span> {t(option.nameKey)}
              </Button>
            ))}
          </span>
        </div>;
      })}
    </div>}
  </div>;
}
