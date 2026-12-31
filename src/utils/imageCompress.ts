import { MAX_PHOTO_CLIENT_FILE_BYTES, isAllowedPhotoMimeType } from './photoToPlace';

export interface CompressedPhoto {
  mimeType: 'image/jpeg';
  base64Data: string;
  previewDataUrl: string;
  sizeBytes: number;
  width: number;
  height: number;
}

export async function compressImageFileForUpload(
  file: File,
  maxDimension = 1024,
  quality = 0.78,
): Promise<CompressedPhoto> {
  if (!file || !file.type) {
    throw new Error('Please select a valid image file (JPEG, PNG, or WebP).');
  }
  if (!isAllowedPhotoMimeType(file.type)) {
    throw new Error('Unsupported file format. Please upload a JPEG, PNG, or WebP photo.');
  }
  if (file.size > MAX_PHOTO_CLIENT_FILE_BYTES) {
    throw new Error('Photo is too large (over 12 MB). Please choose a smaller image.');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Could not read the selected image file.'));
    };
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('This image could not be decoded. Please try another photo.'));
    image.src = dataUrl;
  });

  const scale = Math.min(1, maxDimension / Math.max(img.width || 1, img.height || 1));
  const width = Math.max(1, Math.round((img.width || 1) * scale));
  const height = Math.max(1, Math.round((img.height || 1) * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Image compression is unavailable in this browser.');
  }
  ctx.drawImage(img, 0, 0, width, height);

  const previewDataUrl = canvas.toDataURL('image/jpeg', quality);
  const commaIdx = previewDataUrl.indexOf(',');
  const base64Data = commaIdx >= 0 ? previewDataUrl.slice(commaIdx + 1) : previewDataUrl;
  const padding = base64Data.endsWith('==') ? 2 : base64Data.endsWith('=') ? 1 : 0;
  const sizeBytes = Math.max(0, Math.floor((base64Data.length * 3) / 4) - padding);

  return {
    mimeType: 'image/jpeg',
    base64Data,
    previewDataUrl,
    sizeBytes,
    width,
    height,
  };
}
