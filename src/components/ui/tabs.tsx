'use client';

import { useState, type ReactNode } from 'react';

export type TabDef = { id: string; label: string; panel: ReactNode };

export function Tabs({ tabs, ariaLabel }: { tabs: TabDef[]; ariaLabel: string }) {
  const [activeId, setActiveId] = useState(tabs[0]?.id ?? '');
  const active = tabs.find((tab) => tab.id === activeId) ?? tabs[0];
  if (!active) return null;
  return <div className="space-y-4">
    <div role="tablist" aria-label={ariaLabel} className="flex flex-wrap gap-2">
      {tabs.map((tab) => {
        const selected = tab.id === active.id;
        return <button
          key={tab.id}
          type="button"
          role="tab"
          id={`tab-${tab.id}`}
          aria-selected={selected}
          aria-controls={`panel-${tab.id}`}
          onClick={() => setActiveId(tab.id)}
          className={`flex min-h-12 items-center rounded-xl px-4 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 ${selected ? 'bg-brand-800 text-white' : 'border border-slate-300 bg-surface text-ink hover:bg-slate-50'}`}
        >
          {tab.label}
        </button>;
      })}
    </div>
    <div role="tabpanel" id={`panel-${active.id}`} aria-labelledby={`tab-${active.id}`}>
      {active.panel}
    </div>
  </div>;
}
