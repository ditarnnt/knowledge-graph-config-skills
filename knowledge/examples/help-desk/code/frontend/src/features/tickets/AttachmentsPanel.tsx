import { useRef, useState } from 'react';
import { saveBlob } from '../../api/client';
import type { Attachment } from '../../api/types';
import { ErrorAlert } from '../../components/Alert';
import { useToast } from '../../components/Toast';
import { useAsync } from '../../hooks/useAsync';
import { formatBytes, formatDateTime } from '../../utils/format';
import { ticketsApi } from './api';

export function AttachmentsPanel({ ticketId, canUpload, onUploaded }: { ticketId: number; canUpload: boolean; onUploaded?: () => void }) {
  const attachments = useAsync(() => ticketsApi.attachments(ticketId), [ticketId]);
  const { notify, notifyError } = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function upload(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try {
      await ticketsApi.upload(ticketId, file);
      notify('success', `Uploaded ${file.name}`);
      attachments.reload();
      onUploaded?.();
    } catch (err) {
      notifyError(err); // FILE_TOO_LARGE (413) / UNSUPPORTED_FILE_TYPE (415) come back here
    } finally {
      setBusy(false);
      if (fileInput.current) fileInput.current.value = '';
    }
  }

  async function download(a: Attachment) {
    try {
      const { blob, fileName } = await ticketsApi.downloadAttachment(ticketId, a);
      saveBlob(blob, fileName);
    } catch (err) {
      notifyError(err);
    }
  }

  return (
    <div className="stack">
      <ErrorAlert error={attachments.error} />
      {attachments.data?.length === 0 && <p className="muted">No attachments.</p>}
      <ul className="attachments">
        {attachments.data?.map((a) => (
          <li key={a.id} className="attachment">
            <div>
              <div className="cell-title">{a.originalName}</div>
              <div className="cell-sub">
                {formatBytes(a.sizeBytes)} · {a.uploadedByName} · {formatDateTime(a.createdAt)}
              </div>
            </div>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => download(a)}>
              Download
            </button>
          </li>
        ))}
      </ul>
      {canUpload && (
        <div className="upload">
          <label htmlFor="file" className="btn btn--secondary btn--sm">
            {busy ? 'Uploading…' : 'Upload file'}
          </label>
          <input id="file" ref={fileInput} type="file" className="sr-only" accept=".pdf,.png,.jpg,.jpeg" disabled={busy} onChange={(e) => upload(e.target.files?.[0])} />
          <span className="muted">Allowed types and maximum size are configured on the server (default PDF/PNG/JPG, 5 MB).</span>
        </div>
      )}
    </div>
  );
}
