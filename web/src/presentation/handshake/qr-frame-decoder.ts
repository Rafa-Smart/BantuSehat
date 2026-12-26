interface DetectedBarcode { rawValue?: string }
interface BarcodeDetectorLike { detect(source: ImageBitmapSource): Promise<DetectedBarcode[]> }
interface BarcodeDetectorCtor { new (options?: { formats?: string[] }): BarcodeDetectorLike }

export type QrSource = HTMLVideoElement | ImageBitmap;

export interface QrDecoder {
  /** Teks QR pada satu bingkai, atau null bila tidak ada QR yang terbaca. */
  decode(source: QrSource): Promise<string | null>;
}

function nativeDetector(): BarcodeDetectorLike | null {
  if (typeof window === 'undefined') return null;
  const Ctor = (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector;
  return typeof Ctor === 'function' ? new Ctor({ formats: ['qr_code'] }) : null;
}

function frameSize(source: QrSource): { width: number; height: number } {
  return source instanceof HTMLVideoElement
    ? { width: source.videoWidth, height: source.videoHeight }
    : { width: source.width, height: source.height };
}

/** Cadangan untuk browser tanpa BarcodeDetector (Firefox, Chrome desktop Linux/Windows). */
async function decodeWithJsQr(source: QrSource, canvas: HTMLCanvasElement): Promise<string | null> {
  const { width, height } = frameSize(source);
  if (!width || !height) return null;
  const scale = Math.min(1, 640 / width);
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return null;
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  const { default: jsQR } = await import('jsqr');
  const image = context.getImageData(0, 0, canvas.width, canvas.height);
  return jsQR(image.data, image.width, image.height)?.data ?? null;
}

/** Pembaca QR: BarcodeDetector bawaan bila ada, jika tidak memakai jsQR. */
export function createQrDecoder(): QrDecoder {
  const native = nativeDetector();
  const canvas = document.createElement('canvas');
  return {
    async decode(source) {
      if (native) {
        const codes = await native.detect(source);
        return codes.find((code) => Boolean(code.rawValue))?.rawValue ?? null;
      }
      return decodeWithJsQr(source, canvas);
    },
  };
}
