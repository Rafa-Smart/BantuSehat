import 'package:flutter/material.dart';

/// Logo BantuSehat: aset persegi dengan ikon tepat di tengah (ruang napas
/// sudah tertanam di aset), digambar ulang pada resolusi layar agar tajam.
class BrandMark extends StatelessWidget {
  static const String asset = 'assets/mascot/brand-mark-centered.png';

  final double size;
  const BrandMark({super.key, this.size = 38});

  @override
  Widget build(BuildContext context) {
    final pixelRatio = MediaQuery.devicePixelRatioOf(context);
    return Semantics(
      label: 'Logo BantuSehat',
      image: true,
      child: ExcludeSemantics(
        child: ClipRRect(
          borderRadius: BorderRadius.circular(size * .26),
          child: SizedBox.square(
            dimension: size,
            child: Image.asset(
              asset,
              fit: BoxFit.contain,
              filterQuality: FilterQuality.high,
              isAntiAlias: true,
              cacheWidth: (size * pixelRatio).ceil(),
            ),
          ),
        ),
      ),
    );
  }
}
