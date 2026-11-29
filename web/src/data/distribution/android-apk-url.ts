const configuredUrl = process.env.NEXT_PUBLIC_ANDROID_APK_URL?.trim();

export const ANDROID_APK_URL = (() => {
  if (!configuredUrl) return null;
  try {
    return new URL(configuredUrl).protocol === 'https:' ? configuredUrl : null;
  } catch {
    return null;
  }
})();
