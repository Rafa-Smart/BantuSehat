/// Validasi klaim handshake dokter, setara `ClaimDoctorHandshakeUseCase` web.
class HandshakeValidationException implements Exception {
  const HandshakeValidationException(this.message);

  final String message;

  @override
  String toString() => message;
}

class HandshakeClaimInput {
  const HandshakeClaimInput({required this.handshakeId, required this.pin});

  final String handshakeId;
  final String pin;
}

final _fourDigitPin = RegExp(r'^\d{4}$');

/// ID sesi diperiksa dulu, lalu PIN harus tepat 4 digit. Keduanya dipangkas spasinya.
HandshakeClaimInput validateHandshakeClaim(String handshakeId, String pin) {
  final cleanId = handshakeId.trim();
  final cleanPin = pin.trim();
  if (cleanId.isEmpty) {
    throw const HandshakeValidationException(
      'Kode sesi handshake tidak ditemukan.',
    );
  }
  if (!_fourDigitPin.hasMatch(cleanPin)) {
    throw const HandshakeValidationException(
      'PIN verifikasi harus berupa 4 digit angka.',
    );
  }
  return HandshakeClaimInput(handshakeId: cleanId, pin: cleanPin);
}
