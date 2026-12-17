import 'dart:async';

import '../../domain/entities/community_entities.dart';
import '../../domain/repositories/i_community_repository.dart';

enum CommunityFeedScope {
  all('Semua kiriman'),
  following('Diikuti'),
  saved('Disimpan'),
  liked('Disukai'),
  doctors('Direktori dokter');

  const CommunityFeedScope(this.label);
  final String label;
}

enum CommunityFeedSort {
  latest('new', 'Terbaru'),
  hot('hot', 'Hangat'),
  top('top', 'Teratas');

  const CommunityFeedSort(this.apiValue, this.label);
  final String apiValue;
  final String label;
}

class CommunityFeedRequests {
  CommunityFeedRequests(this.repository);

  final ICommunityRepository repository;
  Future<CommunityMemberEntity?>? _member;

  Future<CommunityMemberEntity?> member({bool refresh = false}) {
    final pending = _member;
    if (!refresh && pending != null) return pending;
    final request = _loadMember();
    _member = request;
    unawaited(
      request.then((member) {
        if (member == null && identical(_member, request)) _member = null;
      }),
    );
    return request;
  }

  Future<CommunityMemberEntity?> _loadMember() async {
    try {
      return await repository.fetchMeTyped();
    } catch (_) {
      return null;
    }
  }

  Future<List<CommunityPostEntity>> posts({
    required CommunityFeedScope scope,
    required CommunityFeedSort sort,
    required String query,
  }) async {
    final authenticated = await member() != null;
    return switch (scope) {
      CommunityFeedScope.saved when authenticated =>
        repository.fetchSavedPostsTyped(limit: 30),
      CommunityFeedScope.liked when authenticated =>
        repository.fetchLikedPostsTyped(limit: 30),
      CommunityFeedScope.following when authenticated =>
        repository.fetchFollowedPostsTyped(limit: 30),
      _ => repository.fetchPostsTyped(
        sort: sort.apiValue,
        limit: 30,
        search: query,
        authenticated: authenticated,
      ),
    };
  }
}
