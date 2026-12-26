import 'package:flutter/material.dart';

import '../catalog/catalog_module_card.dart';
import 'early_detection_catalog.dart';
import 'screening_evidence_button.dart';

class EarlyDetectionModuleCard extends StatelessWidget {
  const EarlyDetectionModuleCard({
    super.key,
    required this.module,
    required this.onTap,
  });

  final EarlyDetectionModule module;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => CatalogModuleCard(
    icon: module.icon,
    accent: module.accent,
    title: module.title,
    description: module.subtitle,
    details: [module.badge, module.duration],
    action: module.evidenceTopic == null
        ? null
        : ScreeningEvidenceButton(
            module.evidenceTopic!,
            moduleTitle: module.title,
          ),
    onTap: onTap,
  );
}
