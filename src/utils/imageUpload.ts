const ALLOWED_RASTER_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const MAX_RAW_FILE_BYTES = 12 * 1024 * 1024;
const MAX_ENCODED_LENGTH = 280000;

export interface CompressedImageResult {
  dataUrl: string;
  width: number;
  height: number;
  approxKb: number;
}

/**
 * Validates and compresses a user-selected raster image into a bounded WebP/JPEG data URL
 * suitable for long-term persistence in Firebase Firestore (well below the 1 MiB document cap).
 */
export async function compressImageFileToDataUrl(
  file: File,
  maxDimension = 960,
): Promise<CompressedImageResult> {
  if (!ALLOWED_RASTER_TYPES.has(file.type)) {
    throw new Error('仅支持 JPG、PNG、WebP 或 GIF 格式的本地图片文件。');
  }
  if (file.size > MAX_RAW_FILE_BYTES) {
    throw new Error('所选图片超过 12 MB，请选择更小的图片文件。');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('无法读取该图片文件，请确认文件未损坏。'));
      el.src = objectUrl;
    });

    const scale = Math.min(1, maxDimension / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    let targetW = Math.max(1, Math.round(img.naturalWidth * scale));
    let targetH = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('浏览器不支持画布压缩处理。');
    }

    const mimeCandidates = ['image/webp', 'image/jpeg'] as const;
    const qualities = [0.82, 0.72, 0.62, 0.5];

    for (let pass = 0; pass < 2; pass++) {
      canvas.width = targetW;
      canvas.height = targetH;
      ctx.clearRect(0, 0, targetW, targetH);
      ctx.drawImage(img, 0, 0, targetW, targetH);

      for (const mime of mimeCandidates) {
        for (const q of qualities) {
          const dataUrl = canvas.toDataURL(mime, q);
          if (dataUrl.startsWith(`data:${mime};base64,`) && dataUrl.length <= MAX_ENCODED_LENGTH) {
            return {
              dataUrl,
              width: targetW,
              height: targetH,
              approxKb: Math.max(1, Math.round((dataUrl.length * 3) / 4 / 1024)),
            };
          }
        }
      }

      // Second pass reduces dimensions further if image had very high entropy
      targetW = Math.max(1, Math.round(targetW * 0.65));
      targetH = Math.max(1, Math.round(targetH * 0.65));
    }

    throw new Error('图片压缩后仍超出归档体积上限，请尝试裁剪或选择分辨率更低的图片。');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
