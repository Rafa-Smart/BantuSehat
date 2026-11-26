import 'package:flutter/material.dart';

class BrandMark extends StatelessWidget {
  final double size;
  const BrandMark({super.key, this.size = 38});

  @override
  Widget build(BuildContext context) => Semantics(
    label: 'Logo BantuSehat',
    child: ClipRRect(
      borderRadius: BorderRadius.circular(size * .26),
      child: SizedBox(
        width: size,
        height: size,
        child: Transform.scale(
          scale: 1.12,
          child: Image.asset(
            'assets/mascot/brand-mark.png',
            fit: BoxFit.cover,
            cacheWidth: (size * 1.12 * MediaQuery.devicePixelRatioOf(context))
                .ceil(),
          ),
        ),
      ),
    ),
  );
}
