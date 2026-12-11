import { useState, type FormEvent } from 'react';
import { ErrorAlert } from '../../components/Alert';
import { useToast } from '../../components/Toast';
import { useAsync } from '../../hooks/useAsync';
import { ROLE_LABELS } from '../../auth/roles';
import { formatDateTime } from '../../utils/format';
import { ticketsApi } from './api';

export function CommentsPanel({ ticketId, canComment, onAdded }: { ticketId: number; canComment: boolean; onAdded?: () => void }) {
  const comments = useAsync(() => ticketsApi.comments(ticketId), [ticketId]);
  const { notifyError } = useToast();
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    setBusy(true);
    try {
      await ticketsApi.addComment(ticketId, body.trim());
      setBody('');
      comments.reload();
      onAdded?.();
    } catch (err) {
      notifyError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack">
      <ErrorAlert error={comments.error} />
      {comments.data?.length === 0 && <p className="muted">No comments yet.</p>}
      <ol className="comments">
        {comments.data?.map((c) => (
          <li key={c.id} className="comment">
            <div className="comment__meta">
              <strong>{c.authorName}</strong> <span className="tag">{ROLE_LABELS[c.authorRole]}</span>
              <time dateTime={c.createdAt}>{formatDateTime(c.createdAt)}</time>
            </div>
            <p className="comment__body">{c.body}</p>
          </li>
        ))}
      </ol>
      {canComment && (
        <form onSubmit={submit} className="stack">
          <label htmlFor="new-comment" className="sr-only">
            Add a comment
          </label>
          <textarea id="new-comment" className="input" rows={3} maxLength={2000} placeholder="Write a comment…" value={body} onChange={(e) => setBody(e.target.value)} />
          <div>
            <button type="submit" className="btn btn--primary btn--sm" disabled={busy || !body.trim()}>
              Add comment
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
