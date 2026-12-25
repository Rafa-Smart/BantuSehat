/** Domain sitasi klinis resmi; cermin `ALLOWED_CITATION_DOMAINS` backend dan `citation_policy.dart` Flutter. */
export const ALLOWED_CITATION_DOMAINS = ['kemkes.go.id', 'pionas.pom.go.id', 'who.int', 'medlineplus.gov'] as const;

/** HTTPS, tanpa kredensial di URL, dan host termasuk (sub)domain otoritas medis resmi. */
export function isAllowedCitationUrl(url: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  const host = parsed.hostname.toLowerCase();
  const official = ALLOWED_CITATION_DOMAINS.some((domain) => host === domain || host.endsWith(`.${domain}`));
  return parsed.protocol === 'https:' && official && !parsed.username && !parsed.password;
}
