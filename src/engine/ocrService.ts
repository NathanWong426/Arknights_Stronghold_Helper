/**
 * 纯前端游戏截图 OCR 预处理与 Tesseract.js 识别服务。
 * 针对《明日方舟》深色界面白字做灰度、放大与自动反色高对比增强。
 */

export async function preprocessScreenshotForOcr(source: Blob | File): Promise<Blob> {
  if (typeof document === 'undefined') {
    return source;
  }

  const objectUrl = URL.createObjectURL(source);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('无法读取上传的图片文件'));
      el.src = objectUrl;
    });

    const targetWidth = Math.min(2200, Math.max(1400, img.naturalWidth || 1400));
    const scale = img.naturalWidth > 0 ? targetWidth / img.naturalWidth : 1;
    const width = Math.max(1, Math.round((img.naturalWidth || 1400) * scale));
    const height = Math.max(1, Math.round((img.naturalHeight || 800) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return source;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, width, height);

    const imageData = ctx.getImageData(0, 0, width, height);
    const data = imageData.data;

    let totalLum = 0;
    const pixelCount = width * height;
    const grays = new Uint8Array(pixelCount);

    for (let i = 0, p = 0; i < data.length; i += 4, p += 1) {
      const g = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      grays[p] = g;
      totalLum += g;
    }

    const avgLum = totalLum / Math.max(1, pixelCount);
    const shouldInvert = avgLum < 138;

    for (let i = 0, p = 0; i < data.length; i += 4, p += 1) {
      const base = shouldInvert ? 255 - grays[p] : grays[p];
      // 适度对比度拉伸，突出文字边缘
      const stretched = Math.max(0, Math.min(255, Math.round((base - 128) * 1.45 + 128)));
      data[i] = stretched;
      data[i + 1] = stretched;
      data[i + 2] = stretched;
      data[i + 3] = 255;
    }

    ctx.putImageData(imageData, 0, 0);

    return await new Promise<Blob>((resolve) => {
      canvas.toBlob((blob) => resolve(blob ?? source), 'image/png');
    });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

const LANG_CDNS = [
  undefined, // tesseract.js 默认 CDN
  'https://cdn.jsdelivr.net/npm/@tesseract.js-data/chi_sim/4.0.0_best_int',
];

export async function recognizeScreenshotText(
  source: Blob | File,
  onProgress?: (status: string, progress: number) => void,
): Promise<string> {
  onProgress?.('正在预处理截图（反色增强文字清晰度）...', 0.1);
  const processed = await preprocessScreenshotForOcr(source);

  onProgress?.('正在加载中文 OCR 识别引擎...', 0.2);
  const { createWorker, PSM } = await import('tesseract.js');

  let lastError: unknown;
  for (const langPath of LANG_CDNS) {
    let worker: Awaited<ReturnType<typeof createWorker>> | null = null;
    try {
      worker = await createWorker('chi_sim+eng', 1, {
        ...(langPath ? { langPath } : {}),
        logger: (msg) => {
          if (msg.status === 'recognizing text') {
            onProgress?.('正在识别截图中的赏金敌人名称...', 0.35 + msg.progress * 0.6);
          } else if (msg.status?.includes('loading') || msg.status?.includes('initializing')) {
            onProgress?.('正在拉取并初始化中文语言包（首次需几秒）...', 0.25);
          }
        },
      });
      // SPARSE_TEXT (PSM 11) 更适合游戏多列卡片布局，避免跨列误合并
      await worker.setParameters({
        tessedit_pageseg_mode: PSM.SPARSE_TEXT,
      });
      const result = await worker.recognize(processed);
      onProgress?.('识别完成', 1);
      return result.data.text || '';
    } catch (err) {
      lastError = err;
    } finally {
      if (worker) {
        await worker.terminate().catch(() => {});
      }
    }
  }

  throw new Error(
    `OCR 引擎或中文语言包加载失败（请检查网络，或直接粘贴/编辑下方文字进行匹配）：${
      lastError instanceof Error ? lastError.message : String(lastError)
    }`,
  );
}
