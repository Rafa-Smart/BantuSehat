import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';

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
  final BinoPose pose;
  final double? width;
  final double? height;
  final String? semanticLabel;

  const BinoMascot({
    super.key,
    this.pose = BinoPose.waving,
    this.width,
    this.height,
    this.semanticLabel,
  });

  String get _fileName => switch (pose) {
    BinoPose.avatar => 'smile',
    BinoPose.waving => 'wave',
    BinoPose.checklist => 'clipboard',
    BinoPose.firstAid => 'first-aid',
    _ => pose.name,
  };

  @override
  Widget build(BuildContext context) => SvgPicture.asset(
    'assets/mascot/animated/$_fileName.svg',
    width: width,
    height: height,
    fit: BoxFit.contain,
    semanticsLabel: semanticLabel,
    excludeFromSemantics: semanticLabel == null,
  );
}
