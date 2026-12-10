import { createId, normalizeUnit } from '../data/defaults';
import { ParsedImportItem } from '../types/inventory';

interface ServerScanItem {
  name: string;
  unit: string;
  zone?: string;
}

async function compressImageToBase64(file: File): Promise<{ base64: string; mimeType: string }> {
  // Resize large mobile camera photos to max 1600px on longest edge for fast, crisp OCR
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Не удалось прочитать выбранное изображение.'));
    reader.onload = () => {
      const dataUrl = reader.result;
      if (typeof dataUrl !== 'string') {
        reject(new Error('Некорректный формат файла изображения.'));
        return;
      }

      const img = new Image();
      img.onerror = () => {
        // Fallback: send raw base64 if browser cannot decode via Image (e.g. HEIC)
        const commaIdx = dataUrl.indexOf(',');
        const rawBase64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
        resolve({ base64: rawBase64, mimeType: file.type || 'image/jpeg' });
      };
      img.onload = () => {
        const maxDim = 1600;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          const commaIdx = dataUrl.indexOf(',');
          resolve({
            base64: commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl,
            mimeType: file.type || 'image/jpeg',
          });
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressedUrl = canvas.toDataURL('image/jpeg', 0.86);
        const base64 = compressedUrl.split(',')[1] ?? '';
        resolve({ base64, mimeType: 'image/jpeg' });
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export async function scanInventoryImageWithAI(
  file: File,
  knownZones: string[]
): Promise<ParsedImportItem[]> {
  const { base64, mimeType } = await compressImageToBase64(file);

  const response = await fetch('/api/ai/scan', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      imageBase64: base64,
      mimeType,
      knownZones,
    }),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      typeof payload?.error === 'string'
        ? payload.error
        : `Ошибка сервера распознавания (${response.status}).`
    );
  }

  const rawItems: ServerScanItem[] = Array.isArray(payload?.items) ? payload.items : [];
  return rawItems
    .filter((item) => item && typeof item.name === 'string' && item.name.trim().length > 0)
    .map((item) => ({
      tempId: createId('ai'),
      name: item.name.trim(),
      unit: normalizeUnit(item.unit),
      zoneName: typeof item.zone === 'string' && item.zone.trim() ? item.zone.trim() : undefined,
      selected: true,
    }));
}
