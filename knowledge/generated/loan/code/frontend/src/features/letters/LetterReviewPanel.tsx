/** Implements: TC-04, SC-09, API-38, LON-F23, LON-F24, BRL-49, BRL-50 */
import type { Letter } from '../../api/types';
import { ReasonForm } from '../../components/ReasonForm';
import { useAuth } from '../../auth/AuthContext';
import { useAction } from '../../hooks/useAction';
import { humanize } from '../../utils/format';
import { lettersApi } from './api';

interface LetterReviewPanelProps {
  letter: Letter;
  onDone: () => void;
}

export function LetterReviewPanel({ letter, onDone }: LetterReviewPanelProps) {
  const { run, busy } = useAction();
  const { hasRole } = useAuth();
  if (letter.status !== 'IN_REVIEW' || !letter.nextStep) return null;
  // The server enforces the step and the four-eyes rule; the UI only offers the buttons to the role of the next step.
  const mine = letter.nextStep === 'OFFICER' ? hasRole('LETTER_OFFICER') : hasRole('LETTER_TEAM_LEADER');
  if (!mine) return <p className="muted">Waiting for the {humanize(letter.nextStep)} review.</p>;

  const review = async (decision: 'APPROVE' | 'RETURN', remarks: string) => {
    const ok = await run(() => lettersApi.review(letter.id, decision, remarks), decision === 'APPROVE' ? 'Letter approved' : 'Letter returned');
    if (ok) onDone();
    return ok;
  };

  return (
    <div className="stack">
      <p className="muted">Next review step: {humanize(letter.nextStep)}.</p>
      <div>
        <button type="button" className="btn btn--primary" disabled={busy} onClick={() => review('APPROVE', '')}>Approve letter</button>
      </div>
      <ReasonForm id={`return-${letter.id}`} label="Remarks" submitLabel="Return letter" danger busy={busy} onSubmit={(r) => review('RETURN', r)} />
    </div>
  );
}
