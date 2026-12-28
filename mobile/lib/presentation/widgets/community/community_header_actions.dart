import 'package:flutter/material.dart';

import '../../../core/widgets/header/header_theme.dart';
import '../../../domain/entities/community_entities.dart';
import 'community_avatar.dart';

/// Tombol profil komunitas di kanan atas header: foto/inisial, atau ikon bila belum masuk.
class CommunityProfileButton extends StatelessWidget {
  const CommunityProfileButton({
    super.key,
    required this.member,
    required this.onPressed,
  });

  final CommunityMemberEntity? member;
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) {
    final me = member;
    return Tooltip(
      message: 'Profil komunitas',
      child: Padding(
        padding: const EdgeInsets.only(left: 4),
        child: InkWell(
          customBorder: const CircleBorder(),
          onTap: onPressed,
          child: Container(
            padding: const EdgeInsets.all(2),
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              border: Border.all(color: Colors.white.withValues(alpha: 0.7)),
            ),
            child: me == null
                ? const SizedBox.square(
                    dimension: 36,
                    child: Icon(Icons.person_rounded, color: Colors.white),
                  )
                : CommunityAvatar(
                    name: me.displayName,
                    avatarUrl: me.avatarUrl,
                    size: 36,
                  ),
          ),
        ),
      ),
    );
  }
}

/// Aksi header lain: pesan langsung (DM) dan menu titik tiga untuk pintasan peran.
class CommunityHeaderActions extends StatelessWidget {
  const CommunityHeaderActions({
    super.key,
    required this.onDm,
    required this.shortcuts,
  });

  final VoidCallback onDm;
  final List<CommunityShortcut> shortcuts;

  @override
  Widget build(BuildContext context) => Row(
    mainAxisSize: MainAxisSize.min,
    children: [
      HeaderCircleButton(
        icon: Icons.chat_bubble_outline_rounded,
        tooltip: 'Pesan langsung',
        onPressed: onDm,
      ),
      if (shortcuts.isNotEmpty)
        PopupMenuButton<CommunityShortcut>(
          key: const Key('community-more'),
          tooltip: 'Menu lainnya',
          icon: const Icon(Icons.more_vert_rounded, color: Colors.white),
          onSelected: (item) => item.onSelected(),
          itemBuilder: (_) => [
            for (final item in shortcuts)
              PopupMenuItem(
                value: item,
                child: Row(
                  children: [
                    Icon(item.icon, size: 20),
                    const SizedBox(width: 12),
                    Flexible(child: Text(item.title)),
                  ],
                ),
              ),
          ],
        ),
    ],
  );
}

class CommunityShortcut {
  const CommunityShortcut({
    required this.icon,
    required this.title,
    required this.onSelected,
  });

  final IconData icon;
  final String title;
  final VoidCallback onSelected;
}
