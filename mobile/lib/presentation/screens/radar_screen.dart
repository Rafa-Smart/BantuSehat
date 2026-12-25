import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../core/network/phone_uri.dart';
import '../../core/widgets/loading/app_skeleton.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/button_in_button.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../core/widgets/glass_segmented_control.dart';
import '../../domain/entities/facility_entity.dart';
import '../../domain/entities/medicine_entity.dart';
import '../../domain/entities/user_location.dart';
import '../../domain/repositories/i_radar_repository.dart';
import '../../domain/services/radar_query_validation.dart';
import '../state/healty_app_state.dart';
import '../widgets/empty_state_card.dart';
import '../widgets/facility_map_view.dart';
import '../widgets/radar_location_panel.dart';
import '../widgets/radar_name_search_field.dart';
import '../widgets/radar_medicine_card.dart';
import 'medicine_detail_screen.dart';
import '../widgets/tab_state_builder.dart';
import '../widgets/clone_section_header.dart';
import 'reminder_screen.dart';

class RadarScreen extends StatefulWidget {
  final HealtyAppState appState;

  const RadarScreen({super.key, required this.appState});

  @override
  State<RadarScreen> createState() => _RadarScreenState();
}

class _RadarScreenState extends State<RadarScreen> {
  int _activeSegment = 0; // 0: Radar Faskes, 1: Direktori Obat BPOM
  String? _selectedFacilityFilter;
  double _selectedRadiusKm = radarRadiusDefaultKm;
  bool _requestedInitialLocation = false;
  String? _selectedDrugClassFilter;
  HealthcareFacilityEntity? _selectedFacility;
  final TextEditingController _medicineSearchController =
      TextEditingController();
  final TextEditingController _locationSearchController =
      TextEditingController();
  Timer? _medicineSearchDebounce;
  bool _isMedicineSearchDebouncing = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      _requestedInitialLocation = true;
      widget.appState.loadRadarNearby(forceCurrentLocation: true);
    });
  }

  @override
  void dispose() {
    _medicineSearchDebounce?.cancel();
    _medicineSearchController.dispose();
    _locationSearchController.dispose();
    super.dispose();
  }

  void _onMedicineSearchChanged(String value) {
    _medicineSearchDebounce?.cancel();
    final query = value.trim();
    if (query.isEmpty || query.length < 2) {
      if (_isMedicineSearchDebouncing) {
        setState(() => _isMedicineSearchDebouncing = false);
      }
      widget.appState.searchMedicines('');
      return;
    }
    setState(() => _isMedicineSearchDebouncing = true);
    // Invalidate any in-flight request and clear results for the previous
    // query before the debounce timer starts the next search.
    widget.appState.searchMedicines('');
    _medicineSearchDebounce = Timer(const Duration(milliseconds: 350), () {
      if (!mounted) return;
      setState(() => _isMedicineSearchDebouncing = false);
      widget.appState.searchMedicines(
        query,
        drugClass: _selectedDrugClassFilter,
      );
    });
  }

  void _submitMedicineSearch() {
    _medicineSearchDebounce?.cancel();
    if (_isMedicineSearchDebouncing) {
      setState(() => _isMedicineSearchDebouncing = false);
    }
    final query = _medicineSearchController.text.trim();
    if (query.length < 2) {
      _showActionMessage('Masukkan minimal 2 karakter untuk mencari obat.');
      return;
    }
    FocusScope.of(context).unfocus();
    widget.appState.searchMedicines(query, drugClass: _selectedDrugClassFilter);
  }

  void _searchLocation() {
    if (widget.appState.isLoadingRadar) return;
    final query = _locationSearchController.text.trim();
    if (query.isEmpty) {
      _showActionMessage(
        'Masukkan nama kota atau alamat untuk mencari lokasi.',
      );
      return;
    }
    FocusScope.of(context).unfocus();
    setState(() => _selectedFacility = null);
    widget.appState.searchRadarLocation(
      query,
      facilityType: _selectedFacilityFilter,
      radiusKm: _selectedRadiusKm,
    );
  }

  void _reloadFacilities({bool forceCurrentLocation = false}) {
    if (forceCurrentLocation) _locationSearchController.clear();
    setState(() => _selectedFacility = null);
    widget.appState.loadRadarNearby(
      forceCurrentLocation: forceCurrentLocation,
      facilityType: _selectedFacilityFilter,
      radiusKm: _selectedRadiusKm,
    );
  }

  void _selectCity(UserLocation city) {
    setState(() => _selectedFacility = null);
    _locationSearchController.clear();
    widget.appState.loadRadarNearby(
      lat: city.latitude,
      lng: city.longitude,
      locationLabel: city.label,
      isApproximate: city.isApproximate,
      facilityType: _selectedFacilityFilter,
      radiusKm: _selectedRadiusKm,
    );
  }

  /// Radius hasil bila lebih besar dari pilihan pengguna (pencarian diperluas otomatis).
  double? _expandedRadiusKm(RadarNearbyResultEntity result) {
    final used = result.radiusKm;
    return used != null && used > _selectedRadiusKm ? used : null;
  }

  void _broadenFacilitySearch() {
    setState(() {
      _selectedFacility = null;
      if (_selectedFacilityFilter != null) {
        _selectedFacilityFilter = null;
      } else {
        _selectedRadiusKm = radarRadiusOptionsKm.firstWhere(
          (radius) => radius > _selectedRadiusKm,
          orElse: () => _selectedRadiusKm,
        );
      }
    });
    _reloadFacilities();
  }

  Future<void> _openMaps(String? url) => _openExternalLink(
    url,
    unavailableMessage:
        'Rute peta belum tersedia atau tidak dapat dibuka di perangkat ini.',
  );

  Future<void> _openSourceLink(String? url) => _openExternalLink(
    url,
    unavailableMessage: 'Tautan sumber belum tersedia atau tidak dapat dibuka.',
  );

  Future<void> _openExternalLink(
    String? url, {
    required String unavailableMessage,
  }) async {
    final uri = url == null ? null : Uri.tryParse(url);
    if (uri == null ||
        (uri.scheme != 'https' && uri.scheme != 'http') ||
        uri.host.isEmpty) {
      _showActionMessage(unavailableMessage);
      return;
    }

    try {
      if (await launchUrl(uri, mode: LaunchMode.externalApplication)) {
        return;
      }
    } catch (_) {
      // Surface the same actionable message when the platform rejects a URL.
    }
    _showActionMessage(unavailableMessage);
  }

  Future<void> _makeCall(String? phone) async {
    final uri = safePhoneUri(phone);
    if (uri != null) {
      try {
        if (await launchUrl(uri)) return;
      } catch (_) {
        // Show a clear fallback below if the platform cannot place a call.
      }
    }
    _showActionMessage(
      'Panggilan tidak dapat dibuka. Periksa nomor atau gunakan aplikasi Telepon.',
    );
  }

  void _showActionMessage(String message) {
    if (!mounted) return;
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(content: Text(message), behavior: SnackBarBehavior.floating),
      );
  }

  @override
  Widget build(BuildContext context) {
    return TabStateBuilder(
      appState: widget.appState,
      tabIndex: 3,
      builder: (context, _) {
        final highContrast = MediaQuery.highContrastOf(context);
        final compactWidth = MediaQuery.sizeOf(context).width < 380;
        final result = widget.appState.radarResult;
        final isLoading =
            !_requestedInitialLocation || widget.appState.isLoadingRadar;
        final err = widget.appState.radarErrorMessage;
        final selectedFacilityId = _selectedFacility?.id;
        final selectedFacilityIsInResults =
            result?.facilities.any(
              (facility) => facility.id == selectedFacilityId,
            ) ??
            false;
        final remainingFacilities = result == null
            ? const <HealthcareFacilityEntity>[]
            : result.facilities
                  .where(
                    (facility) =>
                        !selectedFacilityIsInResults ||
                        facility.id != selectedFacilityId,
                  )
                  .toList();
        final horizontalGutter = compactWidth ? 16.0 : 20.0;

        return Scaffold(
          backgroundColor: Colors.transparent,
          body: SafeArea(
            bottom: false,
            child: CustomScrollView(
              physics: const BouncingScrollPhysics(),
              slivers: [
                SliverPadding(
                  padding: EdgeInsets.fromLTRB(
                    horizontalGutter,
                    10,
                    horizontalGutter,
                    0,
                  ),
                  sliver: SliverList.list(
                    children: [
                      _buildHeader(),
                      const SizedBox(height: 18),
                      _buildSegmentSwitch(),
                      const SizedBox(height: 16),
                      if (_activeSegment == 0) ...[
                        RadarLocationPanel(
                          location: _requestedInitialLocation
                              ? widget.appState.userLocation
                              : UserLocation.fallback,
                          isLoading: isLoading,
                          controller: _locationSearchController,
                          onUseGps: () =>
                              _reloadFacilities(forceCurrentLocation: true),
                          onSearchLocation: _searchLocation,
                          onSelectCity: _selectCity,
                        ),
                        const SizedBox(height: 12),
                        RadarNameSearchField(
                          initialValue: widget.appState.radarNameQuery,
                          enabled: !isLoading,
                          onSearch: (value) {
                            setState(() => _selectedFacility = null);
                            widget.appState.setRadarNameQuery(value);
                          },
                        ),
                        const SizedBox(height: 14),
                        _buildRadiusFilter(),
                        const SizedBox(height: 10),
                        _buildFacilityFilterChips(),
                        const SizedBox(height: 20),
                        if (isLoading)
                          _buildInlineLoading(
                            'Mencari fasilitas kesehatan di sekitar lokasi ini…',
                            verticalPadding: 40,
                          )
                        else if (err != null)
                          _buildErrorCard(
                            message: widget.appState.userLocation.isFallback
                                ? err
                                : null,
                            onRetry: _reloadFacilities,
                          )
                        else if (result != null) ...[
                          for (final warning in result.dataWarnings) ...[
                            _buildDataWarningCard(warning),
                            const SizedBox(height: 12),
                          ],
                          if (_expandedRadiusKm(result)
                              case final expanded?) ...[
                            _buildDataWarningCard(
                              'Tidak ada fasilitas dalam ${_selectedRadiusKm.toStringAsFixed(0)} km, jadi pencarian diperluas ke ${expanded.toStringAsFixed(0)} km. Yang terdekat tampil paling atas.',
                            ),
                            const SizedBox(height: 12),
                          ],
                          if (result.emergencyFacility != null) ...[
                            _buildEmergencySpotlight(result.emergencyFacility!),
                            const SizedBox(height: 20),
                          ],
                          FacilityMapView(
                            userLatitude: widget.appState.userLocation.latitude,
                            userLongitude:
                                widget.appState.userLocation.longitude,
                            radiusKm: result.radiusKm ?? _selectedRadiusKm,
                            isApproximateLocation:
                                widget.appState.userLocation.isApproximate,
                            facilities: result.facilities,
                            selectedFacilityId: _selectedFacility?.id,
                            onFacilityTap: (facility) {
                              HapticFeedback.selectionClick();
                              setState(() => _selectedFacility = facility);
                            },
                          ),
                          const SizedBox(height: 12),
                          if (selectedFacilityIsInResults &&
                              _selectedFacility != null) ...[
                            Container(
                              margin: const EdgeInsets.only(bottom: 8),
                              padding: const EdgeInsets.symmetric(
                                horizontal: 10,
                                vertical: 6,
                              ),
                              decoration: BoxDecoration(
                                color: highContrast
                                    ? Colors.white
                                    : AppColors.sky100,
                                borderRadius: BorderRadius.circular(999),
                                border: Border.all(
                                  color: highContrast
                                      ? AppColors.navy800
                                      : AppColors.sky200,
                                  width: highContrast ? 1.5 : 1,
                                ),
                              ),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  const Icon(
                                    Icons.location_on_rounded,
                                    size: 15,
                                    color: AppColors.navy800,
                                  ),
                                  const SizedBox(width: 5),
                                  Text(
                                    'Fasilitas dipilih',
                                    style: AppTypography.caption.copyWith(
                                      color: AppColors.navy800,
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            _buildFacilityCard(_selectedFacility!),
                            const SizedBox(height: 8),
                          ],
                          _buildFacilityListHeading(
                            remainingFacilities.length,
                            hasSelectedFacility: selectedFacilityIsInResults,
                          ),
                          if (remainingFacilities.isNotEmpty)
                            const SizedBox(height: 10),
                        ] else
                          _buildEmptyState(
                            'Periksa lokasi pencarian atau muat ulang untuk mencari lagi.',
                            title: 'Belum ada fasilitas ditemukan',
                            actionLabel: 'Coba cari lagi',
                            onPressed: _reloadFacilities,
                          ),
                      ] else ...[
                        _buildMedicineCatalogView(),
                      ],
                    ],
                  ),
                ),
                if (_activeSegment == 0 &&
                    result != null &&
                    !isLoading &&
                    err == null &&
                    remainingFacilities.isNotEmpty)
                  SliverPadding(
                    padding: EdgeInsets.symmetric(horizontal: horizontalGutter),
                    sliver: SliverList.builder(
                      itemCount: remainingFacilities.length,
                      itemBuilder: (context, index) {
                        final facility = remainingFacilities[index];
                        return KeyedSubtree(
                          key: ValueKey(facility.id),
                          child: _buildFacilityCard(facility),
                        );
                      },
                    ),
                  ),
                const SliverToBoxAdapter(child: SizedBox(height: 28)),
              ],
            ),
          ),
        );
      },
    );
  }

  Widget _buildHeader() {
    return const CloneSectionHeader(
      eyebrow: 'JELAJAHI LAYANAN',
      title: 'Radar kesehatan',
      description: 'Temukan fasilitas dan direktori obat.',
      glyph: '⌖',
    );
  }

  Widget _buildSegmentSwitch() {
    return GlassSegmentedControl(
      items: const [
        (label: 'Radar Faskes', icon: Icons.local_hospital_outlined),
        (label: 'Direktori Obat', icon: Icons.medication_outlined),
      ],
      selectedIndex: _activeSegment,
      onChanged: (index) {
        setState(() => _activeSegment = index);
        if (index == 1 && _medicineSearchController.text.trim().length < 2) {
          widget.appState.searchMedicines('');
        }
      },
    );
  }

  Widget _buildFacilityFilterChips() {
    final highContrast = MediaQuery.highContrastOf(context);
    final filters = ['Semua', 'Rumah Sakit', 'Puskesmas', 'Klinik', 'Apotek'];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Semantics(
          header: true,
          child: Text(
            'Jenis fasilitas',
            style: AppTypography.caption.copyWith(
              color: highContrast ? AppColors.textMain : AppColors.textMuted,
              fontWeight: FontWeight.w600,
            ),
          ),
        ),
        const SizedBox(height: 6),
        Wrap(
          spacing: 8,
          runSpacing: 6,
          children: filters.map((f) {
            final isSelected =
                (_selectedFacilityFilter == null && f == 'Semua') ||
                (_selectedFacilityFilter == f);

            return ConstrainedBox(
              constraints: const BoxConstraints(minHeight: 48),
              child: FilterChip(
                label: Text(f),
                selected: isSelected,
                onSelected: widget.appState.isLoadingRadar
                    ? null
                    : (selected) {
                        if (!selected || isSelected) return;
                        HapticFeedback.selectionClick();
                        setState(() {
                          _selectedFacilityFilter = f == 'Semua' ? null : f;
                          _selectedFacility = null;
                        });
                        _reloadFacilities();
                      },
                backgroundColor: highContrast
                    ? Colors.white
                    : AppColors.surfacePure.withValues(alpha: 0.72),
                selectedColor: AppColors.navy800,
                checkmarkColor: Colors.white,
                labelStyle: TextStyle(
                  color: isSelected
                      ? Colors.white
                      : highContrast
                      ? AppColors.textMain
                      : AppColors.textMuted,
                  fontSize: 12,
                  fontWeight: isSelected ? FontWeight.w700 : FontWeight.w500,
                ),
                side: BorderSide(
                  color: isSelected
                      ? AppColors.navy800
                      : highContrast
                      ? AppColors.textMain
                      : AppColors.sky200,
                  width: highContrast ? 1.5 : 1,
                ),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(20),
                ),
              ),
            );
          }).toList(),
        ),
      ],
    );
  }

  Widget _buildRadiusFilter() {
    final highContrast = MediaQuery.highContrastOf(context);
    const radii = radarRadiusOptionsKm;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Semantics(
          header: true,
          child: Text(
            'Radius pencarian',
            style: AppTypography.caption.copyWith(
              color: highContrast ? AppColors.textMain : AppColors.textMuted,
              fontWeight: FontWeight.w600,
            ),
          ),
        ),
        const SizedBox(height: 6),
        Wrap(
          spacing: 8,
          runSpacing: 6,
          children: radii.map((radius) {
            final selected = radius == _selectedRadiusKm;
            final label = '${radius.toStringAsFixed(0)} km';
            return ConstrainedBox(
              constraints: const BoxConstraints(minHeight: 48),
              child: ChoiceChip(
                label: Text(label),
                selected: selected,
                onSelected: widget.appState.isLoadingRadar
                    ? null
                    : (_) {
                        if (selected) return;
                        HapticFeedback.selectionClick();
                        setState(() {
                          _selectedRadiusKm = radius;
                          _selectedFacility = null;
                        });
                        _reloadFacilities();
                      },
                backgroundColor: highContrast
                    ? Colors.white
                    : AppColors.surfacePure.withValues(alpha: 0.72),
                selectedColor: AppColors.navy800,
                checkmarkColor: Colors.white,
                labelStyle: TextStyle(
                  color: selected
                      ? Colors.white
                      : highContrast
                      ? AppColors.textMain
                      : AppColors.textMuted,
                  fontSize: 12,
                  fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
                ),
                side: BorderSide(
                  color: highContrast
                      ? selected
                            ? AppColors.navy800
                            : AppColors.textMain
                      : selected
                      ? AppColors.navy800
                      : AppColors.sky200,
                  width: highContrast ? 1.5 : 1,
                ),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(20),
                ),
              ),
            );
          }).toList(),
        ),
      ],
    );
  }

  Widget _buildEmergencySpotlight(HealthcareFacilityEntity ef) {
    final highContrast = MediaQuery.highContrastOf(context);
    final textScale = MediaQuery.textScalerOf(context).scale(14) / 14;
    return FrostedGlassCard(
      backgroundColor: highContrast
          ? Colors.white
          : AppColors.rose500.withValues(alpha: 0.15),
      borderColor: highContrast
          ? AppColors.rose500
          : AppColors.rose500.withValues(alpha: 0.6),
      borderWidth: highContrast ? 2 : 1,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(6),
                decoration: const BoxDecoration(
                  color: AppColors.rose500,
                  shape: BoxShape.circle,
                ),
                child: const Icon(
                  Icons.local_hospital_rounded,
                  color: Colors.white,
                  size: 16,
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  'IGD 24 JAM TERDEKAT (GAWAT DARURAT)',
                  style: AppTypography.eyebrow.copyWith(
                    color: AppColors.rose500,
                    fontWeight: FontWeight.w800,
                    fontSize: 12,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Text(ef.name, style: AppTypography.heading2.copyWith(fontSize: 16)),
          const SizedBox(height: 4),
          Text(
            '${ef.address} • ${ef.formattedDistance}',
            style: TextStyle(
              color: highContrast ? AppColors.textMain : AppColors.textMuted,
              fontSize: 12,
            ),
          ),
          if (ef.source != null) ...[
            const SizedBox(height: 5),
            Text(
              'Sumber: ${ef.source}',
              style: AppTypography.caption.copyWith(
                color: highContrast ? AppColors.textMain : AppColors.textBody,
                fontSize: 12.5,
                height: 1.35,
              ),
            ),
          ],
          const SizedBox(height: 12),
          LayoutBuilder(
            builder: (context, constraints) {
              final stackActions =
                  constraints.maxWidth < 380 || textScale > 1.15;
              final phoneAction = safePhoneUri(ef.phone) == null
                  ? null
                  : ButtonInButton(
                      label: 'Telepon fasilitas',
                      icon: Icons.phone_in_talk_rounded,
                      onPressed: () => _makeCall(ef.phone),
                    );
              final routeAction = ef.routeUrl == null
                  ? _unavailableRouteStatus()
                  : ButtonInButton(
                      label: 'Rute Peta Maps',
                      icon: Icons.directions_rounded,
                      onPressed: () => _openMaps(ef.routeUrl),
                    );

              if (stackActions) {
                return Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    if (phoneAction != null) ...[
                      phoneAction,
                      const SizedBox(height: 10),
                    ],
                    routeAction,
                  ],
                );
              }

              return Row(
                children: [
                  if (phoneAction != null) ...[
                    Expanded(child: phoneAction),
                    const SizedBox(width: 10),
                  ],
                  Expanded(child: routeAction),
                ],
              );
            },
          ),
        ],
      ),
    );
  }

  Widget _unavailableRouteStatus() {
    final highContrast = MediaQuery.highContrastOf(context);
    return Semantics(
      label: 'Rute peta belum tersedia untuk fasilitas ini',
      child: Container(
        constraints: const BoxConstraints(minHeight: 48),
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
        decoration: BoxDecoration(
          color: highContrast ? Colors.white : AppColors.surfaceSoft,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(
            color: highContrast ? AppColors.textMain : AppColors.sky200,
            width: highContrast ? 1.5 : 1,
          ),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(
              Icons.directions_off_outlined,
              color: highContrast ? AppColors.textMain : AppColors.textMuted,
              size: 18,
            ),
            const SizedBox(width: 7),
            Text(
              'Rute belum tersedia',
              textAlign: TextAlign.center,
              style: AppTypography.bodySmall.copyWith(
                color: highContrast ? AppColors.textMain : AppColors.textMuted,
                fontWeight: FontWeight.w600,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildFacilityListHeading(
    int remainingCount, {
    required bool hasSelectedFacility,
  }) {
    if (remainingCount == 0) {
      if (hasSelectedFacility) return const SizedBox.shrink();
      final filter = _selectedFacilityFilter;
      final radius = _selectedRadiusKm.toStringAsFixed(0);
      final message = filter == null
          ? 'Tidak ada fasilitas kesehatan dalam radius $radius km.'
          : 'Tidak ada hasil untuk filter “$filter” dalam radius $radius km.';
      final emergencyNote =
          widget.appState.radarResult?.emergencyFacility != null
          ? ' IGD terverifikasi yang tersedia ditampilkan terpisah di atas.'
          : '';
      final canBroadenSearch = filter != null || _selectedRadiusKm < 50;
      return _buildEmptyState(
        '$message$emergencyNote',
        title: 'Hasil pencarian kosong',
        actionLabel: filter != null
            ? 'Tampilkan semua jenis'
            : _selectedRadiusKm < 50
            ? 'Perbesar radius'
            : 'Muat ulang pencarian',
        onPressed: canBroadenSearch
            ? _broadenFacilitySearch
            : () => _reloadFacilities(),
      );
    }

    return Text(
      hasSelectedFacility
          ? '$remainingCount fasilitas lainnya'
          : 'Ditemukan $remainingCount fasilitas di sekitar Anda',
      style: AppTypography.titleMedium.copyWith(
        color: AppColors.textMain,
        fontSize: 14,
      ),
    );
  }

  Widget _buildFacilityCard(HealthcareFacilityEntity f) {
    final highContrast = MediaQuery.highContrastOf(context);
    final textScale = MediaQuery.textScalerOf(context).scale(14) / 14;
    final distanceColor = highContrast ? AppColors.textMain : AppColors.sky500;
    final distanceBadge = Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(
        color: highContrast
            ? Colors.white
            : AppColors.sky500.withValues(alpha: 0.15),
        borderRadius: BorderRadius.circular(8),
        border: Border.all(
          color: highContrast
              ? AppColors.textMain
              : AppColors.sky500.withValues(alpha: 0.4),
          width: highContrast ? 1.5 : 1,
        ),
      ),
      child: Text(
        f.formattedDistance,
        style: TextStyle(
          color: distanceColor,
          fontWeight: FontWeight.w700,
          fontSize: 12,
        ),
      ),
    );
    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      child: FrostedGlassCard(
        useRepaintBoundary: false,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            LayoutBuilder(
              builder: (context, constraints) {
                final stackHeader =
                    constraints.maxWidth < 340 || textScale > 1.15;
                final name = Text(
                  f.name,
                  style: AppTypography.titleMedium.copyWith(fontSize: 15),
                );
                if (stackHeader) {
                  return Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [name, const SizedBox(height: 7), distanceBadge],
                  );
                }
                return Row(
                  children: [
                    Expanded(child: name),
                    const SizedBox(width: 8),
                    distanceBadge,
                  ],
                );
              },
            ),
            const SizedBox(height: 4),
            Text(
              '${f.facilityType} • ${f.address}',
              style: AppTypography.bodyMedium.copyWith(
                color: highContrast ? AppColors.textMain : AppColors.textMuted,
                height: 1.4,
              ),
            ),
            if (f.source != null) ...[
              const SizedBox(height: 5),
              Text(
                'Sumber: ${f.source}',
                style: TextStyle(
                  color: highContrast
                      ? AppColors.textMain
                      : AppColors.textSubtle,
                  fontSize: 12,
                ),
              ),
            ],
            const SizedBox(height: 10),
            Wrap(
              spacing: 7,
              runSpacing: 7,
              children: [
                _buildFacilitySourceChip(f),
                _buildFacilityStatusChip(
                  icon: Icons.schedule_rounded,
                  label: f.isOpen24h == true
                      ? 'Layanan 24 jam'
                      : f.isOpen24h == false
                      ? 'Bukan layanan 24 jam'
                      : 'Jam layanan belum diketahui',
                  color: f.isOpen24h == true
                      ? AppColors.triageGreen
                      : f.isOpen24h == false
                      ? AppColors.triageYellow
                      : AppColors.textMuted,
                ),
                if (f.hasEmergency != null ||
                    f.facilityType.toLowerCase().contains('rumah sakit') ||
                    f.facilityType.toLowerCase().contains('hospital'))
                  _buildFacilityStatusChip(
                    icon: Icons.local_hospital_outlined,
                    label: f.hasEmergency == true
                        ? 'IGD tersedia'
                        : f.hasEmergency == false
                        ? 'Tidak ada IGD'
                        : 'Status IGD belum diketahui',
                    color: f.hasEmergency == true
                        ? AppColors.triageGreen
                        : f.hasEmergency == false
                        ? AppColors.textMuted
                        : AppColors.triageYellow,
                  ),
              ],
            ),
            const SizedBox(height: 4),
            Align(
              alignment: AlignmentDirectional.centerEnd,
              child: Wrap(
                alignment: WrapAlignment.end,
                spacing: 8,
                runSpacing: 8,
                children: [
                  if (safePhoneUri(f.phone) != null)
                    OutlinedButton.icon(
                      style: OutlinedButton.styleFrom(
                        foregroundColor: highContrast
                            ? AppColors.textMain
                            : AppColors.navy800,
                        minimumSize: const Size(0, 48),
                        padding: const EdgeInsets.symmetric(horizontal: 14),
                        side: BorderSide(
                          color: highContrast
                              ? AppColors.textMain
                              : AppColors.sky200,
                          width: highContrast ? 1.5 : 1,
                        ),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(16),
                        ),
                      ),
                      onPressed: () => _makeCall(f.phone),
                      icon: const Icon(Icons.phone_rounded, size: 18),
                      label: const Text('Telepon'),
                    ),
                  if (f.routeUrl == null)
                    _unavailableRouteStatus()
                  else
                    FilledButton.tonalIcon(
                      style: FilledButton.styleFrom(
                        foregroundColor: highContrast
                            ? AppColors.textMain
                            : AppColors.navy800,
                        backgroundColor: highContrast
                            ? Colors.white
                            : AppColors.sky100,
                        minimumSize: const Size(0, 48),
                        padding: const EdgeInsets.symmetric(horizontal: 14),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(16),
                          side: highContrast
                              ? const BorderSide(
                                  color: AppColors.textMain,
                                  width: 1.5,
                                )
                              : BorderSide.none,
                        ),
                      ),
                      onPressed: () => _openMaps(f.routeUrl),
                      icon: const Icon(Icons.navigation_rounded, size: 18),
                      label: const Text('Lihat rute'),
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildFacilitySourceChip(HealthcareFacilityEntity f) {
    final info = describeFacilitySource(f.source);
    return _buildFacilityStatusChip(
      icon: info.verified ? Icons.verified_outlined : Icons.public_rounded,
      label: info.label,
      color: info.verified ? AppColors.triageGreen : AppColors.triageYellow,
    );
  }

  Widget _buildFacilityStatusChip({
    required IconData icon,
    required String label,
    required Color color,
  }) {
    final highContrast = MediaQuery.highContrastOf(context);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 6),
      decoration: BoxDecoration(
        color: highContrast ? Colors.white : color.withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(10),
        border: Border.all(
          color: highContrast
              ? AppColors.textMain
              : color.withValues(alpha: 0.28),
          width: highContrast ? 1.5 : 1,
        ),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(
            icon,
            size: 15,
            color: highContrast ? AppColors.textMain : color,
          ),
          const SizedBox(width: 5),
          Text(
            label,
            style: AppTypography.caption.copyWith(
              color: highContrast ? AppColors.textMain : color,
              fontWeight: FontWeight.w700,
            ),
          ),
        ],
      ),
    );
  }

  // --- Feature 5 Sub-mode: BPOM Medicine Catalog ---
  Widget _buildMedicineCatalogView() {
    final highContrast = MediaQuery.highContrastOf(context);
    final medicines = widget.appState.searchedMedicines;
    final isSearching =
        widget.appState.isSearchingMedicines || _isMedicineSearchDebouncing;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 14),
          decoration: BoxDecoration(
            color: highContrast
                ? Colors.white
                : AppColors.surfacePure.withValues(alpha: 0.78),
            borderRadius: BorderRadius.circular(16),
            border: Border.all(
              color: highContrast ? AppColors.textMain : AppColors.sky200,
            ),
          ),
          child: TextField(
            controller: _medicineSearchController,
            textInputAction: TextInputAction.search,
            textCapitalization: TextCapitalization.none,
            autocorrect: false,
            enableSuggestions: false,
            style: const TextStyle(color: AppColors.textMain, fontSize: 13),
            onChanged: _onMedicineSearchChanged,
            onSubmitted: (_) => _submitMedicineSearch(),
            decoration: InputDecoration(
              icon: Icon(
                Icons.search_rounded,
                color: highContrast ? AppColors.textMain : AppColors.sky500,
                size: 20,
              ),
              hintText: 'Nama generik, merek, atau indikasi...',
              hintStyle: TextStyle(
                color: highContrast ? AppColors.textMain : AppColors.textSubtle,
                fontSize: 12,
              ),
              border: InputBorder.none,
              suffixIcon: ValueListenableBuilder<TextEditingValue>(
                valueListenable: _medicineSearchController,
                builder: (context, value, _) => value.text.isEmpty
                    ? const SizedBox(width: 48)
                    : IconButton(
                        tooltip: 'Hapus pencarian',
                        constraints: const BoxConstraints.tightFor(
                          width: 48,
                          height: 48,
                        ),
                        icon: Icon(
                          Icons.close_rounded,
                          color: highContrast
                              ? AppColors.textMain
                              : AppColors.textMuted,
                          size: 19,
                        ),
                        onPressed: () {
                          _medicineSearchController.clear();
                          _onMedicineSearchChanged('');
                        },
                      ),
              ),
            ),
          ),
        ),
        const SizedBox(height: 12),
        _buildDrugClassChips(),
        const SizedBox(height: 16),
        if (isSearching)
          _buildInlineLoading('Mencari informasi obat terverifikasi…')
        else if (widget.appState.medicineSearchErrorMessage != null)
          _buildMedicineSearchError()
        else if (medicines.isEmpty)
          _buildEmptyState(
            widget.appState.medicineSearchQuery.trim().length < 2
                ? 'Masukkan sedikitnya 2 karakter. Hasil hanya ditampilkan bila data produk memiliki sumber BPOM dan tanggal verifikasi.'
                : 'Belum ditemukan produk yang cocok dengan data BPOM aktif dan sumber klinis terverifikasi. Coba nama generik atau ejaan lain; tanyakan pemilihan dan dosis obat kepada apoteker.',
            title: widget.appState.medicineSearchQuery.trim().length < 2
                ? 'Cari informasi obat'
                : 'Obat belum ditemukan',
            icon: Icons.medication_outlined,
          )
        else ...[
          Text(
            'Ditemukan ${medicines.length} produk dengan sumber dan tanggal verifikasi',
            style: AppTypography.caption.copyWith(
              color: highContrast ? AppColors.textMain : AppColors.textMuted,
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: 10),
          for (final medicine in medicines)
            RadarMedicineCard(
              med: medicine,
              onReminder: () => _openReminderForMedicine(medicine),
              onVerify: (uri) => _openSourceLink(uri.toString()),
              onDetail: medicine.catalogRef == null
                  ? null
                  : () => _openMedicineDetail(medicine),
            ),
        ],
      ],
    );
  }

  Widget _buildMedicineSearchError() {
    final highContrast = MediaQuery.highContrastOf(context);
    return Semantics(
      container: true,
      liveRegion: true,
      child: FrostedGlassCard(
        backgroundColor: highContrast
            ? Colors.white
            : AppColors.rose500.withValues(alpha: 0.12),
        borderColor: highContrast
            ? AppColors.textMain
            : AppColors.rose500.withValues(alpha: 0.45),
        borderWidth: highContrast ? 1.5 : 1,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'Pencarian obat belum berhasil',
              style: TextStyle(
                color: AppColors.textMain,
                fontWeight: FontWeight.w700,
              ),
            ),
            const SizedBox(height: 4),
            const Text(
              'Coba lagi beberapa saat. Periksa koneksi dan ejaan nama obat.',
              style: TextStyle(color: AppColors.textMain, fontSize: 12),
            ),
            const SizedBox(height: 10),
            SizedBox(
              width: double.infinity,
              child: OutlinedButton.icon(
                onPressed: () => widget.appState.searchMedicines(
                  _medicineSearchController.text,
                  drugClass: _selectedDrugClassFilter,
                ),
                icon: const Icon(Icons.refresh_rounded),
                label: const Text('Coba lagi'),
                style: OutlinedButton.styleFrom(
                  foregroundColor: AppColors.navy800,
                  minimumSize: const Size.fromHeight(48),
                  side: BorderSide(
                    color: highContrast
                        ? AppColors.textMain
                        : AppColors.navy800,
                    width: highContrast ? 1.5 : 1,
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildDrugClassChips() {
    final highContrast = MediaQuery.highContrastOf(context);
    final classes = ['Semua Golongan', 'Bebas', 'Bebas Terbatas', 'Keras'];

    return Wrap(
      spacing: 8,
      runSpacing: 6,
      children: classes.map((c) {
        final isSelected =
            (_selectedDrugClassFilter == null && c == 'Semua Golongan') ||
            (_selectedDrugClassFilter == c);

        return ConstrainedBox(
          constraints: const BoxConstraints(minHeight: 48),
          child: FilterChip(
            label: Text(c),
            selected: isSelected,
            onSelected: (selected) {
              if (!selected || isSelected) return;
              HapticFeedback.selectionClick();
              _medicineSearchDebounce?.cancel();
              setState(() {
                _selectedDrugClassFilter = c == 'Semua Golongan' ? null : c;
                _isMedicineSearchDebouncing = false;
              });
              final query = _medicineSearchController.text.trim();
              if (query.length < 2) {
                widget.appState.searchMedicines('');
              } else {
                widget.appState.searchMedicines(
                  query,
                  drugClass: _selectedDrugClassFilter,
                );
              }
            },
            backgroundColor: highContrast
                ? Colors.white
                : AppColors.surfacePure.withValues(alpha: 0.72),
            selectedColor: AppColors.navy800,
            checkmarkColor: Colors.white,
            labelStyle: TextStyle(
              color: isSelected
                  ? Colors.white
                  : highContrast
                  ? AppColors.textMain
                  : AppColors.textMuted,
              fontSize: 12,
              fontWeight: isSelected ? FontWeight.w700 : FontWeight.w500,
            ),
            side: BorderSide(
              color: isSelected
                  ? AppColors.navy800
                  : highContrast
                  ? AppColors.textMain
                  : AppColors.sky200,
              width: highContrast ? 1.5 : 1,
            ),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(20),
            ),
          ),
        );
      }).toList(),
    );
  }

  void _openMedicineDetail(MedicineEntity medicine) {
    final ref = medicine.catalogRef;
    if (ref == null) return;
    Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => MedicineDetailScreen(
          appState: widget.appState,
          productRef: ref,
          onReminder: _openReminderForMedicine,
          onVerify: (uri) => _openSourceLink(uri.toString()),
        ),
      ),
    );
  }

  void _openReminderForMedicine(MedicineEntity med) {
    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => ReminderScreen(
          appState: widget.appState,
          prefillTitle: med.genericName,
          prefillDosage: med.standardDosage,
        ),
      ),
    );
  }

  Widget _buildErrorCard({String? message, VoidCallback? onRetry}) {
    final highContrast = MediaQuery.highContrastOf(context);
    return Semantics(
      container: true,
      liveRegion: true,
      child: FrostedGlassCard(
        backgroundColor: highContrast
            ? Colors.white
            : AppColors.rose500.withValues(alpha: 0.15),
        borderColor: highContrast
            ? AppColors.textMain
            : AppColors.rose500.withValues(alpha: 0.4),
        borderWidth: highContrast ? 1.5 : 1,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'Fasilitas belum dapat dimuat',
              style: TextStyle(
                color: AppColors.textMain,
                fontWeight: FontWeight.w700,
              ),
            ),
            const SizedBox(height: 6),
            Text(
              message ??
                  'Periksa koneksi atau lokasi, lalu coba muat fasilitas lagi.',
              style: const TextStyle(color: AppColors.textMain, fontSize: 12),
            ),
            if (onRetry != null) ...[
              const SizedBox(height: 8),
              SizedBox(
                width: double.infinity,
                child: OutlinedButton.icon(
                  onPressed: onRetry,
                  icon: const Icon(Icons.refresh_rounded),
                  label: const Text('Coba lagi'),
                  style: OutlinedButton.styleFrom(
                    foregroundColor: AppColors.navy800,
                    minimumSize: const Size.fromHeight(48),
                    side: BorderSide(
                      color: highContrast
                          ? AppColors.textMain
                          : AppColors.navy800,
                      width: highContrast ? 1.5 : 1,
                    ),
                  ),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }

  Widget _buildInlineLoading(String message, {double verticalPadding = 30}) {
    final highContrast = MediaQuery.highContrastOf(context);
    return Semantics(
      container: true,
      liveRegion: true,
      label: message,
      child: ExcludeSemantics(
        child: Padding(
          padding: EdgeInsets.symmetric(vertical: verticalPadding),
          child: Center(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                ContentSkeleton(count: 1),
                const SizedBox(height: 12),
                Text(
                  message,
                  textAlign: TextAlign.center,
                  style: AppTypography.bodySmall.copyWith(
                    color: highContrast
                        ? AppColors.textMain
                        : AppColors.textMuted,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildDataWarningCard(String message) {
    final highContrast = MediaQuery.highContrastOf(context);
    return FrostedGlassCard(
      backgroundColor: highContrast
          ? Colors.white
          : AppColors.amber500.withValues(alpha: 0.12),
      borderColor: highContrast
          ? AppColors.textMain
          : AppColors.amber500.withValues(alpha: 0.38),
      borderWidth: highContrast ? 1.5 : 1,
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(
            Icons.info_outline_rounded,
            color: highContrast ? AppColors.textMain : AppColors.amber500,
            size: 18,
          ),
          const SizedBox(width: 9),
          Expanded(
            child: Text(
              message,
              style: const TextStyle(color: AppColors.textMain, fontSize: 12),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildEmptyState(
    String msg, {
    String? title,
    String? actionLabel,
    VoidCallback? onPressed,
    IconData icon = Icons.location_searching_rounded,
  }) {
    return Center(
      child: EmptyStateCard(
        icon: icon,
        title: title,
        message: msg,
        actionLabel: actionLabel,
        actionIcon: Icons.refresh_rounded,
        isActionPrimary: actionLabel != null && onPressed != null,
        onAction: onPressed,
      ),
    );
  }
}
