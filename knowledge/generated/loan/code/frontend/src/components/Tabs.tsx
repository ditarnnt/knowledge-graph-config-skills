/** Implements: TC-03, LON-F37 */
import type { ReactNode } from 'react';

export interface TabDef {
  key: string;
  label: string;
  content: ReactNode;
}

export function Tabs({ tabs, active, onChange }: { tabs: TabDef[]; active: string; onChange: (key: string) => void }) {
  const current = tabs.find((t) => t.key === active) ?? tabs[0];
  return (
    <div className="card card--flush">
      <div className="tabs" role="tablist">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={t.key === current.key}
            className={`tabs__tab${t.key === current.key ? ' tabs__tab--active' : ''}`}
            onClick={() => onChange(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="tabs__panel" role="tabpanel">
        {current.content}
      </div>
    </div>
  );
}
