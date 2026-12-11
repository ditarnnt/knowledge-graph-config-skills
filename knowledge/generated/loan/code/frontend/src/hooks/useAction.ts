/**
 * Implements: TC-01
 * Runs a user action (API call) with a busy flag, a success toast and an error toast.
 * Returns true when the action succeeded so the caller can reload or reset a form.
 */
import { useCallback, useState } from 'react';
import { useToast } from '../components/Toast';

export function useAction() {
  const { notify, notifyError } = useToast();
  const [busy, setBusy] = useState(false);

  const run = useCallback(
    async (action: () => Promise<unknown>, successMessage?: string): Promise<boolean> => {
      setBusy(true);
      try {
        await action();
        if (successMessage) notify('success', successMessage);
        return true;
      } catch (err) {
        notifyError(err);
        return false;
      } finally {
        setBusy(false);
      }
    },
    [notify, notifyError],
  );

  return { run, busy };
}
