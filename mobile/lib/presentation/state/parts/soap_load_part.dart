part of '../healty_app_state.dart';

extension HealtyAppStateSoapLoad on HealtyAppState {
  /// Membuka catatan SOAP tersimpan terbaru lewat riwayat (GET ringan).
  ///
  /// Tidak pernah memanggil `loadSoapPreview`: preview membuat & menyimpan dokumen baru
  /// di server (berat dan bisa lambat), jadi hanya boleh dipicu pengguna. Gagal memuat
  /// riwayat tidak menjadi alert merah; layar tetap menampilkan keadaan kosong.
  Future<void> openLatestSoap() async {
    if (_soapRecord != null || _isLoadingSoap) return;
    final requestId = ++_soapPreviewRequestId;
    _isLoadingSoap = true;
    _soapErrorMessage = null;
    notifyListeners();
    try {
      final history = await _soapUseCase.loadHistory();
      if (requestId != _soapPreviewRequestId || history.isEmpty) return;
      final record = await _soapUseCase.loadSavedRecord(history.first.recordId);
      if (requestId == _soapPreviewRequestId) _soapRecord = record;
    } catch (_) {
      // Riwayat belum bisa dimuat: tampilkan keadaan kosong, pengguna bisa buat catatan.
    } finally {
      if (requestId == _soapPreviewRequestId) {
        _isLoadingSoap = false;
        notifyListeners();
      }
    }
  }

  /// Muat ulang rekam yang sedang dibuka dari server (GET). Tidak pernah membuat rekam baru.
  Future<void> reloadCurrentSoap() async {
    final current = _soapRecord;
    if (current == null) {
      await openLatestSoap();
      return;
    }
    final requestId = ++_soapPreviewRequestId;
    _isLoadingSoap = true;
    _soapErrorMessage = null;
    notifyListeners();
    try {
      final record = await _soapUseCase.loadSavedRecord(current.recordId);
      if (requestId == _soapPreviewRequestId) _soapRecord = record;
    } catch (e) {
      if (requestId == _soapPreviewRequestId) _soapErrorMessage = e.toString();
    } finally {
      if (requestId == _soapPreviewRequestId) {
        _isLoadingSoap = false;
        notifyListeners();
      }
    }
  }
}

extension HealtyAppStateSoapEdit on HealtyAppState {
  /// Ganti catatan terbuka dengan hasil edit dari server (versi dan segel baru).
  void replaceSoapRecord(SoapRecordEntity record) {
    _soapRecord = record;
    notifyListeners();
  }

  /// Kembali ke catatan terbaru (setelah membuka catatan lama dari grup).
  Future<void> showLatestSoap() async {
    _soapRecord = null;
    await openLatestSoap();
  }
}
