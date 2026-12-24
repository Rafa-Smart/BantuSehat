import 'package:flutter/material.dart';

/// Tema untuk isi header melengkung: ikon, tombol teks, dan menu berwarna putih
/// tanpa tiap layar harus mengatur warna sendiri.
class HeaderForeground extends StatelessWidget {
  const HeaderForeground({super.key, required this.child});

  final Widget child;

  static const Color color = Colors.white;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Theme(
      data: theme.copyWith(
        iconTheme: theme.iconTheme.copyWith(color: color),
        iconButtonTheme: IconButtonThemeData(
          style: IconButton.styleFrom(
            foregroundColor: color,
            disabledForegroundColor: color.withValues(alpha: 0.45),
          ),
        ),
        textButtonTheme: TextButtonThemeData(
          style: TextButton.styleFrom(
            foregroundColor: color,
            iconColor: color,
            minimumSize: const Size(0, 40),
            padding: const EdgeInsets.symmetric(horizontal: 10),
          ),
        ),
        progressIndicatorTheme: const ProgressIndicatorThemeData(color: color),
      ),
      child: IconTheme.merge(
        data: const IconThemeData(color: color, size: 22),
        child: DefaultTextStyle.merge(
          style: const TextStyle(color: color),
          child: child,
        ),
      ),
    );
  }
}

/// Tombol bulat transparan di header (kembali, aksi utama).
class HeaderCircleButton extends StatelessWidget {
  const HeaderCircleButton({
    super.key,
    required this.icon,
    required this.tooltip,
    required this.onPressed,
  });

  final IconData icon;
  final String tooltip;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) => Tooltip(
    message: tooltip,
    child: Material(
      color: Colors.white.withValues(alpha: 0.14),
      shape: const CircleBorder(),
      child: InkWell(
        customBorder: const CircleBorder(),
        onTap: onPressed,
        child: SizedBox.square(
          dimension: 40,
          child: Icon(icon, color: Colors.white, size: 22),
        ),
      ),
    ),
  );
}
