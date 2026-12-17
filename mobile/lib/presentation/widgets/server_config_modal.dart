import 'package:flutter/material.dart';

import '../../core/di/service_locator.dart';
import '../../core/network/api_endpoints.dart';
import '../../core/theme/app_colors.dart';
import '../../core/widgets/loading/app_skeleton.dart';
import '../../domain/repositories/i_server_health_repository.dart';

void showServerConfigModal(
  BuildContext context, {
  VoidCallback? onSaved,
  IServerHealthRepository? healthRepository,
}) {
  final controller = TextEditingController(text: ApiEndpoints.baseUrl);
  final healthRepo =
      healthRepository ?? ServiceLocator.serverHealthRepository();
  String? statusMessage;
  bool isTesting = false;

  showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Colors.transparent,
    builder: (sheetContext) {
      return StatefulBuilder(
        builder: (context, setModalState) {
          final bottomPadding = MediaQuery.of(context).viewInsets.bottom;
          return Container(
            padding: EdgeInsets.fromLTRB(20, 20, 20, 24 + bottomPadding),
            decoration: const BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
            ),
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Center(
                    child: Container(
                      width: 36,
                      height: 4,
                      margin: const EdgeInsets.only(bottom: 16),
                      decoration: BoxDecoration(
                        color: Colors.grey.shade300,
                        borderRadius: BorderRadius.circular(2),
                      ),
                    ),
                  ),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Text(
                        'Pengaturan Server Backend',
                        style: TextStyle(
                          fontSize: 17,
                          fontWeight: FontWeight.bold,
                          color: AppColors.textMain,
                        ),
                      ),
                      IconButton(
                        icon: const Icon(Icons.close, size: 20),
                        onPressed: () => Navigator.of(sheetContext).pop(),
                      ),
                    ],
                  ),
                  const SizedBox(height: 6),
                  const Text(
                    'Atur URL backend API untuk koneksi mobile ke cloud atau lokal.',
                    style: TextStyle(
                      fontSize: 12.5,
                      color: AppColors.textMuted,
                    ),
                  ),
                  const SizedBox(height: 16),
                  TextField(
                    controller: controller,
                    decoration: InputDecoration(
                      labelText: 'API Base URL',
                      hintText: 'https://xxx.hf.space/api/v1',
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                      prefixIcon: const Icon(Icons.dns_outlined, size: 20),
                    ),
                    style: const TextStyle(fontSize: 13),
                  ),
                  const SizedBox(height: 12),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      ActionChip(
                        avatar: const Icon(Icons.cloud_outlined, size: 14),
                        label: const Text(
                          'Default Cloud',
                          style: TextStyle(fontSize: 11.5),
                        ),
                        onPressed: () {
                          setModalState(() {
                            controller.text = ApiEndpoints.prodUrl;
                          });
                        },
                      ),
                      ActionChip(
                        avatar: const Icon(Icons.wifi, size: 14),
                        label: const Text(
                          'Wi-Fi Lokal',
                          style: TextStyle(fontSize: 11.5),
                        ),
                        onPressed: () {
                          setModalState(() {
                            controller.text =
                                'http://192.168.101.12:8000/api/v1';
                          });
                        },
                      ),
                      ActionChip(
                        avatar: const Icon(Icons.refresh, size: 14),
                        label: const Text(
                          'Reset',
                          style: TextStyle(fontSize: 11.5),
                        ),
                        onPressed: () {
                          setModalState(() {
                            controller.text = ApiEndpoints.prodUrl;
                          });
                        },
                      ),
                    ],
                  ),
                  if (statusMessage != null) ...[
                    const SizedBox(height: 12),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 12,
                        vertical: 8,
                      ),
                      decoration: BoxDecoration(
                        color: statusMessage!.contains('✓')
                            ? Colors.green.withValues(alpha: 0.1)
                            : Colors.red.withValues(alpha: 0.1),
                        borderRadius: BorderRadius.circular(8),
                        border: Border.all(
                          color: statusMessage!.contains('✓')
                              ? Colors.green.shade300
                              : Colors.red.shade300,
                        ),
                      ),
                      child: Text(
                        statusMessage!,
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w500,
                          color: statusMessage!.contains('✓')
                              ? Colors.green.shade800
                              : Colors.red.shade800,
                        ),
                      ),
                    ),
                  ],
                  const SizedBox(height: 18),
                  Row(
                    children: [
                      Expanded(
                        child: OutlinedButton(
                          onPressed: isTesting
                              ? null
                              : () async {
                                  setModalState(() {
                                    isTesting = true;
                                    statusMessage =
                                        'Menghubungkan ke server...';
                                  });
                                  try {
                                    final normalized =
                                        ApiEndpoints.normalizeUrl(
                                          controller.text.trim(),
                                        );
                                    final statusCode = await healthRepo
                                        .checkHealth(normalized);
                                    if (statusCode == 200) {
                                      setModalState(() {
                                        statusMessage = '✓ Server terhubung normal (200 OK)';
                                        isTesting = false;
                                      });
                                    } else {
                                      setModalState(() {
                                        statusMessage =
                                            '✕ Respon status: $statusCode';
                                        isTesting = false;
                                      });
                                    }
                                  } catch (_) {
                                    setModalState(() {
                                      statusMessage = '✕ Tidak dapat terhubung: periksa backend Anda.';
                                      isTesting = false;
                                    });
                                  }
                                },
                          child: isTesting
                              ? const SizedBox(
                                  width: 14,
                                  height: 14,
                                  child: SkeletonAction(),
                                )
                              : const Text(
                                  'Tes Koneksi',
                                  style: TextStyle(fontSize: 13),
                                ),
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: ElevatedButton(
                          style: ElevatedButton.styleFrom(
                            backgroundColor: AppColors.sky600,
                            foregroundColor: Colors.white,
                          ),
                          onPressed: () {
                            final raw = controller.text.trim();
                            if (raw.isNotEmpty) {
                              final normalized = ApiEndpoints.normalizeUrl(raw);
                              ApiEndpoints.setBaseUrl(normalized);
                              Navigator.of(sheetContext).pop();
                              ScaffoldMessenger.of(context).showSnackBar(
                                SnackBar(
                                  content: Text(
                                    'Server backend disimpan: ${ApiEndpoints.baseUrl}',
                                  ),
                                  backgroundColor: AppColors.sky600,
                                ),
                              );
                              onSaved?.call();
                            }
                          },
                          child: const Text(
                            'Simpan URL',
                            style: TextStyle(fontSize: 13),
                          ),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          );
        },
      );
    },
  ).whenComplete(controller.dispose);
}
