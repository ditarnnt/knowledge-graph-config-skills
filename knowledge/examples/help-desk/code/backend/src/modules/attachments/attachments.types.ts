export interface Attachment {
  id: number;
  ticketId: number;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedBy: number;
  uploadedByName: string;
  createdAt: string;
}

/** Internal record including the on-disk name (never returned by the API). */
export interface AttachmentRecord extends Attachment {
  storedName: string;
}

export interface NewAttachment {
  ticketId: number;
  originalName: string;
  storedName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedBy: number;
  createdAt: string;
}

/** What the HTTP layer hands to the service after multer stored the file. */
export interface UploadedFile {
  originalName: string;
  storedName: string;
  absolutePath: string;
  mimeType: string;
  sizeBytes: number;
}

export interface AttachmentDownload {
  absolutePath: string;
  originalName: string;
  mimeType: string;
}
