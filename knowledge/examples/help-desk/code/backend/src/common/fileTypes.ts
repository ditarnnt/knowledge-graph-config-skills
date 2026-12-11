/**
 * Registry of upload file types the platform knows how to verify.
 * Which of these are actually allowed is decided by configuration (ALLOWED_UPLOAD_TYPES).
 *
 * Every type declares the expected MIME type(s) and the "magic number" (leading bytes)
 * so an upload is accepted only when extension, declared MIME type AND content agree.
 */
export const SUPPORTED_FILE_TYPES = ['pdf', 'png', 'jpg', 'jpeg'] as const;
export type SupportedFileType = (typeof SUPPORTED_FILE_TYPES)[number];

interface FileTypeSpec {
  mimeTypes: readonly string[];
  /** Leading bytes the file content must start with. */
  signature: readonly number[];
}

export const FILE_TYPE_SPECS: Readonly<Record<SupportedFileType, FileTypeSpec>> = {
  pdf: { mimeTypes: ['application/pdf'], signature: [0x25, 0x50, 0x44, 0x46] }, // %PDF
  png: { mimeTypes: ['image/png'], signature: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  jpg: { mimeTypes: ['image/jpeg'], signature: [0xff, 0xd8, 0xff] },
  jpeg: { mimeTypes: ['image/jpeg'], signature: [0xff, 0xd8, 0xff] },
};

/** Returns the lower-case extension without the dot ("Report.PDF" -> "pdf"). */
export function extensionOf(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  return dot >= 0 ? fileName.slice(dot + 1).toLowerCase() : '';
}

export function isSupportedFileType(ext: string): ext is SupportedFileType {
  return (SUPPORTED_FILE_TYPES as readonly string[]).includes(ext);
}

/** True when the extension is allowed AND the declared MIME type matches that extension. */
export function isAllowedDeclaredType(
  fileName: string,
  mimeType: string,
  allowed: readonly SupportedFileType[],
): boolean {
  const ext = extensionOf(fileName);
  if (!isSupportedFileType(ext) || !allowed.includes(ext)) return false;
  return FILE_TYPE_SPECS[ext].mimeTypes.includes(mimeType.toLowerCase());
}

/** True when the first bytes of the content match the signature for the file extension. */
export function matchesSignature(fileName: string, head: Uint8Array): boolean {
  const ext = extensionOf(fileName);
  if (!isSupportedFileType(ext)) return false;
  const { signature } = FILE_TYPE_SPECS[ext];
  if (head.length < signature.length) return false;
  return signature.every((byte, i) => head[i] === byte);
}
