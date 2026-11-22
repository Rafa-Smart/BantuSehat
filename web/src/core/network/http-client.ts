import { CSRF_HEADER } from '@/core/security/csrf';
import { BFF_BASE } from './api-endpoints';
import { ApiException, GENERIC_ERROR, messageFromResponse, toApiException } from './errors';

export const DEFAULT_TIMEOUT_MS = 25_000;
export const AI_TIMEOUT_MS = 75_000;

export interface HttpClientOptions {
  baseUrl?: string;
  fetchImpl?: typeof fetch;
}

interface SendOptions {
  query?: Record<string, string>;
  json?: unknown;
  form?: FormData;
  timeoutMs: number;
}

export class HttpClient {
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;

  constructor(options: HttpClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BFF_BASE;
    this.fetchImpl = options.fetchImpl ?? ((input, init) => fetch(input, init));
  }

  get<T>(path: string, query?: Record<string, string>, timeoutMs = DEFAULT_TIMEOUT_MS): Promise<T> {
    return this.send<T>('GET', path, { query, timeoutMs });
  }

  post<T>(path: string, body?: unknown, timeoutMs = DEFAULT_TIMEOUT_MS): Promise<T> {
    return this.send<T>('POST', path, { json: body, timeoutMs });
  }

  put<T>(path: string, body?: unknown, timeoutMs = DEFAULT_TIMEOUT_MS): Promise<T> {
    return this.send<T>('PUT', path, { json: body, timeoutMs });
  }

  delete<T>(path: string, body?: unknown, timeoutMs = DEFAULT_TIMEOUT_MS): Promise<T> {
    return this.send<T>('DELETE', path, { json: body, timeoutMs });
  }

  postMultipart<T>(path: string, form: FormData, timeoutMs = AI_TIMEOUT_MS): Promise<T> {
    return this.send<T>('POST', path, { form, timeoutMs });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const query = options.query ? `?${new URLSearchParams(options.query).toString()}` : '';
    const headers: Record<string, string> = { Accept: 'application/json', [CSRF_HEADER]: '1' };
    let body: BodyInit | undefined;
    if (options.form) {
      body = options.form;
    } else if (options.json !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(options.json);
    }
    let response: Response;
    try {
      response = await this.fetchImpl(`${this.baseUrl}${path}${query}`, {
        method,
        headers,
        body,
        credentials: 'same-origin',
        signal: AbortSignal.timeout(options.timeoutMs),
      });
    } catch (error) {
      throw toApiException(error);
    }
    return this.processResponse<T>(response);
  }

  private async processResponse<T>(response: Response): Promise<T> {
    const text = await response.text();
    let parsed: unknown;
    let parseFailed = false;
    if (text.length > 0) {
      try {
        parsed = JSON.parse(text);
      } catch {
        parseFailed = true;
      }
    }
    if (response.ok) {
      if (parseFailed) throw new ApiException(GENERIC_ERROR, response.status);
      return (text.length === 0 ? {} : parsed) as T;
    }
    throw new ApiException(messageFromResponse(response.status, parsed), response.status);
  }
}
