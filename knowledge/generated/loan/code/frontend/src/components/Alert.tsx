/** Implements: TC-01 */
import type { ReactNode } from 'react';
import { ApiError } from '../api/client';

export function Alert({ kind = 'info', children }: { kind?: 'info' | 'error' | 'success' | 'warning'; children: ReactNode }) {
  return (
    <div className={`alert alert--${kind}`} role={kind === 'error' ? 'alert' : 'status'}>
      {children}
    </div>
  );
}

/** Renders an ApiError: message, field details and the request id for support. */
export function ErrorAlert({ error }: { error: unknown }) {
  if (!error) return null;
  const apiError = error instanceof ApiError ? error : null;
  return (
    <Alert kind="error">
      <strong>{apiError?.message ?? (error instanceof Error ? error.message : 'Something went wrong')}</strong>
      {apiError && apiError.details.length > 0 && (
        <ul className="alert__details">
          {apiError.details.map((d) => (
            <li key={`${d.field}-${d.issue}`}>
              <code>{d.field}</code>: {d.issue}
            </li>
          ))}
        </ul>
      )}
      {apiError?.requestId && <small className="alert__ref">Reference: {apiError.requestId}</small>}
    </Alert>
  );
}
