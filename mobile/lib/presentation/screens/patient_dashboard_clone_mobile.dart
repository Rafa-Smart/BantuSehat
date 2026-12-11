import 'dart:async';

import 'package:flutter/material.dart';

import '../../domain/entities/reminder_entity.dart';
import '../../domain/entities/community_entities.dart';
import '../state/healty_app_state.dart';

const _blue = Color(0xff1478dc);
const _ink = Color(0xff08174a);
const _muted = Color(0xff5b6a91);
const _bg = Color(0xfff4f8fe);
const _border = Color(0xffe3ecf8);
const _days = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const _fullDays = [
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
  'Minggu',
];
const _months = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];
String _fmt(DateTime d) => '${d.day} ${_months[d.month - 1]}';
String _greeting() {
  final h = DateTime.now().hour;
  return 'Selamat ${h < 11
      ? 'pagi'
      : h < 15
      ? 'siang'
      : h < 18
      ? 'sore'
      : 'malam'}';
}

class PatientDashboardCloneMobile extends StatefulWidget {
  final HealtyAppState appState;
  final void Function(String, String) onScreening;
  final VoidCallback onScreeningHome,
      onConsultation,
      onReminders,
      onEarlyDetection,
      onVision,
      onHearing,
      onSos,
      onProfile,
      onScanner,
      onRadar,
      onChat,
      onRecords;
  final Widget legacy;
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
    required this.onSos,
    required this.onProfile,
    required this.onScanner,
    required this.onRadar,
    required this.onChat,
    required this.onRecords,
    required this.legacy,
  });
  @override
  State<PatientDashboardCloneMobile> createState() =>
      _PatientDashboardCloneMobileState();
}

class _PatientDashboardCloneMobileState
    extends State<PatientDashboardCloneMobile> {
  int selected = DateTime.now().weekday - 1;
  bool agendaOpen = false, soapOpen = false;
  List<AppointmentEntity> appointments = const [];
  DateTime get firstDay {
    final n = DateTime.now();
    return DateTime(n.year, n.month, n.day - (n.weekday - 1));
  }

  DateTime day(int index) => firstDay.add(Duration(days: index));
  List<({String title, String time, bool doctor})> agenda(DateTime date) {
    final rows = <({String title, String time, bool doctor})>[];
    for (final r in widget.appState.activeReminders) {
      final check = DateTime(date.year, date.month, date.day);
      if (check.isBefore(
        DateTime(r.startDate.year, r.startDate.month, r.startDate.day),
      )) {
        continue;
      }
      if (r.endDate != null &&
          check.isAfter(
            DateTime(r.endDate!.year, r.endDate!.month, r.endDate!.day),
          )) {
        continue;
      }
      for (final t in r.scheduledTimes) {
        if (ReminderEntity.isValidScheduledTime(t)) {
          rows.add((title: r.title, time: t, doctor: false));
        }
      }
    }
    for (final appointment in appointments) {
      if (appointment.status != 'confirmed' || appointment.slot == null) {
        continue;
      }
      final start = DateTime.tryParse(appointment.slot!.startsAt)?.toLocal();
      if (start == null ||
          start.year != date.year ||
          start.month != date.month ||
          start.day != date.day) {
        continue;
      }
      rows.add((
        title: appointment.doctorName == null
            ? 'Konsultasi Online'
            : 'Konsultasi ${appointment.doctorName}',
        time:
            '${start.hour.toString().padLeft(2, '0')}:${start.minute.toString().padLeft(2, '0')}',
        doctor: true,
      ));
    }
    rows.sort((a, b) => a.time.compareTo(b.time));
    return rows;
  }

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      unawaited(widget.appState.loadReminders());
      if (widget.appState.canLoadRemoteData) {
        unawaited(_loadSoap());
        unawaited(_loadAppointments());
      }
    });
  }

  Future<void> _loadSoap() async {
    await widget.appState.loadSoapHistory();
    final history = widget.appState.soapHistoryItems;
    if (history.isEmpty) return;
    final latest = ([
      ...history,
    ]..sort((a, b) => b.createdAt.compareTo(a.createdAt))).first;
    try {
      await widget.appState.openSavedSoapRecord(latest.recordId);
    } catch (_) {}
  }

  Future<void> _loadAppointments() async {
    try {
      final items = await widget.appState.communityRepository
          .fetchAppointmentsTyped();
      if (mounted) setState(() => appointments = items);
    } catch (_) {}
  }

  Widget _panel(
    Widget child, {
    EdgeInsets padding = const EdgeInsets.all(16),
  }) => Container(
    padding: padding,
    decoration: BoxDecoration(
      color: Colors.white,
      border: Border.all(color: _border),
      borderRadius: BorderRadius.circular(20),
    ),
    child: child,
  );
  Widget _section(String title, VoidCallback onAll, List<Widget> cards) =>
      Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Wrap(
            alignment: WrapAlignment.spaceBetween,
            crossAxisAlignment: WrapCrossAlignment.center,
            spacing: 8,
            children: [
              Text(
                title,
                style: const TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.w800,
                  color: _ink,
                ),
              ),
              TextButton(
                onPressed: onAll,
                child: const Text(
                  'Semua',
                  style: TextStyle(color: _blue, fontWeight: FontWeight.w700),
                ),
              ),
            ],
          ),
          Row(
            children: [
              for (var i = 0; i < cards.length; i++) ...[
                if (i > 0) const SizedBox(width: 12),
                Expanded(child: cards[i]),
              ],
            ],
          ),
        ],
      );
  Widget _feature(
    String asset,
    String title,
    String subtitle,
    VoidCallback action,
  ) => InkWell(
    onTap: action,
    borderRadius: BorderRadius.circular(20),
    child: _panel(
      Column(
        children: [
          SizedBox(
            height: 80,
            child: Image.asset(
              'assets/dashboard-clone/$asset.webp',
              fit: BoxFit.contain,
            ),
          ),
          Text(
            title,
            textAlign: TextAlign.center,
            style: const TextStyle(
              fontSize: 13,
              fontWeight: FontWeight.w700,
              color: _ink,
            ),
          ),
          Text(
            subtitle,
            textAlign: TextAlign.center,
            style: const TextStyle(fontSize: 11, color: _muted),
          ),
        ],
      ),
      padding: const EdgeInsets.all(9),
    ),
  );
  @override
  Widget build(BuildContext context) {
    final n = DateTime.now();
    final today = day(selected);
    final events = agenda(today);
    final history = widget.appState.soapHistoryItems;
    final latest = history.isEmpty
        ? null
        : ([
            ...history,
          ]..sort((a, b) => b.createdAt.compareTo(a.createdAt))).first;
    return Theme(
      data: Theme.of(context).copyWith(
        textTheme: Theme.of(context).textTheme.apply(fontFamily: 'Figtree'),
      ),
      child: Scaffold(
        backgroundColor: _bg,
        body: SafeArea(
          bottom: false,
          child: AnimatedBuilder(
            animation: widget.appState,
            builder: (context, _) => ListView(
              padding: const EdgeInsets.fromLTRB(18, 14, 18, 110),
              children: [
                Wrap(
                  alignment: WrapAlignment.spaceBetween,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          '${_fullDays[n.weekday - 1]}, ${n.day} ${_months[n.month - 1]}',
                          style: const TextStyle(fontSize: 12, color: _muted),
                        ),
                        Text(
                          _greeting(),
                          style: const TextStyle(
                            fontSize: 23,
                            fontWeight: FontWeight.w800,
                            color: _ink,
                          ),
                        ),
                      ],
                    ),
                    TextButton.icon(
                      onPressed: widget.onSos,
                      icon: const Icon(
                        Icons.circle,
                        size: 9,
                        color: Colors.red,
                      ),
                      label: const Text('SOS 119'),
                      style: TextButton.styleFrom(
                        backgroundColor: Colors.white,
                        foregroundColor: const Color(0xffb42318),
                      ),
                    ),
                    IconButton(
                      tooltip: 'Akun',
                      onPressed: widget.onProfile,
                      icon: const Icon(
                        Icons.account_circle_outlined,
                        color: _ink,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 14),
                Container(
                  height: 182,
                  clipBehavior: Clip.antiAlias,
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(34),
                    gradient: const LinearGradient(
                      colors: [Color(0xff0b4fa8), Color(0xff2290f0)],
                    ),
                  ),
                  child: Stack(
                    children: [
                      Positioned(
                        left: 22,
                        top: 24,
                        child: Text(
                          'Cek kesehatanmu\nhari ini',
                          style: const TextStyle(
                            color: Colors.white,
                            fontSize: 20,
                            fontWeight: FontWeight.w800,
                            height: 1.2,
                          ),
                        ),
                      ),
                      Positioned(
                        right: 0,
                        bottom: 0,
                        child: Image.asset(
                          'assets/dashboard-clone/c578557c.webp',
                          height: 182,
                        ),
                      ),
                      Positioned(
                        left: 0,
                        bottom: 0,
                        child: ElevatedButton(
                          onPressed: widget.onScreeningHome,
                          style: ElevatedButton.styleFrom(
                            backgroundColor: _ink,
                            foregroundColor: Colors.white,
                            shape: const RoundedRectangleBorder(
                              borderRadius: BorderRadius.only(
                                topRight: Radius.circular(28),
                              ),
                            ),
                            padding: const EdgeInsets.symmetric(
                              horizontal: 25,
                              vertical: 14,
                            ),
                          ),
                          child: const Text('Mulai skrining'),
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 12),
                _panel(
                  Column(
                    children: [
                      Material(
                        color: Colors.transparent,
                        child: ListTile(
                          contentPadding: EdgeInsets.zero,
                          leading: const Icon(
                            Icons.document_scanner_outlined,
                            color: _blue,
                          ),
                          title: const Text('Pindai kesehatan'),
                          trailing: const Icon(
                            Icons.chevron_right,
                            color: _blue,
                          ),
                          onTap: widget.onScanner,
                        ),
                      ),
                      const Divider(height: 1, color: _border),
                      Material(
                        color: Colors.transparent,
                        child: ListTile(
                          contentPadding: EdgeInsets.zero,
                          leading: const Icon(
                            Icons.location_on_outlined,
                            color: _blue,
                          ),
                          title: const Text('Radar kesehatan'),
                          trailing: const Icon(
                            Icons.chevron_right,
                            color: _blue,
                          ),
                          onTap: widget.onRadar,
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 12),
                _panel(
                  Column(
                    children: [
                      Wrap(
                        alignment: WrapAlignment.spaceBetween,
                        spacing: 8,
                        runSpacing: 4,
                        children: [
                          const Text(
                            'Jadwal Minggu Ini',
                            style: TextStyle(
                              fontSize: 16,
                              fontWeight: FontWeight.w800,
                              color: _ink,
                            ),
                          ),
                          Text(
                            '${_fmt(day(0))} – ${_fmt(day(6))}',
                            style: const TextStyle(fontSize: 12, color: _muted),
                          ),
                        ],
                      ),
                      const SizedBox(height: 10),
                      Row(
                        children: [
                          for (var i = 0; i < 7; i++)
                            Expanded(
                              child: InkWell(
                                onTap: () => setState(() {
                                  selected = i;
                                  agendaOpen = true;
                                }),
                                child: Column(
                                  children: [
                                    Text(
                                      _days[i],
                                      style: const TextStyle(
                                        fontSize: 10,
                                        color: _muted,
                                      ),
                                    ),
                                    const SizedBox(height: 7),
                                    Container(
                                      width: 32,
                                      height: 32,
                                      alignment: Alignment.center,
                                      decoration: BoxDecoration(
                                        color: selected == i
                                            ? _blue
                                            : Colors.transparent,
                                        shape: BoxShape.circle,
                                      ),
                                      child: Text(
                                        '${day(i).day}',
                                        style: TextStyle(
                                          fontSize: 15,
                                          fontWeight: FontWeight.w700,
                                          color: selected == i
                                              ? Colors.white
                                              : _ink,
                                        ),
                                      ),
                                    ),
                                    const SizedBox(height: 4),
                                    CircleAvatar(
                                      radius: 2,
                                      backgroundColor: agenda(day(i)).isNotEmpty
                                          ? _blue
                                          : Colors.transparent,
                                    ),
                                  ],
                                ),
                              ),
                            ),
                        ],
                      ),
                      const Divider(height: 16, color: _border),
                      InkWell(
                        onTap: () => setState(() => agendaOpen = !agendaOpen),
                        child: Padding(
                          padding: const EdgeInsets.symmetric(vertical: 5),
                          child: Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Expanded(
                                child: Text(
                                  '${selected == n.weekday - 1 ? 'Hari ini' : _fullDays[selected]} · ${events.length} agenda',
                                  maxLines: 2,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    fontSize: 13,
                                    fontWeight: FontWeight.w700,
                                    color: _ink,
                                  ),
                                ),
                              ),
                              Icon(
                                agendaOpen
                                    ? Icons.keyboard_arrow_up
                                    : Icons.keyboard_arrow_down,
                                color: _blue,
                              ),
                            ],
                          ),
                        ),
                      ),
                      if (agendaOpen) ...[
                        if (events.isEmpty)
                          const Padding(
                            padding: EdgeInsets.all(8),
                            child: Text(
                              'Belum ada jadwal pada hari ini.',
                              style: TextStyle(color: _muted),
                            ),
                          ),
                        for (final event in events)
                          ListTile(
                            contentPadding: EdgeInsets.zero,
                            dense: true,
                            leading: Text(
                              event.time,
                              style: const TextStyle(
                                color: _blue,
                                fontWeight: FontWeight.w800,
                              ),
                            ),
                            title: Text(event.title),
                            subtitle: Text(
                              event.doctor
                                  ? 'Via aplikasi'
                                  : 'Buka pengingat untuk mencatat',
                            ),
                            trailing: const Icon(
                              Icons.chevron_right,
                              color: _blue,
                            ),
                            onTap: event.doctor
                                ? widget.onConsultation
                                : widget.onReminders,
                          ),
                      ],
                    ],
                  ),
                ),
                const SizedBox(height: 12),
                InkWell(
                  onTap: widget.onConsultation,
                  borderRadius: BorderRadius.circular(20),
                  child: _panel(
                    Row(
                      children: [
                        const CircleAvatar(
                          backgroundColor: Color(0xffeef5ff),
                          child: Icon(Icons.chat_bubble_outline, color: _blue),
                        ),
                        const SizedBox(width: 12),
                        const Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'Konsultasi dengan Dokter',
                                style: TextStyle(
                                  fontSize: 15,
                                  fontWeight: FontWeight.w700,
                                  color: _ink,
                                ),
                              ),
                              Text(
                                'Online kapan saja, di mana saja',
                                style: TextStyle(fontSize: 12, color: _muted),
                              ),
                            ],
                          ),
                        ),
                        const CircleAvatar(
                          backgroundColor: _blue,
                          child: Icon(Icons.chevron_right, color: Colors.white),
                        ),
                      ],
                    ),
                    padding: const EdgeInsets.all(14),
                  ),
                ),
                const SizedBox(height: 12),
                _panel(
                  Column(
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                const Text(
                                  'Catatan SOAP',
                                  style: TextStyle(
                                    fontSize: 16,
                                    fontWeight: FontWeight.w800,
                                    color: _ink,
                                  ),
                                ),
                                Text(
                                  latest == null
                                      ? 'Belum ada catatan'
                                      : 'Terbaru · ${latest.createdAt.length >= 10 ? latest.createdAt.substring(0, 10) : latest.createdAt}',
                                  style: const TextStyle(
                                    fontSize: 12,
                                    color: _muted,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          IconButton(
                            onPressed: widget.onRecords,
                            tooltip: 'Buka catatan dan bagikan QR',
                            icon: const Icon(Icons.qr_code, color: _blue),
                          ),
                        ],
                      ),
                      if (latest != null)
                        InkWell(
                          onTap: () => setState(() => soapOpen = !soapOpen),
                          child: Container(
                            padding: const EdgeInsets.all(12),
                            decoration: BoxDecoration(
                              color: const Color(0xfff7faff),
                              borderRadius: BorderRadius.circular(16),
                            ),
                            child: Row(
                              children: [
                                for (final letter in ['S', 'O', 'A', 'P'])
                                  CircleAvatar(
                                    radius: 10,
                                    backgroundColor: _blue,
                                    child: Text(
                                      letter,
                                      style: const TextStyle(
                                        fontSize: 10,
                                        color: Colors.white,
                                      ),
                                    ),
                                  ),
                                const SizedBox(width: 8),
                                Expanded(
                                  child: Text(
                                    latest.clinicalSummary.isNotEmpty
                                        ? latest.clinicalSummary
                                        : latest.chiefComplaint,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(fontSize: 13),
                                  ),
                                ),
                                Icon(
                                  soapOpen
                                      ? Icons.keyboard_arrow_up
                                      : Icons.keyboard_arrow_down,
                                ),
                              ],
                            ),
                          ),
                        ),
                      if (soapOpen && latest != null)
                        Padding(
                          padding: const EdgeInsets.all(10),
                          child: Text(
                            widget.appState.soapRecord?.recordId ==
                                    latest.recordId
                                ? 'S · Subjektif: ${widget.appState.soapRecord!.subjective.chiefComplaint}\nO · Objektif: ${widget.appState.soapRecord!.objective.summary}\nA · Asesmen: ${widget.appState.soapRecord!.assessment.clinicalImpression}\nP · Rencana: ${widget.appState.soapRecord!.plan.referralRecommendation}'
                                : 'Keluhan: ${latest.chiefComplaint}\nRingkasan: ${latest.clinicalSummary}',
                            style: const TextStyle(fontSize: 13),
                          ),
                        ),
                      if (latest == null)
                        const Text(
                          'Catatan SOAP akan muncul setelah disimpan.',
                          style: TextStyle(color: _muted, fontSize: 13),
                        ),
                      const Divider(color: _border),
                      InkWell(
                        onTap: widget.onRecords,
                        child: const Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Expanded(
                              child: Text(
                                'Buka catatan lengkap',
                                style: TextStyle(
                                  color: _blue,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ),
                            Icon(Icons.chevron_right, color: _blue),
                          ],
                        ),
                      ),
                    ],
                  ),
                  padding: const EdgeInsets.fromLTRB(16, 16, 16, 10),
                ),
                const SizedBox(height: 12),
                _section('Deteksi Dini', widget.onEarlyDetection, [
                  _feature(
                    '510eb3ce',
                    'Tes Mata',
                    'Ketajaman & buta warna',
                    widget.onVision,
                  ),
                  _feature(
                    '7a1adb45',
                    'Tes Pendengaran',
                    'Deteksi gangguan dengar',
                    widget.onHearing,
                  ),
                ]),
                const SizedBox(height: 12),
                _section('Wawancara', widget.onScreeningHome, [
                  _feature(
                    'b17421e2',
                    'Diabetes Melitus',
                    'Gula darah & luka kaki',
                    () => widget.onScreening('diabetes', 'Diabetes Melitus'),
                  ),
                  _feature(
                    'e58271fe',
                    'Demam Berdarah',
                    'Fase kritis & tanda syok',
                    () => widget.onScreening('dengue', 'Demam Berdarah'),
                  ),
                ]),
                const SizedBox(height: 18),
                ExpansionTile(
                  title: const Text(
                    'Fitur BantuSehat lainnya',
                    style: TextStyle(color: _blue, fontWeight: FontWeight.w700),
                  ),
                  children: [SizedBox(height: 1000, child: widget.legacy)],
                ),
              ],
            ),
          ),
        ),
        bottomNavigationBar: SafeArea(
          top: false,
          child: Container(
            height: 70,
            decoration: const BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.vertical(top: Radius.circular(26)),
            ),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceAround,
              children: [
                Expanded(
                  child: _tab(
                    Icons.home_outlined,
                    'Beranda',
                    () => setState(() {}),
                  ),
                ),
                Expanded(
                  child: _tab(
                    Icons.favorite_border,
                    'Skrining',
                    widget.onScreeningHome,
                  ),
                ),
                SizedBox(
                  width: 56,
                  child: InkWell(
                    onTap: widget.onChat,
                    child: Image.asset(
                      'assets/dashboard-clone/3ce15641.webp',
                      width: 56,
                      height: 56,
                    ),
                  ),
                ),
                Expanded(
                  child: _tab(
                    Icons.chat_bubble_outline,
                    'Konsultasi',
                    widget.onConsultation,
                  ),
                ),
                Expanded(
                  child: _tab(
                    Icons.description_outlined,
                    'Riwayat',
                    widget.onRecords,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _tab(IconData icon, String label, VoidCallback onTap) => InkWell(
    onTap: onTap,
    child: Column(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        Icon(icon, color: _blue),
        Text(
          label,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: const TextStyle(fontSize: 10, color: _muted),
        ),
      ],
    ),
  );
}
