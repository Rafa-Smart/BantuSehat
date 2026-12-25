import 'screening_evidence.dart';

const earlyDetectionInstruments =
    <String, ({String title, EvidenceTopic topic})>{
      'blood_pressure_log': (
        title: 'Tekanan Darah',
        topic: EvidenceTopic.bloodPressure,
      ),
      'glucose_log': (
        title: 'Gula Darah & HbA1c',
        topic: EvidenceTopic.glucose,
      ),
      'anthropometry': (
        title: 'Berat, Tinggi & Lingkar Perut',
        topic: EvidenceTopic.anthropometry,
      ),
      'fetal_movement': (
        title: 'Gerakan Janin',
        topic: EvidenceTopic.fetalMovement,
      ),
      'heart_rate_ppg': (title: 'Detak Jantung', topic: EvidenceTopic.pulse),
      'visual_acuity': (
        title: 'Ketajaman Penglihatan',
        topic: EvidenceTopic.visualAcuity,
      ),
      'contrast_sensitivity': (
        title: 'Kepekaan Kontras',
        topic: EvidenceTopic.advancedVision,
      ),
      'amsler_grid': (
        title: 'Grid Pusat Penglihatan',
        topic: EvidenceTopic.advancedVision,
      ),
      'near_vision_jaeger': (
        title: 'Baca Dekat',
        topic: EvidenceTopic.advancedVision,
      ),
      'duochrome_balance': (
        title: 'Duokrom',
        topic: EvidenceTopic.advancedVision,
      ),
      'visual_field_screening': (
        title: 'Deteksi Stimulus Penglihatan',
        topic: EvidenceTopic.advancedVision,
      ),
      'astigmatism': (
        title: 'Pola Garis Radial',
        topic: EvidenceTopic.radialLines,
      ),
      'color_vision': (
        title: 'Persepsi Warna',
        topic: EvidenceTopic.colorVision,
      ),
      'hearing_screening': (
        title: 'Pendengaran Nada Murni',
        topic: EvidenceTopic.hearing,
      ),
      'digits_in_noise': (
        title: 'Angka dalam Bising',
        topic: EvidenceTopic.hearing,
      ),
      'tinnitus_screening': (title: 'Tinnitus', topic: EvidenceTopic.hearing),
      'cognitive_screening': (
        title: 'Skrining Kognitif',
        topic: EvidenceTopic.cognitive,
      ),
      'spiral_drawing': (
        title: 'Gambar Spiral',
        topic: EvidenceTopic.motor,
      ),
      'finger_tapping': (title: 'Ketuk Jari', topic: EvidenceTopic.motor),
      'balance_romberg': (
        title: 'Tes Keseimbangan',
        topic: EvidenceTopic.motor,
      ),
      'hand_tremor': (
        title: 'Getaran Tangan',
        topic: EvidenceTopic.handTremor,
      ),
    };
