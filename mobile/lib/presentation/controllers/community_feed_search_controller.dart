import 'dart:async';

import 'package:flutter/foundation.dart';

import '../../domain/services/community_query.dart';

/// Pencarian feed komunitas: debounce 300 ms untuk query server (`q`),
/// teks ketikan langsung untuk saringan lokal — sama dengan web.
class CommunityFeedSearchController extends ChangeNotifier {
  static const debounce = Duration(milliseconds: 300);

  String _query = '';
  String _debounced = '';
  Timer? _timer;

  String get query => _query;
  String get debouncedQuery => _debounced;

  void setQuery(String value) {
    _query = value;
    _timer?.cancel();
    _timer = Timer(debounce, () {
      final next = _query.trim();
      if (next == _debounced) return;
      _debounced = next;
      notifyListeners();
    });
  }

  bool matches({required String caption, required String authorName}) =>
      matchesCommunitySearch(caption, authorName, _query);

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }
}
