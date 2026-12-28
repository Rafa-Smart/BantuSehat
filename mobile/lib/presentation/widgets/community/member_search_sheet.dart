import 'dart:async';

import 'package:flutter/material.dart';

import '../../../core/theme/app_typography.dart';
import '../../../core/widgets/loading/app_skeleton.dart';
import '../../../domain/entities/community_entities.dart';
import '../../../domain/repositories/i_community_repository.dart';
import 'community_avatar.dart';

const _minQueryLength = 2;
const _debounce = Duration(milliseconds: 300);

/// Pencarian anggota: dokter maupun pasien bisa ditemukan lewat nama atau
/// username. Mengetuk kartu membuka profil ([onOpenProfile]); tombol lain lewat
/// [onChat] / [onSchedule].
class MemberSearchSheet extends StatefulWidget {
  final ICommunityRepository repository;
  final ValueChanged<CommunityMemberEntity> onChat;
  final ValueChanged<CommunityMemberEntity> onOpenProfile;
  final ValueChanged<CommunityMemberEntity> onSchedule;

  const MemberSearchSheet({
    super.key,
    required this.repository,
    required this.onChat,
    required this.onOpenProfile,
    required this.onSchedule,
  });

  @override
  State<MemberSearchSheet> createState() => _MemberSearchSheetState();
}

class _MemberSearchSheetState extends State<MemberSearchSheet> {
  Timer? _timer;
  int _generation = 0;
  List<CommunityMemberEntity> _results = const [];
  bool _loading = false;
  bool _searched = false;
  String? _error;

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  void _onChanged(String raw) {
    _timer?.cancel();
    final query = raw.trim().replaceFirst('@', '');
    final generation = ++_generation;
    if (query.length < _minQueryLength) {
      setState(() {
        _results = const [];
        _searched = false;
        _loading = false;
        _error = null;
      });
      return;
    }
    _timer = Timer(_debounce, () => _search(raw.trim(), generation));
  }

  Future<void> _search(String query, int generation) async {
    setState(() => _loading = true);
    try {
      final found = await widget.repository.searchMembersTyped(query);
      if (!mounted || generation != _generation) return;
      setState(() {
        _results = found;
        _searched = true;
        _error = null;
      });
    } catch (e) {
      if (!mounted || generation != _generation) return;
      setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted && generation == _generation) {
        setState(() => _loading = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text('Cari anggota', style: AppTypography.titleLarge),
        const SizedBox(height: 8),
        TextField(
          autofocus: true,
          maxLength: 40,
          onChanged: _onChanged,
          decoration: const InputDecoration(
            hintText: 'Nama atau @username',
            prefixIcon: Icon(Icons.search_rounded),
          ),
        ),
        Text(
          'Ketik minimal 2 huruf nama atau username anggota, dokter maupun pasien.',
          style: AppTypography.caption,
        ),
        if (_loading) const ContentSkeleton(count: 1),
        if (_error != null) Text(_error!, style: AppTypography.bodySmall),
        if (_searched && _results.isEmpty && _error == null)
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 12),
            child: Text('Tidak ada anggota yang cocok.'),
          ),
        Flexible(
          child: ListView(
            shrinkWrap: true,
            children: [
              for (final member in _results)
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  onTap: () => widget.onOpenProfile(member),
                  leading: CommunityAvatar(
                    name: member.displayName,
                    avatarUrl: member.avatarUrl,
                    size: 40,
                    background: const Color(0xFFE0F2F1),
                    foreground: const Color(0xFF0D6873),
                  ),
                  title: Text(member.displayName),
                  subtitle: Text(
                    '@${member.username} · '
                    '${member.isDoctor ? (member.specialty?.isNotEmpty ?? false ? member.specialty! : 'Dokter terverifikasi') : 'Pasien'}',
                  ),
                  trailing: Wrap(
                    spacing: 4,
                    children: [
                      TextButton(
                        onPressed: () => widget.onChat(member),
                        child: const Text('Chat'),
                      ),
                      if (member.isDoctor)
                        OutlinedButton(
                          onPressed: () => widget.onSchedule(member),
                          child: const Text('Jadwal'),
                        ),
                    ],
                  ),
                ),
            ],
          ),
        ),
      ],
    );
  }
}
