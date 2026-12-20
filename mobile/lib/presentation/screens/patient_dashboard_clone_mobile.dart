import 'dart:async';

import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/utils/uuid_v4.dart';
import '../../domain/entities/adherence_log_entity.dart';
import '../../domain/entities/community_entities.dart';
import '../../domain/entities/screening_entities.dart';
import '../../domain/entities/soap_entity.dart';
import '../state/healty_app_state.dart';
import '../widgets/home/dashboard_agenda_helpers.dart';
import '../widgets/home/dashboard_consult_card.dart';
import '../widgets/home/dashboard_dose_agenda.dart';
import '../widgets/home/dashboard_feature_section.dart';
import '../widgets/home/dashboard_feature_tile.dart';
import '../widgets/home/dashboard_header.dart';
import '../widgets/home/dashboard_screening_card.dart';
import '../widgets/home/dashboard_search_sheet.dart';
import '../widgets/home/dashboard_soap_card.dart';
import '../widgets/home/dashboard_style.dart';
import '../widgets/home/dashboard_summary_grid.dart';
import '../widgets/home/dashboard_week_agenda_card.dart';

/// Beranda pasien. Tata letak dan aksi di sini; perhitungan agenda ada di
/// `dashboard_dose_agenda.dart` dan setiap kartu ada di `widgets/home/`.
class PatientDashboardCloneMobile extends StatefulWidget {
  const PatientDashboardCloneMobile({
    super.key,
    required this.appState,
    required this.onScreening,
    required this.onScreeningHome,
    required this.onConsultation,
    required this.onReminders,
    required this.onEarlyDetection,
    required this.onVision,
    required this.onHearing,
    required this.onHeartRate,
    required this.onSos,
    required this.onChat,
    required this.onProfile,
    required this.onRecords,
  });

  final HealtyAppState appState;
  final void Function(String moduleId, String title) onScreening;
  final VoidCallback onScreeningHome;
  final VoidCallback onConsultation;
  final VoidCallback onReminders;
  final VoidCallback onEarlyDetection;
  final VoidCallback onVision;
  final VoidCallback onHearing;
  final VoidCallback onHeartRate;
  final VoidCallback onSos;
  final VoidCallback onChat;
  final VoidCallback onProfile;
  final VoidCallback onRecords;

  @override
  State<PatientDashboardCloneMobile> createState() =>
      _PatientDashboardCloneMobileState();
}

class _PatientDashboardCloneMobileState
    extends State<PatientDashboardCloneMobile> {
  /// Ketukan jam: menjaga status "terlewat" tetap sesuai waktu nyata.
  static const _clockInterval = Duration(seconds: 30);

  /// Pembaruan data pengingat & catatan di latar belakang.
  static const _refreshInterval = Duration(minutes: 1);

  Timer? _clock;
  Timer? _refresh;
  DateTime _now = DateTime.now();
  int _selected = DateTime.now().weekday - 1;
  bool _agendaOpen = false;
  List<AppointmentEntity> _appointments = const [];
  bool _loadingAppointments = false;
  List<ScreeningModuleEntity> _screeningModules = const [];

  HealtyAppState get _state => widget.appState;

  @override
  void initState() {
    super.initState();
    _clock = Timer.periodic(_clockInterval, (_) {
      if (mounted) setState(() => _now = DateTime.now());
    });
    _refresh = Timer.periodic(
      _refreshInterval,
      (_) => unawaited(_refreshAll()),
    );
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      unawaited(_state.syncReminders());
      unawaited(_refreshAll());
      unawaited(_loadScreeningModules());
    });
  }

  @override
  void dispose() {
    _clock?.cancel();
    _refresh?.cancel();
    super.dispose();
  }

  /// Muat ulang semua data ringkasan: pengingat, catatan, dan jadwal konsultasi.
  Future<void> _refreshAll() async {
    if (!_state.canLoadRemoteData) return;
    setState(() => _now = DateTime.now());
    await Future.wait<void>([
      _state.loadReminders(),
      _state.loadSoapHistory(),
      _loadAppointments(),
    ]);
  }

  Future<void> _loadAppointments() async {
    setState(() => _loadingAppointments = true);
    try {
      final items = await _state.communityRepository.fetchAppointmentsTyped();
      if (mounted) setState(() => _appointments = items);
    } catch (_) {
      // Bagian lain beranda tetap tampil bila jadwal gagal dimuat.
    } finally {
      if (mounted) setState(() => _loadingAppointments = false);
    }
  }

  Future<void> _loadScreeningModules() async {
    if (!_state.canLoadScreeningCatalog) return;
    try {
      final modules = await _state.getScreeningModules();
      if (mounted) setState(() => _screeningModules = modules);
    } catch (_) {
      // Tanpa katalog, kartu wawancara memakai pilihan bawaan.
    }
  }

  DateTime get _firstDay {
    final today = DateTime(_now.year, _now.month, _now.day);
    return today.subtract(Duration(days: today.weekday - 1));
  }

  bool _isDoseTaken(String reminderId, String time, DateTime date) =>
      _state.adherenceLogs.any(
        (log) =>
            log.reminderId == reminderId &&
            log.scheduledTime == time &&
            log.action == AdherenceAction.taken &&
            DateUtils.isSameDay(log.scheduledDate ?? log.recordedAt, date),
      );

  /// Catat dosis hari ini dari beranda (sama dengan "Sudah Dilakukan" di halaman pengingat).
  Future<void> _markDoseTaken(DashboardAgendaItem item) async {
    final reminderId = item.reminderId;
    if (reminderId == null) return;
    final messenger = ScaffoldMessenger.of(context);
    try {
      await _state.recordAdherence(
        id: generateUuidV4(),
        reminderId: reminderId,
        scheduledTime: item.time,
        action: AdherenceAction.taken,
      );
      messenger.showSnackBar(
        SnackBar(
          content: Text(
            'Ditandai sudah diminum: ${item.title} pukul ${item.time}.',
          ),
          behavior: SnackBarBehavior.floating,
        ),
      );
    } catch (_) {
      messenger.showSnackBar(
        const SnackBar(
          content: Text('Gagal mencatat dosis. Coba lagi.'),
          behavior: SnackBarBehavior.floating,
        ),
      );
    }
  }

  List<DashboardAgendaItem> _agendaFor(DateTime date) => buildDayAgenda(
    date: date,
    now: _now,
    reminders: _state.activeReminders,
    appointments: _appointments,
    isTaken: _isDoseTaken,
  );

  void _openSearch() {
    showDashboardSearchSheet(context, [
      DashboardSearchItem(
        label: 'Dashboard',
        icon: Icons.grid_view_outlined,
        action: () {},
      ),
      DashboardSearchItem(
        label: 'Skrining Kesehatan',
        icon: Icons.fact_check_outlined,
        action: widget.onScreeningHome,
      ),
      DashboardSearchItem(
        label: 'Konsultasi Online',
        icon: Icons.event_outlined,
        action: widget.onConsultation,
      ),
      DashboardSearchItem(
        label: 'Obat & Pengingat',
        icon: Icons.medication_outlined,
        action: widget.onReminders,
      ),
      DashboardSearchItem(
        label: 'Riwayat Kesehatan',
        icon: Icons.description_outlined,
        action: widget.onRecords,
      ),
      DashboardSearchItem(
        label: 'Jadwal',
        icon: Icons.calendar_month_outlined,
        action: widget.onReminders,
      ),
      DashboardSearchItem(
        label: 'Komunitas',
        icon: Icons.forum_outlined,
        action: widget.onChat,
      ),
      DashboardSearchItem(
        label: 'Pengaturan',
        icon: Icons.tune_outlined,
        action: widget.onProfile,
      ),
      DashboardSearchItem(
        label: 'Bantuan',
        icon: Icons.support_agent_outlined,
        action: widget.onChat,
      ),
      DashboardSearchItem(
        label: 'Tes Mata',
        icon: Icons.visibility_outlined,
        action: widget.onVision,
      ),
      DashboardSearchItem(
        label: 'Tes Pendengaran',
        icon: Icons.hearing_outlined,
        action: widget.onHearing,
      ),
      DashboardSearchItem(
        label: 'Detak Jantung',
        icon: Icons.monitor_heart_outlined,
        action: widget.onHeartRate,
      ),
      DashboardSearchItem(
        label: 'Diabetes Melitus',
        icon: Icons.bloodtype_outlined,
        action: () => widget.onScreening('diabetes', 'Diabetes Melitus'),
      ),
      DashboardSearchItem(
        label: 'Demam Berdarah',
        icon: Icons.coronavirus_outlined,
        action: () => widget.onScreening('dengue', 'Demam Berdarah'),
      ),
      DashboardSearchItem(
        label: 'Chat dengan Bino',
        icon: Icons.chat_bubble_outline,
        action: widget.onChat,
      ),
    ]);
  }

  @override
  Widget build(BuildContext context) {
    final weekDays = List.generate(7, (i) => _firstDay.add(Duration(days: i)));
    final agendaByDay = [for (final day in weekDays) _agendaFor(day)];
    return Theme(
      data: Theme.of(context).copyWith(
        textTheme: Theme.of(context).textTheme.apply(fontFamily: 'Figtree'),
      ),
      child: Scaffold(
        backgroundColor: AppColors.canvasGradStart,
        body: SafeArea(
          bottom: false,
          child: RefreshIndicator(
            onRefresh: _refreshAll,
            child: AnimatedBuilder(
              animation: _state,
              builder: (context, _) => ListView(
                physics: const AlwaysScrollableScrollPhysics(),
                padding: const EdgeInsets.fromLTRB(18, 14, 18, 24),
                children: _children(weekDays, agendaByDay),
              ),
            ),
          ),
        ),
      ),
    );
  }

  List<Widget> _children(
    List<DateTime> weekDays,
    List<List<DashboardAgendaItem>> agendaByDay,
  ) => [
    DashboardHeader(
      date: '${dashboardFullDays[_now.weekday - 1]}, ${dashboardDate(_now)}',
      greeting: dashboardGreeting(_now),
      onSos: widget.onSos,
      onProfile: widget.onProfile,
    ),
    const SizedBox(height: 14),
    _SearchPill(onTap: _openSearch),
    const SizedBox(height: 14),
    DashboardSummaryGrid(
      condition: _conditionText(),
      activeReminderCount: _state.activeReminders.length,
      nextVisitText: _nextVisitText(),
      lastScreeningText: _lastScreeningText(),
      onOpenRecords: widget.onRecords,
      onOpenReminders: widget.onReminders,
      onOpenConsultation: widget.onConsultation,
      onOpenScreening: widget.onScreeningHome,
      loadingHistory: _state.isLoadingSoapHistory,
      loadingReminders: _state.isLoadingReminders,
      loadingAppointments: _loadingAppointments,
    ),
    const SizedBox(height: 14),
    DashboardScreeningCard(onStart: widget.onScreeningHome),
    const SizedBox(height: 12),
    DashboardWeekAgendaCard(
      weekDays: weekDays,
      selectedIndex: _selected,
      todayIndex: _now.weekday - 1,
      agendaByDay: agendaByDay,
      agendaOpen: _agendaOpen,
      onSelectDay: (index) => setState(() {
        _selected = index;
        _agendaOpen = true;
      }),
      onToggleAgenda: () => setState(() => _agendaOpen = !_agendaOpen),
      onCloseAgenda: () => setState(() => _agendaOpen = false),
      onMarkTaken: _markDoseTaken,
      onOpenReminders: () {
        setState(() => _agendaOpen = false);
        widget.onReminders();
      },
      onOpenConsultation: () {
        setState(() => _agendaOpen = false);
        widget.onConsultation();
      },
    ),
    const SizedBox(height: 12),
    DashboardConsultCard(onTap: widget.onConsultation),
    const SizedBox(height: 12),
    DashboardSoapCard(
      latest: _latestSoap(),
      record: _state.soapRecord,
      onOpenRecords: widget.onRecords,
    ),
    const SizedBox(height: 12),
    DashboardFeatureSection(
      title: 'Deteksi Dini',
      onSeeAll: widget.onEarlyDetection,
      cards: [
        DashboardFeatureTile(
          asset: '510eb3ce',
          title: 'Tes Mata',
          subtitle: 'Ketajaman & buta warna',
          onTap: widget.onVision,
        ),
        DashboardFeatureTile(
          asset: '7a1adb45',
          title: 'Tes Pendengaran',
          subtitle: 'Deteksi gangguan dengar',
          onTap: widget.onHearing,
        ),
        DashboardFeatureTile(
          asset: '12e6fa55',
          title: 'Detak Jantung',
          subtitle: 'Kamera PPG + flash',
          onTap: widget.onHeartRate,
        ),
      ],
    ),
    const SizedBox(height: 12),
    DashboardFeatureSection(
      title: 'Wawancara',
      onSeeAll: widget.onScreeningHome,
      cards: _interviewCards(),
    ),
  ];

  List<Widget> _interviewCards() {
    if (_screeningModules.isEmpty) {
      return [
        DashboardFeatureTile(
          asset: 'b17421e2',
          title: 'Diabetes Melitus',
          subtitle: 'Gula darah & luka kaki',
          onTap: () => widget.onScreening('diabetes', 'Diabetes Melitus'),
        ),
        DashboardFeatureTile(
          asset: 'e58271fe',
          title: 'Demam Berdarah',
          subtitle: 'Fase kritis & tanda syok',
          onTap: () => widget.onScreening('dengue', 'Demam Berdarah'),
        ),
      ];
    }
    return [
      for (final module in _screeningModules)
        DashboardFeatureTile(
          title: module.title,
          subtitle: '${module.questionCount} pertanyaan',
          onTap: () => widget.onScreening(module.id, module.title),
        ),
    ];
  }

  /// Kondisi umum dari catatan terakhir. Riwayat beranda dipakai bila catatan
  /// lengkap belum dibuka di tab Catatan, sehingga nilainya tidak tertinggal.
  String _conditionText() {
    final impression = _state.soapRecord?.assessment.clinicalImpression;
    if (impression != null && impression.trim().isNotEmpty) return impression;
    final summary = _latestSoap()?.clinicalSummary.trim() ?? '';
    return summary.isEmpty ? 'Belum dinilai' : summary;
  }

  String _nextVisitText() {
    final next = nextConfirmedVisit(_appointments, _now);
    return next == null ? 'Belum ada' : '${dashboardDate(next)}, ${hhmm(next)}';
  }

  String _lastScreeningText() {
    final latest = latestHistoryDate(_state.soapHistoryItems);
    return latest == null ? 'Belum ada' : dashboardDate(latest);
  }

  SoapHistoryItemEntity? _latestSoap() =>
      latestSoapItem(_state.soapHistoryItems);
}

class _SearchPill extends StatelessWidget {
  const _SearchPill({required this.onTap});

  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => InkWell(
    onTap: onTap,
    borderRadius: BorderRadius.circular(999),
    child: Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 13),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: dashboardBorder),
      ),
      child: const Row(
        children: [
          Icon(Icons.search, color: dashboardMuted, size: 20),
          SizedBox(width: 10),
          Expanded(
            child: Text(
              'Cari skrining, konsultasi, obat…',
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(color: dashboardMuted, fontSize: 14),
            ),
          ),
        ],
      ),
    ),
  );
}
