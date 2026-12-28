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
    this.expand = false,
    super.key,
  });

  final IconData icon;
  final String label;
  final VoidCallback? onPressed;
  final String? tooltip;
  final bool filled;

  /// Memenuhi lebar yang diberikan induk (ikon + label di tengah).
  final bool expand;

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
                mainAxisSize: expand ? MainAxisSize.max : MainAxisSize.min,
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(icon, size: 18, color: foreground),
                  const SizedBox(width: 6),
                  Flexible(
                    child: Text(
                      label,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        color: foreground,
                        fontSize: 13,
                        fontWeight: FontWeight.w700,
                      ),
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

/// Bilah aksi atas chat: baris status, lalu pil aksi yang memenuhi lebar layar
/// dua per baris (pil terakhir yang ganjil memanjang penuh) agar simetris.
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

  /// Pil konteks (SOAP, parameter, simpan) setelah Riwayat dan Baru.
  /// Tiap pil harus mengisi lebar yang diberikan (`expand: true`).
  final List<Widget> contextPills;

  @override
  Widget build(BuildContext context) {
    final pills = <Widget>[
      ChatActionPill(
        icon: Icons.history_rounded,
        label: 'Riwayat',
        tooltip: 'Riwayat chat',
        expand: true,
        onPressed: busy ? null : onHistory,
      ),
      ChatActionPill(
        icon: Icons.edit_square,
        label: 'Baru',
        tooltip: 'Konsultasi baru',
        filled: true,
        expand: true,
        onPressed: busy ? null : onNewConsultation,
      ),
      ...contextPills,
    ];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _StatusLine(active: hasConsultation),
        const SizedBox(height: 10),
        for (var i = 0; i < pills.length; i += 2) ...[
          if (i > 0) const SizedBox(height: 8),
          Row(
            children: [
              Expanded(child: pills[i]),
              if (i + 1 < pills.length) ...[
                const SizedBox(width: 8),
                Expanded(child: pills[i + 1]),
              ],
            ],
          ),
        ],
      ],
    );
  }
}

class _StatusLine extends StatelessWidget {
  const _StatusLine({required this.active});

  final bool active;

  @override
  Widget build(BuildContext context) => Row(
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
      Text(
        active ? 'Percakapan aktif' : 'Percakapan baru',
        style: const TextStyle(
          color: AppColors.textBody,
          fontSize: 12,
          fontWeight: FontWeight.w700,
        ),
      ),
    ],
  );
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
