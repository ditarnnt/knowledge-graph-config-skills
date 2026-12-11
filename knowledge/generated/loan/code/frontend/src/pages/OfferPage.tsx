/** Implements: TC-05, SC-10, LON-F22, LON-F27, API-39, API-40, BRL-51, BRL-53 */
import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { ApiError } from '../api/client';
import { Alert, ErrorAlert } from '../components/Alert';
import { Details } from '../components/Details';
import { useAction } from '../hooks/useAction';
import { useAsync } from '../hooks/useAsync';
import { offerApi } from '../features/letters/api';
import { formatDate, formatIdr } from '../utils/format';

/** Public page (no layout, no sign-in): the applicant answers the offer through the one-time link. */
export function OfferPage() {
  const { token = '' } = useParams();
  const offer = useAsync(() => offerApi.summary(token), [token]);
  const { run, busy } = useAction();
  const [answered, setAnswered] = useState<'ACCEPT' | 'DECLINE'>();
  const [reason, setReason] = useState('');

  async function answer(value: 'ACCEPT' | 'DECLINE') {
    if (await run(() => offerApi.answer(token, value, reason.trim() || undefined))) setAnswered(value);
  }

  const invalid = offer.error instanceof ApiError && offer.error.code === 'LINK_INVALID';
  const o = offer.data?.data;

  return (
    <div className="offer">
      <div className="card offer__panel">
        <h1>Your Fleksi Aktif offer</h1>
        {offer.loading && <p className="muted">Loading...</p>}
        {invalid && <Alert kind="warning">This link is no longer valid. It may have expired or already been used. Please contact your sales officer.</Alert>}
        {!invalid && <ErrorAlert error={offer.error} />}
        {answered === 'ACCEPT' && <Alert kind="success">Thank you. We received your acceptance. The credit agreement is being prepared.</Alert>}
        {answered === 'DECLINE' && <Alert kind="info">We received your decision to decline the offer.</Alert>}
        {o && !answered && (
          <>
            <p>Dear {o.applicantName}, we are pleased to offer you the following loan.</p>
            <p className="big-number">{formatIdr(o.amount)}</p>
            <Details
              items={[
                ['Application', o.applicationNo],
                ['Tenor', `${o.tenorMonths} months`],
                ['Annual interest rate', `${o.annualRate}%`],
                ['Monthly instalment', formatIdr(o.instalment)],
                ['Valid until', formatDate(o.validUntil)],
              ]}
            />
            <div className="field">
              <label htmlFor="decline-reason" className="field__label">Reason (optional, only if you decline)</label>
              <textarea id="decline-reason" className="input" rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
            </div>
            <div className="button-row">
              <button type="button" className="btn btn--primary" disabled={busy} onClick={() => answer('ACCEPT')}>Accept offer</button>
              <button type="button" className="btn btn--ghost" disabled={busy} onClick={() => answer('DECLINE')}>Decline offer</button>
            </div>
          </>
        )}
        <p className="muted">Demonstration only - no real loan is created.</p>
      </div>
    </div>
  );
}
