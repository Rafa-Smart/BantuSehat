import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'app/healty_app.dart';
import 'core/network/api_endpoints.dart';
import 'core/theme/app_colors.dart';

export 'app/healty_app.dart' show HealtyApp;

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await ApiEndpoints.init();
  SystemChrome.setSystemUIOverlayStyle(
    const SystemUiOverlayStyle(
      statusBarColor: Colors.transparent,
      statusBarIconBrightness: Brightness.dark,
      systemNavigationBarColor: AppColors.canvasBg,
      systemNavigationBarIconBrightness: Brightness.dark,
    ),
  );

  runApp(const HealtyApp());
}
