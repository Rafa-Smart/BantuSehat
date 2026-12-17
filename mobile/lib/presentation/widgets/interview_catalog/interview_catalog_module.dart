import 'package:flutter/material.dart';

import '../../../domain/entities/screening_entities.dart';

enum InterviewCategory {
  common('Keluhan Ringan'),
  priority('Prioritas');

  const InterviewCategory(this.label);
  final String label;
}

class InterviewCatalogModule {
  const InterviewCatalogModule({
    required this.id,
    required this.title,
    required this.description,
    required this.interviewTitle,
    required this.category,
    required this.icon,
    this.version,
    this.detail,
    this.available = true,
  });

  final String id;
  final String title;
  final String description;
  final String interviewTitle;
  final InterviewCategory category;
  final IconData icon;
  final String? version;
  final String? detail;
  final bool available;

  factory InterviewCatalogModule.fromRemote(ScreeningModuleEntity module) {
    final fallback = _fallbackModulesById[module.id];
    final category = module.category.toLowerCase();
    final approved = module.reviewStatus == 'approved_clinical';
    final preview = module.reviewStatus == 'evidence_reviewed_public_preview';
    final available = approved || preview;
    return InterviewCatalogModule(
      id: module.id,
      title: module.title,
      interviewTitle: module.title,
      description: available
          ? fallback?.description ?? '${module.questionCount} pertanyaan'
          : 'Menunggu tinjauan klinis',
      category: category.contains('mild') || category.contains('ringan')
          ? InterviewCategory.common
          : InterviewCategory.priority,
      icon: fallback?.icon ?? Icons.medical_services_outlined,
      version: module.version,
      detail: available
          ? '${module.questionCount} pertanyaan${preview ? ' · Pratinjau' : ''}'
          : 'Belum tersedia',
      available: available,
    );
  }
}

final _fallbackModulesById = {
  for (final module in fallbackInterviewModules) module.id: module,
};

const fallbackInterviewModules = [
  InterviewCatalogModule(
    id: 'common_cold',
    title: 'Flu & Batuk',
    description: 'Batuk, pilek & gejala flu biasa',
    interviewTitle: 'Skrining Batuk & Pilek (Common Cold)',
    category: InterviewCategory.common,
    icon: Icons.masks_outlined,
  ),
  InterviewCatalogModule(
    id: 'dyspepsia',
    title: 'Sakit Maag',
    description: 'Nyeri ulu hati & asam lambung',
    interviewTitle: 'Skrining Dispepsia & Sakit Maag',
    category: InterviewCategory.common,
    icon: Icons.restaurant_outlined,
  ),
  InterviewCatalogModule(
    id: 'diarrhea',
    title: 'Diare Akut',
    description: 'BAB cair & deteksi dehidrasi',
    interviewTitle: 'Skrining Diare Akut & Dehidrasi',
    category: InterviewCategory.common,
    icon: Icons.opacity_outlined,
  ),
  InterviewCatalogModule(
    id: 'tension_headache',
    title: 'Sakit Kepala',
    description: 'Pusing tegang & leher kaku',
    interviewTitle: 'Skrining Sakit Kepala Tegang',
    category: InterviewCategory.common,
    icon: Icons.psychology_outlined,
  ),
  InterviewCatalogModule(
    id: 'skin_allergy',
    title: 'Gatal & Alergi',
    description: 'Ruam kulit & biduran',
    interviewTitle: 'Skrining Alergi Kulit & Dermatitis',
    category: InterviewCategory.common,
    icon: Icons.spa_outlined,
  ),
  InterviewCatalogModule(
    id: 'diabetes',
    title: 'Diabetes',
    description: 'Skrining risiko metabolik & trias 3P',
    interviewTitle: 'Skrining Risiko Diabetes',
    category: InterviewCategory.priority,
    icon: Icons.water_drop_outlined,
  ),
  InterviewCatalogModule(
    id: 'dengue',
    title: 'DBD (Dengue)',
    description: 'Pantau hari demam & fase kritis',
    interviewTitle: 'Skrining Demam Berdarah (DBD)',
    category: InterviewCategory.priority,
    icon: Icons.thermostat_rounded,
  ),
  InterviewCatalogModule(
    id: 'tbc',
    title: 'TBC Paru',
    description: 'Batuk lama & demam malam',
    interviewTitle: 'Skrining Gejala TBC Paru',
    category: InterviewCategory.priority,
    icon: Icons.air_rounded,
  ),
  InterviewCatalogModule(
    id: 'malaria',
    title: 'Malaria',
    description: 'Riwayat endemis & pola menggigil',
    interviewTitle: 'Skrining Risiko Malaria',
    category: InterviewCategory.priority,
    icon: Icons.bug_report_outlined,
  ),
  InterviewCatalogModule(
    id: 'hypertension',
    title: 'Hipertensi',
    description: 'Risiko tekanan darah & tanda krisis',
    interviewTitle: 'Skrining Risiko Hipertensi (PERHI)',
    category: InterviewCategory.priority,
    icon: Icons.monitor_heart_outlined,
  ),
  InterviewCatalogModule(
    id: 'uti',
    title: 'ISK (Saluran Kemih)',
    description: 'Sistitis vs infeksi ginjal (ACSS)',
    interviewTitle: 'Skrining Infeksi Saluran Kemih (ISK)',
    category: InterviewCategory.priority,
    icon: Icons.water_damage_outlined,
  ),
  InterviewCatalogModule(
    id: 'asthma',
    title: 'Asma & Napas',
    description: 'Kontrol gejala 4 minggu (GINA)',
    interviewTitle: 'Skrining Asma Bronkial (GINA)',
    category: InterviewCategory.priority,
    icon: Icons.air_outlined,
  ),
  InterviewCatalogModule(
    id: 'typhoid',
    title: 'Demam Tifoid',
    description: 'Pola demam sore-malam & Nelwan',
    interviewTitle: 'Skrining Demam Tifoid / Tipes',
    category: InterviewCategory.priority,
    icon: Icons.device_thermostat,
  ),
  InterviewCatalogModule(
    id: 'anemia',
    title: 'Anemia (5L)',
    description: 'Gejala 5L, pucat & defisiensi besi',
    interviewTitle: 'Skrining Risiko Anemia (WHO)',
    category: InterviewCategory.priority,
    icon: Icons.bloodtype_outlined,
  ),
];
