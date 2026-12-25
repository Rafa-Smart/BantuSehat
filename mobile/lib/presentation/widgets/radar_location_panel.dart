import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/loading/app_skeleton.dart';
import '../../domain/entities/user_location.dart';

class RadarLocationPanel extends StatelessWidget {
  const RadarLocationPanel({
    super.key,
    required this.location,
    required this.isLoading,
    required this.controller,
    required this.onUseGps,
    required this.onSearchLocation,
    required this.onSelectCity,
  });

  final UserLocation location;
  final bool isLoading;
  final TextEditingController controller;
  final VoidCallback onUseGps;
  final VoidCallback onSearchLocation;
  final ValueChanged<UserLocation> onSelectCity;

  @override
  Widget build(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);
    final accuracy = location.accuracyMeters;
    final locationLabel = location.label?.trim();
    final locationTitle = location.isFallback
        ? 'Lokasi belum tersedia'
        : locationLabel?.isNotEmpty == true
        ? locationLabel!
        : 'Lokasi GPS saat ini';
    final locationSourceLabel = location.isFallback
        ? 'Gunakan GPS atau cari kota/alamat.'
        : location.isApproximate
        ? 'Titik lokasi perkiraan.'
        : locationLabel?.isNotEmpty == true
        ? 'Lokasi hasil pencarian.'
        : 'Berdasarkan koordinat perangkat.';
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      decoration: BoxDecoration(
        color: highContrast
            ? Colors.white
            : Colors.white.withValues(alpha: 0.9),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(
          color: highContrast ? AppColors.textMain : AppColors.sky200,
          width: highContrast ? 1.5 : 1,
        ),
        boxShadow: highContrast
            ? const []
            : const [
                BoxShadow(
                  color: Color(0x0817313B),
                  blurRadius: 16,
                  offset: Offset(0, 6),
                ),
              ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(
                Icons.my_location_rounded,
                color: highContrast ? AppColors.textMain : AppColors.sky500,
                size: 20,
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Semantics(
                  label: '$locationTitle. $locationSourceLabel',
                  child: ExcludeSemantics(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          locationTitle,
                          style: AppTypography.bodySmall.copyWith(
                            color: AppColors.textMain,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          locationSourceLabel,
                          style: AppTypography.caption.copyWith(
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
              IconButton(
                tooltip: isLoading ? 'Sedang mencari fasilitas' : 'Gunakan GPS',
                icon: isLoading
                    ? const ExcludeSemantics(
                        child: SizedBox.square(
                          dimension: 18,
                          child: SkeletonAction(),
                        ),
                      )
                    : Icon(
                        Icons.gps_fixed_rounded,
                        color: highContrast
                            ? AppColors.textMain
                            : AppColors.sky500,
                        size: 20,
                      ),
                onPressed: isLoading ? null : onUseGps,
              ),
            ],
          ),
          const SizedBox(height: 8),
          TextField(
            controller: controller,
            enabled: !isLoading,
            maxLength: 120,
            textInputAction: TextInputAction.search,
            onSubmitted: (_) => onSearchLocation(),
            decoration: InputDecoration(
              hintText: 'Cari kota atau alamat',
              prefixIcon: const Icon(Icons.search_rounded),
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(14),
                borderSide: BorderSide(
                  color: highContrast ? AppColors.textMain : AppColors.sky200,
                  width: highContrast ? 1.5 : 1,
                ),
              ),
              enabledBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(14),
                borderSide: BorderSide(
                  color: highContrast ? AppColors.textMain : AppColors.sky200,
                  width: highContrast ? 1.5 : 1,
                ),
              ),
              focusedBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(14),
                borderSide: const BorderSide(
                  color: AppColors.navy800,
                  width: 1.5,
                ),
              ),
              filled: true,
              fillColor: highContrast ? Colors.white : AppColors.surfaceOff,
              suffixIcon: ValueListenableBuilder<TextEditingValue>(
                valueListenable: controller,
                builder: (context, value, _) {
                  final hasQuery = value.text.trim().isNotEmpty;
                  if (isLoading) {
                    return const ExcludeSemantics(
                      child: Padding(
                        padding: EdgeInsets.all(14),
                        child: SizedBox.square(
                          dimension: 20,
                          child: SkeletonAction(),
                        ),
                      ),
                    );
                  }
                  return Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      if (hasQuery)
                        IconButton(
                          tooltip: 'Hapus teks pencarian',
                          icon: const Icon(Icons.close_rounded),
                          onPressed: () {
                            HapticFeedback.selectionClick();
                            controller.clear();
                          },
                        ),
                      IconButton(
                        tooltip: hasQuery
                            ? 'Cari lokasi'
                            : 'Masukkan kota atau alamat',
                        icon: const Icon(Icons.arrow_forward_rounded),
                        onPressed: hasQuery ? onSearchLocation : null,
                      ),
                    ],
                  );
                },
              ),
            ),
          ),
          if (location.isApproximate)
            Padding(
              padding: const EdgeInsets.only(top: 6),
              child: Text(
                accuracy != null
                    ? 'Posisi hanya perkiraan (akurasi sekitar ${_describeAccuracy(accuracy)}), bisa meleset dari lokasi Anda. Untuk hasil tepat, cari kecamatan atau alamat Anda.'
                    : 'Koordinat perkiraan titik pusat kota; gunakan GPS untuk hasil yang lebih tepat.',
                style: AppTypography.caption.copyWith(
                  color: highContrast
                      ? AppColors.textMain
                      : AppColors.textMuted,
                  fontSize: 13,
                ),
              ),
            ),
          const SizedBox(height: 10),
          _buildQuickCityChips(context),
        ],
      ),
    );
  }

  Widget _buildQuickCityChips(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);
    final cities = const [
      ('Jakarta', -6.2088, 106.8456),
      ('Bandung', -6.9175, 107.6191),
      ('Surabaya', -7.2575, 112.7521),
      ('Yogyakarta', -7.7956, 110.3695),
      ('Semarang', -6.9667, 110.4167),
      ('Medan', 3.5952, 98.6722),
      ('Bali', -8.6705, 115.2126),
      ('Makassar', -5.1477, 119.4327),
    ];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'PILIH KOTA CEPAT',
          style: AppTypography.eyebrow.copyWith(
            fontSize: 12,
            letterSpacing: 1.1,
            color: highContrast ? AppColors.textMain : AppColors.sky600,
          ),
        ),
        const SizedBox(height: 6),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          physics: const BouncingScrollPhysics(),
          child: Row(
            children: cities.map((city) {
              final isCurrentCity =
                  location.label?.toLowerCase().contains(
                    city.$1.toLowerCase(),
                  ) ??
                  false;
              return Padding(
                padding: const EdgeInsets.only(right: 6),
                child: ActionChip(
                  avatar: Icon(
                    Icons.location_city_rounded,
                    size: 14,
                    color: isCurrentCity
                        ? Colors.white
                        : (highContrast
                              ? AppColors.textMain
                              : AppColors.navy800),
                  ),
                  label: Text(city.$1),
                  labelStyle: TextStyle(
                    fontSize: 12,
                    fontWeight: isCurrentCity
                        ? FontWeight.w700
                        : FontWeight.w500,
                    color: isCurrentCity
                        ? Colors.white
                        : (highContrast
                              ? AppColors.textMain
                              : AppColors.navy800),
                  ),
                  backgroundColor: isCurrentCity
                      ? AppColors.navy800
                      : (highContrast ? Colors.white : AppColors.sky100),
                  side: BorderSide(
                    color: isCurrentCity
                        ? AppColors.navy800
                        : (highContrast
                              ? AppColors.textMain
                              : AppColors.sky200),
                    width: highContrast ? 1.5 : 1,
                  ),
                  onPressed: isLoading
                      ? null
                      : () {
                          HapticFeedback.selectionClick();
                          onSelectCity(
                            UserLocation(
                              city.$2,
                              city.$3,
                              label: city.$1,
                              isApproximate: true,
                            ),
                          );
                        },
                ),
              );
            }).toList(),
          ),
        ),
      ],
    );
  }
}

String _describeAccuracy(double meters) =>
    meters >= 1000 ? '${(meters / 1000).round()} km' : '${meters.round()} m';
