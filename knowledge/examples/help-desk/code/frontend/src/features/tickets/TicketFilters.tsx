import { PRIORITIES, TICKET_STATUSES, type Category, type User } from '../../api/types';
import { humanize } from '../../utils/format';

export interface TicketFilterValues {
  q: string;
  status: string;
  priority: string;
  categoryId: string;
  assigneeId: string;
  unassigned: boolean;
  overdue: boolean;
  sort: string;
}

export const SORT_OPTIONS = [
  { value: '-createdAt', label: 'Newest first' },
  { value: 'createdAt', label: 'Oldest first' },
  { value: '-priority', label: 'Highest priority' },
  { value: 'dueAt', label: 'Due soonest' },
  { value: '-updatedAt', label: 'Recently updated' },
];

interface Props {
  values: TicketFilterValues;
  onChange: (values: TicketFilterValues) => void;
  categories?: Category[];
  agents?: User[];
}

/** Search + filter bar for ticket lists. Values are strings so they map 1:1 to URL params. */
export function TicketFilters({ values, onChange, categories = [], agents }: Props) {
  const set = <K extends keyof TicketFilterValues>(key: K, value: TicketFilterValues[K]) => onChange({ ...values, [key]: value });
  return (
    <div className="filters card">
      <input
        className="input filters__search"
        type="search"
        placeholder="Search title, description or ticket no…"
        aria-label="Search"
        value={values.q}
        onChange={(e) => set('q', e.target.value)}
      />
      <select className="input" aria-label="Status" value={values.status} onChange={(e) => set('status', e.target.value)}>
        <option value="">All statuses</option>
        {TICKET_STATUSES.map((s) => (
          <option key={s} value={s}>
            {humanize(s)}
          </option>
        ))}
      </select>
      <select className="input" aria-label="Priority" value={values.priority} onChange={(e) => set('priority', e.target.value)}>
        <option value="">All priorities</option>
        {PRIORITIES.map((p) => (
          <option key={p} value={p}>
            {humanize(p)}
          </option>
        ))}
      </select>
      {categories.length > 0 && (
        <select className="input" aria-label="Category" value={values.categoryId} onChange={(e) => set('categoryId', e.target.value)}>
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      )}
      {agents && (
        <select className="input" aria-label="Assignee" value={values.assigneeId} onChange={(e) => set('assigneeId', e.target.value)}>
          <option value="">Any assignee</option>
          {agents.map((a) => (
            <option key={a.id} value={a.id}>
              {a.fullName}
            </option>
          ))}
        </select>
      )}
      <select className="input" aria-label="Sort" value={values.sort} onChange={(e) => set('sort', e.target.value)}>
        {SORT_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {agents && (
        <label className="checkbox">
          <input type="checkbox" checked={values.unassigned} onChange={(e) => set('unassigned', e.target.checked)} /> Unassigned
        </label>
      )}
      <label className="checkbox">
        <input type="checkbox" checked={values.overdue} onChange={(e) => set('overdue', e.target.checked)} /> Overdue
      </label>
    </div>
  );
}
