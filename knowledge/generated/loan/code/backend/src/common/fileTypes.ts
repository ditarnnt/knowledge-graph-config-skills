/**
 * Implements: TC-13, LON-F05, BRL-17
 * Upload file types the platform verifies. An upload is accepted only when the extension, the
 * declared MIME type AND the content signature ("magic number") agree (SEC-06).
 */
export const DOCUMENT_FILE_TYPES = ['pdf', 'png', 'jpg', 'jpeg'] as const;
export type DocumentFileType = (typeof DOCUMENT_FILE_TYPES)[number];

interface FileTypeSpec {
  mimeTypes: readonly string[];
  signature: readonly number[];
}

export const FILE_TYPE_SPECS: Readonly<Record<DocumentFileType, FileTypeSpec>> = {
  pdf: { mimeTypes: ['application/pdf'], signature: [0x25, 0x50, 0x44, 0x46] },
  png: { mimeTypes: ['image/png'], signature: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  jpg: { mimeTypes: ['image/jpeg'], signature: [0xff, 0xd8, 0xff] },
  jpeg: { mimeTypes: ['image/jpeg'], signature: [0xff, 0xd8, 0xff] },
};

/** Lower-case extension without the dot ("Report.PDF" -> "pdf"). */
export function extensionOf(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  return dot >= 0 ? fileName.slice(dot + 1).toLowerCase() : '';
}

export function isDocumentFileType(ext: string): ext is DocumentFileType {
  return (DOCUMENT_FILE_TYPES as readonly string[]).includes(ext);
}

/** True when the extension is allowed AND the declared MIME type matches that extension. */
export function isAllowedDeclaredType(fileName: string, mimeType: string): boolean {
  const ext = extensionOf(fileName);
  if (!isDocumentFileType(ext)) return false;
  return FILE_TYPE_SPECS[ext].mimeTypes.includes(mimeType.toLowerCase());
}

/** True when the first bytes of the content match the signature for the file extension. */
export function matchesSignature(fileName: string, head: Uint8Array): boolean {
  const ext = extensionOf(fileName);
  if (!isDocumentFileType(ext)) return false;
  const { signature } = FILE_TYPE_SPECS[ext];
  if (head.length < signature.length) return false;
  return signature.every((byte, i) => head[i] === byte);
}
