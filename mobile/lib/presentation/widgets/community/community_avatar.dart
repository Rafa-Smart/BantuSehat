import 'package:flutter/material.dart';

/// Foto profil bulat, atau inisial nama bila anggota belum punya foto.
class CommunityAvatar extends StatelessWidget {
  const CommunityAvatar({
    super.key,
    required this.name,
    this.avatarUrl,
    required this.size,
    this.background = const Color(0x26FFFFFF),
    this.foreground = Colors.white,
  });

  final String name;
  final String? avatarUrl;
  final double size;
  final Color background;
  final Color foreground;

  @override
  Widget build(BuildContext context) {
    final url = avatarUrl;
    return Container(
      width: size,
      height: size,
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(color: background, shape: BoxShape.circle),
      alignment: Alignment.center,
      child: url != null && url.isNotEmpty
          ? Image.network(
              url,
              width: size,
              height: size,
              fit: BoxFit.cover,
              errorBuilder: (context, error, stackTrace) =>
                  _initial(context),
            )
          : _initial(context),
    );
  }

  Widget _initial(BuildContext context) => Text(
    name.isNotEmpty ? name[0].toUpperCase() : 'A',
    style: TextStyle(
      color: foreground,
      fontSize: size * 0.4,
      fontWeight: FontWeight.w800,
    ),
  );
}
