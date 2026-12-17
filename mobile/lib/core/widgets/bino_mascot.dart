import 'package:flutter/material.dart';

enum BinoPose {
  avatar,
  waving,
  checklist,
  angry,
  book,
  chat,
  check,
  doctor,
  firstAid,
  happy,
  heart,
  idle,
  lab,
  laptop,
  loading,
  phone,
  sad,
  search,
  sleep,
  smile,
  surprised,
  thinking,
  water,
}

class BinoMascot extends StatelessWidget {
  const BinoMascot({
    super.key,
    this.pose = BinoPose.waving,
    this.width,
    this.height,
    this.semanticLabel,
  });

  final BinoPose pose;
  final double? width;
  final double? height;
  final String? semanticLabel;

  String get _fileName => switch (pose) {
    BinoPose.avatar ||
    BinoPose.waving ||
    BinoPose.idle ||
    BinoPose.phone => 'bino-melambai-v2',
    BinoPose.checklist || BinoPose.book => 'bino-mencatat',
    BinoPose.angry || BinoPose.sad => 'bino-bingung',
    BinoPose.chat || BinoPose.laptop => 'bino-laptop',
    BinoPose.check ||
    BinoPose.doctor ||
    BinoPose.happy ||
    BinoPose.smile => 'bino-jempol',
    BinoPose.firstAid => 'bino-p3k',
    BinoPose.heart || BinoPose.water => 'bino-peluk-hati',
    BinoPose.lab || BinoPose.search => 'bino-kaca-pembesar',
    BinoPose.loading || BinoPose.thinking => 'bino-berpikir',
    BinoPose.sleep => 'bino-blink',
    BinoPose.surprised => 'bino-ide',
  };

  @override
  Widget build(BuildContext context) {
    final scale = MediaQuery.devicePixelRatioOf(context);
    final logicalWidth = width;
    final logicalHeight = height;
    final targetWidth =
        logicalWidth != null && logicalWidth.isFinite && logicalWidth > 0
        ? (logicalWidth * scale).ceil()
        : null;
    final targetHeight =
        logicalHeight != null && logicalHeight.isFinite && logicalHeight > 0
        ? (logicalHeight * scale).ceil()
        : null;
    final asset = AssetImage('assets/mascot/three-d/$_fileName.png');
    return Image(
      image: targetWidth == null && targetHeight == null
          ? asset
          : ResizeImage(
              asset,
              width: targetWidth,
              height: targetHeight,
              policy: ResizeImagePolicy.fit,
            ),
      width: width,
      height: height,
      fit: BoxFit.contain,
      filterQuality: FilterQuality.medium,
      semanticLabel: semanticLabel,
      excludeFromSemantics: semanticLabel == null,
    );
  }
}
