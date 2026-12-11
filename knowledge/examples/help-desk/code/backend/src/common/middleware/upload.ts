/**
 * Single-file multipart upload (multer) driven by configuration:
 *  - files are written to UPLOAD_DIR under a random name (never the user-supplied name)
 *  - size limit MAX_UPLOAD_MB  -> FILE_TOO_LARGE (413)
 *  - extension + declared MIME type must be in ALLOWED_UPLOAD_TYPES -> UNSUPPORTED_FILE_TYPE (415)
 * Content signature ("magic number") is verified afterwards by the attachments service.
 */
import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import type { RequestHandler } from 'express';
import multer from 'multer';
import { Errors } from '../errors';
import { extensionOf, isAllowedDeclaredType, type SupportedFileType } from '../fileTypes';

export interface UploadOptions {
  uploadDir: string;
  maxUploadBytes: number;
  allowedUploadTypes: readonly SupportedFileType[];
  fieldName?: string;
}

export function singleFileUpload(options: UploadOptions): RequestHandler {
  mkdirSync(options.uploadDir, { recursive: true });
  const fieldName = options.fieldName ?? 'file';

  const uploader = multer({
    storage: multer.diskStorage({
      destination: options.uploadDir,
      filename: (_req, file, cb) => cb(null, `${randomUUID()}.${extensionOf(file.originalname)}`),
    }),
    limits: { fileSize: options.maxUploadBytes, files: 1, fields: 5 },
    fileFilter: (_req, file, cb) => {
      if (isAllowedDeclaredType(file.originalname, file.mimetype, options.allowedUploadTypes)) {
        cb(null, true);
      } else {
        cb(Errors.unsupportedFileType(options.allowedUploadTypes));
      }
    },
  }).single(fieldName);

  return (req, res, next) => {
    uploader(req, res, (err: unknown) => {
      if (!err) {
        if (!req.file) {
          next(Errors.validation('A file is required', [{ field: fieldName, issue: 'Required' }]));
          return;
        }
        next();
        return;
      }
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          next(Errors.fileTooLarge(options.maxUploadBytes));
          return;
        }
        next(Errors.validation('Invalid upload', [{ field: err.field ?? fieldName, issue: err.message }]));
        return;
      }
      next(err);
    });
  };
}
