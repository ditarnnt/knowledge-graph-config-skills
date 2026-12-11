/** Implements: TC-05, SC-12, LON-F28, API-45, BRL-42 */
import { useState, type FormEvent } from 'react';
import { ErrorAlert } from '../components/Alert';
import { Details } from '../components/Details';
import { FormField } from '../components/FormField';
import { PageHeader } from '../components/PageHeader';
import { ApiError } from '../api/client';
import { simulationApi } from '../features/disbursement/api';
import { formatIdr } from '../utils/format';
import type { Simulation } from '../api/types';

export function SimulationPage() {
  const [amount, setAmount] = useState('20000000');
  const [tenor, setTenor] = useState('24');
  const [result, setResult] = useState<Simulation>();
  const [error, setError] = useState<unknown>();
  const fieldErrors = error instanceof ApiError ? error.fieldErrors() : {};

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(undefined);
    try {
      setResult((await simulationApi.run(Number(amount), Number(tenor))).data);
    } catch (err) {
      setResult(undefined);
      setError(err);
    }
  }

  return (
    <>
      <PageHeader title="Credit simulation" subtitle="Estimate the instalment. Nothing is stored." />
      <form className="card form" onSubmit={submit} aria-label="Simulation">
        <div className="form__row">
          <FormField label="Amount (IDR)" htmlFor="sim-amount" error={fieldErrors.amount} required>
            <input id="sim-amount" className="input" type="number" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </FormField>
          <FormField label="Tenor (months)" htmlFor="sim-tenor" error={fieldErrors.tenor} required>
            <input id="sim-tenor" className="input" type="number" value={tenor} onChange={(e) => setTenor(e.target.value)} />
          </FormField>
        </div>
        <div><button type="submit" className="btn btn--primary" disabled={!amount || !tenor}>Calculate</button></div>
      </form>
      {error !== undefined && !(error instanceof ApiError && error.code === 'VALIDATION_ERROR') && <ErrorAlert error={error} />}
      {result && (
        <section className="card" aria-label="Simulation result">
          <p className="big-number">{formatIdr(result.instalment)} <span className="muted">per month</span></p>
          <Details
            items={[
              ['Annual rate', `${result.annualRate}%`],
              ['Total interest', formatIdr(result.totalInterest)],
              ['Total payment', formatIdr(result.totalPayment)],
            ]}
          />
        </section>
      )}
    </>
  );
}
