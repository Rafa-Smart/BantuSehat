/** Klasifikasi catatan suhu tubuh, saturasi oksigen (SpO2), dan tidur (aturan sama dengan backend). */
export type VitalStatus = 'normal' | 'monitor' | 'consult';

export interface VitalClassification {
  readonly status: VitalStatus;
  readonly label: string;
  readonly summary: string;
  readonly whenToSeeDoctor: string;
}

const c = (status: VitalStatus, label: string, summary: string, whenToSeeDoctor: string): VitalClassification =>
  ({ status, label, summary, whenToSeeDoctor });

export function classifyTemperature(celsius: number): VitalClassification {
  if (celsius >= 39.5) return c('consult', 'Demam tinggi', 'Suhu tubuh Anda tinggi. Segera periksakan ke dokter, terutama bila disertai kaku leher, sesak, atau kejang.', 'Segera ke dokter atau IGD bila suhu ≥39,5 °C bertahan atau ada kejang.');
  if (celsius >= 37.5) return c('monitor', 'Demam', 'Suhu 37,5 °C atau lebih disebut demam. Istirahat, minum cukup, dan ukur ulang beberapa jam lagi.', 'Periksakan bila demam lebih dari 3 hari atau terasa makin berat.');
  if (celsius < 35.5) return c('monitor', 'Suhu rendah', 'Suhu tubuh di bawah rentang normal. Hangatkan tubuh lalu ukur ulang.', 'Periksakan bila tetap rendah atau Anda merasa sangat lemas.');
  return c('normal', 'Suhu normal', 'Suhu tubuh Anda dalam rentang normal (35,5–37,4 °C).', 'Tidak perlu ke dokter bila tidak ada keluhan.');
}

export function classifySpo2(percent: number): VitalClassification {
  if (percent < 90) return c('consult', 'Oksigen rendah', 'Kadar oksigen di darah rendah (di bawah 90%). Segera cari pertolongan medis, terutama bila sesak atau bibir kebiruan.', 'Segera ke IGD bila kadar tetap di bawah 90% atau sesak.');
  if (percent < 95) return c('monitor', 'Sedikit di bawah normal', 'Kadar oksigen sedikit di bawah normal (90–94%). Duduk tegak, tenang, lalu ukur ulang beberapa menit lagi.', 'Periksakan bila tetap rendah atau mulai sesak.');
  return c('normal', 'Oksigen normal', 'Kadar oksigen di darah Anda normal (95% atau lebih).', 'Tidak perlu ke dokter bila tidak sesak.');
}

export function classifySleep(hours: number): VitalClassification {
  if (hours < 6) return c('monitor', 'Tidur kurang', 'Tidur kurang dari 6 jam, di bawah kebutuhan orang dewasa (7–9 jam). Atur jam tidur dan kurangi layar sebelum tidur.', 'Periksakan bila kurang tidur berlangsung lama atau mengganggu aktivitas.');
  if (hours > 10) return c('monitor', 'Tidur terlalu lama', 'Tidur lebih dari 10 jam, di atas kebutuhan umum dewasa. Bila tetap lemas, perlu dicek.', 'Periksakan bila selalu lemas walau tidur panjang.');
  if (hours < 7) return c('normal', 'Tidur cukup', 'Tidur sedikit di bawah 7 jam. Coba tambah waktu tidur bila terasa kurang segar.', 'Tidak perlu ke dokter bila tubuh terasa segar.');
  return c('normal', 'Tidur cukup', 'Lama tidur Anda cukup (7–10 jam).', 'Tidak perlu ke dokter bila tubuh terasa segar.');
}
