import 'indicative_status.dart';

/// Klasifikasi catatan suhu tubuh, SpO2, dan tidur (setara `body-vitals-log.ts` web).
class VitalClassification {
  final IndicativeStatus status;
  final String label;
  final String summary;
  final String whenToSeeDoctor;
  const VitalClassification(
    this.status,
    this.label,
    this.summary,
    this.whenToSeeDoctor,
  );
}

VitalClassification classifyTemperature(double c) {
  if (c >= 39.5) {
    return const VitalClassification(
      IndicativeStatus.consult,
      'Demam tinggi',
      'Suhu tubuh Anda tinggi. Segera periksakan ke dokter, terutama bila disertai kaku leher, sesak, atau kejang.',
      'Segera ke dokter atau IGD bila suhu ≥39,5 °C bertahan atau ada kejang.',
    );
  }
  if (c >= 37.5) {
    return const VitalClassification(
      IndicativeStatus.monitor,
      'Demam',
      'Suhu 37,5 °C atau lebih disebut demam. Istirahat, minum cukup, dan ukur ulang beberapa jam lagi.',
      'Periksakan bila demam lebih dari 3 hari atau terasa makin berat.',
    );
  }
  if (c < 35.5) {
    return const VitalClassification(
      IndicativeStatus.monitor,
      'Suhu rendah',
      'Suhu tubuh di bawah rentang normal. Hangatkan tubuh lalu ukur ulang.',
      'Periksakan bila tetap rendah atau Anda merasa sangat lemas.',
    );
  }
  return const VitalClassification(
    IndicativeStatus.normal,
    'Suhu normal',
    'Suhu tubuh Anda dalam rentang normal (35,5–37,4 °C).',
    'Tidak perlu ke dokter bila tidak ada keluhan.',
  );
}

VitalClassification classifySpo2(double p) {
  if (p < 90) {
    return const VitalClassification(
      IndicativeStatus.consult,
      'Oksigen rendah',
      'Kadar oksigen di darah rendah (di bawah 90%). Segera cari pertolongan medis, terutama bila sesak atau bibir kebiruan.',
      'Segera ke IGD bila kadar tetap di bawah 90% atau sesak.',
    );
  }
  if (p < 95) {
    return const VitalClassification(
      IndicativeStatus.monitor,
      'Sedikit di bawah normal',
      'Kadar oksigen sedikit di bawah normal (90–94%). Duduk tegak, tenang, lalu ukur ulang beberapa menit lagi.',
      'Periksakan bila tetap rendah atau mulai sesak.',
    );
  }
  return const VitalClassification(
    IndicativeStatus.normal,
    'Oksigen normal',
    'Kadar oksigen di darah Anda normal (95% atau lebih).',
    'Tidak perlu ke dokter bila tidak sesak.',
  );
}

VitalClassification classifySleep(double h) {
  if (h < 6) {
    return const VitalClassification(
      IndicativeStatus.monitor,
      'Tidur kurang',
      'Tidur kurang dari 6 jam, di bawah kebutuhan orang dewasa (7–9 jam). Atur jam tidur dan kurangi layar sebelum tidur.',
      'Periksakan bila kurang tidur berlangsung lama atau mengganggu aktivitas.',
    );
  }
  if (h > 10) {
    return const VitalClassification(
      IndicativeStatus.monitor,
      'Tidur terlalu lama',
      'Tidur lebih dari 10 jam, di atas kebutuhan umum dewasa. Bila tetap lemas, perlu dicek.',
      'Periksakan bila selalu lemas walau tidur panjang.',
    );
  }
  if (h < 7) {
    return const VitalClassification(
      IndicativeStatus.normal,
      'Tidur cukup',
      'Tidur sedikit di bawah 7 jam. Coba tambah waktu tidur bila terasa kurang segar.',
      'Tidak perlu ke dokter bila tubuh terasa segar.',
    );
  }
  return const VitalClassification(
    IndicativeStatus.normal,
    'Tidur cukup',
    'Lama tidur Anda cukup (7–10 jam).',
    'Tidak perlu ke dokter bila tubuh terasa segar.',
  );
}
