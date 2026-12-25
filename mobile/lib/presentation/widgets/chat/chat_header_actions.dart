import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';

/// Pil aksi seragam (tinggi 40, ikon + label) untuk bilah aksi chat.
class ChatActionPill extends StatelessWidget {
  const ChatActionPill({
    required this.icon,
    required this.label,
    required this.onPressed,
    this.tooltip,
    this.filled = false,
    super.key,
  });

  final IconData icon;
  final String label;
  final VoidCallback? onPressed;
  final String? tooltip;
  final bool filled;

  @override
  Widget build(BuildContext context) {
    final enabled = onPressed != null;
    final Color foreground = filled ? Colors.white : AppColors.navy800;
    final pill = Material(
      color: filled ? AppColors.navy800 : AppColors.surfacePure,
      shape: StadiumBorder(
        side: BorderSide(color: filled ? AppColors.navy800 : AppColors.sky200),
      ),
      child: InkWell(
        customBorder: const StadiumBorder(),
        onTap: onPressed,
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: 44),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 14),
            child: Opacity(
              opacity: enabled ? 1 : 0.45,
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(icon, size: 18, color: foreground),
                  const SizedBox(width: 6),
                  Text(
                    label,
                    maxLines: 1,
                    style: TextStyle(
                      color: foreground,
                      fontSize: 13,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
    return tooltip == null ? pill : Tooltip(message: tooltip!, child: pill);
  }
}

/// Bilah aksi atas chat: baris status + Riwayat/Baru, lalu baris pil konteks yang bisa digulir.
class ChatHeaderActions extends StatelessWidget {
  const ChatHeaderActions({
    required this.hasConsultation,
    required this.busy,
    required this.onHistory,
    required this.onNewConsultation,
    required this.contextPills,
    super.key,
  });

  final bool hasConsultation;
  final bool busy;
  final VoidCallback onHistory;
  final VoidCallback onNewConsultation;

  /// Pil konteks (SOAP, parameter, simpan) yang tampil di baris kedua.
  final List<Widget> contextPills;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        LayoutBuilder(
          builder: (context, constraints) {
            final compact =
                constraints.maxWidth < 380 ||
                MediaQuery.textScalerOf(context).scale(14) > 16;
            final status = Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Container(
                  width: 8,
                  height: 8,
                  decoration: const BoxDecoration(
                    color: AppColors.sky500,
                    shape: BoxShape.circle,
                  ),
                ),
                const SizedBox(width: 8),
                Flexible(
                  child: Text(
                    hasConsultation ? 'Percakapan aktif' : 'Percakapan baru',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      color: AppColors.textBody,
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
              ],
            );
            final actions = Wrap(
              spacing: 8,
              runSpacing: 6,
              alignment: WrapAlignment.end,
              children: [
                ChatActionPill(
                  icon: Icons.history_rounded,
                  label: 'Riwayat',
                  tooltip: 'Riwayat chat',
                  onPressed: busy ? null : onHistory,
                ),
                ChatActionPill(
                  icon: Icons.edit_square,
                  label: 'Baru',
                  tooltip: 'Konsultasi baru',
                  filled: true,
                  onPressed: busy ? null : onNewConsultation,
                ),
              ],
            );
            if (compact) {
              return Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [status, const SizedBox(height: 6), actions],
              );
            }
            return Row(
              children: [
                Expanded(child: status),
                const SizedBox(width: 8),
                actions,
              ],
            );
          },
        ),
        const SizedBox(height: 8),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: [
              for (var i = 0; i < contextPills.length; i++) ...[
                if (i > 0) const SizedBox(width: 8),
                contextPills[i],
              ],
            ],
          ),
        ),
      ],
    );
  }
}

/// Menyamakan bentuk tombol Outlined bawaan (mis. Simpan ke SOAP) dengan [ChatActionPill].
class ChatPillTheme extends StatelessWidget {
  const ChatPillTheme({required this.child, super.key});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    final base = Theme.of(context);
    return Theme(
      data: base.copyWith(
        outlinedButtonTheme: OutlinedButtonThemeData(
          style: OutlinedButton.styleFrom(
            minimumSize: const Size(0, 44),
            padding: const EdgeInsets.symmetric(horizontal: 14),
            foregroundColor: AppColors.navy800,
            backgroundColor: AppColors.surfacePure,
            side: const BorderSide(color: AppColors.sky200),
            shape: const StadiumBorder(),
            textStyle: const TextStyle(
              fontSize: 13,
              fontWeight: FontWeight.w700,
            ),
          ),
        ),
      ),
      child: child,
    );
  }
}
