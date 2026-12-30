import type {
  BlurAssessment,
  EnhancementOptions,
  EnhancementResult,
} from '../types/ocr.ts';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode image for enhancement.'));
    img.src = src;
  });
}

function toGrayscaleArray(imageData: ImageData): Float32Array {
  const { data, width, height } = imageData;
  const gray = new Float32Array(width * height);
  for (let i = 0; i < width * height; i++) {
    const p = i * 4;
    gray[i] = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
  }
  return gray;
}

/**
 * Computes Laplacian variance (matches OpenCV cv2.Laplacian(gray, cv2.CV_64F).var()).
 */
export function assessBlur(imageData: ImageData): BlurAssessment {
  const { width, height } = imageData;
  const gray = toGrayscaleArray(imageData);
  const lapValues: number[] = [];

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = y * width + x;
      const val =
        gray[idx - width] +
        gray[idx + width] +
        gray[idx - 1] +
        gray[idx + 1] -
        4 * gray[idx];
      lapValues.push(val);
    }
  }

  if (lapValues.length === 0) {
    return {
      score: 0,
      label: 'Blurry',
      recommendation: 'Image dimensions are too small for sharpness analysis.',
    };
  }

  let mean = 0;
  for (let i = 0; i < lapValues.length; i++) mean += lapValues[i];
  mean /= lapValues.length;

  let variance = 0;
  for (let i = 0; i < lapValues.length; i++) {
    const diff = lapValues[i] - mean;
    variance += diff * diff;
  }
  variance /= lapValues.length;
  const score = Math.round(variance * 10) / 10;

  if (score >= 180) {
    return {
      score,
      label: 'Sharp',
      recommendation: 'Stroke edges are crisp. Minimal enhancement required.',
    };
  }
  if (score >= 70) {
    return {
      score,
      label: 'Moderate',
      recommendation: 'Mild softness detected. Try contrast boost and sharpening.',
    };
  }
  return {
    score,
    label: 'Blurry',
    recommendation:
      'Low edge sharpness detected. Enable sharpening, contrast enhancement, and adaptive threshold.',
  };
}

/**
 * Projection-profile skew estimation across angles -10° to +10°.
 */
function estimateSkewAngle(srcCanvas: HTMLCanvasElement): number {
  const maxDim = 260;
  const scale = Math.min(1, maxDim / Math.max(srcCanvas.width, srcCanvas.height));
  const w = Math.max(40, Math.round(srcCanvas.width * scale));
  const h = Math.max(40, Math.round(srcCanvas.height * scale));

  const work = document.createElement('canvas');
  work.width = w;
  work.height = h;
  const ctx = work.getContext('2d');
  if (!ctx) return 0;

  let bestAngle = 0;
  let bestScore = -1;

  for (let angle = -10; angle <= 10; angle += 1) {
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.translate(w / 2, h / 2);
    ctx.rotate((angle * Math.PI) / 180);
    ctx.drawImage(srcCanvas, -w / 2, -h / 2, w, h);
    ctx.restore();

    const img = ctx.getImageData(0, 0, w, h);
    const data = img.data;
    const rowSums = new Float32Array(h);

    for (let y = 0; y < h; y++) {
      let darkCount = 0;
      for (let x = 0; x < w; x++) {
        const p = (y * w + x) * 4;
        const lum = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
        if (lum < 150) darkCount += 1;
      }
      rowSums[y] = darkCount;
    }

    let score = 0;
    for (let y = 1; y < h; y++) {
      const diff = rowSums[y] - rowSums[y - 1];
      score += diff * diff;
    }

    if (score > bestScore) {
      bestScore = score;
      bestAngle = angle;
    }
  }

  return Math.abs(bestAngle) >= 1 ? bestAngle : 0;
}

function applyMedianDenoise(imageData: ImageData): void {
  const { data, width, height } = imageData;
  const copy = new Uint8ClampedArray(data);
  const windowVals = new Uint8Array(9);

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      for (let c = 0; c < 3; c++) {
        let k = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            windowVals[k++] = copy[((y + dy) * width + (x + dx)) * 4 + c];
          }
        }
        windowVals.sort();
        data[(y * width + x) * 4 + c] = windowVals[4];
      }
    }
  }
}

function applyContrastStretch(imageData: ImageData, gain: number): void {
  const { data, width, height } = imageData;
  const total = width * height;
  const hist = new Uint32Array(256);

  for (let i = 0; i < total; i++) {
    const p = i * 4;
    const lum = Math.min(
      255,
      Math.max(0, Math.round(0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2]))
    );
    hist[lum] += 1;
  }

  let low = 0;
  let high = 255;
  let acc = 0;
  const lowTarget = total * 0.015;
  const highTarget = total * 0.985;

  for (let i = 0; i < 256; i++) {
    acc += hist[i];
    if (acc >= lowTarget) {
      low = i;
      break;
    }
  }
  acc = 0;
  for (let i = 0; i < 256; i++) {
    acc += hist[i];
    if (acc >= highTarget) {
      high = i;
      break;
    }
  }
  const range = Math.max(20, high - low);

  for (let i = 0; i < total; i++) {
    const p = i * 4;
    for (let c = 0; c < 3; c++) {
      let v = ((data[p + c] - low) / range) * 255;
      v = (v - 128) * gain + 128;
      data[p + c] = Math.max(0, Math.min(255, Math.round(v)));
    }
  }
}

function applySharpen(imageData: ImageData, amount: number): void {
  const { data, width, height } = imageData;
  const copy = new Uint8ClampedArray(data);
  const strength = Math.max(0, Math.min(1.5, amount));

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = (y * width + x) * 4;
      for (let c = 0; c < 3; c++) {
        const center = copy[idx + c];
        const neighbors =
          copy[((y - 1) * width + x) * 4 + c] +
          copy[((y + 1) * width + x) * 4 + c] +
          copy[(y * width + (x - 1)) * 4 + c] +
          copy[(y * width + (x + 1)) * 4 + c];
        const lap = center * 4 - neighbors;
        const result = center + lap * strength * 0.45;
        data[idx + c] = Math.max(0, Math.min(255, Math.round(result)));
      }
    }
  }
}

function applyAdaptiveThreshold(imageData: ImageData, blockSize: number): void {
  const { data, width, height } = imageData;
  const gray = toGrayscaleArray(imageData);
  const integral = new Float64Array((width + 1) * (height + 1));

  for (let y = 0; y < height; y++) {
    let rowSum = 0;
    for (let x = 0; x < width; x++) {
      rowSum += gray[y * width + x];
      integral[(y + 1) * (width + 1) + (x + 1)] =
        integral[y * (width + 1) + (x + 1)] + rowSum;
    }
  }

  const radius = Math.max(4, Math.floor(blockSize / 2));
  const cOffset = 10;

  for (let y = 0; y < height; y++) {
    const y0 = Math.max(0, y - radius);
    const y1 = Math.min(height - 1, y + radius);
    for (let x = 0; x < width; x++) {
      const x0 = Math.max(0, x - radius);
      const x1 = Math.min(width - 1, x + radius);
      const area = (x1 - x0 + 1) * (y1 - y0 + 1);
      const sum =
        integral[(y1 + 1) * (width + 1) + (x1 + 1)] -
        integral[y0 * (width + 1) + (x1 + 1)] -
        integral[(y1 + 1) * (width + 1) + x0] +
        integral[y0 * (width + 1) + x0];
      const localMean = sum / area;
      const val = gray[y * width + x] < localMean - cOffset ? 0 : 255;
      const p = (y * width + x) * 4;
      data[p] = val;
      data[p + 1] = val;
      data[p + 2] = val;
    }
  }
}

export async function runImageEnhancement(
  srcDataUrl: string,
  options: EnhancementOptions
): Promise<EnhancementResult> {
  const img = await loadImage(srcDataUrl);

  // Cap processing dimensions for responsive UI and fast upload while preserving crisp strokes
  const maxDimension = 1600;
  const scale = Math.min(1, maxDimension / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
  const baseWidth = Math.max(1, Math.round((img.naturalWidth || img.width) * scale));
  const baseHeight = Math.max(1, Math.round((img.naturalHeight || img.height) * scale));

  const baseCanvas = document.createElement('canvas');
  baseCanvas.width = baseWidth;
  baseCanvas.height = baseHeight;
  const baseCtx = baseCanvas.getContext('2d');
  if (!baseCtx) throw new Error('Unable to initialize canvas context.');
  baseCtx.drawImage(img, 0, 0, baseWidth, baseHeight);

  const blurBefore = assessBlur(baseCtx.getImageData(0, 0, baseWidth, baseHeight));
  const appliedSteps: string[] = [];

  let detectedSkewDeg = 0;
  if (options.autoDeskew) {
    detectedSkewDeg = estimateSkewAngle(baseCanvas);
    if (detectedSkewDeg !== 0) {
      appliedSteps.push(`Auto skew correction (${detectedSkewDeg > 0 ? '+' : ''}${detectedSkewDeg}°)`);
    }
  }

  const totalAngle = (options.rotationDeg || 0) + detectedSkewDeg;
  if (options.rotationDeg !== 0) {
    appliedSteps.push(`Manual rotation (${options.rotationDeg}°)`);
  }

  const radians = (totalAngle * Math.PI) / 180;
  const sin = Math.abs(Math.sin(radians));
  const cos = Math.abs(Math.cos(radians));
  const outWidth = totalAngle !== 0 ? Math.round(baseWidth * cos + baseHeight * sin) : baseWidth;
  const outHeight = totalAngle !== 0 ? Math.round(baseWidth * sin + baseHeight * cos) : baseHeight;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = outWidth;
  outCanvas.height = outHeight;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) throw new Error('Unable to initialize output canvas context.');

  outCtx.fillStyle = '#ffffff';
  outCtx.fillRect(0, 0, outWidth, outHeight);
  outCtx.translate(outWidth / 2, outHeight / 2);
  outCtx.rotate(radians);
  outCtx.drawImage(baseCanvas, -baseWidth / 2, -baseHeight / 2);
  outCtx.setTransform(1, 0, 0, 1, 0, 0);

  const imageData = outCtx.getImageData(0, 0, outWidth, outHeight);

  if (options.grayscale || options.adaptiveThreshold) {
    const d = imageData.data;
    for (let i = 0; i < d.length; i += 4) {
      const lum = Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
      d[i] = lum;
      d[i + 1] = lum;
      d[i + 2] = lum;
    }
    if (options.grayscale) appliedSteps.push('Grayscale conversion');
  }

  if (options.denoise) {
    applyMedianDenoise(imageData);
    appliedSteps.push('Noise removal');
  }

  if (options.contrast) {
    applyContrastStretch(imageData, options.contrastGain || 1.35);
    appliedSteps.push('Contrast enhancement');
  }

  if (options.sharpen) {
    applySharpen(imageData, options.sharpenAmount || 0.7);
    appliedSteps.push('Edge sharpening');
  }

  if (options.adaptiveThreshold) {
    applyAdaptiveThreshold(imageData, options.thresholdBlockSize || 17);
    appliedSteps.push('Adaptive thresholding');
  }

  outCtx.putImageData(imageData, 0, 0);
  const blurAfter = assessBlur(imageData);

  return {
    dataUrl: outCanvas.toDataURL('image/png'),
    width: outWidth,
    height: outHeight,
    blurBefore,
    blurAfter,
    detectedSkewDeg,
    appliedSteps,
  };
}

export async function urlToDataUrl(url: string): Promise<{ dataUrl: string; width: number; height: number }> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error('Could not load sample image.');
  }
  const blob = await response.blob();
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read image data.'));
    reader.readAsDataURL(blob);
  });
  const img = await loadImage(dataUrl);
  return {
    dataUrl,
    width: img.naturalWidth || img.width,
    height: img.naturalHeight || img.height,
  };
}

export async function fileToDataUrl(file: File): Promise<{ dataUrl: string; width: number; height: number }> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read selected file.'));
    reader.readAsDataURL(file);
  });
  const img = await loadImage(dataUrl);
  return {
    dataUrl,
    width: img.naturalWidth || img.width,
    height: img.naturalHeight || img.height,
  };
}
