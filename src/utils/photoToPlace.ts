export const ALLOWED_PHOTO_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export type AllowedPhotoMimeType = (typeof ALLOWED_PHOTO_MIME_TYPES)[number];

export const MAX_PHOTO_DECODED_BYTES = 2.5 * 1024 * 1024; // 2.5 MB
export const MAX_PHOTO_CLIENT_FILE_BYTES = 12 * 1024 * 1024; // 12 MB raw before compression
export const LOW_CONFIDENCE_THRESHOLD = 50;

export function isAllowedPhotoMimeType(mime: unknown): mime is AllowedPhotoMimeType {
  if (typeof mime !== 'string') return false;
  const clean = mime.trim().toLowerCase();
  return (ALLOWED_PHOTO_MIME_TYPES as readonly string[]).includes(clean);
}

export function estimateBase64Bytes(base64Data: string): number {
  const clean = base64Data.replace(/\s+/g, '');
  if (!clean) return 0;
  const padding = clean.endsWith('==') ? 2 : clean.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((clean.length * 3) / 4) - padding);
}

export function validatePhotoBase64Input(
  mimeType: unknown,
  base64Data: unknown,
): { ok: true; mimeType: AllowedPhotoMimeType; base64Data: string; bytes: number } | { ok: false; error: string } {
  if (!isAllowedPhotoMimeType(mimeType)) {
    return {
      ok: false,
      error: 'Unsupported image format. Please upload a JPEG, PNG, or WebP photo.',
    };
  }

  if (typeof base64Data !== 'string' || !base64Data.trim()) {
    return {
      ok: false,
      error: 'No image data received. Please select or take a photo and try again.',
    };
  }

  const stripped = base64Data.trim().replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
  if (!/^[A-Za-z0-9+/=\r\n]+$/.test(stripped)) {
    return {
      ok: false,
      error: 'The uploaded image data appears corrupted. Please try a different photo.',
    };
  }

  const bytes = estimateBase64Bytes(stripped);
  if (bytes === 0) {
    return { ok: false, error: 'The image file is empty. Please choose another photo.' };
  }
  if (bytes > MAX_PHOTO_DECODED_BYTES) {
    return {
      ok: false,
      error: 'This photo is too large even after compression (max 2.5 MB). Please try a smaller photo.',
    };
  }

  return {
    ok: true,
    mimeType: mimeType.trim().toLowerCase() as AllowedPhotoMimeType,
    base64Data: stripped,
    bytes,
  };
}

export function shouldAskForClearerPhoto(placeName: string, confidence: number): boolean {
  const cleanName = (placeName || '').trim().toLowerCase();
  if (!cleanName || cleanName === 'unknown' || cleanName === 'unrecognized') {
    return true;
  }
  if (!Number.isFinite(confidence) || confidence < LOW_CONFIDENCE_THRESHOLD) {
    return true;
  }
  return false;
}

export function clampConfidence(raw: unknown): number {
  const num = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(num)) return 0;
  // Normalize 0..1 floats if returned that way
  const scaled = num > 0 && num <= 1 ? Math.round(num * 100) : Math.round(num);
  return Math.max(0, Math.min(100, scaled));
}
