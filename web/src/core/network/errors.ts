// Pesan error identik dengan mobile (api_client.dart).
export const NETWORK_ERROR =
  'Tidak dapat terhubung ke layanan BantuSehat. Periksa koneksi internet lalu coba lagi.';
export const TIMEOUT_ERROR =
  'Layanan BantuSehat belum merespons. Periksa koneksi internet lalu coba lagi.';
export const GENERIC_ERROR = 'Permintaan belum dapat diproses. Periksa koneksi lalu coba lagi.';

export class ApiException extends Error {
  constructor(
    message: string,
    readonly statusCode?: number,
  ) {
    super(message);
    this.name = 'ApiException';
  }
}

export function messageForStatus(status: number): string {
  if (status === 401) return 'Sesi login berakhir. Silakan masuk kembali.';
  if (status === 403) return 'Anda tidak memiliki akses untuk data ini.';
  if (status === 404) return 'Layanan yang diminta belum tersedia. Coba lagi nanti.';
  if (status >= 500) return 'Layanan BantuSehat sedang mengalami gangguan. Coba lagi nanti.';
  return 'Permintaan belum dapat diproses. Periksa data lalu coba lagi.';
}

export function messageFromResponse(status: number, body: unknown): string {
  if (status < 500 && body !== null && typeof body === 'object' && 'detail' in body) {
    const detail = (body as { detail: unknown }).detail;
    return typeof detail === 'string' ? detail : JSON.stringify(detail);
  }
  return messageForStatus(status);
}

export function toApiException(error: unknown): ApiException {
  if (error instanceof ApiException) return error;
  const name = error instanceof Error ? error.name : '';
  if (name === 'TimeoutError' || name === 'AbortError') return new ApiException(TIMEOUT_ERROR);
  if (error instanceof TypeError) return new ApiException(NETWORK_ERROR);
  return new ApiException(GENERIC_ERROR);
}
