/// Domain sitasi klinis resmi; cermin `ALLOWED_CITATION_DOMAINS` backend dan
/// `web/src/domain/chat/citation-policy.ts`.
const allowedCitationDomains = <String>[
  'kemkes.go.id',
  'pionas.pom.go.id',
  'who.int',
  'medlineplus.gov',
];

/// HTTPS, tanpa kredensial di URL, dan host termasuk (sub)domain otoritas resmi.
bool isAllowedCitationUrl(String url) {
  final uri = Uri.tryParse(url);
  if (uri == null) return false;
  final host = uri.host.toLowerCase();
  final official = allowedCitationDomains.any(
    (domain) => host == domain || host.endsWith('.$domain'),
  );
  return uri.scheme == 'https' && official && uri.userInfo.isEmpty;
}
