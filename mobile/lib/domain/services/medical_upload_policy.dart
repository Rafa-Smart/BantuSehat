/// Aturan unggah dokumen/foto medis, port 1:1 dari
/// `web/src/domain/usecases/scan-medical-document.ts`.
abstract final class MedicalUploadPolicy {
  static const int maxBytes = 10 * 1024 * 1024;
  static const int maxNotesLength = 2000;

  static const List<String> _labExtensions = [
    '.pdf',
    '.docx',
    '.xlsx',
    '.png',
    '.jpg',
    '.jpeg',
  ];
  static const List<String> _imageExtensions = [
    '.png',
    '.jpg',
    '.jpeg',
    '.webp',
  ];

  static const String genderMessage =
      'Pilih jenis acuan laboratorium sebelum memindai.';
  static const String ageMessage =
      'Umur pasien harus berupa bilangan bulat antara 0 dan 120 tahun.';
  static const String emptyFileMessage =
      'File kosong atau tidak dapat dibaca. Pilih file lain.';
  static const String sizeMessage =
      'Ukuran file maksimal 10 MB. Pilih file yang lebih kecil atau kompres dokumen terlebih dahulu.';
  static const String labFormatMessage =
      'Format file tidak didukung. Pilih PDF, DOCX, XLSX, PNG, atau JPG yang tersimpan di perangkat.';
  static const String imageFormatMessage =
      'Format gambar tidak didukung. Pilih foto JPG, PNG, atau WEBP yang jelas dan fokus.';

  static String _extension(String fileName) {
    final dot = fileName.lastIndexOf('.');
    return dot == -1 ? '' : fileName.substring(dot).toLowerCase();
  }

  static String? _validateFile(int sizeBytes) {
    if (sizeBytes <= 0) return emptyFileMessage;
    if (sizeBytes > maxBytes) return sizeMessage;
    return null;
  }

  /// Mengembalikan pesan error pertama, atau null bila valid.
  static String? validateLab({
    required String fileName,
    required int sizeBytes,
    required String? gender,
    num? patientAgeYears,
  }) {
    if (gender != 'male' && gender != 'female') return genderMessage;
    if (patientAgeYears != null &&
        (patientAgeYears % 1 != 0 ||
            patientAgeYears < 0 ||
            patientAgeYears > 120)) {
      return ageMessage;
    }
    final fileError = _validateFile(sizeBytes);
    if (fileError != null) return fileError;
    if (!_labExtensions.contains(_extension(fileName))) return labFormatMessage;
    return null;
  }

  static String? validateImage({
    required String fileName,
    required int sizeBytes,
  }) {
    final fileError = _validateFile(sizeBytes);
    if (fileError != null) return fileError;
    if (!_imageExtensions.contains(_extension(fileName))) {
      return imageFormatMessage;
    }
    return null;
  }

  /// Pangkas lalu potong 2000 karakter; kosong menjadi null.
  static String? sanitizeNotes(String? notes) {
    final trimmed = notes?.trim() ?? '';
    if (trimmed.isEmpty) return null;
    return trimmed.length > maxNotesLength
        ? trimmed.substring(0, maxNotesLength)
        : trimmed;
  }

  /// Meniru input angka umur web: hanya bilangan bulat 0..120, selainnya null.
  static int? parseAge(String raw) {
    final value = double.tryParse(raw.trim());
    if (value == null || value % 1 != 0 || value < 0 || value > 120) {
      return null;
    }
    return value.toInt();
  }
}
