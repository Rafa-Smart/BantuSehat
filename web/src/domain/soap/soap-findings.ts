// Ringkasan temuan DermaScan dan WoundScan dalam SOAP.

export function summarizeSkinFindings(value: unknown): string[] {
  if (value == null) return [];
  if (typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Temuan DermaScan dalam SOAP tidak valid.');
  }
  const obj = value as Record<string, unknown>;
  const predictedClass = typeof obj.predicted_class === 'string' ? obj.predicted_class.trim() : '';
  const riskLevel = typeof obj.risk_level === 'string' ? obj.risk_level.trim() : '';
  const confidence = typeof obj.confidence === 'number' ? obj.confidence : NaN;
  const abcde = typeof obj.abcde_score === 'string' ? obj.abcde_score.trim() : '';

  if (
    !predictedClass ||
    !riskLevel ||
    isNaN(confidence) ||
    !isFinite(confidence) ||
    confidence < 0 ||
    confidence > 1
  ) {
    throw new Error('Temuan DermaScan dalam SOAP tidak lengkap.');
  }

  return [
    `Perkiraan visual model: ${predictedClass}`,
    `Tingkat risiko skrining: ${riskLevel}`,
    `Temuan ABCDE: ${abcde.length > 0 ? abcde : 'Belum tercatat'}`,
  ];
}

export function summarizeWoundFindings(value: unknown): string[] {
  if (value == null) return [];
  if (typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Temuan WoundScan dalam SOAP tidak valid.');
  }
  const obj = value as Record<string, unknown>;
  const woundType = typeof obj.wound_type === 'string' ? obj.wound_type.trim() : '';
  const phase = typeof obj.healing_phase === 'string' ? obj.healing_phase.trim() : '';
  const estimatedDays = typeof obj.estimated_days === 'string' ? obj.estimated_days.trim() : '';
  const infectionSigns = obj.infection_signs;
  const tetanusAssessment = obj.tetanus_risk;

  if (
    !woundType ||
    (infectionSigns != null && typeof infectionSigns !== 'boolean') ||
    (tetanusAssessment != null && typeof tetanusAssessment !== 'boolean')
  ) {
    throw new Error('Temuan WoundScan dalam SOAP tidak lengkap.');
  }

  const infectionText =
    infectionSigns === true
      ? 'Model melihat tanda visual yang dapat sesuai infeksi; bukan diagnosis.'
      : infectionSigns === false
        ? 'Tanda infeksi tidak tampak pada foto; infeksi tidak dapat disingkirkan.'
        : 'Status tanda infeksi belum tercatat.';

  const tetanusText =
    tetanusAssessment === true
      ? 'Pencegahan tetanus perlu dinilai tenaga kesehatan berdasarkan luka dan riwayat imunisasi.'
      : tetanusAssessment === false
        ? 'Penilaian tetanus tidak dapat dipastikan dari foto.'
        : 'Penilaian tetanus belum tercatat.';

  return [
    `Perkiraan pola luka: ${woundType}`,
    `Fase penyembuhan: ${phase.length > 0 ? phase : 'Belum dapat dinilai dari satu foto'}`,
    `Lama pemulihan: ${estimatedDays.length > 0 ? estimatedDays : 'Belum diketahui'}`,
    infectionText,
    tetanusText,
  ];
}
