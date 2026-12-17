import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/loading/app_skeleton.dart';
import '../../domain/entities/facility_entity.dart';

/// Peta OpenStreetMap berisi posisi pengguna dan pin faskes.
/// Merah = IGD/emergency, hijau = apotek, biru = faskes lain.
class FacilityMapView extends StatefulWidget {
  final double userLatitude;
  final double userLongitude;
  final double? radiusKm;
  final bool isApproximateLocation;
  final List<HealthcareFacilityEntity> facilities;
  final ValueChanged<HealthcareFacilityEntity> onFacilityTap;
  final String? selectedFacilityId;

  const FacilityMapView({
    super.key,
    required this.userLatitude,
    required this.userLongitude,
    this.radiusKm,
    this.isApproximateLocation = false,
    required this.facilities,
    required this.onFacilityTap,
    this.selectedFacilityId,
  });

  static Color colorFor(HealthcareFacilityEntity f) {
    if (isVerifiedEmergency(f)) {
      return AppColors.rose500;
    }
    if (f.facilityType == 'Apotek') return AppColors.kemenkesGreen;
    return AppColors.sky500;
  }

  static bool isVerifiedEmergency(HealthcareFacilityEntity f) =>
      f.hasEmergency == true &&
      f.source?.startsWith('Terverifikasi Kemenkes;') == true;

  static IconData iconFor(HealthcareFacilityEntity f) {
    if (isVerifiedEmergency(f)) {
      return Icons.emergency_rounded;
    }
    if (f.facilityType == 'Apotek') return Icons.local_pharmacy_rounded;
    return Icons.local_hospital_rounded;
  }

  @override
  State<FacilityMapView> createState() => _FacilityMapViewState();
}

class _FacilityMapViewState extends State<FacilityMapView> {
  static const int _maxMapFacilityMarkers = 100;

  final MapController _mapController = MapController();
  final StreamController<void> _tileResetController =
      StreamController<void>.broadcast();
  bool _hasTileError = false;

  List<HealthcareFacilityEntity> get _mapFacilities {
    final visible = widget.facilities
        .take(_maxMapFacilityMarkers)
        .toList(growable: false);
    final selectedId = widget.selectedFacilityId;
    if (selectedId == null ||
        visible.any((facility) => facility.id == selectedId)) {
      return visible;
    }

    for (final facility in widget.facilities) {
      if (facility.id == selectedId) return [...visible, facility];
    }
    return visible;
  }

  @override
  void didUpdateWidget(covariant FacilityMapView oldWidget) {
    super.didUpdateWidget(oldWidget);
    final locationChanged =
        oldWidget.userLatitude != widget.userLatitude ||
        oldWidget.userLongitude != widget.userLongitude;
    final selectionChanged =
        oldWidget.selectedFacilityId != widget.selectedFacilityId;
    final radiusChanged = oldWidget.radiusKm != widget.radiusKm;
    if (!locationChanged && !radiusChanged && !selectionChanged) return;

    if (locationChanged) {
      _hasTileError = false;
      _tileResetController.add(null);
    }
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      if (locationChanged || radiusChanged) {
        final center = LatLng(widget.userLatitude, widget.userLongitude);
        final fit = _radiusFit(center);
        if (fit != null) {
          _mapController.fitCamera(fit);
        } else {
          _mapController.move(center, 14);
        }
      } else if (selectionChanged && widget.selectedFacilityId != null) {
        for (final facility in widget.facilities) {
          if (facility.id != widget.selectedFacilityId) continue;
          _mapController.move(
            LatLng(facility.latitude, facility.longitude),
            _mapController.camera.zoom,
          );
          break;
        }
      }
    });
  }

  CameraFit? _radiusFit(LatLng center) {
    final radius = widget.radiusKm;
    if (radius == null) return null;
    return CameraFit.coordinates(
      coordinates: [
        for (final heading in [0, 90, 180, 270])
          const Distance().offset(center, radius * 1000, heading),
      ],
      padding: const EdgeInsets.all(16),
      maxZoom: 14,
    );
  }

  @override
  void dispose() {
    _tileResetController.close();
    _mapController.dispose();
    super.dispose();
  }

  void _onTileError(TileImage tile, Object error, StackTrace? stackTrace) {
    if (!mounted || _hasTileError) return;
    setState(() => _hasTileError = true);
  }

  void _retryTiles() {
    setState(() {
      _hasTileError = false;
    });
    _tileResetController.add(null);
  }

  static Color colorFor(HealthcareFacilityEntity f) {
    if (isVerifiedEmergency(f)) {
      return AppColors.rose500;
    }
    if (f.facilityType == 'Apotek') return AppColors.kemenkesGreen;
    return AppColors.sky500;
  }

  static bool isVerifiedEmergency(HealthcareFacilityEntity f) =>
      f.hasEmergency == true &&
      f.source?.startsWith('Terverifikasi Kemenkes;') == true;

  static IconData iconFor(HealthcareFacilityEntity f) {
    if (isVerifiedEmergency(f)) {
      return Icons.emergency_rounded;
    }
    if (f.facilityType == 'Apotek') return Icons.local_pharmacy_rounded;
    return Icons.local_hospital_rounded;
  }

  @override
  Widget build(BuildContext context) {
    final user = LatLng(widget.userLatitude, widget.userLongitude);
    final highContrast = MediaQuery.highContrastOf(context);
    final mapFacilities = _mapFacilities;
    final hasUnmappedFacilities =
        widget.facilities.length > _maxMapFacilityMarkers;
    final markerCountDescription = mapFacilities.length > _maxMapFacilityMarkers
        ? '$_maxMapFacilityMarkers fasilitas terdekat dan fasilitas terpilih'
        : '${mapFacilities.length} fasilitas terdekat';
    final markerSummary = mapFacilities.length > _maxMapFacilityMarkers
        ? '$_maxMapFacilityMarkers terdekat + pilihan'
        : '${mapFacilities.length} terdekat';
    final mapHeight = (MediaQuery.sizeOf(context).height * 0.34)
        .clamp(220.0, 320.0)
        .toDouble();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        ClipRRect(
          borderRadius: BorderRadius.circular(20),
          child: SizedBox(
            height: mapHeight,
            child: Stack(
              children: [
                FlutterMap(
                  mapController: _mapController,
                  options: MapOptions(
                    initialCenter: user,
                    initialZoom: 14,
                    initialCameraFit: _radiusFit(user),
                  ),
                  children: [
                    TileLayer(
                      urlTemplate:
                          'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                      userAgentPackageName: 'id.healty.healty_mobile',
                      errorTileCallback: _onTileError,
                      evictErrorTileStrategy: EvictErrorTileStrategy.dispose,
                      reset: _tileResetController.stream,
                      tileDisplay: const TileDisplay.instantaneous(),
                      tileBuilder: (_, tile, image) =>
                          image.loadFinishedAt == null
                          ? const SkeletonBlock(
                              height: double.infinity,
                              radius: 0,
                            )
                          : tile,
                    ),
                    if (widget.radiusKm case final radius?)
                      CircleLayer(
                        circles: [
                          CircleMarker(
                            point: user,
                            radius: radius * 1000,
                            useRadiusInMeter: true,
                            color: AppColors.sky500.withValues(alpha: 0.08),
                            borderColor: AppColors.sky600,
                            borderStrokeWidth: 2,
                          ),
                        ],
                      ),
                    MarkerLayer(
                      markers: [
                        Marker(
                          point: user,
                          width: 36,
                          height: 36,
                          child: Semantics(
                            label: widget.isApproximateLocation
                                ? 'Perkiraan lokasi Anda'
                                : 'Lokasi Anda',
                            child: Container(
                              decoration: BoxDecoration(
                                color: Colors.white,
                                shape: BoxShape.circle,
                                border: Border.all(
                                  color: highContrast
                                      ? AppColors.textMain
                                      : Colors.white,
                                  width: highContrast ? 2 : 1,
                                ),
                                boxShadow: highContrast
                                    ? const []
                                    : const [
                                        BoxShadow(
                                          color: Color(0x3317313B),
                                          blurRadius: 5,
                                          offset: Offset(0, 2),
                                        ),
                                      ],
                              ),
                              child: Icon(
                                Icons.my_location_rounded,
                                color: highContrast
                                    ? AppColors.textMain
                                    : Colors.indigo,
                                size: 22,
                              ),
                            ),
                          ),
                        ),
                        for (final f in mapFacilities)
                          Marker(
                            key: ValueKey('facility-marker-${f.id}'),
                            point: LatLng(f.latitude, f.longitude),
                            width: 48,
                            height: 48,
                            child: Semantics(
                              button: true,
                              selected: f.id == widget.selectedFacilityId,
                              label:
                                  '${f.name}, ${f.facilityType}${isVerifiedEmergency(f) ? ', IGD terverifikasi' : ''}, ${f.formattedDistance}',
                              hint: 'Pilih untuk melihat fasilitas ini di daftar.',
                              onTap: () => widget.onFacilityTap(f),
                              child: ExcludeSemantics(
                                child: GestureDetector(
                                  key: ValueKey('facility-marker-tap-${f.id}'),
                                  behavior: HitTestBehavior.opaque,
                                  onTap: () => widget.onFacilityTap(f),
                                  child: AnimatedScale(
                                    scale: f.id == widget.selectedFacilityId
                                        ? 1.2
                                        : 1,
                                    duration:
                                        MediaQuery.disableAnimationsOf(context)
                                        ? Duration.zero
                                        : const Duration(milliseconds: 180),
                                    child: SizedBox(
                                      width: 34,
                                      height: 34,
                                      child: Stack(
                                        alignment: Alignment.center,
                                        children: [
                                          Icon(
                                            Icons.location_on_rounded,
                                            color: colorFor(f),
                                            size: 34,
                                          ),
                                          Align(
                                            alignment: const Alignment(
                                              0,
                                              -0.28,
                                            ),
                                            child: Icon(
                                              iconFor(f),
                                              color: Colors.white,
                                              size: 12,
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                  ),
                                ),
                              ),
                            ),
                          ),
                      ],
                    ),
                    const RichAttributionWidget(
                      attributions: [
                        TextSourceAttribution('© OpenStreetMap contributors'),
                      ],
                    ),
                  ],
                ),
                if (_hasTileError)
                  Positioned(
                    top: 8,
                    left: 8,
                    right: 8,
                    child: Material(
                      color: highContrast
                          ? Colors.white
                          : AppColors.surfacePure,
                      elevation: highContrast ? 0 : 1.5,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(14),
                        side: BorderSide(
                          color: highContrast
                              ? AppColors.textMain
                              : AppColors.sky200,
                          width: highContrast ? 1.5 : 1,
                        ),
                      ),
                      child: Semantics(
                        liveRegion: true,
                        child: Padding(
                          padding: const EdgeInsets.fromLTRB(12, 8, 4, 8),
                          child: LayoutBuilder(
                            builder: (context, constraints) {
                              final compact =
                                  constraints.maxWidth < 340 ||
                                  MediaQuery.textScalerOf(context).scale(14) >
                                      16;
                              final message = Row(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Icon(
                                    Icons.map_outlined,
                                    color: highContrast
                                        ? AppColors.textMain
                                        : AppColors.textMuted,
                                    size: 18,
                                  ),
                                  const SizedBox(width: 8),
                                  Expanded(
                                    child: Text(
                                      'Sebagian peta belum tersedia. Lihat daftar fasilitas di bawah.',
                                      style: AppTypography.bodySmall.copyWith(
                                        color: highContrast
                                            ? AppColors.textMain
                                            : AppColors.textBody,
                                      ),
                                    ),
                                  ),
                                ],
                              );
                              final retry = TextButton(
                                onPressed: _retryTiles,
                                style: TextButton.styleFrom(
                                  foregroundColor: highContrast
                                      ? AppColors.textMain
                                      : null,
                                  minimumSize: const Size(48, 48),
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 8,
                                  ),
                                ),
                                child: const Text('Coba lagi'),
                              );
                              if (compact) {
                                return Column(
                                  crossAxisAlignment:
                                      CrossAxisAlignment.stretch,
                                  children: [
                                    message,
                                    Align(
                                      alignment: Alignment.centerRight,
                                      child: retry,
                                    ),
                                  ],
                                );
                              }
                              return Row(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Expanded(child: message),
                                  const SizedBox(width: 4),
                                  retry,
                                ],
                              );
                            },
                          ),
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ),
        if (hasUnmappedFacilities)
          Padding(
            padding: const EdgeInsets.only(top: 8),
            child: Semantics(
              label:
                  'Peta menampilkan $markerCountDescription. Semua ${widget.facilities.length} fasilitas tersedia di daftar bawah.',
              child: ExcludeSemantics(
                child: Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 12,
                    vertical: 9,
                  ),
                  decoration: BoxDecoration(
                    color: highContrast ? Colors.white : AppColors.sky100,
                    borderRadius: BorderRadius.circular(13),
                    border: Border.all(
                      color: highContrast
                          ? AppColors.textMain
                          : AppColors.sky200,
                      width: highContrast ? 1.5 : 1,
                    ),
                  ),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Icon(
                        Icons.info_outline_rounded,
                        size: 18,
                        color: highContrast
                            ? AppColors.textMain
                            : AppColors.navy800,
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          'Peta menampilkan $markerSummary. Daftar di bawah memuat semua ${widget.facilities.length} fasilitas.',
                          style: AppTypography.caption.copyWith(
                            color: highContrast
                                ? AppColors.textMain
                                : AppColors.textBody,
                            height: 1.35,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        const SizedBox(height: 8),
        Wrap(
          spacing: 14,
          runSpacing: 6,
          children: [
            _MapLegendItem(
              color: Colors.indigo,
              icon: Icons.my_location_rounded,
              label: widget.isApproximateLocation
                  ? 'Perkiraan lokasi Anda'
                  : 'Lokasi Anda',
            ),
            _MapLegendItem(
              color: AppColors.rose500,
              icon: Icons.emergency_rounded,
              label: 'IGD terverifikasi',
            ),
            _MapLegendItem(
              color: AppColors.kemenkesGreen,
              icon: Icons.local_pharmacy_rounded,
              label: 'Apotek',
            ),
            _MapLegendItem(
              color: AppColors.sky500,
              icon: Icons.local_hospital_rounded,
              label: 'Faskes lain',
            ),
          ],
        ),
      ],
    );
  }
}

class _MapLegendItem extends StatelessWidget {
  final Color color;
  final IconData icon;
  final String label;

  const _MapLegendItem({
    required this.color,
    required this.icon,
    required this.label,
  });

  @override
  Widget build(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);
    return Semantics(
      label: label,
      child: ExcludeSemantics(
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(
              icon,
              size: 13,
              color: highContrast ? AppColors.textMain : color,
            ),
            const SizedBox(width: 5),
            Text(
              label,
              style: TextStyle(
                color: highContrast ? AppColors.textMain : AppColors.textMuted,
                fontSize: 12,
                fontWeight: FontWeight.w500,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
