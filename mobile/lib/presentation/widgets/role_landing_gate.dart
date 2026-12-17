import 'package:flutter/material.dart';

import '../../core/di/service_locator.dart';
import '../../domain/repositories/i_auth_repository.dart';
import '../../domain/services/role_landing_resolver.dart';
import '../screens/admin_dashboard_screen.dart';
import '../screens/doctor_dashboard_screen.dart';
import '../state/healty_app_state.dart';

/// Membuka dashboard sesuai peran sekali setelah masuk, seperti alur web.
///
/// Calon dokter (pasien yang memilih dokter saat masuk) tidak lewat sini: shell
/// utama sudah memakai navigasi dokter lewat [HealtyAppState.isDoctorRole].
/// Kegagalan mengambil peran tidak memblokir: pengguna tetap di beranda.
class RoleLandingGate extends StatefulWidget {
  const RoleLandingGate({
    super.key,
    required this.appState,
    required this.auth,
    required this.child,
    this.loadRole,
  });

  final HealtyAppState appState;
  final IAuthRepository auth;
  final Widget child;

  /// Pengambil peran (`null` jika tidak ada). Default: repository community.
  final Future<String?> Function()? loadRole;

  @override
  State<RoleLandingGate> createState() => _RoleLandingGateState();
}

class _RoleLandingGateState extends State<RoleLandingGate> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _resolve());
  }

  Future<void> _resolve() async {
    RoleLanding target;
    try {
      final role = await (widget.loadRole?.call() ?? _fetchCommunityRole());
      target = resolveRoleLanding(role);
    } catch (_) {
      target = RoleLanding.patient;
    }
    if (!mounted) return;
    // Setara web: setiap pasien masuk dihitung sebagai buka aplikasi (`/app`).
    widget.appState.recordPatientVisit('/app');
    switch (target) {
      case RoleLanding.admin:
        _push(AdminDashboardScreen(appState: widget.appState));
      case RoleLanding.doctor:
        _push(DoctorDashboardScreen(appState: widget.appState));
      case RoleLanding.patient:
        break;
    }
  }

  Future<String?> _fetchCommunityRole() async {
    final me = await ServiceLocator.communityRepository(auth: widget.auth)
        .fetchMeTyped();
    return me.role;
  }

  void _push(Widget screen) {
    Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => screen));
  }

  @override
  Widget build(BuildContext context) => widget.child;
}
