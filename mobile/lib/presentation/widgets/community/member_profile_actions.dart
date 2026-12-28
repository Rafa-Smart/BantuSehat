import 'package:flutter/material.dart';

import '../../../core/theme/app_typography.dart';
import '../../../core/widgets/button_in_button.dart';
import '../../../domain/entities/community_entities.dart';

/// Aksi pada profil anggota. Dokter dihubungi lewat jadwal konsultasi; DM ke
/// dokter baru terbuka setelah ada janji yang disetujui (diputuskan server).
class MemberProfileActions extends StatelessWidget {
  static const chatLockedNote =
      'Chat dengan dokter dibuka setelah janji konsultasi disetujui.';

  final CommunityMemberEntity member;
  final VoidCallback onToggleFollow;
  final VoidCallback onChat;
  final VoidCallback onSchedule;

  const MemberProfileActions({
    super.key,
    required this.member,
    required this.onToggleFollow,
    required this.onChat,
    required this.onSchedule,
  });

  bool get _canChat => !member.isDoctor || member.chatAllowed;

  @override
  Widget build(BuildContext context) {
    if (member.viewerIsSelf) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(top: 14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (member.isDoctor) ...[
            FilledButton.icon(
              style: FilledButton.styleFrom(
                minimumSize: const Size(0, 54),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(16),
                ),
              ),
              onPressed: onSchedule,
              icon: const Icon(Icons.calendar_month_rounded, size: 20),
              label: const Text('Jadwalkan konsultasi'),
            ),
            const SizedBox(height: 10),
          ],
          Row(
            children: [
              Expanded(
                child: OutlinedButton.icon(
                  style: OutlinedButton.styleFrom(
                    minimumSize: const Size(0, 50),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(14),
                    ),
                  ),
                  onPressed: onToggleFollow,
                  icon: Icon(
                    member.viewerIsFollowing
                        ? Icons.check_rounded
                        : Icons.person_add_alt_1_rounded,
                    size: 18,
                  ),
                  label: Text(member.viewerIsFollowing ? 'Diikuti' : 'Ikuti'),
                ),
              ),
              if (_canChat) ...[
                const SizedBox(width: 10),
                Expanded(
                  child: ButtonInButton(label: 'Kirim DM', onPressed: onChat),
                ),
              ],
            ],
          ),
          if (member.isDoctor && !_canChat)
            Padding(
              padding: const EdgeInsets.only(top: 8),
              child: Text(chatLockedNote, style: AppTypography.caption),
            ),
        ],
      ),
    );
  }
}
