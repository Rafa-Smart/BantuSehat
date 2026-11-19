/// Creates a dial URI only for a plain phone number from facility data.
Uri? safePhoneUri(String? value) {
  if (value == null) return null;
  final input = value.trim();
  if (input.contains('\n') || input.contains('\r')) return null;
  if (!RegExp(r'^\+?[0-9][0-9 (). -]*$').hasMatch(input)) return null;
  final normalized = input.replaceAll(RegExp(r'[ (). -]'), '');
  final digits = normalized.startsWith('+')
      ? normalized.substring(1)
      : normalized;
  if (digits.length < 3 || digits.length > 15) return null;
  return Uri(scheme: 'tel', path: normalized);
}
