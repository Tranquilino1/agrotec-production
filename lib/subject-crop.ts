import sharp from 'sharp';

/**
 * Auto-recorte del sujeto (fruto/hoja) antes de identificar: saliencia por
 * saturación + tono vegetal (verde/amarillo) + prior central sobre una
 * miniatura, componente conexa dominante y margen amplio. Sin sujeto
 * claro devuelve la foto completa: recortar mal es peor que no recortar.
 */
export type SubjectCrop = {
  buffer: Buffer;
  applied: boolean;
  bbox: [number, number, number, number] | null;
};

export async function autoCropSubject(input: Buffer): Promise<SubjectCrop> {
  const fallback = async (): Promise<SubjectCrop> => ({
    buffer: await sharp(input).rotate()
      .resize({ width: 1024, height: 1024, fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 86 }).toBuffer(),
    applied: false,
    bbox: null,
  });
  try {
    const meta = await sharp(input).rotate().metadata();
    if (!meta.width || !meta.height) return fallback();
    const sw = 160;
    const sh = Math.max(40, Math.round((160 * meta.height) / meta.width));
    const { data } = await sharp(input).rotate().resize(sw, sh)
      .removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const scores = new Float32Array(sw * sh);
    for (let i = 0; i < sw * sh; i++) {
      const r = data[i * 3] / 255, g = data[i * 3 + 1] / 255, b = data[i * 3 + 2] / 255;
      const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
      const sat = max === 0 ? 0 : d / max;
      let hue = 0;
      if (d > 0) {
        if (max === r) hue = ((g - b) / d) % 6;
        else if (max === g) hue = (b - r) / d + 2;
        else hue = (r - g) / d + 4;
        hue *= 60; if (hue < 0) hue += 360;
      }
      const hueBonus = hue >= 25 && hue <= 170 ? 1 : hue < 25 || hue > 330 ? 0.35 : 0.1;
      const x = i % sw, y = Math.floor(i / sw);
      const center = 1 - 0.45 * Math.hypot(x / sw - 0.5, y / sh - 0.5);
      scores[i] = sat * hueBonus * center * (0.35 + 0.65 * max);
    }
    const sorted = Array.from(scores).sort((a, b) => a - b);
    const thr = Math.max(0.18, sorted[Math.floor(sorted.length * 0.88)]);
    const seen = new Uint8Array(sw * sh);
    let best: number[] = [], bestScore = 0;
    for (let i = 0; i < sw * sh; i++) {
      if (scores[i] < thr || seen[i]) continue;
      const stack = [i]; seen[i] = 1; const comp: number[] = []; let score = 0;
      while (stack.length) {
        const j = stack.pop() as number; comp.push(j); score += scores[j];
        const x = j % sw, y = Math.floor(j / sw);
        for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]] as const) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= sw || ny >= sh) continue;
          const k = ny * sw + nx;
          if (!seen[k] && scores[k] >= thr) { seen[k] = 1; stack.push(k); }
        }
      }
      if (score > bestScore) { bestScore = score; best = comp; }
    }
    if (best.length < 30) return fallback();
    let x0 = 1, x1 = 0, y0 = 1, y1 = 0;
    for (const j of best) {
      const x = (j % sw) / sw, y = Math.floor(j / sw) / sh;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x);
      y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    const padX = (x1 - x0) * 0.45 + 0.04, padY = (y1 - y0) * 0.45 + 0.04;
    const box: [number, number, number, number] = [
      Math.max(0, x0 - padX), Math.max(0, y0 - padY),
      Math.min(1, x1 + padX), Math.min(1, y1 + padY),
    ];
    const area = (box[2] - box[0]) * (box[3] - box[1]);
    if (area > 0.92 || area < 0.04) return fallback();
    const left = Math.floor(box[0] * meta.width), top = Math.floor(box[1] * meta.height);
    const width = Math.max(64, Math.floor((box[2] - box[0]) * meta.width));
    const height = Math.max(64, Math.floor((box[3] - box[1]) * meta.height));
    const buffer = await sharp(input).rotate()
      .extract({ left, top, width: Math.min(width, meta.width - left), height: Math.min(height, meta.height - top) })
      .resize({ width: 1024, height: 1024, fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 88 }).toBuffer();
    return { buffer, applied: true, bbox: box };
  } catch {
    return fallback();
  }
}
