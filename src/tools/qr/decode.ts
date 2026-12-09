import jsQR from 'jsqr';
import { err, ok, type Result } from '../../lib/result';

/** 从 RGBA 像素里识别二维码，纯函数，方便单测。 */
export function decodeQrPixels(
  data: Uint8ClampedArray,
  width: number,
  height: number,
): Result<string, string> {
  if (width <= 0 || height <= 0 || data.length < width * height * 4) {
    return err('图片数据无效');
  }
  try {
    const found = jsQR(data, width, height, { inversionAttempts: 'attemptBoth' });
    if (!found || !found.data) return err('没有识别到二维码');
    return ok(found.data);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return err(`识别失败：${msg}`);
  }
}

/** 浏览器里把图片文件画到 canvas 再交给识别器；大图会先等比缩小。 */
export async function decodeQrImageFile(file: File): Promise<Result<string, string>> {
  if (!file.type.startsWith('image/')) return err('请选择图片文件');
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return err('无法读取这张图片');
  }

  const MAX_EDGE = 1600;
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    bitmap.close();
    return err('当前环境不支持读取图片');
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const image = ctx.getImageData(0, 0, width, height);
  return decodeQrPixels(image.data, width, height);
}
