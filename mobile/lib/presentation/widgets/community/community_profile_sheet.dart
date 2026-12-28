import 'dart:io';

import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';

import '../../../core/widgets/loading/app_skeleton.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../domain/entities/community_entities.dart';
import '../../../domain/repositories/i_community_repository.dart';
import 'community_avatar.dart';

final _usernamePattern = RegExp(r'^[a-z0-9_]{3,20}$');

/// Profil komunitas: foto, nama, bio, dan username unik (setara kartu profil web).
class CommunityProfileSheet extends StatefulWidget {
  final ICommunityRepository repository;
  final CommunityMemberEntity member;

  /// Dipanggil setelah tersimpan agar layar pemanggil memuat ulang profil.
  final VoidCallback onSaved;

  /// Dipanggil segera setelah foto profil berhasil diganti, agar layar pemanggil ikut memperbarui.
  final ValueChanged<String> onAvatarUpdated;

  const CommunityProfileSheet({
    super.key,
    required this.repository,
    required this.member,
    required this.onSaved,
    required this.onAvatarUpdated,
  });

  @override
  State<CommunityProfileSheet> createState() => _CommunityProfileSheetState();
}

class _CommunityProfileSheetState extends State<CommunityProfileSheet> {
  late final _name = TextEditingController(text: widget.member.displayName);
  late final _bio = TextEditingController(text: widget.member.bio);
  late final _username = TextEditingController(text: widget.member.username);
  bool _saving = false;
  String? _error;
  late String? _avatarUrl = widget.member.avatarUrl;
  bool _uploadingAvatar = false;

  Future<void> _pickAvatar() async {
    final picked = await ImagePicker().pickImage(
      source: ImageSource.gallery,
      imageQuality: 90,
    );
    if (picked == null || !mounted) return;
    setState(() {
      _uploadingAvatar = true;
      _error = null;
    });
    try {
      final url = await widget.repository.uploadAvatar(File(picked.path));
      if (!mounted) return;
      setState(() => _avatarUrl = url);
      widget.onAvatarUpdated(url);
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _uploadingAvatar = false);
    }
  }

  @override
  void dispose() {
    _name.dispose();
    _bio.dispose();
    _username.dispose();
    super.dispose();
  }

  String get _wantedUsername =>
      _username.text.trim().replaceFirst('@', '').toLowerCase();

  String? _validate() {
    if (_name.text.trim().length < 2) return 'Nama minimal 2 karakter.';
    if (!_usernamePattern.hasMatch(_wantedUsername)) {
      return 'Username 3-20 karakter: huruf kecil, angka, atau garis bawah.';
    }
    return null;
  }

  Future<void> _save() async {
    final problem = _validate();
    if (problem != null) {
      setState(() => _error = problem);
      return;
    }
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      await widget.repository.updateProfile(
        _name.text.trim(),
        _bio.text.trim(),
      );
      if (_wantedUsername != widget.member.username) {
        await widget.repository.changeUsername(_wantedUsername);
      }
      if (!mounted) return;
      widget.onSaved();
      Navigator.pop(context);
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _saving = false;
        _error = e.toString().replaceFirst('Exception: ', '');
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('Profil komunitas', style: AppTypography.titleLarge),
          const SizedBox(height: 12),
          Center(
            child: Stack(
              clipBehavior: Clip.none,
              children: [
                CommunityAvatar(
                  name: widget.member.displayName,
                  avatarUrl: _avatarUrl,
                  size: 88,
                  background: AppColors.sky100,
                  foreground: AppColors.navy700,
                ),
                Positioned(
                  bottom: 0,
                  right: 0,
                  child: Material(
                    color: Colors.white,
                    shape: const CircleBorder(),
                    elevation: 2,
                    child: InkWell(
                      customBorder: const CircleBorder(),
                      onTap: _uploadingAvatar ? null : _pickAvatar,
                      child: Padding(
                        padding: const EdgeInsets.all(8),
                        child: _uploadingAvatar
                            ? const SizedBox(
                                width: 16,
                                height: 16,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2,
                                ),
                              )
                            : const Icon(
                                Icons.camera_alt_rounded,
                                size: 18,
                                color: AppColors.navy800,
                              ),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          TextField(
            controller: _name,
            maxLength: 80,
            decoration: const InputDecoration(labelText: 'Nama di komunitas'),
          ),
          TextField(
            controller: _username,
            maxLength: 21,
            decoration: const InputDecoration(
              labelText: 'Username (unik, untuk dicari anggota lain)',
              prefixText: '@',
            ),
          ),
          TextField(
            controller: _bio,
            maxLength: 500,
            maxLines: 3,
            decoration: const InputDecoration(labelText: 'Bio'),
          ),
          if (_error != null)
            Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: Text(
                _error!,
                style: AppTypography.bodySmall.copyWith(
                  color: AppColors.triageRed,
                ),
              ),
            ),
          FilledButton(
            onPressed: _saving ? null : _save,
            child: SkeletonLabel('Simpan', busy: _saving),
          ),
        ],
      ),
    );
  }
}
