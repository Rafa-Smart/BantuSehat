/// Bagian aplikasi Android yang bisa dituju dari href web `/app/...`.
enum AppSection { home, chat, scanner, radar, soap, reminders, screening, sos }

class AppDestination {
  const AppDestination(this.section, {this.scanTab, this.screeningModule});

  final AppSection section;
  final String? scanTab; // lab | derma | wound
  final String? screeningModule;
}

const _scanTabs = {'lab', 'derma', 'wound'};

/// Menerjemahkan href rute web ke tujuan Android; rute tak dikenal → beranda.
AppDestination appDestinationFromHref(String href) {
  final uri = Uri.tryParse(href.trim());
  if (uri == null) return const AppDestination(AppSection.home);
  final query = uri.queryParameters;
  switch (uri.path) {
    case '/app/scan':
    case '/app/pindai':
      final tab = query['tab'];
      return AppDestination(
        AppSection.scanner,
        scanTab: _scanTabs.contains(tab) ? tab : null,
      );
    case '/app/chat':
      return const AppDestination(AppSection.chat);
    case '/app/radar':
      return const AppDestination(AppSection.radar);
    case '/app/catatan':
      return const AppDestination(AppSection.soap);
    case '/app/pengingat':
      return const AppDestination(AppSection.reminders);
    case '/app/skrining':
      final module = query['module']?.trim();
      return AppDestination(
        AppSection.screening,
        screeningModule: module == null || module.isEmpty ? null : module,
      );
    default:
      return const AppDestination(AppSection.home);
  }
}
