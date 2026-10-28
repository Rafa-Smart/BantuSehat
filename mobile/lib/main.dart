import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'core/theme/app_colors.dart';
import 'core/theme/app_typography.dart';
import 'core/widgets/floating_nav_dock.dart';
import 'presentation/screens/chat_screen.dart';
import 'presentation/screens/home_screen.dart';
import 'presentation/screens/radar_screen.dart';
import 'presentation/screens/scanner_hub_screen.dart';
import 'presentation/screens/soap_rme_screen.dart';
import 'presentation/state/healty_app_state.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  SystemChrome.setSystemUIOverlayStyle(
    const SystemUiOverlayStyle(
      statusBarColor: Colors.transparent,
      statusBarIconBrightness: Brightness.light,
      systemNavigationBarColor: AppColors.navy950,
      systemNavigationBarIconBrightness: Brightness.light,
    ),
  );

  runApp(const HealtyApp());
}

class HealtyApp extends StatefulWidget {
  const HealtyApp({super.key});

  @override
  State<HealtyApp> createState() => _HealtyAppState();
}

class _HealtyAppState extends State<HealtyApp> {
  late final HealtyAppState _appState;

  @override
  void initState() {
    super.initState();
    _appState = HealtyAppState();
  }

  @override
  void dispose() {
    _appState.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Healty - MediCore AI',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        brightness: Brightness.dark,
        scaffoldBackgroundColor: AppColors.navy950,
        primaryColor: AppColors.sky500,
        colorScheme: const ColorScheme.dark(
          primary: AppColors.sky500,
          secondary: AppColors.navy800,
          surface: AppColors.navy900,
          error: AppColors.triageRed,
        ),
        textTheme: TextTheme(
          displayLarge: AppTypography.displayLarge,
          headlineMedium: AppTypography.headlineMedium,
          titleLarge: AppTypography.titleLarge,
          titleMedium: AppTypography.titleMedium,
          bodyLarge: AppTypography.bodyLarge,
          bodyMedium: AppTypography.bodyMedium,
          bodySmall: AppTypography.bodySmall,
          labelSmall: AppTypography.caption,
        ),
      ),
      builder: (context, child) {
        return ScrollConfiguration(
          behavior: const _BouncingScrollBehavior(),
          child: child ?? const SizedBox.shrink(),
        );
      },
      home: _MainShell(appState: _appState),
    );
  }
}

class _BouncingScrollBehavior extends ScrollBehavior {
  const _BouncingScrollBehavior();

  @override
  ScrollPhysics getScrollPhysics(BuildContext context) {
    return const BouncingScrollPhysics();
  }
}

class _MainShell extends StatelessWidget {
  final HealtyAppState appState;

  const _MainShell({required this.appState});

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: appState,
      builder: (context, _) {
        final currentIdx = appState.currentTabIndex;

        final screens = [
          HomeScreen(appState: appState),
          ChatScreen(appState: appState),
          ScannerHubScreen(appState: appState),
          RadarScreen(appState: appState),
          SoapRmeScreen(appState: appState),
        ];

        return Scaffold(
          resizeToAvoidBottomInset: false,
          body: Container(
            decoration: const BoxDecoration(
              gradient: AppColors.canvasGradient,
            ),
            child: Stack(
              children: [
                IndexedStack(
                  index: currentIdx,
                  children: screens,
                ),
                Positioned(
                  left: 0,
                  right: 0,
                  bottom: 0,
                  child: FloatingNavDock(
                    currentIndex: currentIdx,
                    onIndexChanged: (newIdx) {
                      appState.setTabIndex(newIdx);
                    },
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );
  }
}
