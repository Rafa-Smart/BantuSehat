/// Transport rules for URLs that carry authentication or medical data.
class UrlSecurityPolicy {
  const UrlSecurityPolicy._();

  static const _localHttpHosts = {'localhost', '127.0.0.1', '::1', '10.0.2.2'};

  static String? normalizeBaseUrl(String raw, {required bool allowLocalHttp}) {
    final value = raw.trim().replaceFirst(RegExp(r'/+$'), '');
    final uri = Uri.tryParse(value);
    if (uri == null ||
        !isAllowedRequestUri(uri, allowLocalHttp: allowLocalHttp)) {
      return null;
    }
    if (uri.hasQuery || uri.hasFragment) return null;
    return value;
  }

  static bool isAllowedRequestUri(Uri uri, {required bool allowLocalHttp}) {
    if (!uri.hasAuthority || uri.host.isEmpty || uri.userInfo.isNotEmpty) {
      return false;
    }
    if (uri.scheme == 'https') return true;
    return allowLocalHttp &&
        uri.scheme == 'http' &&
        _localHttpHosts.contains(uri.host.toLowerCase());
  }
}
