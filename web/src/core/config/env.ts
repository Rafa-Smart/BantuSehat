import { normalizeBaseUrl } from '@/core/network/url-security-policy';

export const DEFAULT_API_URL = 'https://rafa-smart-ai-healty-backend.hf.space/api/v1';
export const DEFAULT_SUPABASE_URL = 'https://ygmrbyoebraipdptwloi.supabase.co';
// Kunci publishable Supabase memang publik (sama dengan aplikasi mobile).
export const DEFAULT_SUPABASE_KEY = 'sb_publishable_qbXeAeAUbxwguXPVL8xJ6g_HqibAAPo';

export interface ServerEnv {
  apiUrl: string;
  supabaseUrl: string;
  supabasePublishableKey: string;
  apkUrl: string | null;
  isProduction: boolean;
  cookieSecure: boolean;
}

type EnvSource = Record<string, string | undefined>;

export function loadServerEnv(source: EnvSource = process.env): ServerEnv {
  const isProduction = source.NODE_ENV === 'production';
  const allowLocalHttp = !isProduction;
  // Keep the server-side BFF pointed at the same API configured for the local
  // app. Otherwise localhost:3000 silently proxies to the production backend,
  // which may not yet expose newly added endpoints such as chat history.
  const configuredApiUrl = source.HEALTY_API_URL?.trim() ||
    (!isProduction ? source.NEXT_PUBLIC_HEALTY_API_URL?.trim() : undefined) ||
    DEFAULT_API_URL;
  const apiUrl = normalizeBaseUrl(configuredApiUrl, allowLocalHttp);
  const supabaseUrl = normalizeBaseUrl(source.SUPABASE_URL?.trim() || DEFAULT_SUPABASE_URL, allowLocalHttp);
  if (!apiUrl) throw new Error('HEALTY_API_URL tidak valid atau tidak aman. Gunakan HTTPS.');
  if (!supabaseUrl) throw new Error('SUPABASE_URL tidak valid atau tidak aman. Gunakan HTTPS.');
  const apk = source.APK_URL?.trim();
  const cookieOverride = source.COOKIE_SECURE?.trim().toLowerCase();
  return {
    apiUrl,
    supabaseUrl,
    supabasePublishableKey: source.SUPABASE_PUBLISHABLE_KEY?.trim() || DEFAULT_SUPABASE_KEY,
    apkUrl: apk ? apk : null,
    isProduction,
    cookieSecure: cookieOverride ? cookieOverride !== 'false' : isProduction,
  };
}
