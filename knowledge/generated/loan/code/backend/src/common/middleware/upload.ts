/**
 * Implements: TC-13, LON-F02, LON-F05, SEC-06
 * Single-file multipart upload (multer):
 *  - document files are written to UPLOAD_DIR under a random name (never the user-supplied name)
 *  - size limit -> FILE_TOO_LARGE (413); extension + declared MIME type -> UNSUPPORTED_FILE_TYPE (415)
 *  - lead files are kept in memory (CSV, parsed and discarded)
 * Content signature ("magic number") is verified afterwards by the documents service.
 */
import { mkdirSync } from 'node:fs';
import type { RequestHandler } from 'express';
import multer from 'multer';
import { Errors } from '../errors';
import { DOCUMENT_FILE_TYPES, extensionOf, isAllowedDeclaredType } from '../fileTypes';
import type { Generators } from '../types';

export interface UploadOptions {
  uploadDir: string;
  /** Returns the current maximum size in bytes (read from the MAX_UPLOAD_MB parameter on every call). */
  maxBytes: () => number;
  generators: Generators;
}

function finish(uploader: RequestHandler, fieldName: string, maxBytes: number): RequestHandler {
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
          next(Errors.fileTooLarge(maxBytes));
          return;
        }
        next(Errors.validation('Invalid upload', [{ field: err.field ?? fieldName, issue: err.message }]));
        return;
      }
      next(err);
    });
  };
}

/** Document upload to disk (documents and EDD documents). */
export function documentUpload(options: UploadOptions): RequestHandler {
  mkdirSync(options.uploadDir, { recursive: true });
  return (req, res, next) => {
    const maxBytes = options.maxBytes();
    const uploader = multer({
      storage: multer.diskStorage({
        destination: options.uploadDir,
        filename: (_r, file, cb) => cb(null, `${options.generators.uuid()}.${extensionOf(file.originalname)}`),
      }),
      limits: { fileSize: maxBytes, files: 1, fields: 5 },
      fileFilter: (_r, file, cb) => {
        if (isAllowedDeclaredType(file.originalname, file.mimetype)) cb(null, true);
        else cb(Errors.unsupportedFileType(DOCUMENT_FILE_TYPES));
      },
    }).single('file');
    finish(uploader, 'file', maxBytes)(req, res, next);
  };
}

export const LEAD_FILE_MAX_BYTES = 2 * 1024 * 1024;

/** Lead CSV upload kept in memory (BRL-05: max 2 MB). */
export function leadFileUpload(): RequestHandler {
  const uploader = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: LEAD_FILE_MAX_BYTES, files: 1, fields: 2 },
    fileFilter: (_r, file, cb) => {
      if (extensionOf(file.originalname) === 'csv') cb(null, true);
      else cb(Errors.unsupportedFileType(['csv']));
    },
  }).single('file');
  return finish(uploader, 'file', LEAD_FILE_MAX_BYTES);
}
