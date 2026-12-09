import QRCode from 'qrcode';
import { describe, expect, it } from 'vitest';
import { decodeQrPixels } from './decode';

/** 用生成库画一张二维码位图，模拟「图片里有一个二维码」。 */
function renderQr(text: string, scale = 4, margin = 4) {
  const qr = QRCode.create(text, { errorCorrectionLevel: 'M' });
  const size = qr.modules.size;
  const side = (size + margin * 2) * scale;
  const data = new Uint8ClampedArray(side * side * 4).fill(255);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!qr.modules.data[y * size + x]) continue;
      for (let dy = 0; dy < scale; dy++) {
        for (let dx = 0; dx < scale; dx++) {
          const px = (x + margin) * scale + dx;
          const py = (y + margin) * scale + dy;
          const offset = (py * side + px) * 4;
          data[offset] = 0;
          data[offset + 1] = 0;
          data[offset + 2] = 0;
          data[offset + 3] = 255;
        }
      }
    }
  }
  return { data, width: side, height: side };
}

describe('qr decode', () => {
  it('reads a generated qr code', () => {
    const text = 'https://github.com/xuanz54/DevBox';
    const img = renderQr(text);
    const result = decodeQrPixels(img.data, img.width, img.height);
    if (!result.ok) throw new Error(result.error);
    expect(result.value).toBe(text);
  });

  it('reads chinese text', () => {
    const text = '本地优先的开发者工具箱';
    const img = renderQr(text);
    const result = decodeQrPixels(img.data, img.width, img.height);
    if (!result.ok) throw new Error(result.error);
    expect(result.value).toBe(text);
  });

  it('reports a blank image', () => {
    const width = 40;
    const height = 40;
    const blank = new Uint8ClampedArray(width * height * 4).fill(255);
    expect(decodeQrPixels(blank, width, height).ok).toBe(false);
  });

  it('rejects malformed pixel data', () => {
    expect(decodeQrPixels(new Uint8ClampedArray(4), 100, 100).ok).toBe(false);
    expect(decodeQrPixels(new Uint8ClampedArray(0), 0, 0).ok).toBe(false);
  });
});
