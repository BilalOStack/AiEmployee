/**
 * Firebase Storage I/O for employee documents. The Firestore metadata doc
 * (document.repository.ts) stores the returned { storagePath, downloadUrl }.
 */
import { nanoid } from 'nanoid';
import { storage } from '../../config/firebase.js';
import { ExternalServiceError } from '../../lib/errors.js';
import { logger } from '../../lib/logger.js';

/** The subset of a multer memory-storage file this service needs. */
export interface UploadedFile {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
  size: number;
}

export interface StoredFile {
  storagePath: string;
  downloadUrl: string;
}

/** Effectively permanent for an HR document link. */
const SIGNED_URL_EXPIRES = '2050-01-01';

/** Keep letters/digits/dot/dash/underscore; keep the tail so the extension survives. */
function safeFileName(original: string): string {
  const cleaned = original.trim().replace(/[^\w.-]+/g, '_');
  return cleaned.slice(-120) || 'file';
}

export async function uploadEmployeeDocument(
  employeeId: string,
  file: UploadedFile,
  meta: Record<string, string> = {},
): Promise<StoredFile> {
  const storagePath = `employees/${employeeId}/documents/${nanoid(12)}_${safeFileName(file.originalname)}`;
  const blob = storage.bucket().file(storagePath);

  try {
    await blob.save(file.buffer, {
      resumable: false,
      contentType: file.mimetype,
      metadata: { contentType: file.mimetype, metadata: meta },
    });
    const [downloadUrl] = await blob.getSignedUrl({ action: 'read', expires: SIGNED_URL_EXPIRES });
    if (!downloadUrl) throw new Error('Storage returned no signed URL');
    return { storagePath, downloadUrl };
  } catch (err) {
    logger.error('Employee document upload failed', {
      employeeId,
      storagePath,
      error: err instanceof Error ? err.message : String(err),
    });
    throw new ExternalServiceError('Firebase Storage', 'Failed to store the uploaded document');
  }
}

/** Best-effort delete — tolerant of files that are already gone. */
export async function deleteFile(storagePath: string): Promise<void> {
  try {
    await storage.bucket().file(storagePath).delete({ ignoreNotFound: true });
  } catch (err) {
    // Orphaned blobs are preferable to a failed business operation.
    logger.warn('Storage file delete failed', {
      storagePath,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}
